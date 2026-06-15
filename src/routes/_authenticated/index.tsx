import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { Settings, ArrowRight, MessageCircle } from "lucide-react";
import { getDashboard } from "@/lib/finance.functions";
import { formatBRL, greeting, monthLabel, initials } from "@/lib/format";

const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => getDashboard(),
});

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({ meta: [{ title: "Início — Finanças" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQuery),
  component: Dashboard,
});

function Dashboard() {
  const { data } = useSuspenseQuery(dashboardQuery);
  const mes = monthLabel();

  return (
    <>
      <header className="px-6 pt-12 pb-6 flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-1">
            {greeting()}, {data.nome.split(" ")[0]}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Seu resumo de <span className="capitalize">{mes}</span>
          </h1>
        </div>
        <Link
          to="/configuracoes"
          className="size-10 rounded-full bg-card border border-border flex items-center justify-center text-muted-foreground"
        >
          <Settings className="size-4" />
        </Link>
      </header>

      {/* Saldo */}
      <section className="px-6 mb-8">
        <div className="bg-primary text-primary-foreground p-6 rounded-3xl">
          <p className="text-sm opacity-80 mb-1">Saldo do mês</p>
          <p className="text-3xl font-mono tracking-tight font-medium">
            {formatBRL(data.saldo)}
          </p>
          <div className="mt-6 flex justify-between items-end">
            <div>
              <p className="text-[10px] uppercase tracking-wider opacity-60">Receitas</p>
              <p className="text-sm font-mono">+ {formatBRL(data.receitas)}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider opacity-60">Gastos</p>
              <p className="text-sm font-mono">- {formatBRL(data.despesas)}</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Chat */}
      <section className="px-6 mb-8">
        <Link
          to="/chat"
          className="flex items-center gap-3 p-4 rounded-2xl border border-border bg-card"
        >
          <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center">
            <MessageCircle className="size-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">Falar com seu assistente</p>
            <p className="text-xs text-muted-foreground italic">
              "Gastei R$ 45 no almoço"
            </p>
          </div>
          <ArrowRight className="size-4 text-muted-foreground" />
        </Link>
      </section>

      <div className="px-6 flex-1 space-y-8">
        {/* Últimas transações */}
        <section>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-sm font-semibold">Últimas transações</h2>
          </div>
          {data.ultimas.length === 0 ? (
            <p className="text-sm text-muted-foreground text-pretty">
              Nenhuma transação ainda. Vá ao chat e diga "gastei 20 no almoço" para começar.
            </p>
          ) : (
            <div className="space-y-4">
              {data.ultimas.map((t) => {
                const cat = (t as any).categoria;
                const nome = cat?.nome ?? "Outros";
                const cor = cat?.cor ?? "#94a3b8";
                return (
                  <div key={t.id} className="flex items-center gap-4">
                    <div
                      className="size-10 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                      style={{ backgroundColor: cor }}
                    >
                      {initials(nome)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {t.descricao || nome}
                      </p>
                      <p className="text-xs text-muted-foreground">{nome}</p>
                    </div>
                    <p
                      className={`text-sm font-mono ${
                        t.tipo === "receita" ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {t.tipo === "receita" ? "+ " : "- "}
                      {formatBRL(t.valor as unknown as number)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Metas */}
        {data.metas.length > 0 && (
          <section className="pb-4">
            <h2 className="text-sm font-semibold mb-4">Minhas metas</h2>
            <div className="space-y-3">
              {data.metas.map((m) => {
                const alvo = Number(m.valor_alvo);
                const atual = Number(m.valor_atual);
                const pct = alvo > 0 ? Math.min(100, Math.round((atual / alvo) * 100)) : 0;
                return (
                  <div
                    key={m.id}
                    className="p-5 rounded-2xl border border-border bg-card"
                  >
                    <div className="flex justify-between mb-2">
                      <p className="text-sm font-medium">{m.nome}</p>
                      <p className="text-sm font-mono">{pct}%</p>
                    </div>
                    <div className="w-full h-1.5 bg-black/5 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground mt-2 font-mono">
                      {formatBRL(atual)} de {formatBRL(alvo)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </>
  );
}