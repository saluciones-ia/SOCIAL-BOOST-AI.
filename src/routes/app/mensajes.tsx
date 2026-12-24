import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { addMessage, listMessages } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { ApiStatus, Empty, Notice, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/mensajes")({ component: Mensajes });

type Message = {
  id: string;
  platform: string;
  counterpart: string;
  body: string;
  direction: string;
  source: string;
  created_at: string;
};

function Mensajes() {
  const ws = useWorkspace();
  const [rows, setRows] = useState<Message[]>([]);
  const [form, setForm] = useState({ platform: "instagram", direction: "in", counterpart: "", body: "" });
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  async function reload() {
    const res = await listMessages({ data: { workspaceId: ws.current.id } });
    if (!res.ok) throw new Error(res.error);
    setRows(res.data as Message[]);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Mensajes"
        lede="Instagram Messaging y la bandeja de TikTok exigen permisos avanzados que esta app todavía no tiene. Puedes dejar un seguimiento comercial manual. No es una sincronización."
      />
      <ApiStatus status={ws.integration} />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void addMessage({ data: { workspaceId: ws.current.id, ...form } }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? "Seguimiento guardado como registro manual." : res.error);
            if (res.ok) {
              setForm({ ...form, counterpart: "", body: "" });
              await reload();
            }
          });
        }}
      >
        <label className="field">
          <span>Plataforma</span>
          <select className="control" value={form.platform} onChange={(event) => setForm({ ...form, platform: event.target.value })}>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
          </select>
        </label>
        <label className="field">
          <span>Dirección</span>
          <select className="control" value={form.direction} onChange={(event) => setForm({ ...form, direction: event.target.value })}>
            <option value="in">Entrante</option>
            <option value="out">Saliente</option>
          </select>
        </label>
        <label className="field sm:col-span-2">
          <span>Contacto</span>
          <input className="control" value={form.counterpart} onChange={(event) => setForm({ ...form, counterpart: event.target.value })} />
        </label>
        <label className="field sm:col-span-2">
          <span>Nota</span>
          <textarea className="control" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} />
        </label>
        <button className="btn btn-primary sm:col-span-2" type="submit">
          Guardar seguimiento
        </button>
      </form>
      {rows.length === 0 ? <Empty>No hay seguimientos manuales.</Empty> : null}
      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="card p-4">
            <p className="text-sm text-mute">
              {row.platform} · {row.direction === "in" ? "entrante" : "saliente"} · {row.source} · {when(row.created_at)}
            </p>
            <p className="mt-1 font-semibold">{row.counterpart}</p>
            <p className="mt-2 text-sm">{row.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
