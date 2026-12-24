import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listNotifications, markNotificationsRead } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/notificaciones")({ component: Avisos });

type Note = { id: string; title: string; body: string; kind: string; read_at: string | null; created_at: string };

function Avisos() {
  const ws = useWorkspace();
  const [rows, setRows] = useState<Note[]>([]);

  async function reload() {
    const res = await listNotifications({ data: { workspaceId: ws.current.id } });
    if (!res.ok) throw new Error(res.error);
    setRows(res.data as Note[]);
  }

  useEffect(() => {
    void reload();
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle title="Avisos" lede="Solo ves los avisos de tu usuario dentro de este espacio." />
      <button
        type="button"
        className="btn btn-ghost self-start"
        onClick={() =>
          void markNotificationsRead({ data: { workspaceId: ws.current.id } }).then(async () => {
            await reload();
            await ws.refresh();
          })
        }
      >
        Marcar leídos
      </button>
      {rows.length === 0 ? <Empty>No hay avisos.</Empty> : null}
      {rows.map((row) => (
        <article key={row.id} className="card p-4">
          <p className="text-xs text-mute">
            {row.kind} · {when(row.created_at)} · {row.read_at ? "leído" : "nuevo"}
          </p>
          <h2 className="mt-1 font-semibold">{row.title}</h2>
          <p className="mt-2 text-sm text-mute">{row.body}</p>
        </article>
      ))}
    </div>
  );
}
