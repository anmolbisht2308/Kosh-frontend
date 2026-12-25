"use client";

import { useState, type ReactNode } from "react";
import type { Exposure } from "@/lib/api";
import { inr, inrShort, share, tidyName } from "@/lib/format";
import { BarRows, StackBar, useCountUp } from "../ui/Charts";
import type { Full } from "../overview/kit";

/* The Exposure page's sections. Company size runs dark → light (large → small) in the equity blue, so the
   order reads without the legend and survives colour-blindness; labels and percentages always sit beside it. */

type Cap = "large" | "mid" | "small" | "other";
const CAP_COLOR: Record<Cap, string> = { large: "#1d3f73", mid: "var(--color-a-equity)", small: "#8eaedb", other: "var(--color-a-other)" };
const CAP_NOTE: Record<Cap, string> = {
  large: "India's 100 biggest listed companies",
  mid: "The next 150, ranked 101 to 250",
  small: "Everything from 251 down",
  other: "Not on AMFI's list yet",
};
const CAP_SHORT: Record<Exclude<Cap, "other">, string> = { large: "Large cap", mid: "Mid cap", small: "Small cap" };
const GEO_COLOR = { india: "var(--color-a-equity)", international: "var(--color-a-international)" } as const;

const delay = (s: number) => ({ ["--d" as string]: `${s}s` });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const tidyCategory = (s: string) => s.replace(/\s*\/\s*/g, " / ").replace(/\s+/g, " ").trim();

/** A share that counts up on mount, e.g. "42%". */
function CountShare({ value }: { value: number }) {
  const v = useCountUp(value, 900);
  return <>{share(Math.max(0, v))}</>;
}

function Head({ id, eyebrow, title, sub }: { id: string; eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-1.5 font-display text-xl font-bold leading-snug text-ink sm:text-2xl">
        {title}
      </h2>
      {sub && <p className="mt-1 text-sm text-ink-3">{sub}</p>}
    </div>
  );
}

/* ───────── market cap ───────── */

export function MarketCap({ x }: { x: Exposure }) {
  const parts = x.market_cap.filter((p) => p.value > 0).map((p) => ({ ...p, color: CAP_COLOR[p.key] ?? CAP_COLOR.other }));
  const total = parts.reduce((t, p) => t + p.value, 0);
  if (!parts.length)
    return (
      <section className="min-w-0" aria-labelledby="cap-h">
        <Head id="cap-h" eyebrow="Market cap" title="By company size" />
        <p className="mt-3 text-sm text-ink-2">None of your equity is in Indian companies, so there&apos;s no size split to show.</p>
      </section>
    );
  return (
    <section className="min-w-0" aria-labelledby="cap-h">
      <Head id="cap-h" eyebrow="Market cap" title="By company size" sub={`Your Indian equity, ${inrShort(total)}. Stocks placed exactly, funds estimated.`} />
      <div className="mt-5">
        <StackBar parts={parts} height={18} />
      </div>
      <ul className="mt-4 border-t border-rule">
        {parts.map((p, i) => (
          <li key={p.key} className="rise grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-rule py-3" style={delay(0.05 + i * 0.05)}>
            <span className="h-3 w-3 rounded-[2px] border border-ink/30" style={{ background: p.color }} aria-hidden />
            <span className="min-w-0">
              <span className="block font-medium text-ink">{p.label}</span>
              <span className="block text-xs text-ink-3">{CAP_NOTE[p.key] ?? ""}</span>
            </span>
            <span className="text-right">
              <span className="num block font-display text-lg font-bold leading-tight text-ink">
                <CountShare value={p.share} />
              </span>
              <span className="num block text-xs text-ink-2">{inr(p.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────── geography ───────── */

export function Geography({ x }: { x: Exposure }) {
  const parts = x.geography.filter((g) => g.value > 0).map((g) => ({ ...g, color: GEO_COLOR[g.key] ?? "var(--color-a-other)" }));
  const intl = x.geography.find((g) => g.key === "international");
  if (!parts.length) return null;
  return (
    <section className="min-w-0" aria-labelledby="geo-h">
      <Head id="geo-h" eyebrow="Geography" title="India and abroad" sub={`All your equity, ${inrShort(x.equity_value)}`} />
      <dl className="mt-5 grid grid-cols-2 gap-x-6">
        {x.geography.map((g, i) => (
          <div key={g.key} className="rise min-w-0" style={delay(0.06 + i * 0.06)}>
            <dt className="flex items-center gap-2 text-sm text-ink-2">
              <span className="h-3 w-3 shrink-0 rounded-[2px] border border-ink/30" style={{ background: GEO_COLOR[g.key] }} aria-hidden />
              {g.label}
            </dt>
            <dd className="num mt-1 font-display text-[1.75rem] font-bold leading-tight text-ink sm:text-[2rem]">
              <CountShare value={g.share} />
            </dd>
            <dd className="num text-sm text-ink-3">{inr(g.value)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4">
        <StackBar parts={parts} height={14} />
      </div>
      {intl && intl.value > 0 ? (
        intl.parts && intl.parts.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm text-ink-2">
            {intl.parts.map((p) => (
              <li key={p.key} className="flex justify-between gap-4">
                <span>
                  {p.key === "us_stocks" ? `${plural(p.count, "US stock")} you hold` : `${plural(p.count, "fund")} that invest abroad`}
                </span>
                <span className="num text-ink">{inr(p.value)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink-2">Your international part comes from funds that invest in companies listed abroad.</p>
        )
      ) : (
        <p className="mt-3 text-sm text-ink-2">All of your equity is in companies listed in India.</p>
      )}
    </section>
  );
}

/* ───────── direct stocks: concentration, sectors, companies ───────── */

export function DirectStocks({ x, d }: { x: Exposure; d: Full }) {
  const stocksTotal = d.stocks.value > 0 ? d.stocks.value : x.sectors.reduce((t, s) => t + s.value, 0);
  // concentration and sectors here are about Indian shares; US shares count under international
  const direct = x.companies.filter((c) => c.direct > 0 && !c.abroad).sort((a, b) => b.direct - a.direct);
  if (!(stocksTotal > 0) || (!x.sectors.length && !direct.length))
    return (
      <section aria-labelledby="direct-h" className="border-t border-rule pt-8">
        <Head id="direct-h" eyebrow="Exact" title="Stocks you hold directly" />
        <p className="mt-3 max-w-xl text-sm text-ink-2">You don&apos;t hold any stocks directly, so there are no exact sectors or companies to show. Your funds are covered by their categories below.</p>
      </section>
    );

  const named = x.sectors.filter((s) => s.name.toLowerCase() !== "other").sort((a, b) => b.value - a.value);
  const other = x.sectors.filter((s) => s.name.toLowerCase() === "other").reduce((t, s) => t + s.value, 0);
  const top = named.slice(0, 10);
  const rest = named.slice(10).reduce((t, s) => t + s.value, 0) + other;
  const sectorRows = [...top.map((s) => ({ label: s.name, value: s.value, share: s.value / stocksTotal })), ...(rest > 0 ? [{ label: "Other", value: rest, share: rest / stocksTotal }] : [])];

  const n = Math.min(5, direct.length);
  const topShare = direct.slice(0, n).reduce((t, c) => t + c.direct, 0) / stocksTotal;
  const largest = named[0];
  const count = d.stocks.count || direct.length;

  return (
    <section aria-labelledby="direct-h" className="space-y-8">
      <Head id="direct-h" eyebrow="Exact" title="Stocks you hold directly" sub={`${inr(stocksTotal)} across ${plural(count, "Indian stock")}, from your demat statements${x.us_value ? `. Your US stocks (${inrShort(x.us_value)}) are in the biggest exposures and count as international.` : ""}`} />

      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule sm:grid-cols-3">
        {n > 0 && <Fact i={0} label={n === 1 ? "Your biggest stock" : `Top ${n} stocks`} value={<CountShare value={Math.min(1, topShare)} />} note="of your direct stocks" />}
        {named.length > 0 && <Fact i={1} label="Sectors" value={<CountNum value={named.length} />} note={`among ${plural(count, "stock")}`} />}
        {largest && <Fact i={2} label="Largest sector" value={<CountShare value={largest.value / stocksTotal} />} note={largest.name} />}
      </dl>

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        {sectorRows.length > 0 && (
          <div className="min-w-0" role="group" aria-labelledby="sec-h">
            <h3 id="sec-h" className="section-title">
              Sectors
            </h3>
            <p className="mb-4 mt-0.5 text-sm text-ink-3">Share of your direct stocks, by NSE industry</p>
            <BarRows rows={sectorRows} color="var(--color-a-stocks)" />
          </div>
        )}
        <Companies x={x} />
      </div>
    </section>
  );
}

function CountNum({ value }: { value: number }) {
  const v = useCountUp(value, 700);
  return <>{Math.round(v)}</>;
}

function Fact({ label, value, note, i }: { label: string; value: ReactNode; note: string; i: number }) {
  return (
    <div className="rise flex items-baseline justify-between gap-4 bg-card px-4 py-3.5 sm:block sm:p-5" style={delay(0.06 + i * 0.05)}>
      <div className="min-w-0">
        <dt className="eyebrow">{label}</dt>
        <dd className="mt-0.5 truncate text-[0.8125rem] text-ink-3 sm:hidden">{note}</dd>
      </div>
      <dd className="num shrink-0 font-display text-[1.5rem] font-bold leading-tight text-ink sm:mt-2 sm:text-[1.75rem]">{value}</dd>
      <dd className="mt-0.5 hidden truncate text-[0.8125rem] text-ink-3 sm:block">{note}</dd>
    </div>
  );
}

const SHOW = 8;

function Companies({ x }: { x: Exposure }) {
  const [all, setAll] = useState(false);
  const rows = [...x.companies].sort((a, b) => b.value - a.value);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, SHOW);
  const heavy = rows.filter((c) => c.share > 0.1);
  return (
    <div className="min-w-0" role="group" aria-labelledby="co-h">
      <h3 id="co-h" className="section-title">
        Biggest single exposures
      </h3>
      <p className="mt-0.5 text-sm text-ink-3">Each company summed across your accounts, as a share of all your equity</p>

      {heavy.map((c) => (
        <p key={c.name} role="note" className="rise mt-4 flex gap-3 rounded-md border border-haldi/60 bg-haldi-soft px-3.5 py-3 text-sm text-ink">
          <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-haldi-ink font-display text-xs font-bold text-haldi-ink">
            !
          </span>
          <span>
            <b>
              {c.name} is <span className="num">{share(c.share)}</span> of your equity.
            </b>{" "}
            More than one rupee in every ten you have in equity rides on this one company.
          </span>
        </p>
      ))}

      <ol className="mt-4 border-t border-ink/70">
        {shown.map((c, i) => (
          <li key={`${c.isin ?? c.name}-${i}`} className="rise grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-3 border-b border-rule py-3" style={delay(Math.min(i, 10) * 0.035)}>
            <span className="num pt-0.5 font-display text-sm font-bold text-ink-3" aria-hidden>
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium text-ink [overflow-wrap:anywhere]">{c.name}</span>
                {c.cap && (
                  <span className="stamp gap-1 border-rule-strong text-ink-2">
                    <span aria-hidden className="h-1.5 w-1.5 rounded-full border border-ink/30" style={{ background: CAP_COLOR[c.cap] }} />
                    {CAP_SHORT[c.cap]}
                  </span>
                )}
                {c.abroad && <span className="stamp border-rule-strong text-ink-2">US</span>}
                {c.share > 0.1 && <span className="stamp border-haldi-ink text-haldi-ink">Over 10%</span>}
              </span>
              <span className="mt-0.5 block text-xs text-ink-3">
                {c.abroad ? "Listed in the US" : c.sector || "Sector not classified"}
                {c.via_funds > 0 && (
                  <>
                    {" · "}
                    <span className="num">{inrShort(c.direct)}</span> direct, <span className="num">{inrShort(c.via_funds)}</span> via funds
                  </>
                )}
              </span>
            </span>
            <span className="text-right">
              <span className="num block text-sm font-semibold text-ink">{share(c.share)}</span>
              <span className="num block text-xs text-ink-3">{inr(c.value)}</span>
            </span>
          </li>
        ))}
      </ol>
      {rows.length > SHOW && (
        <button type="button" className="btn-quiet -ml-3 mt-2" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}

/* ───────── funds: categories and overlap ───────── */

/** The ledger's red double margin without its horizontal rules (the rows draw their own). */
const MARGIN = {
  backgroundImage:
    "linear-gradient(to right, transparent 1.75rem, var(--color-margin) 1.75rem, var(--color-margin) calc(1.75rem + 1px), transparent calc(1.75rem + 1px), transparent calc(1.75rem + 4px), var(--color-margin) calc(1.75rem + 4px), var(--color-margin) calc(1.75rem + 5px), transparent calc(1.75rem + 5px))",
};

export function FundCategories({ x }: { x: Exposure }) {
  const cats = [...x.fund_categories].filter((c) => c.value > 0).sort((a, b) => b.value - a.value);
  if (!cats.length) return null;
  const total = cats.reduce((t, c) => t + c.value, 0);
  const funds = cats.reduce((t, c) => t + c.count, 0);
  const groups = [...x.overlap].filter((o) => o.funds.length >= 2).sort((a, b) => b.value - a.value);
  return (
    <section aria-labelledby="funds-h" className="space-y-6">
      <Head id="funds-h" eyebrow="Estimated" title="Your equity funds" sub={`${inr(total)} across ${plural(funds, "fund")}, by SEBI category`} />
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)]">
        <div className="min-w-0 rounded-lg border border-rule bg-card pl-10 pr-4 sm:pl-12 sm:pr-5" style={MARGIN}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-rule py-2 text-xs font-semibold uppercase tracking-[0.1em] text-ink-3" aria-hidden>
            <span>Category</span>
            <span className="text-right">Value</span>
          </div>
          <ul>
            {cats.map((c, i) => (
              <li key={c.name} className="rise grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-rule py-2.5" style={delay(0.04 + i * 0.04)}>
                <span className="min-w-0">
                  <span className="block text-ink [overflow-wrap:anywhere]">{tidyCategory(c.name)}</span>
                  <span className="block text-xs text-ink-3">{plural(c.count, "fund")}</span>
                </span>
                <span className="text-right">
                  <span className="num block text-sm font-semibold text-ink">{inr(c.value)}</span>
                  <span className="num block text-xs text-ink-3">{share(c.value / total)}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between gap-3 py-3 text-sm">
            <span className="font-semibold text-ink">Equity funds</span>
            <span className="num total-rule font-semibold text-ink">{inr(total)}</span>
          </p>
        </div>

        <div className="min-w-0" role="group" aria-labelledby="ov-h">
          <h3 id="ov-h" className="section-title">
            Funds sharing a category
          </h3>
          <p className="mt-1 text-sm text-ink-2">Funds in the same category tend to own the same large companies, so their holdings often overlap.</p>
          {groups.length ? (
            <ul className="mt-4 space-y-3">
              {groups.map((g, i) => (
                <OverlapGroup key={g.category} g={g} i={i} />
              ))}
            </ul>
          ) : (
            <p className="mt-4 border-l-2 border-rule-strong pl-3 text-sm text-ink-2">Each of your equity funds sits in a different category.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function OverlapGroup({ g, i }: { g: Exposure["overlap"][number]; i: number }) {
  // the same fund can appear twice (two folios, or Direct and Regular): show it once with a count
  const counts = new Map<string, number>();
  for (const f of g.funds) counts.set(tidyName(f), (counts.get(tidyName(f)) ?? 0) + 1);
  const distinct = counts.size;
  return (
    <li className="rise border-l-2 border-rule-strong py-0.5 pl-3.5" style={delay(0.05 + i * 0.05)}>
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 font-medium text-ink [overflow-wrap:anywhere]">{tidyCategory(g.category)}</span>
        <span className="num shrink-0 text-sm font-semibold text-ink">{inr(g.value)}</span>
      </p>
      <p className="mt-0.5 text-xs text-ink-3">
        {distinct === 1 ? `${g.funds.length} holdings of the same fund` : distinct < g.funds.length ? `${g.funds.length} holdings, ${distinct} different funds` : `${distinct} funds`}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {[...counts].map(([name, k]) => (
          <li key={name} className="badge max-w-full whitespace-normal text-left">
            <span className="[overflow-wrap:anywhere]">{name}</span>
            {k > 1 && (
              <span className="num text-ink-3">
                <span aria-hidden>×{k}</span>
                <span className="sr-only">, held {k} times</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </li>
  );
}
