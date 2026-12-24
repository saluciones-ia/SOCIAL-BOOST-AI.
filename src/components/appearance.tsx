import { useEffect, useId, useRef, useState } from "react";
import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "@/lib/theme-context";
import type { ThemePreference } from "@/lib/theme";

export const APPEARANCE_OPTIONS: { id: ThemePreference; label: string; hint: string; icon: LucideIcon }[] = [
  { id: "dark", label: "Oscuro", hint: "Grafito, violeta y cian", icon: Moon },
  { id: "light", label: "Claro", hint: "Blanco, azul y acentos de marca", icon: Sun },
  { id: "system", label: "Automático", hint: "Sigue el tema del dispositivo", icon: Monitor },
];

export function AppearanceChoices() {
  const { preference, setPreference } = useTheme();
  return (
    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Apariencia">
      {APPEARANCE_OPTIONS.map((option) => {
        const selected = preference === option.id;
        const Icon = option.icon;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => setPreference(option.id)}
            className={`card min-h-28 p-4 text-left ${selected ? "border-accent" : ""}`}
          >
            <span className={`swatch swatch-${option.id}`} aria-hidden="true">
              <span />
              <span />
            </span>
            <span className="mt-3 flex items-center gap-2 font-semibold text-paper">
              <Icon className="size-4 text-accent" aria-hidden="true" />
              {option.label}
            </span>
            <span className="mt-1 block text-sm text-mute">{option.hint}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AppearanceMenu() {
  const { preference, resolved, setPreference } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = APPEARANCE_OPTIONS.find((option) => option.id === preference) ?? APPEARANCE_OPTIONS[0];
  const Icon = preference === "system" ? Monitor : resolved === "light" ? Sun : Moon;

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="btn btn-ghost min-h-11 px-3"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Apariencia: ${current.label}`}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon className="size-4" />
      </button>
      {open ? (
        <div id={menuId} role="menu" aria-label="Apariencia" className="card absolute right-0 z-40 mt-2 w-56 p-1.5">
          {APPEARANCE_OPTIONS.map((option) => {
            const OptionIcon = option.icon;
            const selected = preference === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm ${selected ? "bg-panel-2 text-accent" : "text-paper hover:bg-panel-2"}`}
                onClick={() => {
                  setPreference(option.id);
                  setOpen(false);
                }}
              >
                <OptionIcon className="size-4 shrink-0" aria-hidden="true" />
                <span className="font-semibold">{option.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
