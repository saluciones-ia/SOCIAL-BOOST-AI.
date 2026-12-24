import type { ReactNode } from "react";
import type { IntegrationStatus } from "@/lib/social/server";

export function PageTitle({ title, lede }: { title: string; lede: string }) {
  return (
    <header className="max-w-3xl">
      <h1 className="font-display text-3xl text-paper sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-mute">{lede}</p>
    </header>
  );
}

export function Notice({ tone, children }: { tone: "ok" | "bad" | "info"; children: ReactNode }) {
  const color = tone === "bad" ? "text-danger" : tone === "ok" ? "text-amber-2" : "text-paper";
  return <p className={`text-sm ${color}`}>{children}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-card border border-dashed border-line px-4 py-8 text-center text-sm text-mute">{children}</p>;
}

export function ApiStatus({ status }: { status: IntegrationStatus }) {
  return (
    <section className="card p-4 sm:p-5">
      <p className="text-sm font-semibold text-paper">APIs oficiales: aún no operan</p>
      <p className="mt-2 text-sm text-mute">{status.note}</p>
      <ul className="mt-3 space-y-1 text-sm text-paper">
        {status.missing.map((item) => (
          <li key={item}>· {item}</li>
        ))}
      </ul>
    </section>
  );
}

export function when(iso: string | null | undefined) {
  if (!iso) return "Sin fecha";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function money(value: number) {
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(value);
}
