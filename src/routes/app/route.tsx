import { createFileRoute, Outlet } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { WorkspaceProvider } from "@/lib/social/context";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/app")({ component: AppLayout });

function AppLayout() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) return <div className="grid min-h-screen place-items-center text-mute">Cargando sesión…</div>;
  if (!user) return <RedirectToSignIn />;
  return (
    <WorkspaceProvider>
      <Shell>
        <Outlet />
      </Shell>
    </WorkspaceProvider>
  );
}
