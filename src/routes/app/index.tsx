import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getDashboard } from "@/lib/social/server";
import { useWorkspace } from "@/lib/social/context";
import { ApiStatus, Empty, PageTitle, when } from "@/components/ui";
import { chartTooltipStyle, useChartColors } from "@/components/chart-theme";

export const Route = createFileRoute("/app/")({ component: Dashboard });

type Dash = {
  series: { day: string; total: number }[];
  upcoming: { id: string; title: string; platform: string; scheduledAt: string | null }[];
  openComments: number;
  pipeline: { stage: string; total: number }[];
};

function Dashboard() {
  const ws = useWorkspace();
  const colors = useChartColors();
  const [data, setData] = useState<Dash | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    void getDashboard({ data: { workspaceId: ws.current.id } })
      .then((res) => {
        if (!live) return;
        if (!res.ok) setError(res.error);
        else setData(res.data);
      })
      .catch((reason: unknown) => {
        if (live) setError(reason instanceof Error ? reason.message : "No se pudo cargar el panel.");
      });
    return () => {
      live = false;
    };
  }, [ws.current.id, ws.usage.postsThisMonth]);

  const usage = [
    ["Cuentas", `${ws.usage.accounts}/${ws.usage.limits.social_accounts}`],
    ["Piezas del mes", `${ws.usage.postsThisMonth}/${ws.usage.limits.scheduled_posts_month}`],
    ["IA del mes", `${ws.usage.aiThisMonth}/${ws.usage.limits.ai_generations_month}`],
    ["Prospectos", `${ws.usage.leads}/${ws.usage.limits.leads}`],
  ];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <PageTitle
        title={ws.current.name}
        lede={`${ws.current.planName} · tu rol es ${ws.current.role}. Las cifras de abajo salen de este espacio, no de una API simulada.`}
      />
      <ApiStatus status={ws.integration} />
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {usage.map(([label, value]) => (
          <article key={label} className="card p-4">
            <p className="text-xs font-semibold tracking-wide text-mute uppercase">{label}</p>
            <p className="stat-value mt-3 text-paper">{value}</p>
          </article>
        ))}
      </section>
      <section className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <article className="card p-4">
          <h2 className="font-display text-2xl">Piezas creadas, 14 días</h2>
          {data && data.series.length > 0 ? (
            <div className="mt-4 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.series}>
                  <XAxis dataKey="day" stroke={colors.muted} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke={colors.muted} fontSize={12} tickLine={false} axisLine={false} width={28} />
                  <Tooltip cursor={{ fill: colors.cursor }} contentStyle={chartTooltipStyle(colors)} />
                  <Bar dataKey="total" fill={colors.accent} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-4">
              <Empty>Todavía no hay piezas en este espacio.</Empty>
            </div>
          )}
        </article>
        <article className="card p-4">
          <h2 className="font-display text-2xl">Programadas</h2>
          <ul className="mt-4 space-y-3">
            {data?.upcoming.length ? (
              data.upcoming.map((post) => (
                <li key={post.id} className="border-b border-line pb-3 text-sm">
                  <p className="font-semibold">{post.title}</p>
                  <p className="text-mute">
                    {post.platform} · {when(post.scheduledAt)}
                  </p>
                </li>
              ))
            ) : (
              <li className="text-sm text-mute">No hay piezas con fecha.</li>
            )}
          </ul>
          <Link to="/app/calendario" className="mt-4 inline-flex min-h-11 items-center text-sm text-accent">
            Ir al calendario
          </Link>
          <p className="mt-4 text-sm text-mute">Comentarios abiertos: {data?.openComments ?? 0}</p>
          <p className="text-sm text-mute">
            Prospectos: {data?.pipeline.map((item) => `${item.stage} ${item.total}`).join(" · ") || "sin registros"}
          </p>
        </article>
      </section>
    </div>
  );
}
