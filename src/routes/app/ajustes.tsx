import { createFileRoute, Link } from "@tanstack/react-router";
import { AppearanceChoices } from "@/components/appearance";
import { PageTitle } from "@/components/ui";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useWorkspace } from "@/lib/social/context";
import { useTheme } from "@/lib/theme-context";

export const Route = createFileRoute("/app/ajustes")({ component: Ajustes });

function Ajustes() {
  const user = useCurrentUser();
  const ws = useWorkspace();
  const { preference, resolved } = useTheme();
  const mode = resolved === "dark" ? "oscuro" : "claro";
  const choice = preference === "system" ? "automático" : preference === "dark" ? "oscuro" : "claro";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageTitle
        title="Ajustes"
        lede="La apariencia se guarda en este navegador. Si hay sesión, también queda asociada a tu usuario: recargar o cerrar sesión no la borra."
      />
      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl">Apariencia</h2>
        <AppearanceChoices />
        <p className="text-sm text-mute">
          Elección: {choice}. En pantalla ahora: modo {mode}. El mismo control está en la barra superior.
        </p>
      </section>
      <section className="card p-5">
        <h2 className="font-display text-2xl">Cuenta y espacio</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="label">Nombre</dt>
            <dd className="mt-1 text-paper">{user?.displayName ?? "Sin nombre"}</dd>
          </div>
          <div>
            <dt className="label">Correo</dt>
            <dd className="mt-1 text-paper">{user?.primaryEmail ?? "Sin correo"}</dd>
          </div>
          <div>
            <dt className="label">Espacio activo</dt>
            <dd className="mt-1 text-paper">{ws.current.name}</dd>
          </div>
          <div>
            <dt className="label">Rol y plan</dt>
            <dd className="mt-1 text-paper">
              {ws.current.role} · {ws.current.planName}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-mute">Para salir de la sesión usa Salir, en la barra. No pedimos contraseñas de Instagram ni de TikTok.</p>
      </section>
      <section className="card p-5">
        <h2 className="font-display text-2xl">Sigue pendiente</h2>
        <ul className="mt-3 space-y-2 text-sm text-mute">
          <li>No hay registro con contraseña propia. La cuenta nace al entrar con Google o X.</li>
          <li>Publicar, sincronizar comentarios y leer insights oficiales sigue bloqueado.</li>
          <li>Pedir un plan no cobra. La pasarela no está conectada.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/app/planes" className="btn btn-ghost">
            Ver planes
          </Link>
          <Link to="/app/cuentas" className="btn btn-ghost">
            Ver cuentas
          </Link>
        </div>
      </section>
    </div>
  );
}
