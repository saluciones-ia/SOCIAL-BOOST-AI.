import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { deleteLead, listLeads, saveLead } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, Notice, PageTitle, money } from "@/components/ui";

export const Route = createFileRoute("/app/leads")({ component: Leads });

type Lead = {
  id: string;
  name: string;
  handle: string;
  platform: string;
  stage: string;
  notes: string;
  value_mxn: number;
};

const STAGES = ["nuevo", "contacto", "propuesta", "ganado", "perdido"] as const;

function Leads() {
  const ws = useWorkspace();
  const [rows, setRows] = useState<Lead[]>([]);
  const [form, setForm] = useState({ name: "", handle: "", platform: "instagram", stage: "nuevo", notes: "", valueMxn: "0" });
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  async function reload() {
    const res = await listLeads({ data: { workspaceId: ws.current.id } });
    if (!res.ok) throw new Error(res.error);
    setRows(res.data as Lead[]);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle title="Prospectos" lede="Embudo comercial del espacio. No sale de scraping: lo capturas tú o tu equipo." />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void saveLead({
            data: { workspaceId: ws.current.id, ...form, valueMxn: Number(form.valueMxn) },
          }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? "Prospecto guardado." : res.error);
            if (res.ok) {
              setForm({ name: "", handle: "", platform: "instagram", stage: "nuevo", notes: "", valueMxn: "0" });
              await reload();
              await ws.refresh();
            }
          });
        }}
      >
        <label className="field">
          <span>Nombre</span>
          <input className="control" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        </label>
        <label className="field">
          <span>Usuario</span>
          <input className="control" value={form.handle} onChange={(event) => setForm({ ...form, handle: event.target.value })} />
        </label>
        <label className="field">
          <span>Plataforma</span>
          <select className="control" value={form.platform} onChange={(event) => setForm({ ...form, platform: event.target.value })}>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="otro">Otro</option>
          </select>
        </label>
        <label className="field">
          <span>Etapa</span>
          <select className="control" value={form.stage} onChange={(event) => setForm({ ...form, stage: event.target.value })}>
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Valor MXN</span>
          <input className="control" inputMode="numeric" value={form.valueMxn} onChange={(event) => setForm({ ...form, valueMxn: event.target.value })} />
        </label>
        <label className="field sm:col-span-2">
          <span>Notas</span>
          <textarea className="control" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
        </label>
        <button className="btn btn-primary sm:col-span-2" type="submit">
          Agregar prospecto
        </button>
      </form>
      <div className="grid gap-4 lg:grid-cols-5">
        {STAGES.map((stage) => (
          <section key={stage} className="card p-3">
            <h2 className="text-xs font-semibold tracking-wide text-mute uppercase">{stage}</h2>
            <ul className="mt-3 space-y-2">
              {rows.filter((row) => row.stage === stage).length === 0 ? <li className="text-xs text-mute">Vacío</li> : null}
              {rows
                .filter((row) => row.stage === stage)
                .map((row) => (
                  <li key={row.id} className="rounded-xl bg-ink-2 p-3 text-sm">
                    <p className="font-semibold">{row.name}</p>
                    <p className="text-mute">{row.handle ? `@${row.handle}` : row.platform}</p>
                    <p className="tabular-nums text-amber">{money(row.value_mxn)}</p>
                    <button
                      type="button"
                      className="mt-2 text-xs text-danger"
                      onClick={() => void deleteLead({ data: { workspaceId: ws.current.id, id: row.id } }).then(() => reload())}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      {rows.length === 0 ? <Empty>Todavía no hay prospectos.</Empty> : null}
    </div>
  );
}
