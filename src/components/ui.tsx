"use client";
import type { ReactNode } from "react";

export const money = (n: number, currency = "CHF") =>
  new Intl.NumberFormat("it-CH", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("it-CH", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));

export const duration = (min: number) => (min ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}` : "–");

export function Section({ title, subtitle, children, action }: { title: string; subtitle?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className="btn-ghost h-10 w-10 !p-0 text-xl" aria-label={`Meno ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="w-8 text-center text-lg font-semibold tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className="btn-ghost h-10 w-10 !p-0 text-xl" aria-label={`Più ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: ReactNode }) {
  const cls = {
    info: "bg-sky-50 text-sky-900 ring-sky-200",
    warn: "bg-amber-50 text-amber-900 ring-amber-200",
    error: "bg-rose-50 text-rose-900 ring-rose-200",
    ok: "bg-emerald-50 text-emerald-900 ring-emerald-200",
  }[tone];
  return <div className={`rounded-xl px-3 py-2.5 text-sm ring-1 ${cls}`}>{children}</div>;
}

/** Numero da input: vuoto -> 0, mai NaN. */
export const num = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};
