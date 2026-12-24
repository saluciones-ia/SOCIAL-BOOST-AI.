import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { requestPlan } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { Notice, PageTitle, money } from "@/components/ui";

export const Route = createFileRoute("/app/planes")({ component: Planes });

function Planes() {
  const ws = useWorkspace();
  const [message, setMessage] = useState("");
  const [bad, setBad] = useState(false);
  const active = ws.plans.filter((plan) => plan.active);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title="Suscripción"
        lede={`Este espacio está en ${ws.current.planName}. Solicitar otro plan no cobra ni lo cambia: queda una solicitud para administración.`}
      />
      {message ? <Notice tone={bad ? "bad" : "ok"}>{message}</Notice> : null}
      <div className="grid gap-4 lg:grid-cols-3">
        {active.map((plan) => (
          <article key={plan.id} className="card flex flex-col p-5">
            <h2 className="font-display text-3xl">{plan.name}</h2>
            <p className="mt-2 font-display text-4xl tabular-nums text-amber">{money(plan.priceMxn)}</p>
            <p className="mt-2 text-sm text-mute">{plan.description}</p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <button
              type="button"
              className="btn btn-primary mt-5"
              disabled={plan.id === ws.current.planId}
              onClick={() =>
                void requestPlan({ data: { workspaceId: ws.current.id, planId: plan.id } }).then((res) => {
                  setBad(!res.ok);
                  setMessage(res.ok ? res.data.notice : res.error);
                })
              }
            >
              {plan.id === ws.current.planId ? "Plan actual" : "Solicitar"}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
