"use client";

import Link from "next/link";
import { useState } from "react";
import { dateIN, inr, inrShort, pct, signedInr } from "@/lib/format";
import { TrendChart, useCountUp, type Point } from "../ui/Charts";
import { useAuth } from "../Auth";
import { firstName, monthLabel, whenIN, type Full } from "./kit";

/* The top of the ledger: what it is all worth, what changed today, and how the year went. */

export function NetWorth({ d }: { d: Full }) {
  const { user } = useAuth();
  const shown = useCountUp(d.total, 1100);
  const [todayIST] = useState(() => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10));
  const first = firstName(user?.name, d);

  // "today" only when the prices are from today; otherwise say which day the change is for
  const lastPriceDate = [...d.holdings.stocks, ...d.holdings.mf, ...(d.holdings.us ?? [])].map((h) => h.price_date ?? "").sort().at(-1) ?? "";
  const dayLabel = !lastPriceDate || lastPriceDate >= todayIST ? "today" : `on ${dateIN(lastPriceDate)}`;
  const up = d.day_change > 0;
  const down = d.day_change < 0;

  const since = d.statement_value != null ? d.total - d.statement_value : null;
  const updated = whenIN([d.prices_updated.funds, d.prices_updated.stocks].filter(Boolean).sort().at(-1));

  const points: Point[] = d.history.length >= 2 ? [...d.history.map((h) => ({ label: monthLabel(h.month), value: h.value })), { label: "Today", value: d.total, live: true }] : [];
  const yearStart = d.history[0];
  const yearChange = yearStart ? d.total - yearStart.value : 0;

  return (
    <section aria-labelledby="nw-h" className="card relative grid gap-x-10 gap-y-8 overflow-hidden p-5 sm:p-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
      <span aria-hidden className="pointer-events-none absolute -left-20 -top-24 size-72 rounded-full bg-[radial-gradient(circle,rgb(124_58_237/0.22),transparent_65%)]" />
      <span aria-hidden className="pointer-events-none absolute -bottom-28 right-0 size-80 rounded-full bg-[radial-gradient(circle,rgb(56_189_248/0.18),transparent_65%)]" />
      <div className="rise relative min-w-0">
        <h1 id="nw-h" className="eyebrow">
          {first ? `${first}'s ledger` : "Your ledger"}
        </h1>
        <p className="mt-1 text-sm text-ink-3">Net worth in Kosh</p>
        <p className="hero-num mt-2 text-[2.6rem] text-ink xs:text-[3rem] sm:text-[3.9rem]">
          <span className="relative inline-block pb-2">
            {inr(Math.round(shown))}
            <span aria-hidden className="bg-aurora absolute inset-x-0 bottom-0 h-[3px] rounded-full opacity-80" />
          </span>
          <span className="sr-only"> total ({inr(d.total)})</span>
        </p>

        <p className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
          {d.day_change !== 0 ? (
            <>
              <span className={`num inline-flex items-baseline gap-1 rounded-full px-2.5 py-0.5 font-semibold ${up ? "bg-gain-soft text-gain" : "bg-loss-soft text-loss"}`}>
                <span aria-hidden>{up ? "▲" : "▼"}</span>
                {signedInr(Math.round(d.day_change))}
                {d.day_change_pct != null && <span className="font-medium">({pct(d.day_change_pct, 2)})</span>}
              </span>
              <span className="text-ink-2">
                {up ? "up" : down ? "down" : ""} {dayLabel}
              </span>
            </>
          ) : (
            <span className="text-ink-2">No change {dayLabel}</span>
          )}
        </p>

        {since != null && d.statement_date && !d.is_demo && (
          <p className="mt-3 text-sm text-ink-2">
            On your statements (latest {dateIN(d.statement_date)}): <span className="num font-semibold text-ink">{inr(d.statement_value)}</span>
            {Math.abs(since) >= 1 && (
              <>
                {" "}
                <span className="whitespace-nowrap">
                  <span aria-hidden className="text-ink-3">
                    →
                  </span>{" "}
                  <span className={`num font-semibold ${since >= 0 ? "text-gain" : "text-loss"}`}>{signedInr(Math.round(since))}</span> since
                </span>
              </>
            )}
          </p>
        )}
        <p className="mt-2 text-xs text-ink-3">
          {updated ? `Prices updated ${updated}` : "Prices"} · fund NAVs from AMFI, stock closes from NSE{d.holdings.us?.length ? ", US closes in rupees at today's rate" : ""}{d.holdings.crypto?.length ? ", crypto live from CoinGecko" : ""}
        </p>
      </div>

      {points.length === 0 && (
        <div className="rise relative grid min-w-0 gap-3 sm:grid-cols-2 [--d:0.1s]">
          {[
            { href: "/app/tax", title: "Tax harvesting", text: "See how much gain you can book tax-free before 31 March.", grad: "linear-gradient(135deg,#4f46e5,#a21caf)", icon: "M4 19h16M7 15l3-3 3 2 5-6" },
            { href: "/app/goals", title: "Goals", text: "Set a goal and get the monthly amount that reaches it.", grad: "linear-gradient(135deg,#0ea5e9,#6366f1)", icon: "M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" },
          ].map((x) => (
            <Link key={x.href} href={x.href} className="lift group rounded-lg border border-white/70 bg-white/70 p-4">
              <span aria-hidden className="grid size-9 place-items-center rounded-xl text-white" style={{ background: x.grad }}>
                <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={x.icon} />
                </svg>
              </span>
              <span className="mt-3 flex items-center gap-1 font-display font-semibold">
                {x.title}
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5">→</span>
              </span>
              <span className="mt-1 block text-sm text-ink-2">{x.text}</span>
            </Link>
          ))}
        </div>
      )}
      {points.length > 0 && (
        <div className="rise relative min-w-0 [--d:0.1s]">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <h2 className="text-sm font-semibold text-ink">Last {d.history.length} months</h2>
            <p className="num text-sm text-ink-3">
              <span className={yearChange >= 0 ? "font-semibold text-gain" : "font-semibold text-loss"}>
                <span aria-hidden>{yearChange >= 0 ? "▲ " : "▼ "}</span>
                {yearChange >= 0 ? "+" : "−"}
                {inrShort(Math.abs(yearChange))}
              </span>{" "}
              since {monthLabel(yearStart.month)}
            </p>
          </div>
          <div className="border-b border-rule-strong pb-px">
            <TrendChart
              points={points}
              height={190}
              label={`Net worth by month, from ${inrShort(points[0].value)} in ${points[0].label} to ${inrShort(d.total)} today`}
            />
          </div>
          <p className="mt-1.5 text-xs text-ink-3">Month-end values as printed on your statement; today at live prices.</p>
        </div>
      )}
    </section>
  );
}
