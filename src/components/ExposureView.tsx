"use client";

import Link from "next/link";
import { useState } from "react";
import type { Exposure } from "@/lib/api";
import { inr } from "@/lib/format";
import { usePortfolio } from "@/lib/usePortfolio";
import { useCountUp } from "./ui/Charts";
import { Coins, Kalam } from "./ui/Illustrations";
import type { Full } from "./overview/kit";
import { PortfolioGate } from "./overview/States";
import { DirectStocks, FundCategories, Geography, MarketCap } from "./exposure/Sections";

/* Exposure: "what you really own". Looks through funds and stocks to the companies, sizes and sectors
   underneath. Stocks are classified exactly; each equity fund's split is estimated from its SEBI category,
   and the page says so. Facts only: Kosh never says what to buy or sell. */

export function ExposureView() {
  return (
    <PortfolioGate label="your exposure" skeleton={<ExposureSkeleton />}>
      {(d) => <ExposurePage d={d} />}
    </PortfolioGate>
  );
}

function ExposurePage({ d }: { d: Full }) {
  const x = d.exposure;
  if (!x || !x.available) return <NotReady />;
  if (!(x.equity_value > 0)) return <NoEquity />;
  return (
    <div className="space-y-12 sm:space-y-14">
      <Header x={x} />
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <MarketCap x={x} />
        <Geography x={x} />
      </div>
      <DirectStocks x={x} d={d} />
      <FundCategories x={x} />
      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
        Market values use today&apos;s prices. Kosh states facts about your holdings; it is not investment advice.
      </p>
    </div>
  );
}

function Header({ x }: { x: Exposure }) {
  const shown = useCountUp(x.equity_value, 1000);
  return (
    <header className="grid gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
      <div className="rise min-w-0">
        <p className="eyebrow">What you really own</p>
        <h1 className="mt-2 page-title">Exposure</h1>
        <p className="mt-3 max-w-xl text-base text-ink-2 sm:text-lg">
          Across your stocks and funds,{" "}
          <span className="num total-rule whitespace-nowrap font-display font-bold text-ink decoration-ink/60" aria-hidden>
            {inr(Math.round(shown))}
          </span>
          <span className="sr-only">{inr(x.equity_value)}</span> of equity.
        </p>
      </div>
      <Method x={x} />
    </header>
  );
}

/** How exact is this? Stocks are placed exactly, funds estimated; shown as a solid and a hatched part. */
function Method({ x }: { x: Exposure }) {
  const exact = Math.max(0, Math.min(1, x.coverage ?? 0));
  const exactPct = Math.round(exact * 100);
  return (
    <aside className="rise max-w-lg border-l-[3px] border-haldi py-1 pl-4 [--d:0.08s] lg:max-w-none" aria-labelledby="method-h">
      <h2 id="method-h" className="text-sm font-semibold text-ink">
        How exact is this?
      </h2>
      <div className="mt-2.5 flex h-2.5 overflow-hidden rounded-[3px] border border-ink" role="img" aria-label={`${exactPct}% classified exactly, ${100 - exactPct}% estimated`}>
        <span className="grow-x h-full bg-ink" style={{ width: `${exact * 100}%` }} />
        <span className="h-full flex-1" style={{ background: "repeating-linear-gradient(135deg, var(--color-card) 0 3px, var(--color-rule-strong) 3px 5px)" }} />
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-3 text-[0.8125rem]">
        <div>
          <dt className="flex items-center gap-1.5 text-ink-3">
            <span aria-hidden className="h-2 w-2 rounded-[2px] bg-ink" /> Exact
          </dt>
          <dd className="text-ink-2">
            <b className="num text-ink">{exactPct}%</b> · shares you hold
          </dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-ink-3">
            <span aria-hidden className="h-2 w-2 rounded-[2px] border border-ink/40" style={{ background: "repeating-linear-gradient(135deg, var(--color-card) 0 2px, var(--color-rule-strong) 2px 3.5px)" }} />{" "}
            Estimated
          </dt>
          <dd className="text-ink-2">
            <b className="num text-ink">{100 - exactPct}%</b> · your funds
          </dd>
        </div>
      </dl>
      <details className="group mt-2">
        <summary className="-ml-1 inline-flex min-h-10 list-none items-center gap-1.5 rounded-md px-1 text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink [&::-webkit-details-marker]:hidden">
          How we work this out
          <span aria-hidden className="text-ink-3 transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <ul className="mt-1 space-y-1.5 text-sm text-ink-2">
          {x.notes.map((n) => (
            <li key={n} className="relative pl-3.5 before:absolute before:left-0 before:top-[0.6em] before:h-1 before:w-1 before:rounded-full before:bg-ink-3">
              {n}
            </li>
          ))}
          <li className="relative pl-3.5 before:absolute before:left-0 before:top-[0.6em] before:h-1 before:w-1 before:rounded-full before:bg-ink-3">
            US stocks you hold and funds that invest abroad count as international. Debt, gold and hybrid funds aren&apos;t equity, so they&apos;re left out.
          </li>
        </ul>
      </details>
    </aside>
  );
}

function NotReady() {
  const { reload } = usePortfolio();
  const [busy, setBusy] = useState(false);
  return (
    <section className="rise mx-auto flex max-w-md flex-col items-center py-10 text-center" aria-labelledby="exp-h">
      <Kalam className="h-auto w-28" />
      <h1 id="exp-h" className="mt-5 page-title">
        Exposure isn&apos;t ready yet
      </h1>
      <p className="mt-2 text-ink-2">Kosh is still working out what your stocks and funds hold underneath. This usually takes a moment after a new statement.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={busy}
          className="btn-ghost"
          onClick={async () => {
            setBusy(true);
            try {
              await reload();
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Checking…" : "Check again"}
        </button>
        <Link href="/app/holdings" className="btn-quiet">
          See your holdings
        </Link>
      </div>
    </section>
  );
}

function NoEquity() {
  return (
    <section className="rise mx-auto flex max-w-md flex-col items-center py-10 text-center" aria-labelledby="exp-h">
      <Coins className="h-20 w-24" />
      <h1 id="exp-h" className="mt-5 page-title">
        No equity to look through
      </h1>
      <p className="mt-2 text-ink-2">Exposure breaks down the stocks and equity funds you hold. Your statement has neither, so there&apos;s nothing to break down here yet.</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/app/holdings" className="btn-primary">
          See your holdings
        </Link>
        <Link href="/app/upload" className="btn-ghost">
          Add another statement
        </Link>
      </div>
    </section>
  );
}

function ExposureSkeleton() {
  return (
    <div className="space-y-12">
      <div className="grid gap-x-14 gap-y-6 lg:grid-cols-[7fr_5fr] lg:items-end">
        <div>
          <div className="skeleton h-3 w-32" />
          <div className="skeleton mt-3 h-9 w-44" />
          <div className="skeleton mt-4 h-5 w-full max-w-md" />
        </div>
        <div className="border-l-[3px] border-rule pl-4">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton mt-3 h-2.5 w-full" />
          <div className="skeleton mt-3 h-8 w-3/4" />
        </div>
      </div>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[7fr_5fr]">
        <div>
          <div className="skeleton h-5 w-48" />
          <div className="skeleton mt-4 h-[18px] w-full" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex justify-between border-b border-rule py-3">
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-4 w-28" />
            </div>
          ))}
        </div>
        <div>
          <div className="skeleton h-5 w-40" />
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="skeleton h-14" />
            <div className="skeleton h-14" />
          </div>
          <div className="skeleton mt-4 h-3.5 w-full" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-card p-4">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton mt-3 h-7 w-16" />
          </div>
        ))}
      </div>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
        {[0, 1].map((c) => (
          <div key={c} className="space-y-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i}>
                <div className="flex justify-between">
                  <div className="skeleton h-4 w-36" />
                  <div className="skeleton h-4 w-16" />
                </div>
                <div className="skeleton mt-2 h-1.5 w-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
