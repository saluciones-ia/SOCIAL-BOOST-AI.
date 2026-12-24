import { useMemo } from "react";
import { useTheme } from "@/lib/theme-context";

export type ChartColors = {
  muted: string;
  accent: string;
  cyan: string;
  paper: string;
  tooltipBg: string;
  tooltipBorder: string;
  cursor: string;
};

const DARK: ChartColors = {
  muted: "#93a4c3",
  accent: "#8b6cff",
  cyan: "#67e8f9",
  paper: "#e7eefb",
  tooltipBg: "#0e1728",
  tooltipBorder: "#2a3a56",
  cursor: "#1a2742",
};

const LIGHT: ChartColors = {
  muted: "#5c6b84",
  accent: "#1d4ed8",
  cyan: "#0e7490",
  paper: "#0f172a",
  tooltipBg: "#ffffff",
  tooltipBorder: "#d5dfec",
  cursor: "#e7eef8",
};

export function useChartColors(): ChartColors {
  const { resolved } = useTheme();
  return useMemo(() => {
    const fallback = resolved === "light" ? LIGHT : DARK;
    if (typeof document === "undefined") return fallback;
    const styles = getComputedStyle(document.documentElement);
    const pick = (name: string, backup: string) => styles.getPropertyValue(name).trim() || backup;
    return {
      muted: pick("--color-mute", fallback.muted),
      accent: pick("--color-accent", fallback.accent),
      cyan: pick("--color-cyan", fallback.cyan),
      paper: pick("--color-paper", fallback.paper),
      tooltipBg: pick("--color-tooltip", fallback.tooltipBg),
      tooltipBorder: pick("--color-line", fallback.tooltipBorder),
      cursor: pick("--color-panel-2", fallback.cursor),
    };
  }, [resolved]);
}

export function chartTooltipStyle(colors: ChartColors) {
  return {
    background: colors.tooltipBg,
    border: `1px solid ${colors.tooltipBorder}`,
    borderRadius: 12,
    color: colors.paper,
  };
}
