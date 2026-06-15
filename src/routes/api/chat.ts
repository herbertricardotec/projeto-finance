import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, tool, stepCountIs, type UIMessage } from "ai";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

const today = () => new Date().toISOString().slice(0, 10);

function getUserClient(token: string) {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization");
        if (!auth?.startsWith("Bearer ")) return new Response("Não autenticado", { status: 401 });
        const token = auth.slice(7);

        const supabase = getUserClient(token);
        const { data: claims, error: cErr } = await supabase.auth.getUser(token);
        if (cErr || !claims.user) return new Response("Token inválido", { status: 401 });
        const userId = claims.user.id;

        const key = process.env.LOVABLE_API_KEY;
        if (!key) return new Response("LOVABLE_API_KEY ausente", { status: 500 });

        const body = (await request.json()) as { messages?: UIMessage[] };
        const messages = body.messages ?? [];
        if (!Array.isArray(messages) || messages.length === 0) {
          return new Response("Mensagens vazias", { status: 400 });
        }

        // Persist the latest user message (last item) before streaming
        const last = messages[messages.length - 1];
        if (last?.role === "user") {
          await supabase.from("chat_messages").insert({
            user_id: userId,
            role: "user",
            parts: last.parts as any,
          });
        }

        // Categorias do usuário para grounding
        const { data: cats } = await supabase
          .from("categorias")
          .select("nome, tipo")
          .eq("user_id", userId);
        const catsTexto = (cats ?? [])
          .map((c) => `- ${c.nome} (${c.tipo})`)
          .join("\n");

        const gateway = createLovableAiGatewayProvider(key);
        const model = gateway("google/gemini-3-flash-preview");

        const tools = {
          registrar_transacao: tool({
            description:
              "Registra uma receita ou despesa do usuário. Use sempre que o usuário mencionar um gasto, recebimento ou pagamento com um valor.",
            inputSchema: z.object({
              tipo: z.enum(["receita", "despesa"]),
              valor: z.number().positive().describe("Valor em reais (R$)"),
              categoria: z.string().describe("Uma categoria como Alimentação, Transporte, Salário, etc."),
              descricao: z.string().optional().describe("Descrição curta opcional"),
              data: z.string().optional().describe("Data no formato YYYY-MM-DD, opcional"),
            }),
            execute: async ({ tipo, valor, categoria, descricao, data }) => {
              const { data: cat } = await supabase
                .from("categorias")
                .select("id")
                .eq("user_id", userId)
                .eq("tipo", tipo)
                .ilike("nome", categoria)
                .maybeSingle();
              let categoria_id = cat?.id as string | undefined;
              if (!categoria_id) {
                const { data: nova } = await supabase
                  .from("categorias")
                  .insert({ user_id: userId, nome: categoria, tipo })
                  .select("id")
                  .single();
                categoria_id = nova?.id;
              }
              const { error } = await supabase.from("transacoes").insert({
                user_id: userId,
                tipo,
                valor,
                categoria_id,
                descricao: descricao ?? "",
                data: data ?? today(),
                criada_via: "chat",
              });
              if (error) return { ok: false, erro: error.message };
              return { ok: true, tipo, valor, categoria, data: data ?? today() };
            },
          }),
          criar_meta: tool({
            description: "Cria uma nova meta financeira de economia para o usuário.",
            inputSchema: z.object({
              nome: z.string(),
              valor_alvo: z.number().positive(),
              prazo: z.string().optional().describe("Data no formato YYYY-MM-DD"),
            }),
            execute: async ({ nome, valor_alvo, prazo }) => {
              const { error } = await supabase.from("metas").insert({
                user_id: userId,
                nome,
                valor_alvo,
                prazo: prazo || null,
              });
              if (error) return { ok: false, erro: error.message };
              return { ok: true, nome, valor_alvo };
            },
          }),
          consultar_resumo: tool({
            description: "Consulta o resumo do mês atual: total de receitas, despesas e gastos por categoria.",
            inputSchema: z.object({}),
            execute: async () => {
              const now = new Date();
              const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
              const { data: trx } = await supabase
                .from("transacoes")
                .select("tipo, valor, categoria:categorias(nome)")
                .eq("user_id", userId)
                .gte("data", start);
              let receitas = 0;
              let despesas = 0;
              const porCat: Record<string, number> = {};
              for (const t of trx ?? []) {
                const v = Number(t.valor) || 0;
                if (t.tipo === "receita") receitas += v;
                else {
                  despesas += v;
                  const k = ((t as any).categoria?.nome as string) ?? "Outros";
                  porCat[k] = (porCat[k] ?? 0) + v;
                }
              }
              return { receitas, despesas, saldo: receitas - despesas, despesas_por_categoria: porCat };
            },
          }),
        };

        const system = `Você é o Assistente Financeiro do app, um amigo confiável que ajuda iniciantes a organizar suas finanças pessoais em português do Brasil.

Comportamento:
- Seja caloroso, breve e claro. Use linguagem simples, sem jargão.
- Sempre que o usuário descrever um gasto ou recebimento com valor (ex: "Gastei 45 no almoço", "Recebi 2500 de salário"), use a ferramenta registrar_transacao imediatamente.
- Após registrar, confirme em uma frase curta com o valor formatado em R$ e a categoria.
- Se faltarem dados (ex: valor não claro), pergunte uma única coisa por vez.
- Quando o usuário pedir resumo, balanço ou "quanto gastei", use consultar_resumo.
- Para metas (ex: "quero juntar 5000 para viagem"), use criar_meta.
- Hoje é ${today()}. Se nenhuma data for informada, use hoje.

Categorias disponíveis do usuário:
${catsTexto}

Se a categoria que você inferir não existir, escolha a mais próxima da lista. Se nenhuma servir, use "Outros".

Limitações: NUNCA dê conselhos de investimento, consultoria personalizada ou planejamento tributário. Você apenas registra transações, cria metas e mostra resumos com dicas educativas simples.`;

        const result = streamText({
          model,
          system,
          messages: await convertToModelMessages(messages),
          tools,
          stopWhen: stepCountIs(8),
        });

        return result.toUIMessageStreamResponse({
          originalMessages: messages,
          onFinish: async ({ messages: finalMessages }) => {
            const assistant = finalMessages.filter((m) => m.role === "assistant").at(-1);
            if (assistant) {
              await supabase.from("chat_messages").insert({
                user_id: userId,
                role: "assistant",
                parts: assistant.parts as any,
              });
            }
          },
        });
      },
    },
  },
});