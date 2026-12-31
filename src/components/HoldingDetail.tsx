"use client";

import { useEffect, useRef, useState } from "react";
import { api, type Costs, type Crypto, type Fund, type Lot, type Stock, type Txn, type UsStock } from "@/lib/api";
import { dateIN, inr, pct, signedInr, tidyName, tone, units } from "@/lib/format";
import { closeMenus } from "./ui/overlay";

/* One holding, opened from the Holdings ledger: a side drawer on larger screens, a bottom sheet on phones.
   Focus moves in and stays in (Tab wraps), Esc or a tap outside closes, and focus goes back to the row. */

export type Holding = Fund | Stock | UsStock | Crypto;
/** The fund's row from the portfolio's fee table (has an expense ratio even when fund facts are missing). */
export type FeeRow = Costs["rows"][number];

/* ---------- small helpers shared with the Holdings page ---------- */

/** "GROWW INVEST TECH PRIVATE LIMITED ••1116" → "Groww Invest Tech ••1116" */
export const shortAccount = (s?: string | null) => {
  if (!s) return "Account";
  const t = s
    .replace(/\b(PRIVATE LIMITED|PVT\.? LTD\.?|LIMITED|LTD\.?)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return tidyName(t);
};

export const isEtf = (h: Holding) => h.kind === "mf" && h.plan === "etf";
export const qtyOf = (h: Holding) => (h.kind === "mf" ? h.units : h.qty);
export const lotQty = (l: Lot) => l.units ?? l.qty ?? 0;
/** Yesterday's value is today's value minus today's change. */
export const dayPct = (value: number, change?: number | null) => (change == null || value - change <= 0 ? null : change / (value - change));
/** "Equity Scheme - Mid Cap Fund" → "Mid Cap Fund" */
export const fundCategory = (f: Fund) => (f.meta?.fund_category ?? f.category?.split(" - ").pop() ?? "").replace(/\s+/g, " ").trim() || null;
export const priceSource = (h: Holding) =>
  h.kind === "crypto" ? "CoinGecko" : h.kind === "us" ? "US close" : h.kind === "stock" || (h.kind === "mf" && (h.price_source === "nse" || h.plan === "etf")) ? "NSE close" : "AMFI NAV";
/** "$1,234.56" */
export const usd = (n?: number | null) => (n == null ? "—" : `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
/** Statement names carry control characters and registrar codes; show them as printed, but readable. */
const cleanStatementName = (s?: string) => s?.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim();

export function PlanStamp({ plan }: { plan: Fund["plan"] }) {
  if (plan === "direct") return <span className="stamp border-gain text-gain">Direct</span>;
  if (plan === "regular") return <span className="stamp border-haldi-ink text-haldi-ink">Regular</span>;
  if (plan === "etf") return <span className="stamp border-ink-3 text-ink-2">ETF</span>;
  return null;
}

const TXN_LABEL: Record<string, string> = {
  PURCHASE: "Bought",
  PURCHASE_SIP: "SIP",
  REDEMPTION: "Sold",
  SWITCH_IN: "Switched in",
  SWITCH_IN_MERGER: "Merger in",
  SWITCH_OUT: "Switched out",
  SWITCH_OUT_MERGER: "Merger out",
  DIVIDEND_PAYOUT: "Dividend paid",
  DIVIDEND_REINVEST: "Dividend reinvested",
  STAMP_DUTY_TAX: "Stamp duty",
  STT_TAX: "STT",
  TDS_TAX: "TDS",
};
const txnLabel = (t: string) => TXN_LABEL[t] ?? t.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const OUTFLOW = /REDEMPTION|SWITCH_OUT|DIVIDEND_PAYOUT/;

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    closeMenus();
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return e.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === panel.current || !panel.current.contains(at))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (at === last || !panel.current.contains(at))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      html.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[80]">
      <style>{`@keyframes kosh-drawer{from{transform:translateX(28px);opacity:0}}@keyframes kosh-sheet{from{transform:translateY(24px);opacity:0}}.kosh-sheet{animation:kosh-sheet .32s var(--ease-out) both}@media (min-width:48rem){.kosh-sheet{animation-name:kosh-drawer}}@media (prefers-reduced-motion:reduce){.kosh-sheet{animation:none}}`}</style>
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="kosh-sheet absolute inset-x-0 bottom-0 flex max-h-[90svh] flex-col overflow-hidden rounded-t-xl bg-white/95 backdrop-blur-xl shadow-pop outline-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[34rem] md:rounded-none md:rounded-l-xl"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-rule-strong md:hidden" aria-hidden />
        {children}
      </div>
    </div>
  );
}

function Figure({ label, children, sub, className = "" }: { label: string; children: React.ReactNode; sub?: React.ReactNode; className?: string }) {
  return (
    <div className="border-t border-rule py-3">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className={`num mt-0.5 font-semibold ${className || "text-ink"}`}>
        {children}
        {sub && <span className="block text-xs font-normal text-ink-3">{sub}</span>}
      </dd>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule py-2 text-sm last:border-b-0">
      <dt className="shrink-0 text-ink-3">{k}</dt>
      <dd className="min-w-0 text-right text-ink">{v}</dd>
    </div>
  );
}

type Loaded = { txns: (Txn & { account?: string })[] | null; error: boolean };

function useTransactions(h: Holding) {
  const lots = h.lots.filter((l) => l.has_transactions);
  const key = lots.map((l) => l.id).join("|");
  const [state, setState] = useState<Loaded>({ txns: null, error: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key) return;
    let live = true;
    const ids = key.split("|");
    Promise.all(ids.map((id) => api<{ transactions: Txn[] }>(`/api/portfolio/funds/${encodeURIComponent(id)}`).then((r) => r.transactions.map((t) => ({ ...t, account: id })))))
      .then((all) => {
        if (!live) return;
        const flat = all.flat().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
        setState({ txns: flat, error: false });
      })
      .catch(() => live && setState({ txns: null, error: true }));
    return () => {
      live = false;
    };
  }, [key, attempt]);
  return {
    has: lots.length > 0,
    many: lots.length > 1,
    lotsById: Object.fromEntries(lots.map((l) => [l.id, l])),
    ...state,
    retry: () => {
      setState({ txns: null, error: false });
      setAttempt((n) => n + 1);
    },
  };
}

function Transactions({ h }: { h: Holding }) {
  const t = useTransactions(h);
  if (!t.has)
    return (
      <p className="mt-2 text-sm text-ink-2">
        {h.kind !== "mf"
          ? "Your holdings statement lists what you hold and what you paid, not each trade, so there are no trades to show here."
          : "Your holdings statement lists what you hold and what you paid, not each SIP or redemption, so there's no history to show here."}
      </p>
    );
  if (t.error)
    return (
      <p role="alert" className="mt-2 text-sm text-loss">
        Couldn&apos;t load the transactions.{" "}
        <button onClick={t.retry} className="min-h-10 font-semibold underline underline-offset-4">
          Try again
        </button>
      </p>
    );
  if (t.txns === null)
    return (
      <div className="mt-3 space-y-2" aria-busy="true" aria-label="Loading transactions">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-7" />
        ))}
      </div>
    );
  if (!t.txns.length) return <p className="mt-2 text-sm text-ink-2">No transactions in this statement period.</p>;
  return (
    <div className="mt-3 max-h-[22rem] overflow-y-auto rounded-md border border-rule">
      <table className="w-full text-sm" aria-label="Transactions">
        <thead className="sticky top-0 bg-sunk text-left text-xs text-ink-3">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Date
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              What
            </th>
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              Amount
            </th>
            <th scope="col" className="hidden px-3 py-2 text-right font-semibold sm:table-cell">
              Units
            </th>
            <th scope="col" className="hidden px-3 py-2 text-right font-semibold sm:table-cell">
              NAV
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {t.txns.map((x, i) => {
            const out = OUTFLOW.test(x.type);
            const lot = x.account ? t.lotsById[x.account] : undefined;
            return (
              <tr key={i}>
                <td className="num whitespace-nowrap px-3 py-2 text-ink-2">{dateIN(x.date)}</td>
                <td className="px-3 py-2">
                  {txnLabel(x.type)}
                  {t.many && lot && <span className="block text-xs text-ink-3">{lot.folio ? `Folio ${lot.folio}` : shortAccount(lot.account)}</span>}
                </td>
                <td className="num whitespace-nowrap px-3 py-2 text-right">
                  {x.amount != null ? (
                    <>
                      <span className="sr-only">{out ? "out " : "in "}</span>
                      {out ? "−" : ""}
                      {inr(Math.abs(x.amount))}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="num hidden px-3 py-2 text-right text-ink-2 sm:table-cell">{x.units != null ? units(Math.abs(x.units)) : "—"}</td>
                <td className="num hidden px-3 py-2 text-right text-ink-2 sm:table-cell">{x.nav != null ? inr(x.nav, { paise: true }) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Where a lot sits: the wallet and network for crypto, the account (or folio) otherwise. */
const lotPlace = (h: Holding, l: Lot) => (h.kind === "crypto" ? [shortAccount(l.account), l.network].filter(Boolean).join(" · ") : l.held_in === "folio" ? "Mutual fund folio" : shortAccount(l.account));

function Lots({ h }: { h: Holding }) {
  const unit = h.kind === "mf" ? "Units" : h.kind === "crypto" ? h.symbol : "Shares";
  if (h.kind === "crypto" && h.lots.length === 1) {
    const l = h.lots[0];
    return (
      <dl className="mt-2">
        <Fact k="Wallet" v={shortAccount(l.account)} />
        <Fact k="Network" v={l.network ?? "—"} />
      </dl>
    );
  }
  if (h.lots.length === 1) {
    const l = h.lots[0];
    return (
      <dl className="mt-2">
        <Fact k="Held in" v={l.held_in === "folio" ? "Mutual fund folio" : shortAccount(l.account)} />
        {l.folio && <Fact k="Folio" v={<span className="num">{l.folio}</span>} />}
        {l.held_in === "demat" && <Fact k="Account type" v="Demat" />}
      </dl>
    );
  }
  const total = h.lots.reduce((a, l) => a + l.value, 0);
  const anyCost = h.lots.some((l) => l.cost != null);
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-sm" aria-label="By account">
        <thead className="text-left text-xs text-ink-3">
          <tr className="border-b border-rule">
            <th scope="col" className="py-2 pr-3 font-semibold">
              {h.kind === "crypto" ? "Wallet · network" : "Account"}
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              {unit}
            </th>
            <th scope="col" className="px-2 py-2 text-right font-semibold">
              Value
            </th>
            {anyCost && (
              <th scope="col" className="py-2 pl-2 text-right font-semibold">
                Cost
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {h.lots.map((l) => (
            <tr key={l.id}>
              <td className="py-2 pr-3">
                <span className="block">{lotPlace(h, l)}</span>
                {h.kind !== "crypto" && <span className="num block text-xs text-ink-3">{l.folio ? `Folio ${l.folio}` : "Demat"}</span>}
              </td>
              <td className="num px-2 py-2 text-right text-ink-2">{units(lotQty(l))}</td>
              <td className="num px-2 py-2 text-right">
                {inr(l.value)}
                <span className="block text-xs text-ink-3">{total ? `${Math.round((l.value / total) * 100)}%` : ""}</span>
              </td>
              {anyCost && (
                <td className="num py-2 pl-2 text-right text-ink-2">
                  {l.cost != null ? (
                    inr(l.cost)
                  ) : (
                    <span title="Cost not on statement">
                      —<span className="sr-only">cost not on statement</span>
                    </span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FundFacts({ f, fee }: { f: Fund; fee?: FeeRow }) {
  const m = f.meta;
  if (!m && fee)
    return (
      <dl className="mt-2">
        <Fact
          k="Expense ratio"
          v={
            <>
              <span className="num">
                {fee.estimated ? "about " : ""}
                {(fee.expense_ratio * 100).toFixed(2)}% a year
              </span>
              <span className="num block text-xs text-ink-3">
                about {inr(fee.yearly)} a year on your {inr(f.value)}
              </span>
            </>
          }
        />
      </dl>
    );
  if (!m)
    return <p className="mt-2 text-sm text-ink-2">{f.plan === "etf" ? "Fund facts aren't available for this ETF yet." : "Fund facts aren't available for this scheme yet."}</p>;
  const r = m.returns;
  const er = m.expense_ratio;
  return (
    <>
      <dl className="mt-2">
        {(m.fund_category || m.category) && <Fact k="Category" v={[m.category, m.fund_category].filter(Boolean).join(" · ")} />}
        {m.risk && <Fact k="Risk (riskometer)" v={m.risk} />}
        {er != null && (
          <Fact
            k="Expense ratio"
            v={
              <>
                <span className="num">{(er * 100).toFixed(2)}% a year</span>
                <span className="num block text-xs text-ink-3">
                  about {inr(f.value * er)} a year on your {inr(f.value)}
                </span>
              </>
            }
          />
        )}
        {m.aum_cr != null && <Fact k="Fund size (AUM)" v={<span className="num">₹{Math.round(m.aum_cr).toLocaleString("en-IN")} Cr</span>} />}
        {m.manager && <Fact k={m.manager.includes(";") ? "Managers" : "Manager"} v={m.manager.split(/\s*;\s*/).join(", ")} />}
        {m.start_date && <Fact k="Running since" v={dateIN(m.start_date)} />}
      </dl>
      {r && (r["1y"] != null || r["3y"] != null || r["5y"] != null) && (
        <div className="mt-4">
          <p className="text-xs text-ink-3">The fund&apos;s own returns, a year on average{r.as_of ? `, as of ${dateIN(r.as_of)}` : ""}</p>
          <dl className="mt-2 grid grid-cols-3 overflow-hidden rounded-md border border-rule">
            {(["1y", "3y", "5y"] as const).map((k, i) => (
              <div key={k} className={`px-3 py-2 ${i ? "border-l border-rule" : ""}`}>
                <dt className="text-xs text-ink-3">{k.replace("y", i ? " years" : " year")}</dt>
                <dd className={`num font-semibold ${tone(r[k])}`}>{pct(r[k])}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </>
  );
}

export function HoldingDetail({ holding: h, fee, onClose }: { holding: Holding; fee?: FeeRow; onClose: () => void }) {
  const fund = h.kind === "mf" ? h : null;
  const name = tidyName(h.name);
  const qty = qtyOf(h);
  const dp = dayPct(h.value, h.day_change);
  const stmt = cleanStatementName(h.statement_name);
  const kindLabel = h.kind === "stock" ? "Stock" : h.kind === "us" ? "US stock" : h.kind === "crypto" ? "Crypto" : isEtf(h) ? "ETF" : "Mutual fund";
  const cost = h.cost ?? null;
  const gain = h.gain ?? null;
  const gainPct = h.gain_pct ?? (cost && gain != null ? gain / cost : null);
  const cat = fund ? fundCategory(fund) : h.kind === "stock" ? h.sector : null;
  const twin = fund?.plan === "regular" ? fund.direct_twin : undefined;
  const er = fund?.meta?.expense_ratio ?? fee?.expense_ratio;
  const twinEr = twin?.expense_ratio ?? fee?.direct_expense_ratio;
  const gap = fee?.saving ?? (twinEr != null && er != null ? (er - twinEr) * h.value : null);
  const knownLots = h.lots.filter((l) => l.cost != null).length;

  return (
    <Drawer title={name} onClose={onClose}>
      <header className="flex shrink-0 items-start gap-3 border-b border-rule px-5 pb-4 pt-3 sm:px-6 md:pt-6">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
            <span className="eyebrow">{kindLabel}</span>
            {fund && fund.plan !== "etf" && <PlanStamp plan={fund.plan} />}
            {h.kind === "stock" && h.symbol && <span className="stamp border-ink-3 text-ink-2">NSE · {h.symbol}</span>}
            {h.kind === "us" && <span className="stamp border-ink-3 text-ink-2">US · {h.symbol}</span>}
            {h.kind === "crypto" && <span className="stamp border-ink-3 text-ink-2">{h.symbol}</span>}
            {isEtf(h) && <PlanStamp plan="etf" />}
          </p>
          <h2 className="mt-1.5 font-display text-xl font-bold leading-snug text-ink sm:text-2xl">{name}</h2>
          {cat && <p className="mt-0.5 text-sm text-ink-2">{cat}</p>}
        </div>
        <button onClick={onClose} aria-label="Close" className="-mr-2 grid size-10 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-sunk hover:text-ink">
          <svg viewBox="0 0 20 20" className="size-4" aria-hidden>
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6">
        {/* the headline: what it's worth and what changed */}
        <div className="pt-5">
          <p className="text-xs text-ink-3">Value today</p>
          <p className="num font-display text-[2rem] font-bold leading-tight text-ink">{inr(h.value)}</p>
          <p className={`num mt-0.5 text-sm font-medium ${tone(h.day_change)}`}>
            {h.day_change != null ? (
              <>
                {h.day_change > 0 ? "▲" : h.day_change < 0 ? "▼" : ""} {signedInr(h.day_change)} {dp != null && `(${pct(dp, 2)})`} <span className="font-normal text-ink-3">today</span>
              </>
            ) : (
              <span className="text-ink-3">No change data for today</span>
            )}
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-x-6">
          <Figure label={h.kind === "mf" && !isEtf(h) ? "NAV" : "Price"} sub={h.price_date ? `${priceSource(h)}, ${dateIN(h.price_date)}` : priceSource(h)}>
            {h.kind === "us" ? usd(h.price_usd) : h.price ? inr(h.price, { paise: true }) : "—"}
          </Figure>
          <Figure label={h.kind === "mf" ? "Units" : h.kind === "crypto" ? "Amount" : "Shares"} sub={h.lots.length > 1 ? `in ${h.lots.length} ${h.kind === "crypto" ? "places" : "accounts"}` : undefined}>
            {units(qty)}
          </Figure>
          {fund ? (
            <>
              <Figure label="Invested" sub={fund.cost != null && !fund.cost_complete && h.lots.length > 1 ? `known for ${knownLots} of ${h.lots.length} accounts` : undefined}>
                {fund.cost != null ? inr(fund.cost) : <span className="font-normal text-ink-2">Cost not on statement</span>}
              </Figure>
              <Figure label="Gain" className={tone(fund.gain)} sub={fund.gain_pct != null ? pct(fund.gain_pct) : undefined}>
                {fund.gain != null ? signedInr(fund.gain) : "—"}
              </Figure>
              <Figure label="XIRR (yearly return)" className={fund.xirr != null ? tone(fund.xirr) : ""}>
                {fund.xirr != null ? pct(fund.xirr) : <span className="font-normal text-ink-2">Needs SIP history</span>}
              </Figure>
            </>
          ) : h.kind === "crypto" ? (
            <Figure label="Invested" sub="A wallet doesn't record what you paid">
              <span className="font-normal text-ink-2">Not known</span>
            </Figure>
          ) : (
            <>
              <Figure label="Invested" sub={h.kind === "us" && cost != null ? "Dollar cost at today's rate" : cost == null ? "Not on this statement" : undefined}>
                {cost != null ? inr(cost) : <span className="font-normal text-ink-2">Cost not on statement</span>}
              </Figure>
              <Figure label="Gain" className={tone(gain)} sub={gainPct != null ? pct(gainPct) : undefined}>
                {gain != null ? signedInr(gain) : "—"}
              </Figure>
            </>
          )}
          {h.kind === "crypto" ? (
            <Figure label="Networks">{h.networks.join(", ") || "—"}</Figure>
          ) : h.kind === "us" ? (
            <Figure label="Value in dollars" sub={h.fx ? `at ₹${h.fx.toFixed(2)} per $` : undefined}>
              {usd(h.value_usd)}
            </Figure>
          ) : (
            <Figure label="ISIN">
              <span className="font-mono text-[13px] font-medium">{h.isin ?? "—"}</span>
            </Figure>
          )}
        </dl>

        {stmt && stmt.toLowerCase() !== h.name.toLowerCase() && (
          <p className="mt-1 border-t border-rule pt-3 text-xs leading-relaxed text-ink-3">
            On your statement as <q className="text-ink-2">{stmt}</q>
          </p>
        )}

        {twin && (
          <div className="mt-5 rounded-md border border-haldi-ink/30 bg-haldi-soft px-4 py-3 text-sm text-ink">
            <p className="font-semibold">This is a Regular plan</p>
            <p className="mt-1 text-ink-2">
              Regular plans include a distributor commission. The Direct plan of the same fund{twin.name ? ` (${tidyName(twin.name)})` : ""}
              {twinEr != null && (
                <>
                  {" "}
                  charges <span className="num">{(twinEr * 100).toFixed(2)}%</span> a year
                  {er != null && (
                    <>
                      , against {fee?.estimated && fund?.meta?.expense_ratio == null ? "about " : ""}
                      <span className="num">{(er * 100).toFixed(2)}%</span> here
                    </>
                  )}
                </>
              )}
              .
              {gap != null && gap > 0 && (
                <>
                  {" "}
                  On what you hold, that gap is about <span className="num font-semibold text-ink">{inr(gap)} a year</span>.
                </>
              )}
            </p>
          </div>
        )}

        <section className="mt-6" aria-labelledby="hd-where">
          <h3 id="hd-where" className="section-title">
            {h.lots.length > 1 ? `Across ${h.lots.length} ${h.kind === "crypto" ? "wallets and networks" : "accounts"}` : "Where you hold it"}
          </h3>
          <Lots h={h} />
        </section>

        {fund && (
          <section className="mt-6" aria-labelledby="hd-facts">
            <h3 id="hd-facts" className="section-title">
              Fund facts
            </h3>
            <FundFacts f={fund} fee={fee} />
          </section>
        )}

        {h.kind === "stock" && (h.sector || h.cap) && (
          <section className="mt-6" aria-labelledby="hd-facts">
            <h3 id="hd-facts" className="section-title">
              Company
            </h3>
            <dl className="mt-2">
              {h.sector && <Fact k="Sector" v={h.sector} />}
              {h.cap && <Fact k="Size" v={`${h.cap[0].toUpperCase()}${h.cap.slice(1)} cap`} />}
            </dl>
          </section>
        )}

        <section className="mt-6" aria-labelledby="hd-txns">
          <h3 id="hd-txns" className="section-title">
            Transactions
          </h3>
          <Transactions h={h} />
        </section>
      </div>
    </Drawer>
  );
}
