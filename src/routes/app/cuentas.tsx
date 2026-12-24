import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { addAccount, attemptConnect, listAccounts, removeAccount } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { ApiStatus, Empty, Notice, PageTitle } from "@/components/ui";

export const Route = createFileRoute("/app/cuentas")({ component: Cuentas });

type Account = { id: string; platform: string; handle: string; display_name: string; status: string };

function Cuentas() {
  const ws = useWorkspace();
  const [rows, setRows] = useState<Account[]>([]);
  const [platform, setPlatform] = useState("instagram");
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  async function reload() {
    const res = await listAccounts({ data: { workspaceId: ws.current.id } });
    if (!res.ok) {
      setBad(true);
      setMessage(res.error);
      return;
    }
    setRows(res.data);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Cuentas"
        lede="Registrar un usuario no lo conecta. El estado se queda en pendiente de OAuth hasta que Meta o TikTok aprueben la app y exista el flujo oficial."
      />
      <ApiStatus status={ws.integration} />
      {message ? <Notice tone={bad ? "bad" : "info"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4 sm:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          void addAccount({ data: { workspaceId: ws.current.id, platform, handle, displayName } }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? "Cuenta registrada como pendiente. No está conectada." : res.error);
            if (res.ok) {
              setHandle("");
              setDisplayName("");
              await reload();
              await ws.refresh();
            }
          });
        }}
      >
        <label className="field">
          <span>Plataforma</span>
          <select className="control" value={platform} onChange={(event) => setPlatform(event.target.value)}>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
          </select>
        </label>
        <label className="field">
          <span>Usuario</span>
          <input className="control" value={handle} onChange={(event) => setHandle(event.target.value)} placeholder="marca" />
        </label>
        <label className="field">
          <span>Nombre</span>
          <input className="control" value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
        </label>
        <div className="flex items-end">
          <button className="btn btn-primary w-full" type="submit">
            Registrar
          </button>
        </div>
      </form>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() =>
            void attemptConnect({ data: { workspaceId: ws.current.id } }).then((res) => {
              setBad(true);
              setMessage(res.ok ? "" : res.error);
            })
          }
        >
          Intentar OAuth oficial
        </button>
      </div>
      {rows.length === 0 ? (
        <Empty>No hay cuentas en este espacio.</Empty>
      ) : (
        <ul className="grid gap-3">
          {rows.map((row) => (
            <li key={row.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">
                  {row.display_name} · @{row.handle}
                </p>
                <p className="text-sm text-mute">
                  {row.platform} · {row.status === "pending_oauth" ? "Pendiente de OAuth" : row.status}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  void removeAccount({ data: { workspaceId: ws.current.id, id: row.id } }).then(() => reload())
                }
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
