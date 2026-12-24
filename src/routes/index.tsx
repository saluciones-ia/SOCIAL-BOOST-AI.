import { createFileRoute, Link } from "@tanstack/react-router";
import { AppearanceMenu } from "@/components/appearance";
import { BrandLockup } from "@/components/brand";
import { listPublicPlans, type Plan } from "@/lib/social/server";
import { money } from "@/components/ui";

export const Route = createFileRoute("/")({
  loader: () => listPublicPlans(),
  component: Home,
});

const MODULES = [
  ["Panel", "Piezas, prospectos y límites reales del espacio. Sin cifras inventadas."],
  ["Cuentas", "Registro de Instagram y TikTok en espera de OAuth oficial."],
  ["Calendario", "Borradores y programación local. Publicar no se finge."],
  ["Comentarios", "Bandeja manual y respuestas sugeridas por IA, sin enviarlas solas."],
  ["Estudio", "Ángulos, hashtags y guiones, con tope mensual del plan."],
  ["Clientes", "Espacios aislados, equipo e invitaciones por correo de acceso."],
];

function Home() {
  const plans = Route.useLoaderData() as Plan[];
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5">
        <BrandLockup />
        <div className="flex items-center gap-2">
          <AppearanceMenu />
          <Link to="/login" className="btn btn-primary">
            Entrar
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 pb-16">
        <section className="grid items-end gap-8 border-b border-line py-10 lg:grid-cols-[1.4fr_0.8fr]">
          <div>
            <p className="text-xs font-semibold tracking-widest text-violet uppercase">Crecimiento orgánico</p>
            <h1 className="mt-4 max-w-3xl font-display text-5xl leading-tight tracking-tight text-paper sm:text-6xl">
              El alcance no se compra en bots.
            </h1>
            <p className="mt-5 max-w-xl text-base text-mute">
              Un espacio para negocios y agencias que programan, responden y miden Instagram y TikTok con permisos
              oficiales. Cada cliente queda aislado. Nada de seguidores falsos.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/login" className="btn btn-primary">
                Abrir el panel
              </Link>
              <a href="#planes" className="btn btn-ghost">
                Ver planes
              </a>
            </div>
          </div>
          <aside className="card p-5">
            <p className="text-xs font-semibold tracking-widest text-cyan uppercase">Lo que no hacemos</p>
            <ul className="mt-4 space-y-3 text-sm">
              <li>Seguidores, likes o vistas comprados.</li>
              <li>Follow y unfollow masivo.</li>
              <li>Scraping de datos privados.</li>
              <li>Marcar como conectada una cuenta sin OAuth.</li>
            </ul>
          </aside>
        </section>
        <section className="grid gap-4 py-12 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(([title, copy]) => (
            <article key={title} className="card p-5">
              <h2 className="font-display text-2xl">{title}</h2>
              <p className="mt-2 text-sm text-mute">{copy}</p>
            </article>
          ))}
        </section>
        <section id="planes" className="py-4">
          <h2 className="font-display text-4xl">Planes en pesos</h2>
          <p className="mt-2 max-w-2xl text-sm text-mute">
            Los límites salen de la base y un administrador puede cambiarlos. Pedir un plan no cobra ni lo activa: la
            pasarela todavía no está conectada.
          </p>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.id} className="card flex flex-col p-5">
                <h3 className="font-display text-3xl">{plan.name}</h3>
                <p className="mt-2 font-display text-4xl tabular-nums text-accent">{money(plan.priceMxn)}</p>
                <p className="text-xs text-mute">al mes, sin cobro automático</p>
                <p className="mt-3 text-sm text-mute">{plan.description}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm">
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
