"use client";

import Link from "next/link";
import { dateIN, inr, inrShort } from "@/lib/format";
import { monthName, useResource, type Glance } from "@/lib/money";

/* This month's spending, the SIP debits coming this week and insurance premiums due, linking to each page.
   Quietly absent if it can't load: the overview never waits on it. */

export function MoneyGlance() {
  const { data } = useResource<Glance>("/api/money/glance");
  if (!data) return null;
  const { spend, sips, premiums } = data;
  const urgent = premiums.filter((p) => p.status !== "due");
  return (
    <section aria-labelledby="glance-h">
      <h2 id="glance-h" className="sr-only">
        This month
      </h2>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule md:grid-cols-3">
        <Link href="/app/spend" className="group bg-card p-4 hover:bg-sunk/50 sm:p-5">
          <p className="eyebrow">Spent in {monthName(spend.month, true).split(" ")[0]}</p>
          {spend.count ? (
            <>
              <p className="num mt-2 text-xl font-bold">{inr(spend.spent)}</p>
              <p className="mt-1 text-xs text-ink-3">
                {spend.budget ? (spend.spent > spend.budget ? `${inrShort(spend.spent - spend.budget)} over the ${inrShort(spend.budget)} budget` : `of ${inrShort(spend.budget)} budget · ${inrShort(spend.budget - spend.spent)} left`) : spend.income ? `${inrShort(spend.income)} came in` : "Tap to see where it went"}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-2">Track spending: type &quot;250 swiggy&quot; or import a bank statement →</p>
          )}
        </Link>
        <Link href="/app/sips" className="bg-card p-4 hover:bg-sunk/50 sm:p-5">
          <p className="eyebrow">SIPs</p>
          {sips.plans ? (
            <>
              <p className="num mt-2 text-xl font-bold">{inr(sips.per_month_out)}<span className="text-sm font-normal text-ink-3"> a month</span></p>
              <p className="mt-1 text-xs text-ink-3">
                {sips.next_7_days.length ? `${inr(sips.next_7_days_total)} debits this week, first ${dateIN(sips.next_7_days[0].date)}` : "No debits this week"}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-2">Add your SIPs, RDs and PPF to see every debit coming up →</p>
          )}
        </Link>
        <Link href="/app/insurance" className="bg-card p-4 hover:bg-sunk/50 sm:p-5">
          <p className="eyebrow">Insurance</p>
          {premiums.length ? (
            <>
              <p className={`mt-2 text-xl font-bold ${urgent.length ? "text-loss" : ""}`}>
                {premiums.length} premium{premiums.length === 1 ? "" : "s"} {urgent.length ? "need attention" : "due soon"}
              </p>
              <p className="mt-1 truncate text-xs text-ink-3">
                {premiums[0].name} · {inr(premiums[0].premium)}
                {premiums[0].next_due && ` · ${dateIN(premiums[0].next_due)}`}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-2">Keep every policy, its cover and its next premium in one place →</p>
          )}
        </Link>
      </div>
    </section>
  );
}
