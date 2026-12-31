"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { inrShort } from "@/lib/format";

/* Small, dependency-free charts. Lines draw themselves, bars grow, numbers count up; all of it is skipped
   when the reader asks for reduced motion. Every chart has a text alternative (aria-label or a table). */

const prefersReduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Counts from 0 (or the previous value) to `value` once when it first appears. */
export function useCountUp(value: number, ms = 900) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (prefersReduced()) {
      from.current = value;
      return void Promise.resolve().then(() => setShown(value));
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(a + (value - a) * eased);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

export type Point = { label: string; value: number; live?: boolean };

/** Area line chart with a hover/tap readout. Width follows its container. */
export function TrendChart({ points, height = 180, label }: { points: Point[]; height?: number; label: string }) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const geo = useMemo(() => {
    if (points.length < 2) return null;
    const pad = { t: 14, r: 8, b: 26, l: 8 };
    const vals = points.map((p) => p.value);
    const min = Math.min(...vals) * 0.96;
    const max = Math.max(...vals) * 1.02;
    const x = (i: number) => pad.l + (i * (w - pad.l - pad.r)) / (points.length - 1);
    const y = (v: number) => pad.t + (1 - (v - min) / (max - min || 1)) * (height - pad.t - pad.b);
    const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
    const area = `${d} L${x(points.length - 1).toFixed(1)},${height - pad.b} L${x(0).toFixed(1)},${height - pad.b} Z`;
    return { x, y, d, area, pad };
  }, [points, w, height]);
  if (!geo) return null;
  const h = hover ?? points.length - 1;
  const p = points[h];
  const step = Math.max(1, Math.ceil(points.length / Math.max(3, Math.floor(w / 70))));
  return (
    <div ref={box} className="relative select-none">
      <div className="pointer-events-none absolute left-0 top-0 rounded-md bg-white/95 px-2 py-1 text-xs shadow-pop">
        <span className="text-ink-3">{p.label}</span> <span className="num font-semibold text-ink">{inrShort(p.value)}</span>
      </div>
      <svg
        role="img"
        aria-label={label}
        width={w}
        height={height}
        viewBox={`0 0 ${w} ${height}`}
        className="block touch-none"
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const i = Math.round(((e.clientX - r.left - geo.pad.l) / (w - geo.pad.l - geo.pad.r)) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect x="0" y="0" width={w} height={height} />
          </clipPath>
          <linearGradient id={`${id}-line`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#4f46e5" />
            <stop offset="0.55" stopColor="#7c3aed" />
            <stop offset="1" stopColor="#a21caf" />
          </linearGradient>
          <linearGradient id={`${id}-area`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#7c3aed" stopOpacity="0.22" />
            <stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={geo.area} fill={`url(#${id}-area)`} className="rise" />
        <path d={geo.d} fill="none" stroke={`url(#${id}-line)`} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="draw" />
        {points.map((pt, i) =>
          i % step === 0 || i === points.length - 1 ? (
            <text key={i} x={geo.x(i)} y={height - 6} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"} fontSize={11} fill="var(--color-ink-3)">
              {pt.label}
            </text>
          ) : null
        )}
        <line x1={geo.x(h)} x2={geo.x(h)} y1={geo.pad.t} y2={height - geo.pad.b} stroke="var(--color-rule-strong)" strokeDasharray="3 3" />
        <circle cx={geo.x(h)} cy={geo.y(p.value)} r={4.5} fill={p.live ? "#a21caf" : "#fff"} stroke={p.live ? "#fff" : "#7c3aed"} strokeWidth={2.5} />
      </svg>
    </div>
  );
}

/** A single stacked bar (100%) with labelled segments below it. */
export function StackBar({ parts, height = 14 }: { parts: { key: string; label: string; value: number; share: number; color: string }[]; height?: number }) {
  return (
    <div>
      <div className="flex w-full overflow-hidden rounded-[4px] border border-ink" style={{ height }} role="img" aria-label={parts.map((p) => `${p.label} ${(p.share * 100).toFixed(0)}%`).join(", ")}>
        {parts.map((p, i) => (
          <span key={p.key} className="grow-x h-full" style={{ width: `${p.share * 100}%`, background: p.color, ["--d" as string]: `${i * 0.06}s`, borderRight: i < parts.length - 1 ? "1.5px solid var(--color-card)" : undefined }} />
        ))}
      </div>
    </div>
  );
}

/** Horizontal bar rows: label, bar, value. Good for sectors, accounts, AMCs. */
export function BarRows({ rows, color = "var(--color-ink)", format = inrShort, max }: { rows: { label: string; value: number; share?: number; note?: string }[]; color?: string; format?: (n: number) => string; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
          <span className="truncate text-sm text-ink">{r.label}</span>
          <span className="num text-sm font-medium text-ink">
            {format(r.value)}
            {r.share !== undefined && <span className="ml-1.5 text-ink-3">{(r.share * 100).toFixed(r.share < 0.1 ? 1 : 0)}%</span>}
          </span>
          <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-sunk">
            <span className="grow-x block h-full rounded-full" style={{ width: `${Math.max(2, (r.value / top) * 100)}%`, background: color, ["--d" as string]: `${Math.min(i, 10) * 0.04}s` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}
