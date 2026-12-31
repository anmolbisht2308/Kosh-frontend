"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { downloadFile, type Bond, type Crypto, type Deposit, type Fund, type Nps, type Stock, type UsStock } from "@/lib/api";
import { ADD_FD_EVENT, Deposits } from "./Deposits";
import { dateIN, inr, inrShort, pct, signedInr, tidyName, tone, units } from "@/lib/format";
import { usePortfolio } from "@/lib/usePortfolio";
import { HoldingDetail, PlanStamp, dayPct, fundCategory, isEtf, lotQty, qtyOf, shortAccount, usd, type FeeRow, type Holding } from "../HoldingDetail";
import { useCountUp } from "../ui/Charts";
import { Gullak, Kalam } from "../ui/Illustrations";
import { toast } from "../ui/Toast";

/* The Holdings ledger: every fund, ETF and stock on one ruled page. Filters live in the URL
   (?tab=stocks&sort=today&acct=…&plan=regular&q=…) so a view can be bookmarked or shared. */

type Tab = "all" | "funds" | "etfs" | "stocks" | "us" | "crypto";
type Sort = "value" | "today" | "gain" | "name";
const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "funds", label: "Funds" },
  { id: "etfs", label: "ETFs" },
  { id: "stocks", label: "Stocks" },
  { id: "us", label: "US stocks" },
  { id: "crypto", label: "Crypto" },
];
const SORTS: { id: Sort; label: string; short: string }[] = [
  { id: "value", label: "Value", short: "Value ↓" },
  { id: "today", label: "Today's change", short: "Today ↓" },
  { id: "gain", label: "Gain %", short: "Gain % ↓" },
  { id: "name", label: "Name, A–Z", short: "Name A–Z" },
];
const tabOf = (h: Holding): Exclude<Tab, "all"> => (h.kind === "stock" ? "stocks" : h.kind === "us" ? "us" : h.kind === "crypto" ? "crypto" : isEtf(h) ? "etfs" : "funds");

/** One ledger line: the holding, seen through the current account filter. */
type Row = {
  h: Holding;
  name: string;
  qty: number;
  value: number;
  day: number | null;
  dayPct: number | null;
  cost: number | null;
  gain: number | null;
  gainPct: number | null;
  /** cost is known for only some of the accounts it sits in */
  partial: { known: number; of: number } | null;
  lots: number;
};

function toRow(h: Holding, acct: string | null): Row {
  const lots = acct ? h.lots.filter((l) => l.account === acct) : h.lots;
  const whole = !acct || lots.length === h.lots.length;
  const value = whole ? h.value : lots.reduce((a, l) => a + l.value, 0);
  const qty = whole ? qtyOf(h) : lots.reduce((a, l) => a + lotQty(l), 0);
  const day = h.day_change == null ? null : whole ? h.day_change : h.value ? (h.day_change * value) / h.value : 0;
  const costed = lots.filter((l) => l.cost != null && l.cost > 0);
  let cost: number | null = null;
  let gain: number | null = null;
  if (whole && h.cost != null) {
    cost = h.cost;
    gain = h.gain ?? null;
  } else if (costed.length) {
    cost = costed.reduce((a, l) => a + (l.cost ?? 0), 0);
    gain = costed.reduce((a, l) => a + l.value - (l.cost ?? 0), 0);
  }
  return {
    h,
    name: h.kind === "mf" ? tidyName(h.name) : h.name,
    qty,
    value,
    day,
    dayPct: dayPct(value, day),
    cost,
    gain,
    gainPct: cost && gain != null ? gain / cost : null,
    partial: cost != null && costed.length && costed.length < lots.length ? { known: costed.length, of: lots.length } : null,
    lots: lots.length,
  };
}

const SORTERS: Record<Sort, (a: Row, b: Row) => number> = {
  value: (a, b) => b.value - a.value,
  today: (a, b) => (b.dayPct ?? -Infinity) - (a.dayPct ?? -Infinity) || b.value - a.value,
  gain: (a, b) => (b.gainPct ?? -Infinity) - (a.gainPct ?? -Infinity) || b.value - a.value,
  name: (a, b) => a.name.localeCompare(b.name, "en-IN"),
};

async function exportCsv() {
  try {
    await downloadFile("/api/portfolio/export.csv", "kosh-portfolio.csv");
  } catch (e) {
    toast.error(e);
  }
}

/* ---------- URL state ---------- */

function useQueryState() {
  const sp = useSearchParams();
  const tabRaw = sp.get("tab");
  const sortRaw = sp.get("sort");
  const planRaw = sp.get("plan");
  const tab: Tab = TABS.some((t) => t.id === tabRaw) ? (tabRaw as Tab) : "all";
  const sort: Sort = SORTS.some((s) => s.id === sortRaw) ? (sortRaw as Sort) : "value";
  const plan = planRaw === "direct" || planRaw === "regular" ? planRaw : null;
  const acct = sp.get("acct");
  const [q, setQLocal] = useState(sp.get("q") ?? "");
  const write = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    const s = next.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${s ? `?${s}` : ""}`);
  };
  return {
    tab,
    sort,
    plan,
    acct,
    q,
    setTab: (t: Tab) => write({ tab: t === "all" ? null : t, plan: t === "funds" || t === "all" ? plan : null }),
    setSort: (s: Sort) => write({ sort: s === "value" ? null : s }),
    setPlan: (p: string | null) => write({ plan: p }),
    setAcct: (a: string | null) => write({ acct: a }),
    setQ: (v: string) => {
      setQLocal(v);
      write({ q: v.trim() || null });
    },
    clear: () => {
      setQLocal("");
      write({ q: null, acct: null, plan: null });
    },
  };
}

/* ---------- pieces ---------- */

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm transition-colors ${on ? "border-ink bg-ink font-medium text-white" : "border-rule-strong bg-card text-ink-2 hover:border-ink-3 hover:text-ink"}`}
    >
      {children}
    </button>
  );
}

function NoCost() {
  return (
    <span title="Cost not on statement: this statement doesn't list what you paid" className="text-ink-3">
      —<span className="sr-only">cost not on statement</span>
    </span>
  );
}

function Change({ value, ratio, digits = 2 }: { value: number | null; ratio: number | null; digits?: number }) {
  if (value == null) return <span className="text-ink-3">—</span>;
  return (
    <span className={`num ${tone(value)}`}>
      <span className="block font-medium">{signedInr(value)}</span>
      <span className="block text-xs">{ratio != null ? pct(ratio, digits) : ""}</span>
    </span>
  );
}

function Subline({ r }: { r: Row }) {
  const h = r.h;
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-3">
      {h.kind === "stock" ? (
        <span className="font-mono text-[12px] font-medium tracking-wide text-ink-2">{h.symbol ?? h.isin}</span>
      ) : h.kind === "crypto" ? (
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[12px] font-medium tracking-wide text-ink-2">{h.symbol}</span>
          <span>{h.networks.length > 2 ? `${h.networks.length} networks` : h.networks.join(" · ")}</span>
        </span>
      ) : h.kind === "us" ? (
        <span className="flex items-center gap-1.5">
          <span className="font-mono text-[12px] font-medium tracking-wide text-ink-2">{h.symbol}</span>
          <span className="stamp border-ink-3 text-ink-2">US</span>
        </span>
      ) : (
        <>
          <PlanStamp plan={h.plan} />
          {h.plan !== "etf" && fundCategory(h) && <span>{fundCategory(h)}</span>}
        </>
      )}
      {h.kind === "crypto"
        ? new Set(h.lots.map((l) => l.account_id)).size > 1 && <span className="badge bg-haldi-soft text-haldi-ink">{new Set(h.lots.map((l) => l.account_id)).size} wallets</span>
        : r.lots > 1 && <span className="badge bg-haldi-soft text-haldi-ink">{r.lots} accounts</span>}
    </span>
  );
}

/** US stocks show their dollar price; everything else in rupees. */
const priceText = (h: Holding) => (h.kind === "us" ? usd(h.price_usd) : h.price ? inr(h.price, { paise: true }) : "—");

const unitWord = (h: Holding, n: number) => (h.kind === "crypto" ? h.symbol : h.kind === "mf" ? (n === 1 ? "unit" : "units") : n === 1 ? "share" : "shares");

/* ---------- loading / empty / error ---------- */

export function HoldingsSkeleton() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8" aria-busy="true" aria-label="Loading your holdings">
      <div className="skeleton h-8 w-40" />
      <div className="skeleton mt-4 h-11 w-64" />
      <div className="skeleton mt-3 h-5 w-80 max-w-full" />
      <div className="mt-8 flex flex-wrap gap-3">
        <div className="skeleton h-9 w-72 max-w-full" />
        <div className="skeleton h-10 w-56 max-w-full" />
      </div>
      <div className="panel mt-5 divide-y divide-rule">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4 sm:px-5">
            <div className="min-w-0 flex-1">
              <div className="skeleton h-4 w-3/5" />
              <div className="skeleton mt-2 h-3 w-2/5" />
            </div>
            <div className="skeleton h-4 w-20" />
            <div className="skeleton hidden h-4 w-16 md:block" />
            <div className="skeleton hidden h-4 w-16 md:block" />
          </div>
        ))}
      </div>
    </main>
  );
}

function EmptyState() {
  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      <h1 className="page-title">Holdings</h1>
      <div className="ledger panel rise mt-6 flex flex-col items-center px-6 py-12 pl-12 text-center">
        <Gullak className="size-24" />
        <h2 className="mt-4 font-display text-xl font-bold">Nothing in the ledger yet</h2>
        <p className="mt-2 max-w-sm text-sm text-ink-2">Add the holdings statements from your apps and every fund, ETF and stock you own shows up here, with today&apos;s prices.</p>
        <Link href="/app/upload" className="btn-primary mt-6">
          Add statements
        </Link>
      </div>
    </main>
  );
}

/* ---------- the page ---------- */

export function Holdings() {
  const { data, error, loading, reload } = usePortfolio();
  if (error && !data)
    return (
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        <h1 className="page-title">Holdings</h1>
        <div className="panel mt-6 flex flex-col items-start gap-3 p-6" role="alert">
          <p className="font-semibold text-ink">Couldn&apos;t load your holdings</p>
          <p className="text-sm text-ink-2">{error}</p>
          <button onClick={reload} className="btn-primary" disabled={loading}>
            {loading ? "Trying…" : "Try again"}
          </button>
        </div>
      </main>
    );
  if (!data) return <HoldingsSkeleton />;
  const us = data.empty ? [] : (data.holdings.us ?? []);
  const coins = data.empty ? [] : (data.holdings.crypto ?? []);
  const fds = data.empty ? [] : (data.holdings.fd ?? []);
  if (data.empty || data.holdings.mf.length + data.holdings.stocks.length + us.length + coins.length === 0) {
    if (!data.empty && (data.holdings.bonds.length || data.holdings.nps || fds.length)) return <Ledger mf={[]} stocks={[]} us={[]} coins={[]} bonds={data.holdings.bonds} nps={data.holdings.nps} fds={fds} isDemo={data.is_demo} />;
    return <EmptyState />;
  }
  return <Ledger mf={data.holdings.mf} stocks={data.holdings.stocks} us={us} coins={coins} bonds={data.holdings.bonds} nps={data.holdings.nps} fds={fds} fees={data.costs?.rows} isDemo={data.is_demo} />;
}

function Ledger({ mf, stocks, us, coins, bonds, nps, fds, fees, isDemo }: { mf: Fund[]; stocks: Stock[]; us: UsStock[]; coins: Crypto[]; bonds: Bond[]; nps: Nps; fds: Deposit[]; fees?: FeeRow[]; isDemo: boolean }) {
  const qs = useQueryState();
  const [open, setOpen] = useState<Holding | null>(null);
  const all: Holding[] = useMemo(() => [...mf, ...stocks, ...us, ...coins], [mf, stocks, us, coins]);

  const counts = useMemo(() => {
    const c = { all: all.length, funds: 0, etfs: 0, stocks: 0, us: 0, crypto: 0 };
    for (const h of all) c[tabOf(h)]++;
    return c;
  }, [all]);
  const accounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of all) for (const l of h.lots) if (l.account) m.set(l.account, (m.get(l.account) ?? 0) + l.value);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  }, [all]);
  const hasRegular = mf.some((f) => f.plan === "regular");

  // fixed deposits, bonds and NPS have their own sections below the table, but they're holdings too:
  // the headline counts them, so it matches the net worth on the overview
  const extras = useMemo(() => {
    const fd = fds.reduce((a, f) => a + f.value, 0);
    const other = bonds.reduce((a, b) => a + b.value, 0) + (nps?.value ?? 0);
    return { fd, other, fdCost: fds.reduce((a, f) => a + f.cost, 0), fdGain: fds.reduce((a, f) => a + f.gain, 0) };
  }, [fds, bonds, nps]);
  const grand = useMemo(() => {
    const market = all.reduce((a, h) => a + h.value, 0);
    const value = market + extras.fd + extras.other;
    const day = all.reduce((a, h) => a + (h.day_change ?? 0), 0);
    const cost = all.reduce((a, h) => a + (h.gain != null && h.cost ? h.cost : 0), 0) + extras.fdCost;
    const gain = all.reduce((a, h) => a + (h.gain ?? 0), 0) + extras.fdGain;
    const costedFunds = all.filter((h) => h.gain != null).length + fds.length;
    const latest = all.map((h) => h.price_date ?? "").sort().pop() || null;
    return { market, value, day, dayPct: dayPct(value, day), cost, gain, costedFunds, latest };
  }, [all, extras, fds.length]);
  const holdingsCount = all.length + fds.length + bonds.length + (nps?.schemes.length ?? 0);
  const shown = useCountUp(grand.value);

  const acct = qs.acct && accounts.includes(qs.acct) ? qs.acct : null;
  const plan = qs.tab === "funds" || qs.tab === "all" ? qs.plan : null;
  const needle = qs.q.trim().toLowerCase();
  const rows = useMemo(() => {
    const out: Row[] = [];
    for (const h of all) {
      if (qs.tab !== "all" && tabOf(h) !== qs.tab) continue;
      if (acct && !h.lots.some((l) => l.account === acct)) continue;
      if (plan && !(h.kind === "mf" && h.plan === plan)) continue;
      if (needle) {
        const hay = [h.name, h.kind !== "us" && h.kind !== "crypto" ? h.statement_name : null, h.kind !== "us" && h.kind !== "crypto" ? h.isin : null, h.kind !== "mf" ? h.symbol : h.meta?.name].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(needle)) continue;
      }
      out.push(toRow(h, acct));
    }
    return out.sort(SORTERS[qs.sort]);
  }, [all, qs.tab, qs.sort, acct, plan, needle]);

  const tot = useMemo(() => {
    const value = rows.reduce((a, r) => a + r.value, 0);
    const day = rows.reduce((a, r) => a + (r.day ?? 0), 0);
    const cost = rows.reduce((a, r) => a + (r.gain != null && r.cost ? r.cost : 0), 0);
    const gain = rows.reduce((a, r) => a + (r.gain ?? 0), 0);
    const costed = rows.filter((r) => r.gain != null && r.cost).length;
    return { value, day, dayPct: dayPct(value, day), cost, costed, gain, gainPct: cost ? gain / cost : null, anyGain: rows.some((r) => r.gain != null) };
  }, [rows]);

  const filtered = !!(acct || plan || needle);
  const tabLabel = TABS.find((t) => t.id === qs.tab)!.label;
  const showGainCol = true;
  const sortHeader = (id: Sort, label: string, align: "left" | "right" = "right") => (
    <button
      type="button"
      onClick={() => qs.setSort(id)}
      className={`inline-flex min-h-8 items-center gap-1 font-semibold hover:text-ink ${qs.sort === id ? "text-ink" : ""} ${align === "right" ? "flex-row-reverse" : ""}`}
    >
      {label}
      <span aria-hidden className={`text-[10px] ${qs.sort === id ? "text-haldi-ink" : "opacity-0"}`}>
        {id === "name" ? "▲" : "▼"}
      </span>
    </button>
  );
  const ariaSort = (id: Sort) => (qs.sort === id ? (id === "name" ? "ascending" : "descending") : undefined);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      {/* headline */}
      <div className="rise flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="page-title">Holdings</h1>
          <p className="mt-1 text-sm text-ink-3">
            {[counts.funds && `${counts.funds} fund${counts.funds > 1 ? "s" : ""}`, counts.etfs && `${counts.etfs} ETF${counts.etfs > 1 ? "s" : ""}`, counts.stocks && `${counts.stocks} stock${counts.stocks > 1 ? "s" : ""}`, counts.us && `${counts.us} US stock${counts.us > 1 ? "s" : ""}`, counts.crypto && `${counts.crypto} coin${counts.crypto > 1 ? "s" : ""}`, fds.length > 0 && `${fds.length} FD${fds.length > 1 ? "s" : ""}`, bonds.length > 0 && `${bonds.length} bond${bonds.length > 1 ? "s" : ""}`, (nps?.schemes.length ?? 0) > 0 && "NPS", accounts.length > 1 && `${accounts.length} accounts`]
              .filter(Boolean)
              .join(" · ")}
            {isDemo && " · sample portfolio"}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
        {!isDemo && (
          <button onClick={() => window.dispatchEvent(new Event(ADD_FD_EVENT))} className="btn-ghost px-3 sm:px-4">
            + Add FD
          </button>
        )}
        {all.length > 0 && (
          <button onClick={exportCsv} className="btn-ghost shrink-0 px-3 sm:px-4" aria-label="Download CSV of all holdings">
            <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
              <path d="M10 3v10m0 0l-4-4m4 4l4-4M4 16h12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sm:hidden">CSV</span>
            <span className="hidden sm:inline">Download CSV</span>
          </button>
        )}
        </div>
      </div>

      {holdingsCount > 0 && (
        <dl className="rise mt-5 grid grid-cols-2 gap-y-4 border-y border-rule py-4 sm:grid-cols-[auto_auto_1fr] sm:gap-x-0" style={{ ["--d" as string]: "0.05s" }}>
          <div className="col-span-2 sm:col-span-1 sm:pr-8">
            <dt className="text-xs text-ink-3">Holdings value</dt>
            <dd className="num mt-0.5 font-display text-[2rem] font-bold leading-none text-ink sm:text-[2.5rem]" aria-label={inr(grand.value)}>
              {inr(Math.round(shown))}
            </dd>
            {(extras.fd > 0 || extras.other > 0) && (
              <p className="mt-1.5 text-xs text-ink-3">
                {[
                  all.length > 0 && `${inrShort(grand.market)} funds & stocks`,
                  extras.fd > 0 && (
                    <a key="fd" href="#fd" className="underline decoration-rule-strong underline-offset-2 hover:text-ink">
                      {inrShort(extras.fd)} fixed deposits
                    </a>
                  ),
                  extras.other > 0 && `${inrShort(extras.other)} bonds & NPS`,
                ]
                  .filter(Boolean)
                  .map((x, i) => (
                    <span key={i}>
                      {i > 0 && " + "}
                      {x}
                    </span>
                  ))}
              </p>
            )}
          </div>
          <div className="sm:border-l sm:border-rule sm:px-8">
            <dt className="text-xs text-ink-3">Today</dt>
            <dd className={`num mt-1 text-lg font-semibold ${tone(grand.day)}`}>
              {grand.day > 0 ? "▲ " : grand.day < 0 ? "▼ " : ""}
              {signedInr(grand.day)}
              <span className="ml-1.5 text-sm font-medium">{pct(grand.dayPct, 2)}</span>
            </dd>
          </div>
          <div className="sm:border-l sm:border-rule sm:pl-8">
            <dt className="text-xs text-ink-3">Gain</dt>
            <dd className={`num mt-1 text-lg font-semibold ${grand.costedFunds ? tone(grand.gain) : "text-ink-3"}`}>
              {grand.costedFunds ? (
                <>
                  {signedInr(grand.gain)}
                  <span className="ml-1.5 text-sm font-medium">{grand.cost ? pct(grand.gain / grand.cost) : ""}</span>
                  <span className="block text-xs font-normal text-ink-3">
                    on {inrShort(grand.cost)} invested in {grand.costedFunds} of {holdingsCount} holdings with a known cost
                  </span>
                </>
              ) : (
                <span className="text-sm font-normal">Cost not on statement</span>
              )}
            </dd>
          </div>
        </dl>
      )}

      {/* controls */}
      {all.length > 0 && (
        <div className="rise mt-6 space-y-3" style={{ ["--d" as string]: "0.1s" }}>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div
              role="tablist"
              aria-label="Holding type"
              className="segmented self-start"
              onKeyDown={(e) => {
                if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
                e.preventDefault();
                const vis = TABS.filter((t) => t.id === "all" || counts[t.id]);
                const i = vis.findIndex((t) => t.id === qs.tab);
                const n = vis.length;
                const next = e.key === "Home" ? 0 : e.key === "End" ? n - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + n) % n;
                qs.setTab(vis[next].id);
                e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
              }}
            >
              {TABS.filter((t) => t.id === "all" || counts[t.id]).map((t) => (
                <button
                  key={t.id}
                  id={`tab-${t.id}`}
                  role="tab"
                  aria-selected={qs.tab === t.id}
                  aria-controls="holdings-panel"
                  tabIndex={qs.tab === t.id ? 0 : -1}
                  onClick={() => qs.setTab(t.id)}
                  className="seg min-h-10!"
                >
                  {t.label} <span className="num text-xs text-ink-3">{counts[t.id]}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1 lg:w-72 lg:flex-none">
                <label htmlFor="hold-q" className="sr-only">
                  Search holdings
                </label>
                <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden>
                  <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M13 13l4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <input
                  id="hold-q"
                  type="search"
                  value={qs.q}
                  onChange={(e) => qs.setQ(e.target.value)}
                  placeholder="Name, symbol, ISIN"
                  autoComplete="off"
                  className="field pl-9"
                />
              </div>
              <div className="relative shrink-0">
                <label htmlFor="hold-sort" className="sr-only">
                  Sort by
                </label>
                <select id="hold-sort" value={qs.sort} onChange={(e) => qs.setSort(e.target.value as Sort)} className="field w-auto appearance-none pr-8 text-sm">
                  {SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.short}
                    </option>
                  ))}
                </select>
                <svg viewBox="0 0 20 20" className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden>
                  <path d="M6 8l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>
          </div>

          {(accounts.length > 1 || (hasRegular && (qs.tab === "all" || qs.tab === "funds"))) && (
            <div className="no-scrollbar -mx-4 flex items-center gap-x-5 gap-y-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {accounts.length > 1 && (
                <div role="group" aria-label="Account" className="flex shrink-0 items-center gap-2 sm:shrink sm:flex-wrap">
                  <span className="shrink-0 text-xs font-medium text-ink-3">Account</span>
                  <Chip on={!acct} onClick={() => qs.setAcct(null)}>
                    All
                  </Chip>
                  {accounts.map((a) => (
                    <Chip key={a} on={acct === a} onClick={() => qs.setAcct(acct === a ? null : a)}>
                      {shortAccount(a)}
                    </Chip>
                  ))}
                </div>
              )}
              {hasRegular && (qs.tab === "all" || qs.tab === "funds") && (
                <div role="group" aria-label="Plan" className="flex shrink-0 items-center gap-2">
                  <span className="shrink-0 text-xs font-medium text-ink-3">Plan</span>
                  {(["direct", "regular"] as const).map((p) => (
                    <Chip key={p} on={plan === p} onClick={() => qs.setPlan(plan === p ? null : p)}>
                      {p === "direct" ? "Direct" : "Regular"}
                    </Chip>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* the ledger */}
      {all.length > 0 && (
        <section id="holdings-panel" role="tabpanel" aria-label={tabLabel === "All" ? "All holdings" : tabLabel} className="mt-5">
          <p className="sr-only" aria-live="polite">
            {rows.length} holdings shown
          </p>
          {rows.length === 0 ? (
            <div className="panel flex flex-col items-center px-6 py-12 text-center">
              <Kalam className="h-12 w-28" />
              <p className="mt-4 font-semibold text-ink">{needle ? <>Nothing matches “{qs.q.trim()}”</> : "Nothing matches these filters"}</p>
              <p className="mt-1 text-sm text-ink-2">Try a different name, symbol or ISIN, or clear the filters.</p>
              <button onClick={qs.clear} className="btn-ghost mt-5">
                Clear filters
              </button>
            </div>
          ) : (
            <>
              {/* phones: stacked rows */}
              <ul className="panel divide-y divide-rule md:hidden">
                {rows.map((r, i) => (
                  <li key={r.h.id} className="rise" style={{ ["--d" as string]: `${Math.min(i, 10) * 0.025}s` }}>
                    <button onClick={() => setOpen(r.h)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-sunk/60">
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-semibold leading-snug text-ink">{r.name}</span>
                        <Subline r={r} />
                        <span className="num mt-1 block text-xs text-ink-3">
                          {units(r.qty)} {unitWord(r.h, r.qty)} × {priceText(r.h)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="num block font-semibold text-ink">{inr(r.value)}</span>
                        {r.cost != null && r.cost > 0 && (
                          <span className="num mt-0.5 block text-xs text-ink-3">Invested {inr(r.cost)}</span>
                        )}
                        {r.day != null && (
                          <span className={`num mt-0.5 block text-xs font-medium ${tone(r.day)}`}>
                            {signedInr(Math.round(r.day))} · {pct(r.dayPct, 2)}
                          </span>
                        )}
                        {r.gain != null && (
                          <span className={`num mt-0.5 block text-xs ${tone(r.gain)}`}>
                            <span className="text-ink-3">Gain </span>
                            {pct(r.gainPct)}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
                <li className="flex items-baseline justify-between gap-3 bg-sunk/50 px-4 py-3.5">
                  <span className="text-sm font-semibold text-ink">
                    Total <span className="font-normal text-ink-3">· {rows.length}</span>
                  </span>
                  <span className="text-right">
                    <span className="num total-rule block font-display text-lg font-bold text-ink">{inr(tot.value)}</span>
                    {tot.costed > 0 && (
                      <span className="num block text-xs text-ink-3">
                        Invested {inr(tot.cost)}
                        {tot.costed < rows.length && ` in ${tot.costed} of ${rows.length}`}
                      </span>
                    )}
                    <span className={`num block text-xs font-medium ${tone(tot.day)}`}>
                      {signedInr(Math.round(tot.day))} · {pct(tot.dayPct, 2)} today
                    </span>
                  </span>
                </li>
              </ul>

              {/* tablets and up: a real table */}
              <table className="panel hidden w-full border-separate border-spacing-0 text-sm md:table">
                <caption className="sr-only">
                  {tabLabel === "All" ? "All holdings" : tabLabel}, {SORTS.find((s) => s.id === qs.sort)?.label.toLowerCase()} order
                </caption>
                <thead className="text-left text-xs text-ink-3">
                  <tr>
                    {[
                      <th key="n" scope="col" aria-sort={ariaSort("name")} className="sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 rounded-tl-lg pl-5 pr-3">
                        {sortHeader("name", "Name", "left")}
                      </th>,
                      <th key="q" scope="col" className="sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 hidden px-3 text-right font-semibold lg:table-cell">
                        Qty
                      </th>,
                      <th key="p" scope="col" className="sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 hidden px-3 text-right font-semibold lg:table-cell">
                        Price
                      </th>,
                      showGainCol && (
                        <th key="i" scope="col" className="sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 px-3 text-right font-semibold">
                          Invested
                        </th>
                      ),
                      <th key="v" scope="col" aria-sort={ariaSort("value")} className="sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 px-3 text-right">
                        {sortHeader("value", "Value")}
                      </th>,
                      <th key="t" scope="col" aria-sort={ariaSort("today")} className={`sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 px-3 text-right ${showGainCol ? "" : "rounded-tr-lg pr-5"}`}>
                        {sortHeader("today", "Today")}
                      </th>,
                      showGainCol && (
                        <th key="g" scope="col" aria-sort={ariaSort("gain")} className="sticky top-[calc(6.5rem+1px)] z-10 border-b border-rule-strong bg-solid sm:top-[calc(7rem+1px)] py-1.5 rounded-tr-lg pl-3 pr-5 text-right">
                          {sortHeader("gain", "Gain")}
                        </th>
                      ),
                    ]}
                  </tr>
                </thead>
                <tbody className="[&>tr:first-child>td]:border-t-0">
                  {rows.map((r) => (
                    <tr key={r.h.id} onClick={() => setOpen(r.h)} className="group cursor-pointer">
                      <td className="border-t border-rule py-3 pl-5 pr-3 group-hover:bg-sunk/60">
                        <button type="button" className="block max-w-full text-left font-semibold text-ink group-hover:underline group-hover:decoration-rule-strong group-hover:underline-offset-4">
                          {r.name}
                        </button>
                        <Subline r={r} />
                        <span className="num mt-1 block text-xs text-ink-3 lg:hidden">
                          {units(r.qty)} × {priceText(r.h)}
                        </span>
                      </td>
                      <td className="num hidden whitespace-nowrap border-t border-rule px-3 py-3 text-right text-ink-2 group-hover:bg-sunk/60 lg:table-cell">{units(r.qty)}</td>
                      <td className="num hidden whitespace-nowrap border-t border-rule px-3 py-3 text-right group-hover:bg-sunk/60 lg:table-cell">
                        <span className="block text-ink">{priceText(r.h)}</span>
                        {r.h.price_date && <span className="block text-xs text-ink-3">{dateIN(r.h.price_date).replace(/ \d{4}$/, "")}</span>}
                      </td>
                      {showGainCol && (
                        <td className="num whitespace-nowrap border-t border-rule px-3 py-3 text-right text-ink-2 group-hover:bg-sunk/60">
                          {r.cost != null && r.cost > 0 ? inr(r.cost) : <NoCost />}
                        </td>
                      )}
                      <td className="num whitespace-nowrap border-t border-rule px-3 py-3 text-right font-semibold text-ink group-hover:bg-sunk/60">{inr(r.value)}</td>
                      <td className={`whitespace-nowrap border-t border-rule px-3 py-3 text-right group-hover:bg-sunk/60 ${showGainCol ? "" : "pr-5"}`}>
                        <Change value={r.day == null ? null : Math.round(r.day)} ratio={r.dayPct} />
                      </td>
                      {showGainCol && (
                        <td className="whitespace-nowrap border-t border-rule py-3 pl-3 pr-5 text-right group-hover:bg-sunk/60">
                          {r.gain != null ? (
                            <>
                              <Change value={Math.round(r.gain)} ratio={r.gainPct} digits={1} />
                              {r.partial && (
                                <span className="block text-[11px] text-ink-3" title="Cost is on your statement for only some of the accounts this sits in">
                                  {r.partial.known} of {r.partial.of} accounts
                                </span>
                              )}
                            </>
                          ) : (
                            <NoCost />
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-sunk/50">
                    <th scope="row" className="rounded-bl-lg border-t border-rule-strong py-3.5 pl-5 pr-3 text-left text-sm font-semibold text-ink">
                      Total <span className="font-normal text-ink-3">· {rows.length} {rows.length === 1 ? "holding" : "holdings"}</span>
                      {filtered && <span className="block text-xs font-normal text-ink-3">for these filters</span>}
                    </th>
                    <td className="hidden border-t border-rule-strong lg:table-cell" />
                    <td className="hidden border-t border-rule-strong lg:table-cell" />
                    {showGainCol && (
                      <td className="num whitespace-nowrap border-t border-rule-strong px-3 py-3.5 text-right">
                        {tot.costed ? (
                          <>
                            <span className="block font-semibold text-ink-2">{inr(tot.cost)}</span>
                            {tot.costed < rows.length && (
                              <span className="block text-[11px] text-ink-3" title="Only holdings whose cost is on your statement are added up">
                                {tot.costed} of {rows.length} known
                              </span>
                            )}
                          </>
                        ) : (
                          <NoCost />
                        )}
                      </td>
                    )}
                    <td className="num whitespace-nowrap border-t border-rule-strong px-3 py-3.5 text-right">
                      <span className="total-rule font-display text-base font-bold text-ink">{inr(tot.value)}</span>
                    </td>
                    <td className={`whitespace-nowrap border-t border-rule-strong px-3 py-3.5 text-right ${showGainCol ? "" : "rounded-br-lg pr-5"}`}>
                      <Change value={Math.round(tot.day)} ratio={tot.dayPct} />
                    </td>
                    {showGainCol && (
                      <td className="whitespace-nowrap rounded-br-lg border-t border-rule-strong py-3.5 pl-3 pr-5 text-right">
                        {tot.anyGain ? <Change value={Math.round(tot.gain)} ratio={tot.gainPct} digits={1} /> : <NoCost />}
                      </td>
                    )}
                  </tr>
                </tfoot>
              </table>
              <p className="mt-3 text-xs text-ink-3">
                {qs.tab !== "funds" && qs.tab !== "etfs" && "Gain shows “—” where the cost isn't on your statement: some demat statements list what you hold, not what you paid. "}
                {grand.latest && `Prices as of ${dateIN(grand.latest)}: NSE closing prices for stocks and ETFs, AMFI NAVs for funds${us.length ? ", US closing prices in dollars, with values in rupees at today's rate" : ""}.`}
              </p>
            </>
          )}
        </section>
      )}

      <Deposits fds={fds} isDemo={isDemo} />

      {(bonds.length > 0 || (nps && nps.schemes.length > 0)) && (
        <section className="mt-10" aria-labelledby="other-h">
          <h2 id="other-h" className="section-title">
            Bonds &amp; NPS
          </h2>
          <ul className="panel mt-3 divide-y divide-rule">
            {bonds.map((b) => (
              <li key={b.id} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{tidyName(b.name)}</p>
                  <p className="text-xs text-ink-3">
                    Bond · {units(b.qty)} units
                    {b.coupon ? ` · ${b.coupon}% coupon` : ""}
                    {b.maturity ? ` · matures ${b.maturity}` : ""}
                  </p>
                </div>
                <p className="num font-semibold">{inr(b.value)}</p>
              </li>
            ))}
            {nps?.schemes.map((s) => (
              <li key={s.scheme} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{s.scheme}</p>
                  <p className="text-xs text-ink-3">NPS{s.tier ? ` · Tier ${s.tier}` : ""}</p>
                </div>
                <p className="num font-semibold">{inr(s.value)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open && <HoldingDetail holding={open} fee={fees?.find((r) => r.id === open.id || (!!r.isin && r.isin === open.isin))} onClose={() => setOpen(null)} />}
    </main>
  );
}
