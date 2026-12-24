import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { generateContent, listGenerations } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, Notice, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/estudio")({ component: Estudio });

type Generation = { id: string; kind: string; prompt: string; output: string; created_at: string };

const KINDS = [
  ["viral", "Ángulos"],
  ["hashtags", "Hashtags"],
  ["script", "Guion"],
] as const;

function Estudio() {
  const ws = useWorkspace();
  const [brief, setBrief] = useState("");
  const [output, setOutput] = useState("");
  const [rows, setRows] = useState<Generation[]>([]);
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reload() {
    const res = await listGenerations({ data: { workspaceId: ws.current.id } });
    if (!res.ok) throw new Error(res.error);
    setRows(res.data as Generation[]);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Estudio"
        lede={`La generación es real y cuenta para el tope del plan (${ws.usage.aiThisMonth}/${ws.usage.limits.ai_generations_month} este mes). No promete viralidad ni publica sola.`}
      />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <label className="field">
        <span>Brief</span>
        <textarea className="control" value={brief} onChange={(event) => setBrief(event.target.value)} placeholder="Producto, audiencia y qué quieres decir." />
      </label>
      <div className="flex flex-wrap gap-2">
        {KINDS.map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void generateContent({ data: { workspaceId: ws.current.id, kind, brief } })
                .then(async (res) => {
                  setBad(!res.ok);
                  setMessage(res.ok ? "Listo." : res.error);
                  if (res.ok) {
                    setOutput(res.data.text);
                    await reload();
                    await ws.refresh();
                  }
                })
                .finally(() => setBusy(false));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {output ? <pre className="card overflow-x-auto p-4 text-sm whitespace-pre-wrap">{output}</pre> : null}
      <h2 className="font-display text-2xl">Historial del espacio</h2>
      {rows.length === 0 ? <Empty>Aún no hay generaciones.</Empty> : null}
      {rows.map((row) => (
        <article key={row.id} className="card p-4">
          <p className="text-sm text-mute">
            {row.kind} · {when(row.created_at)}
          </p>
          <p className="mt-2 text-sm text-mute">{row.prompt}</p>
          <pre className="mt-3 text-sm whitespace-pre-wrap">{row.output}</pre>
        </article>
      ))}
    </div>
  );
}
