import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ensureSession, createWorkspace, type IntegrationStatus, type Plan, type Usage } from "@/lib/social/server";

export type WorkspaceCard = {
  id: string;
  name: string;
  slug: string;
  planId: string;
  planName: string;
  role: string;
};

type SessionData = {
  workspaces: WorkspaceCard[];
  currentId: string;
  plans: Plan[];
  integration: IntegrationStatus;
  isPlatformAdmin: boolean;
  usage: Usage;
  unread: number;
};

type Ctx = SessionData & {
  current: WorkspaceCard;
  refresh: () => Promise<void>;
  selectWorkspace: (id: string) => Promise<void>;
  addWorkspace: (name: string) => Promise<string | null>;
};

const WorkspaceCtx = createContext<Ctx | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SessionData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(workspaceId?: string | null) {
    const res = await ensureSession({ data: { workspaceId: workspaceId ?? null } });
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }
    localStorage.setItem("sbai-workspace", res.data.currentId);
    setData(res.data);
    setError("");
    setLoading(false);
  }

  useEffect(() => {
    const stored = localStorage.getItem("sbai-workspace");
    void load(stored).catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "No se pudo abrir el espacio.");
      setLoading(false);
    });
  }, []);

  const value = useMemo<Ctx | null>(() => {
    if (!data) return null;
    const current = data.workspaces.find((item) => item.id === data.currentId) ?? data.workspaces[0];
    if (!current) return null;
    return {
      ...data,
      current,
      refresh: () => load(data.currentId),
      selectWorkspace: (id: string) => load(id),
      addWorkspace: async (name: string) => {
        const res = await createWorkspace({ data: { name } });
        if (!res.ok) {
          setError(res.error);
          return null;
        }
        await load(res.data.id);
        return res.data.id;
      },
    };
  }, [data]);

  if (loading) {
    return <div className="grid min-h-screen place-items-center px-6 text-mute">Preparando tu espacio…</div>;
  }
  if (!value) {
    return (
      <div className="grid min-h-screen place-items-center px-6 text-center">
        <div className="max-w-md">
          <p className="font-display text-3xl">No se pudo abrir el espacio</p>
          <p className="mt-3 text-sm text-mute">{error || "Vuelve a intentar en un momento."}</p>
        </div>
      </div>
    );
  }
  return (
    <WorkspaceCtx.Provider value={value}>
      {error ? <p className="bg-panel px-4 py-2 text-sm text-danger">{error}</p> : null}
      {children}
    </WorkspaceCtx.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceCtx);
  if (!ctx) throw new Error("El espacio no está listo.");
  return ctx;
}
