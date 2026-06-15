import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSettings,
  atualizarSettings,
  listarCategorias,
  criarCategoria,
  excluirCategoria,
} from "@/lib/finance.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Trash2, LogOut, Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — Finanças" }] }),
  component: ConfigPage,
});

function ConfigPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const settings = useQuery({ queryKey: ["settings"], queryFn: () => getSettings() });
  const cats = useQuery({ queryKey: ["categorias"], queryFn: () => listarCategorias() });

  const [nome, setNome] = useState<string | null>(null);
  const [novaCat, setNovaCat] = useState("");
  const [novoTipo, setNovoTipo] = useState<"receita" | "despesa">("despesa");

  async function saveNome() {
    if (nome === null) return;
    await atualizarSettings({ data: { nome } });
    toast.success("Nome salvo");
    qc.invalidateQueries({ queryKey: ["settings"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  }

  async function toggleNotif(v: boolean) {
    await atualizarSettings({ data: { notificacoes_ativas: v } });
    qc.invalidateQueries({ queryKey: ["settings"] });
  }

  async function addCat() {
    if (!novaCat.trim()) return;
    try {
      await criarCategoria({ data: { nome: novaCat.trim(), tipo: novoTipo } });
      setNovaCat("");
      qc.invalidateQueries({ queryKey: ["categorias"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar");
    }
  }

  async function delCat(id: string) {
    await excluirCategoria({ data: { id } });
    qc.invalidateQueries({ queryKey: ["categorias"] });
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const currentNome = nome ?? settings.data?.nome ?? "";

  return (
    <>
      <header className="px-6 pt-12 pb-6">
        <p className="text-sm font-medium text-muted-foreground mb-1">Ajustes</p>
        <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>
      </header>

      <div className="px-6 space-y-8 flex-1">
        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground">Perfil</h2>
          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <label className="block">
              <span className="text-xs text-muted-foreground">Nome</span>
              <input
                value={currentNome}
                onChange={(e) => setNome(e.target.value)}
                className="mt-1 w-full bg-secondary rounded-xl px-3 py-2 text-sm outline-none"
              />
            </label>
            <button
              onClick={saveNome}
              disabled={nome === null}
              className="w-full bg-primary text-primary-foreground rounded-xl py-2 text-sm font-medium disabled:opacity-50"
            >
              Salvar
            </button>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground">Notificações</h2>
          <div className="bg-card border border-border rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Lembretes semanais</p>
              <p className="text-xs text-muted-foreground">Dicas motivacionais sobre suas metas.</p>
            </div>
            <label className="inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.data?.notificacoes_ativas ?? true}
                onChange={(e) => toggleNotif(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-secondary rounded-full peer-checked:bg-primary transition relative">
                <span className="absolute top-0.5 left-0.5 size-5 bg-white rounded-full transition peer-checked:translate-x-5" />
              </div>
            </label>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xs uppercase tracking-wider text-muted-foreground">Categorias</h2>
          <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
            <div className="flex gap-2">
              <input
                value={novaCat}
                onChange={(e) => setNovaCat(e.target.value)}
                placeholder="Nova categoria"
                className="flex-1 bg-secondary rounded-xl px-3 py-2 text-sm outline-none"
              />
              <select
                value={novoTipo}
                onChange={(e) => setNovoTipo(e.target.value as "receita" | "despesa")}
                className="bg-secondary rounded-xl px-3 py-2 text-sm outline-none"
              >
                <option value="despesa">Despesa</option>
                <option value="receita">Receita</option>
              </select>
              <button
                onClick={addCat}
                className="size-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center"
                aria-label="Adicionar categoria"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <ul className="divide-y divide-border">
              {(cats.data ?? []).map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2">
                  <span
                    className="size-3 rounded-full"
                    style={{ backgroundColor: c.cor }}
                  />
                  <span className="flex-1 text-sm">{c.nome}</span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    {c.tipo}
                  </span>
                  {!c.padrao && (
                    <button
                      onClick={() => delCat(c.id)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Excluir ${c.nome}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="pb-4">
          <button
            onClick={signOut}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl border border-border text-sm text-destructive"
          >
            <LogOut className="size-4" /> Sair
          </button>
        </section>
      </div>
    </>
  );
}