"use client";

import { useEffect, useMemo, useState } from "react";
import type { MixSlice } from "@/lib/api";
import { inr, inrShort, pct, share as shareOf, signedInr } from "@/lib/format";
import { Ticker } from "../ui/Ticker";
import { SectionHead } from "./States";
import type { Full } from "./kit";

/* Where your money is: a donut of asset classes (Indian equity, US & global, silver, gold, crypto…) with each class's
   share of everything. Pick a class, on the ring or in the list, to open its subcategories with what you put in
   and what it is worth now. Figures roll in like a ticker board; today's moves scroll past on a tape. */

// Written out in full: Tailwind only keeps the theme colours it can find spelled out in the source.
const CLASS_COLOR: Record<string, string> = {
  equity_in: "var(--color-k-equity_in)",
  global: "var(--color-k-global)",
  silver: "var(--color-k-silver)",
  gold: "var(--color-k-gold)",
  crypto: "var(--color-k-crypto)",
  debt: "var(--color-k-debt)",
  hybrid: "var(--color-k-hybrid)",
  other: "var(--color-k-other)",
};
const color = (key: string) => CLASS_COLOR[key.split(":")[0]] ?? "var(--color-a-other)";
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** 0 → 1 once, eased, so the ring sweeps round when it first appears. */
function useSweep(ms = 1100) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (reduced()) {
      const id = requestAnimationFrame(() => setK(1));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const x = Math.min(1, (t - start) / ms);
      setK(1 - Math.pow(1 - x, 4));
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ms]);
  return k;
}

/** "<0.1%" rather than "0.0%" for a sliver that is really there. */
const share = (x: number) => (x > 0 && x < 0.001 ? "<0.1%" : shareOf(x));
/** "for 31 of 55" when only some holdings came with a purchase cost. */
const partOf = (s: MixSlice) => (s.invested != null && s.cost_known < s.count ? `for ${s.cost_known} of ${s.count}` : null);

const dayPct = (s: MixSlice) => (s.value - s.day_change > 0 ? s.day_change / (s.value - s.day_change) : 0);
const gainPct = (s: MixSlice) => (s.invested ? (s.gain ?? 0) / s.invested : null);

/** Fallback for a portfolio served before the API learned classes: one level, no invested amounts. */
function fromAllocation(d: Full): MixSlice[] {
  const map: Record<string, string> = { equity: "equity_in", stocks: "equity_in", us: "global", international: "global", bonds: "debt", nps: "other" };
  const out = new Map<string, MixSlice>();
  for (const a of d.allocation) {
    if (a.value <= 0) continue;
    const key = map[a.key] ?? a.key;
    const s = out.get(key) ?? { key, label: a.label, value: 0, share: 0, invested: null, invested_value: null, gain: null, count: 0, cost_known: 0, day_change: 0 };
    s.value += a.value;
    s.share += a.share;
    out.set(key, s);
  }
  return [...out.values()];
}

export function Allocation({ d }: { d: Full }) {
  const classes = useMemo(() => (d.breakdown?.length ? d.breakdown : fromAllocation(d)).filter((c) => c.value > 0), [d]);
  const [open, setOpen] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  if (!classes.length) return null;
  const picked = classes.find((c) => c.key === open) ?? null;
  const focus = classes.find((c) => c.key === hover) ?? picked;
  const toggle = (key: string) => setOpen((k) => (k === key ? null : key));

  return (
    <section aria-labelledby="alloc-h" className="@container">
      <SectionHead id="alloc-h" title="Where your money is" sub="Share of everything you hold, by kind of asset. Pick one to see inside it." />
      <Tape classes={classes} />
      <div className="mt-5 grid items-start gap-x-8 gap-y-6 @2xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <Donut classes={classes} total={d.total} focus={focus} picked={picked} onPick={toggle} onHover={setHover} />
        <ul className="border-t border-rule">
          {classes.map((c, i) => (
            <ClassRow key={c.key} c={c} i={i} open={open === c.key} dim={!!picked && open !== c.key} onToggle={() => toggle(c.key)} onHover={setHover} />
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ---------------- the ring ---------------- */

const R = 100,
  RO = 96,
  RI = 62;

function arc(a0: number, a1: number, ro: number, ri: number) {
  const p = (r: number, a: number) => `${(R + r * Math.sin(a)).toFixed(2)} ${(R - r * Math.cos(a)).toFixed(2)}`;
  const big = a1 - a0 > Math.PI ? 1 : 0;
  return `M ${p(ro, a0)} A ${ro} ${ro} 0 ${big} 1 ${p(ro, a1)} L ${p(ri, a1)} A ${ri} ${ri} 0 ${big} 0 ${p(ri, a0)} Z`;
}

function Donut({ classes, total, focus, picked, onPick, onHover }: { classes: MixSlice[]; total: number; focus: MixSlice | null; picked: MixSlice | null; onPick: (k: string) => void; onHover: (k: string | null) => void }) {
  const k = useSweep();
  const sum = classes.reduce((a, c) => a + c.value, 0) || 1;
  // every class keeps a sliver you can see and tap, even at 0.1%; the list carries the exact shares
  const weights = classes.map((c) => Math.max(c.value / sum, 0.015));
  const wsum = weights.reduce((a, w) => a + w, 0);
  const edges = weights.reduce<number[]>((acc, w) => [...acc, acc[acc.length - 1] + (w / wsum) * Math.PI * 2], [0]);
  const slices = classes.map((c, i) => ({ c, a0: edges[i], a1: edges[i + 1] }));
  const label = classes.map((c) => `${c.label} ${share(c.share)}`).join(", ");

  return (
    <figure className="mx-auto w-full max-w-[13rem] @2xl:max-w-[15rem]">
      <div className="relative aspect-square">
        <svg viewBox="0 0 200 200" className="h-full w-full overflow-visible" role="img" aria-label={`Asset mix: ${label}`}>
          {slices.map(({ c, a0, a1 }) => {
            const s0 = a0 * k,
              s1 = Math.max(s0 + 0.0001, a1 * k - 0.0001);
            const mid = (a0 + a1) / 2;
            const on = focus?.key === c.key;
            const pop = on ? 6 : 0;
            const subs = picked?.key === c.key && c.subs && c.subs.length > 1 ? c.subs : null;
            return (
              <g
                key={c.key}
                className="mix-slice"
                style={{ transform: `translate(${(Math.sin(mid) * pop).toFixed(2)}px, ${(-Math.cos(mid) * pop).toFixed(2)}px)`, opacity: focus && !on ? 0.35 : 1 }}
                onClick={() => onPick(c.key)}
                onMouseEnter={() => onHover(c.key)}
                onMouseLeave={() => onHover(null)}
              >
                <path d={arc(s0, s1, RO, RI)} fill={color(c.key)} stroke="var(--color-card)" strokeWidth={2} strokeLinejoin="round" />
                {subs && <SubRing subs={subs} a0={a0} a1={a1} />}
                {a1 - a0 > 0.42 && (
                  <text
                    x={R + ((RO + RI) / 2) * Math.sin(mid)}
                    y={R - ((RO + RI) / 2) * Math.cos(mid)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="num pointer-events-none fill-ink text-[11px] font-semibold transition-opacity duration-500"
                    style={{ opacity: k > 0.98 ? 1 : 0, paintOrder: "stroke", stroke: "var(--color-card)", strokeWidth: 3, strokeLinejoin: "round" }}
                  >
                    {share(c.share)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
          <span className="truncate text-[11px] font-medium uppercase tracking-wide text-ink-3">{focus ? focus.label : "Total"}</span>
          <Ticker key={focus?.key ?? "total"} text={inrShort(focus ? focus.value : total)} value={focus ? focus.value : total} className="mt-0.5 text-lg font-semibold text-ink" />
          {focus && <span className="num text-xs font-semibold text-ink-2">{share(focus.share)} of all</span>}
        </div>
      </div>
    </figure>
  );
}

/** Inside the picked slice, a thin inner band splits it by subcategory (darker to lighter, biggest first). */
function SubRing({ subs, a0, a1 }: { subs: MixSlice[]; a0: number; a1: number }) {
  const sum = subs.reduce((a, s) => a + s.value, 0) || 1;
  const edges = subs.reduce<number[]>((acc, s) => [...acc, acc[acc.length - 1] + (s.value / sum) * (a1 - a0)], [a0]);
  return (
    <g className="rise">
      {subs.map((s, i) => {
        const b0 = edges[i];
        return <path key={s.key} d={arc(b0, Math.max(b0 + 0.0001, edges[i + 1]), RI - 3, RI - 12)} fill={color(s.key)} fillOpacity={1 - (i / subs.length) * 0.7} stroke="var(--color-card)" strokeWidth={1.5} />;
      })}
    </g>
  );
}

/* ---------------- the list ---------------- */

function ClassRow({ c, i, open, dim, onToggle, onHover }: { c: MixSlice; i: number; open: boolean; dim: boolean; onToggle: () => void; onHover: (k: string | null) => void }) {
  const g = gainPct(c);
  return (
    <li className="rise border-b border-rule transition-opacity duration-300" style={{ ["--d" as string]: `${0.1 + i * 0.06}s`, opacity: dim ? 0.55 : 1 }}>
      <button
        type="button"
        onClick={onToggle}
        onMouseEnter={() => onHover(c.key)}
        onMouseLeave={() => onHover(null)}
        aria-expanded={open}
        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-3 text-left hover:bg-sunk/60 focus-visible:bg-sunk/60"
      >
        <span className="h-3 w-3 rounded-[3px]" style={{ background: color(c.key) }} aria-hidden />
        <span className="min-w-0">
          <span className="flex items-baseline gap-2">
            <span className="truncate font-medium text-ink">{c.label}</span>
            <Today s={c} />
          </span>
          <span className="mt-1 block h-1 overflow-hidden rounded-full bg-sunk" aria-hidden>
            <span className="grow-x block h-full rounded-full" style={{ width: `${Math.max(1.5, c.share * 100)}%`, background: color(c.key), ["--d" as string]: `${0.25 + i * 0.06}s` }} />
          </span>
          <span className="mt-1 block text-xs leading-snug text-ink-3">
            {c.invested ? (
              <>
                Invested {inr(c.invested)}
                {partOf(c) && <span className="ml-1">({partOf(c)})</span>}
                {g != null && (
                  <span className={`ml-1.5 font-semibold ${(c.gain ?? 0) >= 0 ? "text-gain" : "text-loss"}`}>
                    {(c.gain ?? 0) >= 0 ? "▲" : "▼"} {pct(g)}
                  </span>
                )}
              </>
            ) : (
              "Invested amount not in your statements"
            )}
          </span>
        </span>
        <span className="text-right">
          <Ticker text={inr(c.value)} value={c.value} className="block text-sm font-semibold text-ink" />
          <span className="num block text-xs font-semibold text-ink-2">{share(c.share)}</span>
        </span>
      </button>
      {open && <Inside c={c} />}
    </li>
  );
}

/** Today's move for a class, with a beating dot in the colour of the move. */
function Today({ s }: { s: MixSlice }) {
  if (!s.day_change) return null;
  const up = s.day_change > 0;
  return (
    <span className={`num inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold ${up ? "text-gain" : "text-loss"}`} title="Today">
      <span className="pulse-dot" aria-hidden />
      {pct(dayPct(s), 2)}
    </span>
  );
}

function Inside({ c }: { c: MixSlice }) {
  const subs = c.subs ?? [];
  const partial = c.invested != null && c.cost_known < c.count;
  return (
    <div className="rise pb-4 pl-6" style={{ ["--d" as string]: "0s" }}>
      <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-rule bg-rule text-sm">
        <Fig label="Now" value={c.value} />
        <Fig label="Invested" value={c.invested} />
        <Fig label="Gain" value={c.gain} signed note={gainPct(c)} />
      </dl>
      {partial && (
        <p className="mt-2 text-xs text-ink-3">
          Your statements give a purchase cost for {c.cost_known} of {c.count} holdings. Invested and gain cover only {c.cost_known === 1 ? "that one" : `those ${c.cost_known}`}, which are worth {inr(c.invested_value)} now.
        </p>
      )}
      {subs.length > 0 && (
        <table className="mt-3 w-full text-sm">
          <caption className="sr-only">Inside {c.label}</caption>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-ink-3">
              <th className="pb-1.5 font-medium">Inside {c.label}</th>
              <th className="pb-1.5 text-right font-medium">Invested</th>
              <th className="pb-1.5 text-right font-medium">Now</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((s, i) => (
              <tr key={s.key} className="rise border-t border-rule align-top" style={{ ["--d" as string]: `${0.05 + i * 0.05}s` }}>
                <td className="py-2 pr-2">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color(s.key), opacity: 1 - (i / subs.length) * 0.7 }} aria-hidden />
                    <span className="truncate text-ink">{s.label}</span>
                  </span>
                  <span className="num ml-4 text-xs text-ink-3">
                    {share(s.share_in_class ?? 0)} of {c.label} · {share(s.share)} of all
                  </span>
                </td>
                <td className="num py-2 text-right text-ink-2">
                  {s.invested ? inr(s.invested) : "—"}
                  {partOf(s) && <span className="block text-[11px] text-ink-3">{partOf(s)}</span>}
                  {s.gain != null && <span className={`block text-xs font-semibold ${s.gain >= 0 ? "text-gain" : "text-loss"}`}>{signedInr(s.gain)}</span>}
                </td>
                <td className="py-2 text-right">
                  <Ticker text={inr(s.value)} value={s.value} className="font-semibold text-ink" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Fig({ label, value, signed, note }: { label: string; value: number | null; signed?: boolean; note?: number | null }) {
  const t = value == null ? "—" : signed ? signedInr(value) : inr(value);
  const tone = !signed || value == null ? "text-ink" : value >= 0 ? "text-gain" : "text-loss";
  return (
    <div className="min-w-0 bg-card px-3 py-2.5">
      <dt className="text-[11px] uppercase tracking-wide text-ink-3">{label}</dt>
      <dd className={`mt-0.5 font-semibold ${tone}`}>
        <span className="block truncate">{value == null ? "—" : <Ticker text={t} value={value} />}</span>
        {note != null && <span className="num block text-xs">{pct(note)}</span>}
      </dd>
    </div>
  );
}

/* ---------------- the tape ---------------- */

/** Today's move per class, scrolling past like a market ticker. Hidden when nothing moved. */
function Tape({ classes }: { classes: MixSlice[] }) {
  const moved = classes.filter((c) => c.day_change);
  if (!moved.length) return null;
  const items = moved.map((c) => (
    <span key={c.key} className="inline-flex items-center gap-2 pr-8">
      <span className="h-2 w-2 rounded-full" style={{ background: color(c.key) }} aria-hidden />
      <span className="text-ink-2">{c.label}</span>
      <span className={`num font-semibold ${c.day_change > 0 ? "text-gain" : "text-loss"}`}>
        {c.day_change > 0 ? "▲" : "▼"} {pct(dayPct(c), 2)} · {signedInr(c.day_change)}
      </span>
    </span>
  ));
  return (
    <div className="tape mt-3 overflow-hidden rounded-md border border-rule bg-card py-1.5 text-xs" aria-label="Today, by kind of asset">
      <div className="tape-track flex w-max">
        <div className="flex shrink-0">{items}</div>
        <div className="flex shrink-0" aria-hidden>
          {items}
        </div>
      </div>
    </div>
  );
}
