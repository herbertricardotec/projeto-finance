import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useSuspenseQuery, queryOptions, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { listarMetas, criarMeta, atualizarMeta, excluirMeta } from "@/lib/finance.functions";
import { formatBRL } from "@/lib/format";
import { toast } from "sonner";

const metasQuery = queryOptions({
  queryKey: ["metas"],
  queryFn: () => listarMetas(),
});

export const Route = createFileRoute("/_authenticated/metas")({
  head: () => ({ meta: [{ title: "Metas — Finanças" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(metasQuery),
  component: MetasPage,
});

function MetasPage() {
  const { data: metas } = useSuspenseQuery(metasQuery);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);

  async function handleAdd(valor: number) {
    const meta = metas[0];
    if (!meta) return;
    await atualizarMeta({ data: { id: meta.id, valor_atual: Number(meta.valor_atual) + valor } });
    qc.invalidateQueries({ queryKey: ["metas"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  }

  async function handleDelete(id: string) {
    await excluirMeta({ data: { id } });
    toast.success("Meta removida");
    qc.invalidateQueries({ queryKey: ["metas"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  }

  return (
    <>
      <header className="px-6 pt-12 pb-6 flex justify-between items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground mb-1">Suas economias</p>
          <h1 className="text-2xl font-semibold tracking-tight">Metas</h1>
        </div>
        <button
          onClick={() => setOpen(true)}
          className="size-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
        >
          <Plus className="size-5" />
        </button>
      </header>

      <div className="px-6 space-y-4 flex-1">
        {metas.length === 0 && (
          <div className="p-6 rounded-2xl border border-border bg-card text-center text-sm text-muted-foreground">
            Você ainda não tem metas. Toque em + para criar a primeira.
          </div>
        )}
        {metas.map((m) => {
          const alvo = Number(m.valor_alvo);
          const atual = Number(m.valor_atual);
          const pct = alvo > 0 ? Math.min(100, Math.round((atual / alvo) * 100)) : 0;
          const falta = Math.max(0, alvo - atual);
          return (
            <article key={m.id} className="p-5 rounded-2xl border border-border bg-card">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="text-base font-semibold">{m.nome}</h3>
                  {m.prazo && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Prazo: {new Date(m.prazo).toLocaleDateString("pt-BR")}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="text-muted-foreground hover:text-destructive"
                  aria-label="Excluir meta"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="flex justify-between text-xs mb-2 font-mono">
                <span>{formatBRL(atual)}</span>
                <span className="text-primary font-semibold">{pct}%</span>
                <span className="text-muted-foreground">{formatBRL(alvo)}</span>
              </div>
              <div className="w-full h-1.5 bg-black/5 rounded-full overflow-hidden">
                <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-xs text-muted-foreground mt-3">
                Faltam <span className="font-mono">{formatBRL(falta)}</span>
              </p>
              <DepositRow onAdd={(v) => handleAdd(v)} metaId={m.id} />
            </article>
          );
        })}
      </div>

      {open && <CreateMetaDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function DepositRow({ onAdd, metaId }: { onAdd: (v: number) => void; metaId: string }) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const num = Number(v.replace(",", "."));
        if (!num || num <= 0) return;
        onAdd(num);
        setV("");
      }}
      className="mt-4 flex gap-2"
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Adicionar valor"
        inputMode="decimal"
        className="flex-1 bg-secondary rounded-xl px-3 py-2 text-sm outline-none"
        aria-label={`Depósito na meta ${metaId}`}
      />
      <button className="px-3 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-medium">
        Adicionar
      </button>
    </form>
  );
}

function CreateMetaDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const [valorAlvo, setValorAlvo] = useState("");
  const [prazo, setPrazo] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const v = Number(valorAlvo.replace(",", "."));
    if (!nome || !v) {
      toast.error("Preencha nome e valor");
      return;
    }
    setLoading(true);
    try {
      await criarMeta({ data: { nome, valor_alvo: v, prazo: prazo || null } });
      qc.invalidateQueries({ queryKey: ["metas"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Meta criada");
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-[480px] bg-background rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
        <h2 className="text-lg font-semibold">Nova meta</h2>
        <form onSubmit={handleCreate} className="space-y-3">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Viagem Japão"
            className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-sm outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            value={valorAlvo}
            onChange={(e) => setValorAlvo(e.target.value)}
            placeholder="Valor alvo (R$)"
            inputMode="decimal"
            className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-sm outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            type="date"
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
            className="w-full bg-card border border-border rounded-2xl px-4 py-3 text-sm outline-none focus:ring-1 focus:ring-primary"
          />
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl border border-border text-sm"
            >
              Cancelar
            </button>
            <button
              disabled={loading}
              className="flex-1 py-3 rounded-2xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              {loading ? "Criando..." : "Criar meta"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}