import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, useMemo } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useQuery } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { carregarChatHistory } from "@/lib/finance.functions";
import { formatBRL } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({ meta: [{ title: "Chat — Finanças" }] }),
  component: ChatPage,
});

const SUGGESTIONS = [
  "Gastei R$ 30 no almoço",
  "Recebi R$ 2500 de salário",
  "Resumo do mês",
  "Criar meta de viagem",
];

function ChatPage() {
  const history = useQuery({
    queryKey: ["chat-history"],
    queryFn: () => carregarChatHistory(),
  });

  if (history.isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
        Carregando conversa...
      </div>
    );
  }

  return <ChatBody initialMessages={(history.data ?? []) as UIMessage[]} />;
}

function ChatBody({ initialMessages }: { initialMessages: UIMessage[] }) {
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        fetch: async (input, init) => {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          const headers = new Headers(init?.headers);
          if (token) headers.set("Authorization", `Bearer ${token}`);
          return fetch(input, { ...init, headers });
        },
      }),
    [],
  );

  const { messages, sendMessage, status } = useChat({
    id: "main",
    messages: initialMessages,
    transport,
    onError: (err) => toast.error(err.message || "Erro no chat"),
  });

  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const isBusy = status === "submitted" || status === "streaming";

  function submit(text: string) {
    const t = text.trim();
    if (!t || isBusy) return;
    sendMessage({ text: t });
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <>
      <header className="px-6 pt-12 pb-4 border-b border-border bg-background">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center">
            <div className="size-2 rounded-full bg-primary animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Seu Assistente</h2>
            <p className="text-[10px] text-primary font-medium">Online agora</p>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 && (
          <div className="bg-secondary text-foreground px-4 py-3 rounded-2xl rounded-tl-none max-w-[85%]">
            <p className="text-sm">
              Oi! Sou seu assistente financeiro. Pode me dizer o que você gastou ou recebeu,
              em palavras normais. Por exemplo: <em>"Gastei 45 no almoço"</em>.
            </p>
          </div>
        )}

        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}

        {status === "submitted" && (
          <div className="bg-secondary px-4 py-3 rounded-2xl rounded-tl-none w-fit text-sm text-muted-foreground">
            <span className="inline-flex gap-1">
              <span className="size-1.5 bg-muted-foreground rounded-full animate-bounce" />
              <span className="size-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:120ms]" />
              <span className="size-1.5 bg-muted-foreground rounded-full animate-bounce [animation-delay:240ms]" />
            </span>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="p-4 pb-6 space-y-3 border-t border-border bg-background">
        {messages.length < 3 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => submit(s)}
                disabled={isBusy}
                className="whitespace-nowrap px-3 py-1.5 rounded-lg bg-secondary text-[11px] font-medium disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="relative"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit(input);
              }
            }}
            rows={1}
            placeholder="Diga algo como 'Gastei 20 no Uber'"
            className="w-full bg-card border border-border rounded-2xl pl-4 pr-14 py-4 text-sm focus:outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground resize-none max-h-32"
          />
          <button
            type="submit"
            disabled={isBusy || !input.trim()}
            className="absolute right-2 top-1/2 -translate-y-1/2 size-9 bg-primary text-primary-foreground rounded-xl flex items-center justify-center disabled:opacity-50"
          >
            <ArrowUp className="size-4" strokeWidth={2.5} />
          </button>
        </form>
      </div>
    </>
  );
}

function MessageBubble({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  const text = message.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .join("")
    .trim();

  const toolParts = message.parts.filter((p) => p.type?.startsWith("tool-"));

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="bg-foreground text-background px-4 py-3 rounded-2xl rounded-tr-none max-w-[80%] shadow-sm">
          <p className="text-sm whitespace-pre-wrap">{text}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2 max-w-[90%]">
      {text && (
        <div className="bg-secondary text-foreground px-4 py-3 rounded-2xl rounded-tl-none">
          <div className="text-sm prose prose-sm max-w-none [&>p]:my-1 [&>ul]:my-1 [&>ol]:my-1">
            <ReactMarkdown>{text}</ReactMarkdown>
          </div>
        </div>
      )}
      {toolParts.map((p, i) => (
        <ToolCard key={i} part={p as any} />
      ))}
    </div>
  );
}

function ToolCard({ part }: { part: any }) {
  const name = (part.type as string)?.replace("tool-", "") ?? "ferramenta";
  const state = part.state as string | undefined;
  const output = part.output;
  const input = part.input;

  if (state === "output-available" && output) {
    if (name === "registrar_transacao" && output.ok) {
      return (
        <div className="px-4 py-3 rounded-2xl bg-primary/8 border border-primary/20 text-sm">
          <p className="font-medium text-primary">✓ Transação registrada</p>
          <p className="font-mono text-xs mt-1">
            {output.tipo === "receita" ? "+ " : "- "}
            {formatBRL(output.valor)} · {output.categoria}
          </p>
        </div>
      );
    }
    if (name === "criar_meta" && output.ok) {
      return (
        <div className="px-4 py-3 rounded-2xl bg-accent/10 border border-accent/30 text-sm">
          <p className="font-medium text-accent">✓ Meta criada</p>
          <p className="text-xs mt-1">
            {output.nome} · alvo {formatBRL(output.valor_alvo)}
          </p>
        </div>
      );
    }
    if (name === "consultar_resumo") {
      return (
        <div className="px-4 py-3 rounded-2xl bg-secondary text-sm font-mono">
          <div>Receitas: +{formatBRL(output.receitas)}</div>
          <div>Despesas: -{formatBRL(output.despesas)}</div>
          <div className="font-semibold">Saldo: {formatBRL(output.saldo)}</div>
        </div>
      );
    }
  }

  return (
    <div className="px-3 py-2 rounded-xl bg-secondary text-xs text-muted-foreground">
      <span className="font-mono">{name}</span>
      {input && (
        <details className="mt-1">
          <summary className="cursor-pointer">detalhes</summary>
          <pre className="text-[10px] mt-1 overflow-x-auto">
            {JSON.stringify(input, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}