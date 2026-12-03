"use client";

import Link from "next/link";
import { useState } from "react";
import { Gullak } from "./ui/Illustrations";
import { InsightEntry } from "./overview/InsightEntry";
import { GROUPS, insightGroup, rankInsights, type Full, type Group } from "./overview/kit";
import { PortfolioGate } from "./overview/States";

/* Insights: every fact Kosh noticed about the holdings, written as ledger entries and grouped by topic. */

export function InsightsView() {
  return (
    <PortfolioGate label="your insights" skeleton={<InsightsSkeleton />}>
      {(d) => <Insights d={d} />}
    </PortfolioGate>
  );
}

function Insights({ d }: { d: Full }) {
  const [filter, setFilter] = useState<Group | "all">("all");
  const items = rankInsights(d.insights);
  const groups = GROUPS.map((g) => ({ ...g, items: items.filter((i) => insightGroup(i) === g.key) })).filter((g) => g.items.length);
  const warn = items.filter((i) => i.tone === "warn").length;
  const shown = groups.filter((g) => filter === "all" || g.key === filter);

  return (
    <div className="space-y-8 sm:space-y-10">
      <header className="rise">
        <p className="eyebrow">Insights</p>
        <h1 className="mt-2 page-title">Worth knowing about your holdings</h1>
        <p className="mt-2 max-w-2xl text-ink-2">
          {items.length
            ? `${items.length} thing${items.length === 1 ? "" : "s"} Kosh noticed in your statement${warn ? `, ${warn} worth a closer look` : ""}. These are facts about what you own, not advice on what to buy or sell.`
            : "Facts about what you own, not advice on what to buy or sell."}
        </p>
      </header>

      {!items.length ? (
        <section className="rise relative flex flex-col items-start rounded-lg border border-rule bg-card py-10 pl-12 pr-6 sm:pl-16" aria-labelledby="none-h">
          <span aria-hidden className="absolute inset-y-0 left-6 w-[5px] border-x border-margin sm:left-8" />
          <Gullak className="h-20 w-20" />
          <h2 id="none-h" className="mt-4 section-title">
            Nothing stands out right now
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-ink-2">No high fees, no single holding dominating, no repeats across your funds. Kosh checks again whenever you add a newer statement.</p>
          <Link href="/app/upload" className="btn-ghost mt-5">
            Add a newer statement
          </Link>
        </section>
      ) : (
        <>
          {groups.length > 1 && (
            <div className="segmented" role="group" aria-label="Show insights about">
              <button type="button" className="seg min-h-10" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
                All <span className="num text-ink-3">{items.length}</span>
              </button>
              {groups.map((g) => (
                <button key={g.key} type="button" className="seg min-h-10" aria-pressed={filter === g.key} onClick={() => setFilter(g.key)}>
                  {g.label} <span className="num text-ink-3">{g.items.length}</span>
                </button>
              ))}
            </div>
          )}
          {shown.map((g, gi) => (
            <section key={g.key} aria-labelledby={`g-${g.key}`} className="rise grid gap-x-12 gap-y-2 border-t border-ink/70 pt-5 lg:grid-cols-[13rem_minmax(0,1fr)]" style={{ ["--d" as string]: `${Math.min(gi, 4) * 0.06}s` }}>
              <div>
                <h2 id={`g-${g.key}`} className="section-title">
                  {g.label}
                </h2>
                <p className="mt-0.5 text-sm text-ink-3">{g.blurb}</p>
              </div>
              <div className="min-w-0 space-y-4">
                {g.items.map((it) => (
                  <InsightEntry key={it.id} item={it} link={it.id === "regular-plans" ? { href: "/app/fees", label: "See what every fund costs" } : undefined} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">Kosh shows facts about your own investments. It is not investment advice.</p>
    </div>
  );
}

function InsightsSkeleton() {
  return (
    <div className="space-y-8">
      <div>
        <div className="skeleton h-3 w-16" />
        <div className="skeleton mt-4 h-9 w-96 max-w-full" />
        <div className="skeleton mt-3 h-4 w-80 max-w-full" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid gap-4 border-t border-rule pt-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
          <div className="skeleton h-5 w-28" />
          <div className="space-y-3">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-5 w-80 max-w-full" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-24 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
