import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { addComment, listComments, saveReply, suggestReply } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, Notice, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/comentarios")({ component: Comentarios });

type Comment = {
  id: string;
  author_handle: string;
  body: string;
  status: string;
  suggested_reply: string | null;
  reply_text: string | null;
  source: string;
  created_at: string;
};

function Comentarios() {
  const ws = useWorkspace();
  const [rows, setRows] = useState<Comment[]>([]);
  const [author, setAuthor] = useState("");
  const [body, setBody] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  async function reload() {
    const res = await listComments({ data: { workspaceId: ws.current.id } });
    if (!res.ok) throw new Error(res.error);
    setRows(res.data as Comment[]);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Comentarios"
        lede="La bandeja no se sincroniza sola: la API de comentarios aún no está aprobada. Lo que captures aquí es real. Guardar una respuesta no la publica en la red."
      />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4"
        onSubmit={(event) => {
          event.preventDefault();
          void addComment({ data: { workspaceId: ws.current.id, author, body } }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? "Comentario registrado a mano." : res.error);
            if (res.ok) {
              setAuthor("");
              setBody("");
              await reload();
            }
          });
        }}
      >
        <label className="field">
          <span>Autor</span>
          <input className="control" value={author} onChange={(event) => setAuthor(event.target.value)} />
        </label>
        <label className="field">
          <span>Comentario</span>
          <textarea className="control" value={body} onChange={(event) => setBody(event.target.value)} />
        </label>
        <button className="btn btn-primary" type="submit">
          Registrar comentario
        </button>
      </form>
      {rows.length === 0 ? <Empty>No hay comentarios en este espacio.</Empty> : null}
      {rows.map((row) => (
        <article key={row.id} className="card p-4">
          <p className="text-sm text-mute">
            @{row.author_handle} · {row.source} · {row.status} · {when(row.created_at)}
          </p>
          <p className="mt-2">{row.body}</p>
          {row.suggested_reply ? <p className="mt-3 text-sm text-amber-2">Sugerencia: {row.suggested_reply}</p> : null}
          {row.reply_text ? <p className="mt-2 text-sm">Guardada aquí: {row.reply_text}</p> : null}
          <label className="field mt-3">
            <span>Respuesta</span>
            <textarea
              className="control"
              value={drafts[row.id] ?? row.reply_text ?? row.suggested_reply ?? ""}
              onChange={(event) => setDrafts({ ...drafts, [row.id]: event.target.value })}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                void suggestReply({ data: { workspaceId: ws.current.id, id: row.id } }).then(async (res) => {
                  setBad(!res.ok);
                  setMessage(res.ok ? "Sugerencia lista. No fue enviada." : res.error);
                  if (res.ok) {
                    setDrafts({ ...drafts, [row.id]: res.data.text });
                    await reload();
                    await ws.refresh();
                  }
                })
              }
            >
              Sugerir con IA
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                void saveReply({
                  data: { workspaceId: ws.current.id, id: row.id, reply: drafts[row.id] ?? "" },
                }).then(async (res) => {
                  setBad(!res.ok);
                  setMessage(res.ok ? res.data.notice : res.error);
                  if (res.ok) await reload();
                })
              }
            >
              Guardar respuesta
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
