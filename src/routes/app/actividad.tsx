import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { listActivity } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/actividad")({ component: Actividad });

type Row = { id: string; action: string; entity: string; detail: string; created_at: string };

function Actividad() {
  const ws = useWorkspace();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void listActivity({ data: { workspaceId: ws.current.id } }).then((res) => {
      if (!res.ok) setError(res.error);
      else setRows(res.data as Row[]);
    });
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle title="Actividad" lede="Bitácora del espacio: altas, bloqueos de publicación y cambios. No registra contraseñas ni tokens." />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {rows.length === 0 ? <Empty>Todavía no hay movimientos.</Empty> : null}
      <ul className="card divide-y divide-line">
        {rows.map((row) => (
          <li key={row.id} className="px-4 py-3 text-sm">
            <p className="font-semibold">
              {row.action} · {row.entity}
            </p>
            <p className="text-mute">
              {when(row.created_at)} {row.detail ? `· ${row.detail}` : ""}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
