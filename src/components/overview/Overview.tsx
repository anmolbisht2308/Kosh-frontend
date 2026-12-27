"use client";

import { Accounts } from "./Accounts";
import { Allocation } from "./Allocation";
import { InsightsPreview } from "./InsightsPreview";
import { MoneyGlance } from "./MoneyGlance";
import { Movers } from "./Movers";
import { NetWorth } from "./NetWorth";
import { Snapshot } from "./Snapshot";
import { PortfolioGate } from "./States";

/* Overview: the net worth, how it moved, where it sits, and what is worth knowing. Read top to bottom. */

export function Overview() {
  return (
    <PortfolioGate label="your portfolio" skeleton={<OverviewSkeleton />}>
      {(d) => (
        <div className="space-y-10 sm:space-y-12">
          <NetWorth d={d} />
          <Snapshot d={d} />
          <MoneyGlance />
          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="min-w-0 space-y-10">
              <Allocation d={d} />
              <Movers d={d} />
            </div>
            <Accounts d={d} />
          </div>
          <InsightsPreview d={d} />
          <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
            Kosh shows facts about your own investments. It is not investment advice. Prices are end-of-day from AMFI and NSE.
          </p>
        </div>
      )}
    </PortfolioGate>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-10 sm:space-y-12">
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
        <div>
          <div className="skeleton h-3 w-28" />
          <div className="skeleton mt-4 h-12 w-64 max-w-full sm:h-14 sm:w-80" />
          <div className="skeleton mt-5 h-5 w-48" />
          <div className="skeleton mt-4 h-4 w-72 max-w-full" />
        </div>
        <div className="skeleton h-[190px] w-full" />
      </div>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule xs:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-card p-5">
            <div className="skeleton h-3 w-16" />
            <div className="skeleton mt-3 h-7 w-28" />
            <div className="skeleton mt-3 h-3 w-32 max-w-full" />
          </div>
        ))}
      </div>
      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div>
          <div className="skeleton h-5 w-44" />
          <div className="skeleton mt-5 h-[18px] w-full" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton mt-4 h-4 w-full" />
          ))}
        </div>
        <div>
          <div className="skeleton h-5 w-28" />
          <div className="skeleton mt-5 h-64 w-full" />
        </div>
      </div>
    </div>
  );
}
