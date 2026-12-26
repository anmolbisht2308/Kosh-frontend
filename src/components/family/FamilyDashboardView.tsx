"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Kalam } from "../ui/Illustrations";
import { StackBar, useCountUp } from "../ui/Charts";
import { assetColor } from "../overview/kit";
import { inr, inrShort, pct, share, signedInr, tidyName, tone } from "@/lib/format";
import { relationLabel, useFamily, useFamilyDashboard, type FamilyDashboard, type MemberView } from "@/lib/family";
import { Avatar, FamilyTabs, MAIN } from "./parts";

/* The family's money in one place: the combined total, each linked person's share of it, where it all
   sits, and the biggest holdings with who holds them. Built only from accepted links; a member showing
   the sample portfolio is listed but never added to the totals. */

const KIND: Record<string, string> = { mf: "Fund", stocks: "Stock", us: "US stock", crypto: "Crypto", bonds: "Bond", nps: "NPS", fd: "Fixed deposit" };

export function FamilyDashboardView() {
  const { data, error, reload } = useFamilyDashboard();
  const fam = useFamily().data;
  const incoming = fam?.incoming.length ?? 0;

  // the tree links here with #m-<id>: bring that person into view once the page has drawn
  useEffect(() => {
    if (!data || typeof window === "undefined" || !window.location.hash) return;
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [data]);

  return (
    <main className={MAIN} aria-busy={!data && !error}>
      <header>
        <p className="eyebrow">Family</p>
        <h1 className="page-title mt-1">Family dashboard</h1>
        <div className="mt-4">
          <FamilyTabs incoming={incoming} />
        </div>
      </header>
      {data ? (
        <Body d={data} />
      ) : error ? (
        <section role="alert" className="rise mx-auto mt-8 flex max-w-md flex-col items-center py-12 text-center">
          <Kalam className="h-auto w-28" />
          <h2 className="mt-5 section-title">Couldn&apos;t load the family dashboard</h2>
          <p className="mt-1.5 text-sm text-ink-2">{error}</p>
          <button onClick={reload} className="btn-ghost mt-5">
            Try again
          </button>
        </section>
      ) : (
        <Skeleton />
      )}
    </main>
  );
}

function Body({ d }: { d: FamilyDashboard }) {
  const others = d.members.filter((m) => m.relation !== "self");
  if (!others.length)
    return (
      <section className="rise mx-auto mt-10 flex max-w-md flex-col items-center py-10 text-center">
        <Kalam className="h-auto w-28" />
        <h2 className="mt-5 section-title">No one linked yet</h2>
        <p className="mt-1.5 text-sm text-ink-2">Add a family member by email from the family tree. Once they accept, this page adds up everyone&apos;s investments.</p>
        <Link href="/app/family" className="btn-primary mt-5">
          Go to the family tree
        </Link>
      </section>
    );
  return (
    <div className="mt-8 space-y-10 sm:space-y-12">
      <Total d={d} />
      <Members d={d} />
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Allocation d={d} />
        <Holdings d={d} />
      </div>
      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
        Each person&apos;s figures come from the statements they uploaded, priced the same way as their own dashboard. Kosh shows facts, not investment advice.
      </p>
    </div>
  );
}

function Total({ d }: { d: FamilyDashboard }) {
  const shown = useCountUp(d.total);
  const before = d.total - d.day_change;
  const people = d.counted;
  return (
    <section aria-labelledby="fam-total" className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div>
        <h2 id="fam-total" className="eyebrow">
          Family net worth
        </h2>
        <p className="num mt-2 font-display text-4xl font-bold leading-none text-ink sm:text-5xl">
          <span className="total-rule">{inr(shown)}</span>
        </p>
        <p className={`num mt-3 text-sm font-medium ${tone(d.day_change)}`}>
          {d.day_change >= 0 ? "▲" : "▼"} {signedInr(d.day_change)} today {before > 0 ? `(${pct(d.day_change / before, 2)})` : ""}
        </p>
        <p className="mt-1 text-sm text-ink-3">
          Across {people} {people === 1 ? "person" : "people"}
          {d.shared_holdings ? ` · ${d.shared_holdings} holding${d.shared_holdings === 1 ? "" : "s"} owned by more than one of you` : ""}
        </p>
      </div>
      {d.invested != null && d.gain != null && (
        <dl className="grid grid-cols-2 gap-x-8 gap-y-1 border-l border-rule pl-5 text-sm sm:text-right">
          <dt className="text-ink-3">Invested</dt>
          <dd className="num font-semibold text-ink">{inrShort(d.invested)}</dd>
          <dt className="text-ink-3">Gain</dt>
          <dd className={`num font-semibold ${tone(d.gain)}`}>
            {signedInr(d.gain)} <span className="text-xs">{d.invested ? pct(d.gain / d.invested) : ""}</span>
          </dd>
          <dd className="col-span-2 text-xs text-ink-3">for holdings whose statement gives a cost</dd>
        </dl>
      )}
    </section>
  );
}

function Members({ d }: { d: FamilyDashboard }) {
  return (
    <section aria-labelledby="fam-members">
      <h2 id="fam-members" className="section-title">
        Everyone
      </h2>
      <p className="mt-0.5 text-sm text-ink-3">Each person&apos;s portfolio and their share of the family&apos;s total.</p>
      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {d.members.map((m, i) => (
          <MemberRow key={m.user_id} m={m} i={i} />
        ))}
      </ul>
    </section>
  );
}

function MemberRow({ m, i }: { m: MemberView; i: number }) {
  const self = m.relation === "self";
  const who = self ? "You" : relationLabel(m.relation);
  const status = m.empty ? "No statements yet" : m.is_demo ? "Showing the sample portfolio, not counted" : null;
  return (
    <li id={`m-${m.user_id}`} className="rise scroll-mt-32 py-4" style={{ ["--d" as string]: `${0.04 * i}s` }}>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
          <Avatar name={m.name} self={self} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-ink">
              {m.name} <span className="font-normal text-ink-3">· {who}</span>
            </p>
            {status ? (
              <p className="text-xs text-ink-3">{status}</p>
            ) : (
              <div className="mt-1.5 flex items-center gap-2">
                <span className="h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-sunk" aria-hidden>
                  <span className="grow-x block h-full rounded-full bg-ink" style={{ width: `${(m.share ?? 0) * 100}%` }} />
                </span>
                <span className="num shrink-0 text-xs text-ink-3">{m.share != null ? `${share(m.share)} of family` : ""}</span>
              </div>
            )}
          </div>
          {!m.empty && (
            <div className="shrink-0 text-right">
              <p className="num font-semibold text-ink">{inrShort(m.total)}</p>
              <p className={`num text-xs ${tone(m.day_change)}`}>{signedInr(m.day_change)} today</p>
            </div>
          )}
          {!m.empty && (
            <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M4 6l4 4 4-4" />
            </svg>
          )}
        </summary>
        {!m.empty && (
          <div className="mt-4 grid gap-6 pl-[3.25rem] sm:grid-cols-2">
            <div>
              <p className="eyebrow">Biggest holdings</p>
              <ul className="mt-2 space-y-1.5 text-sm">
                {(m.top ?? []).map((h, k) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span className="truncate text-ink-2">{tidyName(h.name)}</span>
                    <span className="num shrink-0 text-ink">{inrShort(h.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <dl className="grid grid-cols-[auto_1fr] content-start gap-x-6 gap-y-1.5 text-sm">
              <dt className="text-ink-3">Accounts</dt>
              <dd className="num text-right text-ink">{m.accounts}</dd>
              <dt className="text-ink-3">Holdings</dt>
              <dd className="num text-right text-ink">{m.holdings_count}</dd>
              {m.invested != null && (
                <>
                  <dt className="text-ink-3">Invested</dt>
                  <dd className="num text-right text-ink">{inrShort(m.invested)}</dd>
                  <dt className="text-ink-3">Gain</dt>
                  <dd className={`num text-right ${tone(m.gain)}`}>{signedInr(m.gain)}</dd>
                </>
              )}
            </dl>
          </div>
        )}
      </details>
    </li>
  );
}

function Allocation({ d }: { d: FamilyDashboard }) {
  if (!d.allocation.length) return null;
  const parts = d.allocation.map((a) => ({ ...a, color: assetColor(a.key) }));
  return (
    <section aria-labelledby="fam-alloc" className="min-w-0">
      <h2 id="fam-alloc" className="section-title">
        Where the family&apos;s money is
      </h2>
      <div className="mt-5">
        <StackBar parts={parts} height={18} />
      </div>
      <ul className="mt-5 divide-y divide-rule border-y border-rule">
        {parts.map((a) => (
          <li key={a.key} className="flex items-center gap-3 py-2.5 text-sm">
            <span aria-hidden className="size-3 shrink-0 rounded-[3px] border border-ink" style={{ background: a.color }} />
            <span className="flex-1 text-ink">{a.label}</span>
            <span className="num w-12 text-right text-ink-3">{share(a.share)}</span>
            <span className="num w-20 text-right font-medium text-ink">{inrShort(a.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Holdings({ d }: { d: FamilyDashboard }) {
  if (!d.holdings.length) return null;
  return (
    <section aria-labelledby="fam-hold" className="min-w-0">
      <h2 id="fam-hold" className="section-title">
        Biggest family holdings
      </h2>
      <p className="mt-0.5 text-sm text-ink-3">The same fund or share held by several of you is added together.</p>
      <ul className="mt-4 divide-y divide-rule border-y border-rule">
        {d.holdings.slice(0, 12).map((h, i) => (
          <li key={`${h.kind}:${h.name}:${i}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-3">
            <span className="truncate font-medium text-ink" title={h.name}>
              {tidyName(h.name)}
            </span>
            <span className="num text-right font-semibold text-ink">{inrShort(h.value)}</span>
            <span className="truncate text-xs text-ink-3">
              {KIND[h.kind] ?? "Holding"} · {h.owners.map((o) => `${o.name} ${inrShort(o.value)}`).join(" · ")}
            </span>
            {h.owners.length > 1 ? <span className="badge justify-self-end">{h.owners.length} of you</span> : <span />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Skeleton() {
  return (
    <div className="mt-8 space-y-10">
      <div>
        <div className="skeleton h-3 w-32" />
        <div className="skeleton mt-3 h-12 w-64 max-w-full" />
        <div className="skeleton mt-3 h-4 w-40" />
      </div>
      <div className="divide-y divide-rule border-y border-rule">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 py-4">
            <div className="skeleton size-10 rounded-full" />
            <div className="flex-1">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton mt-2 h-2 w-48 max-w-full" />
            </div>
            <div className="skeleton h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
