import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { assignPlan, claimPlatformAdmin, listAllWorkspaces, updatePlanDefinition, type Limits } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Notice, PageTitle, money } from "@/components/ui";

export const Route = createFileRoute("/app/admin")({ component: Admin });

type Draft = {
  planId: string;
  priceMxn: string;
  description: string;
  active: boolean;
  featuresText: string;
  limits: Limits;
};

type Space = { id: string; name: string; plan_id: string; plan_name: string };

function Admin() {
  const ws = useWorkspace();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [assign, setAssign] = useState({ workspaceId: ws.current.id, planId: ws.current.planId });
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);

  useEffect(() => {
    setDrafts(
      ws.plans.map((plan) => ({
        planId: plan.id,
        priceMxn: String(plan.priceMxn),
        description: plan.description,
        active: plan.active,
        featuresText: plan.features.join("\n"),
        limits: plan.limits,
      })),
    );
  }, [ws.plans]);

  useEffect(() => {
    if (!ws.isPlatformAdmin) return;
    void listAllWorkspaces().then((res) => {
      if (res.ok) setSpaces(res.data);
    });
  }, [ws.isPlatformAdmin]);

  if (!ws.isPlatformAdmin) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <PageTitle
          title="Administración"
          lede="El primer usuario de una instalación vacía puede reclamar la administración de plataforma. Después nadie más puede hacerlo desde aquí."
        />
        {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
        <button
          type="button"
          className="btn btn-primary self-start"
          onClick={() =>
            void claimPlatformAdmin().then(async (res) => {
              setBad(!res.ok);
              setMessage(res.ok ? "Quedaste como administrador de plataforma." : res.error);
              if (res.ok) await ws.refresh();
            })
          }
        >
          Reclamar administración
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle title="Administración" lede="Los precios y topes de los tres planes se editan aquí. Asignar un plan no registra un pago." />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      {drafts.map((draft, index) => (
        <form
          key={draft.planId}
          className="card grid gap-3 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void updatePlanDefinition({
              data: { ...draft, priceMxn: Number(draft.priceMxn) },
            }).then(async (res) => {
              setBad(!res.ok);
              setMessage(res.ok ? `Plan ${draft.planId} actualizado.` : res.error);
              if (res.ok) await ws.refresh();
            });
          }}
        >
          <h2 className="font-display text-2xl capitalize">
            {draft.planId} · {money(Number(draft.priceMxn) || 0)}
          </h2>
          <label className="field">
            <span>Precio MXN</span>
            <input className="control" value={draft.priceMxn} onChange={(event) => update(index, { priceMxn: event.target.value })} />
          </label>
          <label className="field">
            <span>Descripción</span>
            <input className="control" value={draft.description} onChange={(event) => update(index, { description: event.target.value })} />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["workspaces", "Espacios"],
                ["social_accounts", "Cuentas"],
                ["scheduled_posts_month", "Piezas / mes"],
                ["ai_generations_month", "IA / mes"],
                ["members", "Miembros"],
                ["leads", "Prospectos"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="field">
                <span>{label}</span>
                <input
                  className="control"
                  value={draft.limits[key]}
                  onChange={(event) =>
                    update(index, { limits: { ...draft.limits, [key]: Number(event.target.value) } })
                  }
                />
              </label>
            ))}
          </div>
          <label className="field">
            <span>Funciones, una por línea</span>
            <textarea className="control" value={draft.featuresText} onChange={(event) => update(index, { featuresText: event.target.value })} />
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.active} onChange={(event) => update(index, { active: event.target.checked })} />
            Visible en la lista de planes
          </label>
          <button className="btn btn-primary" type="submit">
            Guardar {draft.planId}
          </button>
        </form>
      ))}
      <form
        className="card grid gap-3 p-4 sm:grid-cols-[1fr_12rem_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void assignPlan({ data: assign }).then(async (res) => {
            setBad(!res.ok);
            setMessage(res.ok ? res.data.notice : res.error);
            if (res.ok) await ws.refresh();
          });
        }}
      >
        <label className="field">
          <span>Espacio</span>
          <select className="control" value={assign.workspaceId} onChange={(event) => setAssign({ ...assign, workspaceId: event.target.value })}>
            {spaces.map((space) => (
              <option key={space.id} value={space.id}>
                {space.name} · {space.plan_name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Plan</span>
          <select className="control" value={assign.planId} onChange={(event) => setAssign({ ...assign, planId: event.target.value })}>
            <option value="inicial">Inicial</option>
            <option value="pro">Pro</option>
            <option value="agencia">Agencia</option>
          </select>
        </label>
        <div className="flex items-end">
          <button className="btn btn-ghost w-full" type="submit">
            Asignar sin cobro
          </button>
        </div>
      </form>
    </div>
  );

  function update(index: number, patch: Partial<Draft>) {
    setDrafts((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)));
  }
}
