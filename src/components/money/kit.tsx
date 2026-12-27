"use client";

import type { ReactNode } from "react";
import type { Insight } from "@/lib/money";
import { inrShort } from "@/lib/format";

/* Pieces shared by Spend, SIPs and Insurance. */

export function Tile({ label, value, note, tone, children }: { label: string; value: ReactNode; note?: ReactNode; tone?: "gain" | "loss" | "warn"; children?: ReactNode }) {
  return (
    <div className="min-w-0 bg-card p-4 sm:p-5">
      <p className="eyebrow">{label}</p>
      <p className={`num mt-2 truncate text-2xl font-bold tracking-tight ${tone === "gain" ? "text-gain" : tone === "loss" ? "text-loss" : "text-ink"}`}>{value}</p>
      {note && <p className="mt-1 text-xs leading-snug text-ink-3">{note}</p>}
      {children}
    </div>
  );
}

export function Tiles({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule xs:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

const TONE: Record<Insight["tone"], { dot: string; label: string }> = {
  warn: { dot: "bg-loss", label: "Heads up" },
  good: { dot: "bg-gain", label: "Good" },
  info: { dot: "bg-info", label: "Note" },
};

export function InsightList({ items, title = "Worth knowing" }: { items: Insight[]; title?: string }) {
  if (!items.length) return null;
  return (
    <section aria-label={title}>
      <h2 className="section-title">{title}</h2>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.text} className="flex gap-2.5 rounded-md bg-sunk/60 px-3 py-2.5 text-sm leading-snug text-ink-2">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${TONE[i.tone].dot}`} aria-hidden />
            <span>
              <span className="sr-only">{TONE[i.tone].label}: </span>
              {i.text}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Vertical bars, one or two series side by side, with a readout on hover or focus. */
export function Columns({
  bars,
  height = 140,
  label,
  series = ["Amount"],
  colors = ["var(--color-ink)", "var(--color-a-debt)"],
  format = inrShort,
  every = 1,
}: {
  bars: { key: string; label: string; values: number[]; mark?: boolean }[];
  height?: number;
  label: string;
  series?: string[];
  colors?: string[];
  format?: (n: number) => string;
  every?: number;
}) {
  const top = Math.max(1, ...bars.flatMap((b) => b.values));
  return (
    <div>
      {series.length > 1 && (
        <p className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden>
          {series.map((s, i) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px]" style={{ background: colors[i] }} />
              {s}
            </span>
          ))}
        </p>
      )}
      <div role="img" aria-label={`${label}: ${bars.map((b) => `${b.label} ${b.values.map((v, i) => `${series[i] ?? ""} ${format(v)}`).join(", ")}`).join("; ")}`}>
        <div className="flex items-end gap-[3px] border-b border-rule-strong" style={{ height }}>
          {bars.map((b) => (
            <div
              key={b.key}
              className="group relative flex h-full min-w-0 flex-1 items-end justify-center gap-[2px]"
              title={`${b.label}: ${b.values.map((v, i) => (series.length > 1 ? `${series[i]} ` : "") + format(v)).join(" · ")}`}
            >
              {b.values.map((v, i) => (
                <span
                  key={i}
                  className={`grow-y block w-full max-w-7 rounded-t-[4px] transition-opacity group-hover:opacity-80 ${b.mark ? "outline-2 outline-offset-1 outline-haldi" : ""}`}
                  style={{ height: `${v > 0 ? Math.max(2, (v / top) * 100) : 0}%`, background: colors[i] }}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-1 flex gap-[3px]" aria-hidden>
          {bars.map((b, i) => (
            <span key={b.key} className="min-w-0 flex-1 truncate text-center text-[10px] text-ink-3">
              {i % every === 0 || i === bars.length - 1 ? b.label : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** A progress bar that turns red when the amount passes the limit. */
export function Meter({ used, warn, label }: { used: number; warn?: boolean; label: string }) {
  const over = used > 1;
  return (
    <span className="block h-2 overflow-hidden rounded-full bg-sunk" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used * 100)}>
      <span className={`grow-x block h-full rounded-full ${over ? "bg-loss" : warn ? "bg-haldi" : "bg-gain"}`} style={{ width: `${Math.min(100, Math.max(2, used * 100))}%` }} />
    </span>
  );
}

export function EmptyCard({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-start gap-3 p-5 sm:p-6">
      <h2 className="section-title">{title}</h2>
      <div className="text-sm leading-relaxed text-ink-2">{children}</div>
      {action}
    </div>
  );
}

export function Field({ id, label, hint, children, optional }: { id: string; label: string; hint?: ReactNode; children: ReactNode; optional?: boolean }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="label">
        {label}
        {optional && <span className="font-normal text-ink-3"> (optional)</span>}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export const num = (s: string) => Number(String(s).replace(/[,₹\s]/g, ""));

export function FormError({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="text-sm text-loss">
      {text}
    </p>
  ) : null;
}
