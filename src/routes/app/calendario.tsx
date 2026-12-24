import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { attemptPublish, cancelPost, listAccounts, listPosts, savePost } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, Notice, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/calendario")({ component: Calendario });

type Post = {
  id: string;
  title: string;
  caption: string;
  hashtags: string;
  script: string;
  platform: string;
  status: string;
  scheduled_at: string | null;
  failure_reason: string | null;
  social_account_id: string | null;
};
type Account = { id: string; platform: string; handle: string };

const STATUS: Record<string, string> = {
  draft: "Borrador",
  scheduled: "Programada",
  blocked: "Bloqueada",
  cancelled: "Cancelada",
};

function dayKey(date: Date) {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function Calendario() {
  const ws = useWorkspace();
  const [posts, setPosts] = useState<Post[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => dayKey(new Date()));
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);
  const [form, setForm] = useState({
    title: "",
    caption: "",
    hashtags: "",
    script: "",
    platform: "instagram",
    scheduledAt: "",
    socialAccountId: "",
  });

  async function reload() {
    const [postRes, accountRes] = await Promise.all([
      listPosts({ data: { workspaceId: ws.current.id } }),
      listAccounts({ data: { workspaceId: ws.current.id } }),
    ]);
    if (!postRes.ok) throw new Error(postRes.error);
    if (!accountRes.ok) throw new Error(accountRes.error);
    setPosts(postRes.data);
    setAccounts(accountRes.data);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => {
      setBad(true);
      setMessage(reason instanceof Error ? reason.message : "Error");
    });
  }, [ws.current.id]);

  const cells = useMemo(() => {
    const start = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const lead = (start.getDay() + 6) % 7;
    const days = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const list: (Date | null)[] = Array.from({ length: lead }, () => null);
    for (let day = 1; day <= days; day += 1) list.push(new Date(cursor.getFullYear(), cursor.getMonth(), day));
    return list;
  }, [cursor]);

  const byDay = useMemo(() => {
    const map = new Map<string, Post[]>();
    for (const post of posts) {
      const raw = post.scheduled_at ?? "";
      const date = raw ? new Date(raw) : null;
      const key = date && !Number.isNaN(date.getTime()) ? dayKey(date) : "sin-fecha";
      map.set(key, [...(map.get(key) ?? []), post]);
    }
    return map;
  }, [posts]);

  const monthLabel = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" }).format(cursor);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Calendario"
        lede="La fecha vive en tu espacio. Intentar publicar llama a la integración oficial y, si falta aprobación, deja la pieza bloqueada. No pasa a publicada."
      />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          void savePost({
            data: {
              workspaceId: ws.current.id,
              ...form,
              socialAccountId: form.socialAccountId || null,
              scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
            },
          }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? "Pieza guardada en el calendario." : res.error);
            if (res.ok) {
              setForm({ title: "", caption: "", hashtags: "", script: "", platform: "instagram", scheduledAt: "", socialAccountId: "" });
              await reload();
              await ws.refresh();
            }
          });
        }}
      >
        <label className="field">
          <span>Título</span>
          <input className="control" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
        </label>
        <label className="field">
          <span>Cuándo</span>
          <input className="control" type="datetime-local" value={form.scheduledAt} onChange={(event) => setForm({ ...form, scheduledAt: event.target.value })} />
        </label>
        <label className="field md:col-span-2">
          <span>Caption</span>
          <textarea className="control" value={form.caption} onChange={(event) => setForm({ ...form, caption: event.target.value })} />
        </label>
        <label className="field">
          <span>Hashtags</span>
          <input className="control" value={form.hashtags} onChange={(event) => setForm({ ...form, hashtags: event.target.value })} />
        </label>
        <label className="field">
          <span>Plataforma</span>
          <select className="control" value={form.platform} onChange={(event) => setForm({ ...form, platform: event.target.value })}>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="both">Ambas</option>
          </select>
        </label>
        <label className="field md:col-span-2">
          <span>Cuenta</span>
          <select className="control" value={form.socialAccountId} onChange={(event) => setForm({ ...form, socialAccountId: event.target.value })}>
            <option value="">Sin cuenta</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.platform} · @{account.handle}
              </option>
            ))}
          </select>
        </label>
        <label className="field md:col-span-2">
          <span>Guion</span>
          <textarea className="control" value={form.script} onChange={(event) => setForm({ ...form, script: event.target.value })} />
        </label>
        <button className="btn btn-primary md:col-span-2" type="submit">
          Guardar pieza
        </button>
      </form>
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="btn btn-ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>
          Mes anterior
        </button>
        <h2 className="font-display text-2xl capitalize">{monthLabel}</h2>
        <button type="button" className="btn btn-ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>
          Mes siguiente
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-mute">
        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((label) => (
          <div key={label}>{label}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, index) => {
          if (!date) return <div key={`empty-${index}`} />;
          const key = dayKey(date);
          const count = byDay.get(key)?.length ?? 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected(key)}
              className={`min-h-14 rounded-xl border px-1 py-2 text-sm ${selected === key ? "border-amber bg-panel-2" : "border-line bg-panel"}`}
            >
              <span className="tabular-nums">{date.getDate()}</span>
              {count > 0 ? <span className="mt-1 block text-xs text-amber">{count}</span> : null}
            </button>
          );
        })}
      </div>
      <section className="grid gap-3">
        <h2 className="font-display text-2xl">Día {selected}</h2>
        {(byDay.get(selected) ?? []).length === 0 ? <Empty>No hay piezas este día.</Empty> : null}
        {(byDay.get(selected) ?? []).map((post) => (
          <article key={post.id} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{post.title}</h3>
                <p className="text-sm text-mute">
                  {post.platform} · {STATUS[post.status] ?? post.status} · {when(post.scheduled_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() =>
                    void attemptPublish({ data: { workspaceId: ws.current.id, id: post.id } }).then(async (res) => {
                      setBad(true);
                      setMessage(res.ok ? "" : res.error);
                      await reload();
                    })
                  }
                >
                  Intentar publicar
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => void cancelPost({ data: { workspaceId: ws.current.id, id: post.id } }).then(() => reload())}
                >
                  Cancelar
                </button>
              </div>
            </div>
            {post.caption ? <p className="mt-3 text-sm">{post.caption}</p> : null}
            {post.failure_reason ? <p className="mt-2 text-sm text-danger">{post.failure_reason}</p> : null}
          </article>
        ))}
      </section>
    </div>
  );
}
