import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Bell,
  CalendarDays,
  ChartColumn,
  Inbox,
  LayoutDashboard,
  Link2,
  Menu,
  MessageSquare,
  ScrollText,
  Settings,
  Shield,
  Sparkles,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { UserButton } from "@/lib/auth/gates";
import { useWorkspace } from "@/lib/social/context";
import { AppearanceMenu } from "@/components/appearance";
import { BrandLockup } from "@/components/brand";

const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/app", label: "Panel", icon: LayoutDashboard },
  { to: "/app/cuentas", label: "Cuentas", icon: Link2 },
  { to: "/app/calendario", label: "Calendario", icon: CalendarDays },
  { to: "/app/comentarios", label: "Comentarios", icon: Inbox },
  { to: "/app/mensajes", label: "Mensajes", icon: MessageSquare },
  { to: "/app/estudio", label: "Estudio IA", icon: Sparkles },
  { to: "/app/analisis", label: "Análisis", icon: ChartColumn },
  { to: "/app/leads", label: "Prospectos", icon: Users },
  { to: "/app/equipo", label: "Equipo", icon: Users },
  { to: "/app/planes", label: "Planes", icon: Wallet },
  { to: "/app/notificaciones", label: "Avisos", icon: Bell },
  { to: "/app/actividad", label: "Actividad", icon: ScrollText },
  { to: "/app/admin", label: "Administración", icon: Shield },
  { to: "/app/ajustes", label: "Ajustes", icon: Settings },
];

function NavList({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => {
        const active = item.to === "/app" ? path === "/app" || path === "/app/" : path.startsWith(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${active ? "bg-accent/12 text-accent" : "text-mute hover:bg-panel-2 hover:text-paper"}`}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const ws = useWorkspace();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="hidden border-r border-line bg-ink-2/95 lg:flex lg:flex-col lg:px-4 lg:py-5">
        <BrandLockup to="/app" />
        <div className="mt-6 flex-1 overflow-y-auto">
          <NavList path={path} />
        </div>
        <p className="mt-4 text-xs leading-relaxed text-mute">Sin seguidores falsos. Sin follow masivo.</p>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line bg-ink/90 px-3 py-3 backdrop-blur sm:gap-3 sm:px-4">
          <button type="button" className="btn btn-ghost min-h-11 px-3 lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menú">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <label className="sr-only" htmlFor="workspace">
              Espacio
            </label>
            <select
              id="workspace"
              className="control max-w-xs"
              value={ws.current.id}
              onChange={(event) => void ws.selectWorkspace(event.target.value)}
            >
              {ws.workspaces.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.planName}
                </option>
              ))}
            </select>
          </div>
          <AppearanceMenu />
          <Link to="/app/notificaciones" className="btn btn-ghost min-h-11 px-3 tabular-nums" aria-label="Avisos">
            <Bell className="size-4" />
            {ws.unread}
          </Link>
          <UserButton />
        </header>
        {creating ? (
          <form
            className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3"
            onSubmit={(event) => {
              event.preventDefault();
              void ws.addWorkspace(name).then(() => {
                setName("");
                setCreating(false);
              });
            }}
          >
            <input
              className="control max-w-sm"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nombre del cliente"
              aria-label="Nombre del espacio"
            />
            <button className="btn btn-primary" type="submit">
              Crear espacio
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setCreating(false)}>
              Cerrar
            </button>
          </form>
        ) : (
          <div className="flex justify-end border-b border-line px-4 py-2">
            <button type="button" className="min-h-11 text-sm text-accent" onClick={() => setCreating(true)}>
              Nuevo espacio de cliente
            </button>
          </div>
        )}
        <main className="px-4 py-6 sm:px-6">{children}</main>
      </div>
      {open ? (
        <div className="fixed inset-0 z-30 lg:hidden">
          <button type="button" className="absolute inset-0 bg-ink/80" aria-label="Cerrar menú" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-line bg-ink-2 px-4 py-5">
            <div className="mb-4 flex items-center justify-between">
              <BrandLockup to="/app" />
              <button type="button" className="btn btn-ghost min-h-11 px-3" onClick={() => setOpen(false)} aria-label="Cerrar">
                <X className="size-5" />
              </button>
            </div>
            <NavList path={path} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
