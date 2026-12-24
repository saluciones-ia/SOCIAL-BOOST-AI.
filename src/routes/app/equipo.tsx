import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { inviteMember, listTeam, removeInvite } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Empty, Notice, PageTitle, when } from "@/components/ui";

export const Route = createFileRoute("/app/equipo")({ component: Equipo });

type Member = { user_id: string; role: string; email: string | null };
type Invite = { id: string; email: string; role: string; created_at: string };

function Equipo() {
  const ws = useWorkspace();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  async function reload() {
    const res = await listTeam({ data: { workspaceId: ws.current.id } });
    if (!res.ok) throw new Error(res.error);
    const data = res.data as { members: Member[]; invites: Invite[] };
    setMembers(data.members);
    setInvites(data.invites);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setMessage(reason instanceof Error ? reason.message : "Error"));
  }, [ws.current.id]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Equipo"
        lede={`Miembros ${ws.usage.members}/${ws.usage.limits.members}. La invitación no manda correo: cuando esa persona entre con el mismo email, el espacio la reconoce.`}
      />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <form
        className="card grid gap-3 p-4 sm:grid-cols-[1fr_10rem_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void inviteMember({ data: { workspaceId: ws.current.id, email, role } }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? res.data.notice : res.error);
            if (res.ok) {
              setEmail("");
              await reload();
              await ws.refresh();
            }
          });
        }}
      >
        <label className="field">
          <span>Correo</span>
          <input className="control" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          <span>Rol</span>
          <select className="control" value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Lectura</option>
          </select>
        </label>
        <div className="flex items-end">
          <button className="btn btn-primary w-full" type="submit">
            Invitar
          </button>
        </div>
      </form>
      <section className="card overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead className="text-xs tracking-wide text-mute uppercase">
            <tr>
              <th className="px-4 py-3 font-semibold">Persona</th>
              <th className="px-4 py-3 font-semibold">Rol</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.user_id} className="border-t border-line">
                <td className="px-4 py-3">{member.email ?? member.user_id}</td>
                <td className="px-4 py-3">{member.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <h2 className="font-display text-2xl">Invitaciones pendientes</h2>
      {invites.length === 0 ? <Empty>No hay invitaciones abiertas.</Empty> : null}
      {invites.map((invite) => (
        <article key={invite.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm">
            {invite.email} · {invite.role} · {when(invite.created_at)}
          </p>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => void removeInvite({ data: { workspaceId: ws.current.id, id: invite.id } }).then(() => reload())}
          >
            Retirar
          </button>
        </article>
      ))}
    </div>
  );
}
