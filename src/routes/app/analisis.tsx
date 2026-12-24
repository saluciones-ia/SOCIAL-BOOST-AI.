import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { addManualMetric, growthAdvice, listAccounts, listMetrics } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { ApiStatus, Empty, Notice, PageTitle } from "@/components/ui";
import { chartTooltipStyle, useChartColors } from "@/components/chart-theme";

export const Route = createFileRoute("/app/analisis")({ component: Analisis });

type Metric = { id: string; captured_on: string; followers: number; note: string; source: string };
type Account = { id: string; platform: string; handle: string };

function Analisis() {
  const ws = useWorkspace();
  const colors = useChartColors();
  const [rows, setRows] = useState<Metric[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [form, setForm] = useState({ capturedOn: "", followers: "", note: "", socialAccountId: "" });
  const [advice, setAdvice] = useState("");
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const [metrics, acc] = await Promise.all([
      listMetrics({ data: { workspaceId: ws.current.id } }),
      listAccounts({ data: { workspaceId: ws.current.id } }),
    ]);
    if (!metrics.ok) throw new Error(metrics.error);
    if (!acc.ok) throw new Error(acc.error);
    setRows(metrics.data as Metric[]);
    setAccounts(acc.data);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Análisis"
        lede="No hay insights oficiales todavía. Una captura manual es un número que tú registras, no una lectura de la API. La recomendación usa solo ese inventario."
      />
      <ApiStatus status={ws.integration} />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void addManualMetric({
            data: {
              workspaceId: ws.current.id,
              capturedOn: form.capturedOn,
              followers: Number(form.followers),
              note: form.note,
              socialAccountId: form.socialAccountId,
            },
          }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? "Captura manual guardada." : res.error);
            if (res.ok) await reload();
          });
        }}
      >
        <label className="field">
          <span>Fecha</span>
          <input className="control" type="date" value={form.capturedOn} onChange={(event) => setForm({ ...form, capturedOn: event.target.value })} />
        </label>
        <label className="field">
          <span>Seguidores</span>
          <input className="control" inputMode="numeric" value={form.followers} onChange={(event) => setForm({ ...form, followers: event.target.value })} />
        </label>
        <label className="field">
          <span>Cuenta</span>
          <select className="control" value={form.socialAccountId} onChange={(event) => setForm({ ...form, socialAccountId: event.target.value })}>
            <option value="">Sin cuenta</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                @{account.handle}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Nota</span>
          <input className="control" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
        </label>
        <button className="btn btn-primary sm:col-span-2" type="submit">
          Guardar captura manual
        </button>
      </form>
      <article className="card p-4">
        <h2 className="font-display text-2xl">Seguidores capturados a mano</h2>
        {rows.length === 0 ? (
          <div className="mt-4">
            <Empty>Sin capturas. La gráfica no inventa una curva.</Empty>
          </div>
        ) : (
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rows}>
                <XAxis dataKey="captured_on" stroke={colors.muted} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={colors.muted} fontSize={12} tickLine={false} axisLine={false} width={40} />
                <Tooltip contentStyle={chartTooltipStyle(colors)} />
                <Line type="monotone" dataKey="followers" stroke={colors.cyan} strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>
      <button
        type="button"
        className="btn btn-primary"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void growthAdvice({ data: { workspaceId: ws.current.id } })
            .then(async (res) => {
              setBad(!res.ok);
              setMessage(res.ok ? "Recomendación generada con el inventario real." : res.error);
              if (res.ok) {
                setAdvice(res.data.text);
                await ws.refresh();
              }
            })
            .finally(() => setBusy(false));
        }}
      >
        Pedir recomendación de crecimiento
      </button>
      {advice ? <pre className="card p-4 text-sm whitespace-pre-wrap">{advice}</pre> : null}
    </div>
  );
}
