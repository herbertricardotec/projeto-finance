import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const TipoSchema = z.enum(["receita", "despesa"]);

// ===== Dashboard summary =====
export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10);

    const [{ data: trx }, { data: profile }, { data: metas }, { data: ultimas }] = await Promise.all([
      supabase.from("transacoes").select("tipo, valor").eq("user_id", userId).gte("data", start).lt("data", end),
      supabase.from("profiles").select("nome").eq("id", userId).maybeSingle(),
      supabase.from("metas").select("id, nome, valor_alvo, valor_atual, prazo").eq("user_id", userId).order("created_at", { ascending: false }).limit(3),
      supabase
        .from("transacoes")
        .select("id, tipo, valor, descricao, data, categoria:categorias(nome, cor)")
        .eq("user_id", userId)
        .order("data", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    let receitas = 0;
    let despesas = 0;
    for (const t of trx ?? []) {
      const v = Number(t.valor) || 0;
      if (t.tipo === "receita") receitas += v;
      else despesas += v;
    }

    return {
      nome: profile?.nome ?? "Você",
      receitas,
      despesas,
      saldo: receitas - despesas,
      metas: metas ?? [],
      ultimas: ultimas ?? [],
    };
  });

// ===== Transacoes CRUD =====
export const listarTransacoes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("transacoes")
      .select("id, tipo, valor, descricao, data, criada_via, categoria:categorias(id, nome, cor)")
      .eq("user_id", userId)
      .order("data", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const criarTransacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        tipo: TipoSchema,
        valor: z.number().positive(),
        categoria: z.string().min(1),
        descricao: z.string().optional().default(""),
        data: z.string().optional(),
        via: z.enum(["chat", "manual"]).optional().default("manual"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: cat } = await supabase
      .from("categorias")
      .select("id")
      .eq("user_id", userId)
      .eq("tipo", data.tipo)
      .ilike("nome", data.categoria)
      .maybeSingle();

    let categoriaId = cat?.id;
    if (!categoriaId) {
      const { data: nova, error: ce } = await supabase
        .from("categorias")
        .insert({ user_id: userId, nome: data.categoria, tipo: data.tipo })
        .select("id")
        .single();
      if (ce) throw new Error(ce.message);
      categoriaId = nova.id;
    }

    const { data: ins, error } = await supabase
      .from("transacoes")
      .insert({
        user_id: userId,
        tipo: data.tipo,
        valor: data.valor,
        categoria_id: categoriaId,
        descricao: data.descricao,
        data: data.data ?? new Date().toISOString().slice(0, 10),
        criada_via: data.via,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const excluirTransacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("transacoes")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ===== Metas =====
export const listarMetas = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("metas")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const criarMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        nome: z.string().min(1).max(80),
        valor_alvo: z.number().positive(),
        valor_atual: z.number().min(0).optional().default(0),
        prazo: z.string().optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: ins, error } = await context.supabase
      .from("metas")
      .insert({
        user_id: context.userId,
        nome: data.nome,
        valor_alvo: data.valor_alvo,
        valor_atual: data.valor_atual ?? 0,
        prazo: data.prazo || null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: ins.id };
  });

export const atualizarMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        valor_atual: z.number().min(0).optional(),
        nome: z.string().min(1).max(80).optional(),
        valor_alvo: z.number().positive().optional(),
        prazo: z.string().optional().nullable(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    const { error } = await context.supabase
      .from("metas")
      .update(rest)
      .eq("id", id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const excluirMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("metas")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ===== Categorias =====
export const listarCategorias = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("categorias")
      .select("*")
      .eq("user_id", context.userId)
      .order("tipo")
      .order("nome");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const criarCategoria = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ nome: z.string().min(1).max(40), tipo: TipoSchema, cor: z.string().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("categorias")
      .insert({ user_id: context.userId, nome: data.nome, tipo: data.tipo, cor: data.cor ?? "#94a3b8" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const excluirCategoria = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("categorias")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ===== Relatórios =====
export const relatorio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ meses: z.union([z.literal(1), z.literal(3), z.literal(12)]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - (data.meses - 1), 1);
    const startStr = start.toISOString().slice(0, 10);

    const { data: trx, error } = await supabase
      .from("transacoes")
      .select("tipo, valor, data, categoria:categorias(nome, cor)")
      .eq("user_id", userId)
      .gte("data", startStr);
    if (error) throw new Error(error.message);

    // Por categoria (despesas)
    const porCategoria = new Map<string, { nome: string; cor: string; total: number }>();
    // Por mês
    const porMes = new Map<string, { mes: string; receitas: number; despesas: number }>();

    for (let i = 0; i < data.meses; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - (data.meses - 1) + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      porMes.set(key, {
        mes: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(d).replace(".", ""),
        receitas: 0,
        despesas: 0,
      });
    }

    let receitas = 0;
    let despesas = 0;
    for (const t of trx ?? []) {
      const v = Number(t.valor) || 0;
      const d = new Date(t.data);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      const bucket = porMes.get(key);
      if (bucket) {
        if (t.tipo === "receita") bucket.receitas += v;
        else bucket.despesas += v;
      }
      if (t.tipo === "receita") receitas += v;
      else despesas += v;

      const cat = (t as any).categoria;
      if (t.tipo === "despesa" && cat) {
        const k = cat.nome as string;
        const cur = porCategoria.get(k) ?? { nome: k, cor: cat.cor as string, total: 0 };
        cur.total += v;
        porCategoria.set(k, cur);
      }
    }

    return {
      receitas,
      despesas,
      saldo: receitas - despesas,
      porCategoria: Array.from(porCategoria.values()).sort((a, b) => b.total - a.total),
      porMes: Array.from(porMes.values()),
    };
  });

// ===== Configurações =====
export const getSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: settings } = await context.supabase
      .from("user_settings")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("nome")
      .eq("id", context.userId)
      .maybeSingle();
    return {
      nome: profile?.nome ?? "",
      notificacoes_ativas: settings?.notificacoes_ativas ?? true,
      moeda: settings?.moeda ?? "BRL",
    };
  });

export const atualizarSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        nome: z.string().min(1).max(60).optional(),
        notificacoes_ativas: z.boolean().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.nome !== undefined) {
      await context.supabase.from("profiles").update({ nome: data.nome }).eq("id", context.userId);
    }
    if (data.notificacoes_ativas !== undefined) {
      await context.supabase
        .from("user_settings")
        .update({ notificacoes_ativas: data.notificacoes_ativas })
        .eq("user_id", context.userId);
    }
    return { ok: true };
  });

// ===== Chat history =====
export const carregarChatHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("chat_messages")
      .select("id, role, parts, created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []).map((m) => ({
      id: m.id as string,
      role: m.role as "user" | "assistant" | "system",
      parts: m.parts as any,
    }));
  });