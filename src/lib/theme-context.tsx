import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import {
  preferenceForUser,
  readDevicePreference,
  resolveTheme,
  writePreference,
  type ResolvedTheme,
  type ThemePreference,
  type ThemeStorage,
} from "@/lib/theme";

type ThemeContextValue = {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function browserStorage(): ThemeStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function systemIsDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyResolved(resolved: ResolvedTheme, animate: boolean) {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (animate && !reduce) {
    root.setAttribute("data-theme-anim", "1");
    window.setTimeout(() => root.removeAttribute("data-theme-anim"), 340);
  }
  root.setAttribute("data-theme", resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "dark" ? "#070b14" : "#f4f7fb");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser();
  const booted = useRef(false);
  const [preference, setPreferenceState] = useState<ThemePreference>("dark");
  const [resolved, setResolved] = useState<ResolvedTheme>("dark");

  useEffect(() => {
    const storage = browserStorage();
    const next = storage ? (user?.id ? preferenceForUser(storage, user.id) : readDevicePreference(storage)) : "dark";
    if (storage && user?.id) writePreference(storage, next, user.id);
    const theme = resolveTheme(next, systemIsDark());
    setPreferenceState(next);
    setResolved(theme);
    applyResolved(theme, booted.current);
    booted.current = true;
  }, [user?.id]);

  useEffect(() => {
    if (preference !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const theme = resolveTheme("system", media.matches);
      setResolved(theme);
      applyResolved(theme, true);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      const storage = browserStorage();
      if (storage) writePreference(storage, next, user?.id ?? null);
      const theme = resolveTheme(next, typeof window !== "undefined" ? systemIsDark() : false);
      setPreferenceState(next);
      setResolved(theme);
      if (typeof document !== "undefined") applyResolved(theme, true);
    },
    [user?.id],
  );

  const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme debe usarse dentro de ThemeProvider");
  return value;
}
