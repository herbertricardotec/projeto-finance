import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, Legend } from "recharts";
import { relatorio } from "@/lib/finance.functions";
import { formatBRL } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({ meta: [{ title: "Relatórios — Finanças" }] }),
  component: RelatoriosPage,
});

type Period = 1 | 3 | 12;
const PERIODS: { value: Period; label: string }[] = [
  { value: 1, label: "Este mês" },
  { value: 3, label: "3 meses" },
  { value: 12, label: "12 meses" },
];

const PALETTE = ["#7d9b76", "#c45c7c", "#6ba3c8", "#e8a87c", "#c9a84c", "#a0c49d", "#8b7355", "#c17c74"];

function RelatoriosPage() {
  const [periodo, setPeriodo] = useState<Period>(1);
  const { data, isLoading } = useQuery({
    queryKey: ["relatorio", periodo],
    queryFn: () => relatorio({ data: { meses: periodo } }),
  });

  return (
    <>
      <header className="px-6 pt-12 pb-6">
        <p className="text-sm font-medium text-muted-foreground mb-1">Para onde foi seu dinheiro</p>
        <h1 className="text-2xl font-semibold tracking-tight">Relatórios</h1>
      </header>

      <div className="px-6 mb-6">
        <div className="flex gap-1 p-1 bg-secondary rounded-full">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriodo(p.value)}
              className={`flex-1 py-2 rounded-full text-xs font-medium transition ${
                periodo === p.value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-6 space-y-6 flex-1">
        {isLoading || !data ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <>
            <section className="grid grid-cols-3 gap-3">
              <KPI label="Receitas" value={data.receitas} positive />
              <KPI label="Despesas" value={data.despesas} />
              <KPI label="Saldo" value={data.saldo} positive={data.saldo >= 0} />
            </section>

            <section className="bg-card border border-border rounded-3xl p-5">
              <h2 className="text-sm font-semibold mb-4">Gastos por categoria</h2>
              {data.porCategoria.length === 0 ? (
                <p className="text-xs text-muted-foreground">Sem despesas no período.</p>
              ) : (
                <>
                  <div className="h-48">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie
                          data={data.porCategoria}
                          dataKey="total"
                          nameKey="nome"
                          innerRadius={40}
                          outerRadius={80}
                          paddingAngle={2}
                        >
                          {data.porCategoria.map((c, i) => (
                            <Cell
                              key={c.nome}
                              fill={c.cor || PALETTE[i % PALETTE.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(v: number) => formatBRL(v)}
                          contentStyle={{ borderRadius: 12, border: "1px solid var(--border)" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="mt-3 space-y-2">
                    {data.porCategoria.slice(0, 6).map((c, i) => (
                      <li key={c.nome} className="flex items-center gap-3 text-xs">
                        <span
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: c.cor || PALETTE[i % PALETTE.length] }}
                        />
                        <span className="flex-1">{c.nome}</span>
                        <span className="font-mono">{formatBRL(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className="bg-card border border-border rounded-3xl p-5 pb-2">
              <h2 className="text-sm font-semibold mb-4">Evolução mensal</h2>
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={data.porMes}>
                    <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={11} />
                    <Tooltip
                      formatter={(v: number) => formatBRL(v)}
                      contentStyle={{ borderRadius: 12, border: "1px solid var(--border)" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="receitas" name="Receitas" fill="var(--color-primary)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="despesas" name="Despesas" fill="var(--color-accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}

function KPI({ label, value, positive }: { label: string; value: number; positive?: boolean }) {
  return (
    <div className="bg-card border border-border rounded-2xl p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`text-sm font-mono font-semibold mt-1 ${positive ? "text-primary" : "text-foreground"}`}>
        {formatBRL(value)}
      </p>
    </div>
  );
}