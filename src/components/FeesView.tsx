"use client";

import { useMemo, useState } from "react";
import type { Fund } from "@/lib/api";
import { inr, inrShort, tidyName } from "@/lib/format";
import { useCountUp } from "./ui/Charts";
import { Coins } from "./ui/Illustrations";
import { PlanStamp, type Full } from "./overview/kit";
import { PortfolioGate } from "./overview/States";

/* Fees: the expense tracker for funds. What they cost in rupees, what that adds up to, and what the Direct
   plan of the same fund charges. Facts only: Kosh never says what to buy or sell. */

const erText = (er: number) => `${(er * 100).toFixed(2)}%`;

type Row = { id: string; name: string; plan: Fund["plan"]; value: number; er: number | null; yearly: number | null; estimated: boolean };
type SortKey = "yearly" | "value" | "er" | "name";
const SORTS: { key: SortKey; label: string }[] = [
  { key: "yearly", label: "Fee a year" },
  { key: "value", label: "Value" },
  { key: "er", label: "Expense ratio" },
  { key: "name", label: "Name" },
];

export function FeesView() {
  return (
    <PortfolioGate label="your fees" skeleton={<FeesSkeleton />}>
      {(d) => <Fees d={d} />}
    </PortfolioGate>
  );
}

function Fees({ d }: { d: Full }) {
  const c = d.costs;
  const yearly = useCountUp(c?.yearly ?? 0, 1000);
  const fundValue = d.holdings.mf.reduce((t, f) => t + f.value, 0);
  const hasCosts = !!c && c.yearly > 0 && c.rows.length > 0;
  const coverage = c?.coverage ?? null;
  const switchRows = (c?.rows ?? []).filter((r) => (r.saving ?? 0) > 0).sort((a, b) => (b.saving ?? 0) - (a.saving ?? 0));

  if (!d.holdings.mf.length)
    return (
      <section className="rise mx-auto flex max-w-md flex-col items-center py-10 text-center" aria-labelledby="fees-h">
        <Coins className="h-20 w-24" />
        <h1 id="fees-h" className="mt-5 page-title">
          No funds to count fees on
        </h1>
        <p className="mt-2 text-ink-2">Fees here are mutual fund expense ratios. Your statement has no mutual funds or ETFs.</p>
      </section>
    );

  return (
    <div className="space-y-10 sm:space-y-12">
      <header className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
        <div className="rise min-w-0">
          <p className="eyebrow">Fees</p>
          {hasCosts ? (
            <>
              <h1 id="fees-h" className="mt-2 font-display text-[1.75rem] font-bold leading-[1.2] tracking-tight text-ink sm:text-[2.5rem]">
                Your funds cost about <span className="num total-rule decoration-ink/60">{inr(Math.round(yearly))}</span>
                <span className="sr-only"> ({inr(c.yearly)})</span> a year
              </h1>
              <p className="mt-3 max-w-xl text-ink-2">
                {c.weighted_expense_ratio != null && (
                  <>
                    That&apos;s a weighted expense ratio of <b className="num text-ink">{erText(c.weighted_expense_ratio)}</b>
                    {coverage != null && coverage < 0.995 ? (
                      <>
                        , worked out for <b className="num text-ink">{Math.round(coverage * 100)}%</b> of your fund value. ETFs and some funds don&apos;t publish it here.
                      </>
                    ) : (
                      " across all your funds."
                    )}
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <h1 id="fees-h" className="mt-2 page-title">
                Fees on your funds
              </h1>
              <p className="mt-3 max-w-xl text-ink-2">Expense ratios aren&apos;t published here for the funds you hold, so Kosh can&apos;t put a rupee figure on them yet. Your funds are listed below.</p>
            </>
          )}
        </div>
        <aside className="rise border-l-[3px] border-haldi py-1 pl-4 [--d:0.08s]" aria-labelledby="er-h">
          <h2 id="er-h" className="text-sm font-semibold text-ink">
            What is an expense ratio?
          </h2>
          <p className="mt-1 text-sm text-ink-2">
            It&apos;s the yearly fee a fund charges, as a share of what you hold in it. It comes out of the fund&apos;s NAV every day, so you never see a bill: it simply shows up as a little less return.
          </p>
        </aside>
      </header>

      {hasCosts && (
        <section aria-label="Fees in rupees" className="overflow-hidden rounded-lg border border-rule">
          <dl className="grid grid-cols-1 gap-px bg-rule sm:grid-cols-3">
            <Figure i={0} label="Every year" value={inr(c.yearly)} note={`On ${inrShort(fundValue)} in funds`} />
            <Figure i={1} label="Over 10 years" value={inr(c.ten_year_cost)} note="At today's value, before any growth" />
            <Figure
              i={2}
              label="Regular plans' extra"
              value={c.switch_saving > 0 ? `${inr(c.switch_saving)} a year` : "₹0"}
              note={c.switch_saving > 0 ? `Across ${switchRows.length} Regular plan${switchRows.length === 1 ? "" : "s"}` : "No Regular plans with a published Direct twin"}
            />
          </dl>
        </section>
      )}

      {switchRows.length > 0 && <SwitchSaving rows={switchRows} total={c!.switch_saving} />}

      <FundTable d={d} />

      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
        Expense ratios are each fund&apos;s latest published figure. Rupee amounts use what you hold today. Kosh states facts about your holdings; it is not investment advice.
      </p>
    </div>
  );
}

function Figure({ label, value, note, i }: { label: string; value: string; note: string; i: number }) {
  return (
    <div className="rise bg-card p-4 sm:p-5" style={{ ["--d" as string]: `${0.08 + i * 0.05}s` }}>
      <dt className="eyebrow">{label}</dt>
      <dd className="num mt-2 font-display text-[1.375rem] font-bold leading-tight text-ink sm:text-2xl">{value}</dd>
      <dd className="mt-1 text-[0.8125rem] text-ink-3">{note}</dd>
    </div>
  );
}

type CostRow = Full["costs"]["rows"][number];

/** Regular → Direct: the same fund's Direct plan, and the yearly difference on what is held. */
function SwitchSaving({ rows, total }: { rows: CostRow[]; total: number }) {
  const anyEstimated = rows.some((r) => r.estimated);
  return (
    <section aria-labelledby="sw-h" className="grid gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <div className="min-w-0">
        <p className="eyebrow text-haldi-ink">Regular vs Direct</p>
        <h2 id="sw-h" className="mt-2 font-display text-xl font-bold leading-snug text-ink sm:text-2xl">
          The Direct plans of the same funds charge about <span className="num">{inr(total)}</span> less a year
        </h2>
        <p className="mt-2 text-sm text-ink-2">
          A Regular plan&apos;s expense ratio includes a distributor&apos;s commission. The Direct plan is the same fund, holding the same shares, without it. This is the difference on what you hold today.
        </p>
      </div>
      <div className="relative min-w-0 rounded-lg border border-rule bg-card pl-10 pr-4 sm:pl-12 sm:pr-5">
        <span aria-hidden className="absolute inset-y-0 left-6 w-[5px] border-x border-margin sm:left-7" />
        <ul>
          {rows.map((r, i) => (
            <li key={r.id} className="rise grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 border-b border-rule py-3" style={{ ["--d" as string]: `${0.05 + i * 0.04}s` }}>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-ink [overflow-wrap:anywhere]">{tidyName(r.name)}</span>
                  <PlanStamp plan="regular" />
                </span>
                <span className="num mt-0.5 block text-xs text-ink-3">
                  {erText(r.expense_ratio)}
                  {r.estimated && "*"} vs {erText(r.direct_expense_ratio ?? 0)} Direct · {inr(r.value)} held
                </span>
              </span>
              <span className="num text-right text-sm font-semibold text-ink">
                {inr(r.saving)}
                <span className="block text-xs font-normal text-ink-3">a year</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="flex items-baseline justify-between gap-3 border-t border-ink/70 py-3 text-sm">
          <span className="font-semibold text-ink">Difference a year</span>
          <span className="num total-rule font-semibold text-ink">{inr(total)}</span>
        </p>
        {anyEstimated && (
          <p className="pb-3 text-xs text-ink-3">
            * Estimated. This Regular plan&apos;s expense ratio isn&apos;t published here, so Kosh takes the Direct plan&apos;s ratio and adds the gap between the two plans&apos; 1-year returns.
          </p>
        )}
      </div>
    </section>
  );
}

function FundTable({ d }: { d: Full }) {
  const [sort, setSort] = useState<SortKey>("yearly");
  const rows = useMemo<Row[]>(() => {
    const cost = new Map((d.costs?.rows ?? []).map((r) => [r.id, r]));
    const all: Row[] = d.holdings.mf.map((f) => {
      const r = cost.get(f.id);
      return { id: f.id, name: f.name, plan: f.plan, value: f.value, er: r?.expense_ratio ?? null, yearly: r?.yearly ?? null, estimated: !!r?.estimated };
    });
    const nullsLast = (a: number | null, b: number | null) => (a == null ? (b == null ? 0 : 1) : b == null ? -1 : b - a);
    return all.sort((a, b) =>
      sort === "name" ? tidyName(a.name).localeCompare(tidyName(b.name)) : sort === "value" ? b.value - a.value : sort === "er" ? nullsLast(a.er, b.er) || b.value - a.value : nullsLast(a.yearly, b.yearly) || b.value - a.value,
    );
  }, [d, sort]);
  const totalValue = rows.reduce((t, r) => t + r.value, 0);
  const totalYearly = rows.reduce((t, r) => t + (r.yearly ?? 0), 0);
  const missing = rows.filter((r) => r.er == null).length;

  return (
    <section aria-labelledby="all-h">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="all-h" className="section-title">
            Every fund
          </h2>
          <p className="mt-0.5 text-sm text-ink-3">
            {rows.length} fund{rows.length === 1 ? "" : "s"} and ETFs{missing ? `; ${missing} without a published expense ratio here` : ""}
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Sort funds by">
          {SORTS.map((s) => (
            <button key={s.key} type="button" className="seg min-h-10" aria-pressed={sort === s.key} onClick={() => setSort(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-ink/70">
        <div className="hidden grid-cols-[minmax(0,1fr)_8rem_7rem_7rem] gap-x-4 border-b border-rule py-2 text-xs font-semibold uppercase tracking-[0.1em] text-ink-3 md:grid" aria-hidden>
          <span>Fund</span>
          <span className="text-right">Value</span>
          <span className="text-right">Expense ratio</span>
          <span className="text-right">A year</span>
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 border-b border-rule py-3 md:grid-cols-[minmax(0,1fr)_8rem_7rem_7rem] md:items-center">
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-ink [overflow-wrap:anywhere]">{tidyName(r.name)}</span>
                <PlanStamp plan={r.plan} />
              </span>
              <span className="num text-right text-ink-2 md:order-none">
                <span className="text-xs text-ink-3 md:hidden">Value </span>
                {inr(r.value)}
              </span>
              <span className="num col-span-2 flex justify-between gap-3 text-sm md:col-span-1 md:block md:text-right">
                <span className="text-ink-2">
                  <span className="text-xs text-ink-3 md:hidden">Expense ratio </span>
                  {r.er != null ? (
                    <>
                      {erText(r.er)}
                      {r.estimated && <span title="Estimated from the Direct plan">*</span>}
                    </>
                  ) : (
                    <span className="text-ink-3">Not published</span>
                  )}
                </span>
                <span className="font-semibold text-ink md:hidden">{r.yearly != null ? `${inr(r.yearly)} a year` : "—"}</span>
              </span>
              <span className="num hidden text-right font-semibold text-ink md:block">{r.yearly != null ? inr(r.yearly) : <span className="font-normal text-ink-3">—</span>}</span>
            </li>
          ))}
        </ul>
        <p className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-t border-ink/70 py-3 text-sm font-semibold text-ink md:grid-cols-[minmax(0,1fr)_8rem_7rem_7rem]">
          <span>Total</span>
          <span className="num text-right">{inr(totalValue)}</span>
          <span className="hidden md:block" />
          <span className="num col-span-2 text-right md:col-span-1">
            <span className="total-rule">{inr(totalYearly)}</span>
            <span className="font-normal text-ink-3 md:hidden"> a year</span>
          </span>
        </p>
        {rows.some((r) => r.estimated) && <p className="text-xs text-ink-3">* Estimated from the Direct plan&apos;s expense ratio and the gap between the two plans&apos; returns.</p>}
      </div>
    </section>
  );
}

function FeesSkeleton() {
  return (
    <div className="space-y-10">
      <div>
        <div className="skeleton h-3 w-14" />
        <div className="skeleton mt-4 h-10 w-[28rem] max-w-full" />
        <div className="skeleton mt-4 h-4 w-80 max-w-full" />
      </div>
      <div className="skeleton h-28 w-full" />
      <div className="space-y-3">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="skeleton h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
