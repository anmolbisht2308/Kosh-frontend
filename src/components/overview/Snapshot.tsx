import Link from "next/link";
import type { ReactNode } from "react";
import { inr, inrShort, pct, share, signedInr } from "@/lib/format";
import type { Full } from "./kit";

/* Ledger columns under the total: funds, stocks, fixed deposits (when there are any), fees, exposure.
   One ruled strip, not separate cards. */

function Cell({ href, label, value, children, i, className = "" }: { href?: string; label: string; value: ReactNode; children?: ReactNode; i: number; className?: string }) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="eyebrow">{label}</span>
        {href && (
          <span aria-hidden className="text-ink-3 transition-transform group-hover:translate-x-0.5">
            →
          </span>
        )}
      </span>
      <span className="num mt-2 block font-display text-[1.375rem] font-bold leading-tight text-ink sm:text-2xl">{value}</span>
      <span className="mt-1.5 block space-y-0.5 text-[0.8125rem] leading-snug text-ink-2">{children}</span>
    </>
  );
  const cls = `rise group block h-full bg-card p-4 sm:p-5 ${className}`;
  const style = { ["--d" as string]: `${0.08 + i * 0.05}s` };
  return href ? (
    <Link href={href} className={`${cls} hover:bg-sunk/60`} style={style}>
      {body}
    </Link>
  ) : (
    <div className={cls} style={style}>
      {body}
    </div>
  );
}

export function Snapshot({ d }: { d: Full }) {
  const gainPct = d.mf.invested ? d.mf.gain / d.mf.invested : null;
  const usList = d.holdings.us ?? [];
  const usCount = usList.length;
  const stockCount = d.stocks.count + usCount;
  const stockValue = d.stocks.value + (d.us?.value ?? 0);
  const stockDay = [...d.holdings.stocks, ...usList].reduce((t, s) => t + (s.day_change ?? 0), 0);
  const eq = d.equity_gain;
  const er = d.costs?.weighted_expense_ratio;
  const ex = d.exposure?.available ? d.exposure : null;
  const top = ex?.companies[0];
  const large = ex?.market_cap.find((m) => m.key === "large");
  const intl = ex?.geography.find((g) => g.key === "international");
  const fd = d.fd && d.fd.count > 0 ? d.fd : null;
  const n = fd ? 5 : 4;
  return (
    <section aria-label="Snapshot" className="overflow-hidden rounded-lg border border-rule">
      <div className={`grid grid-cols-1 gap-px bg-rule xs:grid-cols-2 ${fd ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        <Cell i={0} href="/app/holdings" label="Funds" value={inrShort(d.mf.value)}>
          <span className="block">
            {d.mf.count} fund{d.mf.count === 1 ? "" : "s"} &amp; ETFs
          </span>
          {d.mf.invested > 0 ? (
            <span className="block">
              <span className={`num font-semibold ${d.mf.gain >= 0 ? "text-gain" : "text-loss"}`}>
                {signedInr(Math.round(d.mf.gain))} ({pct(gainPct)})
              </span>
              <span className="block text-xs text-ink-3">
                Gain on funds with cost on statement{d.mf.cost_known_for < d.mf.count ? ` (${d.mf.cost_known_for} of ${d.mf.count})` : ""}
              </span>
            </span>
          ) : (
            <span className="block text-xs text-ink-3">Cost not on statement</span>
          )}
        </Cell>
        <Cell i={1} href="/app/holdings?tab=stocks" label="Stocks" value={stockCount ? inrShort(stockValue) : "—"}>
          {stockCount ? (
            <>
              <span className="block">
                {[d.stocks.count && `${d.stocks.count} Indian`, usCount && `${usCount} US`].filter(Boolean).join(" · ")} stock{stockCount === 1 ? "" : "s"}
              </span>
              {eq && eq.cost_known_for > 0 ? (
                <span className={`num block font-semibold ${eq.gain >= 0 ? "text-gain" : "text-loss"}`}>
                  {signedInr(Math.round(eq.gain))} {eq.invested ? `(${pct(eq.gain / eq.invested)})` : ""} <span className="font-normal text-ink-3">gain</span>
                </span>
              ) : (
                stockDay !== 0 && (
                  <span className={`num block font-semibold ${stockDay > 0 ? "text-gain" : "text-loss"}`}>
                    <span aria-hidden>{stockDay > 0 ? "▲ " : "▼ "}</span>
                    {signedInr(Math.round(stockDay))} <span className="font-normal text-ink-3">on the day</span>
                  </span>
                )
              )}
            </>
          ) : (
            <span className="block text-xs text-ink-3">Add a holdings statement from your broker to see your shares</span>
          )}
        </Cell>
        {fd && (
          <Cell i={2} href="/app/holdings#fd" label="Fixed deposits" value={inrShort(fd.value)}>
            <span className="block">
              {fd.count} deposit{fd.count === 1 ? "" : "s"} · <span className="num">{inrShort(fd.maturity_value)}</span> at maturity
            </span>
            {fd.value > fd.invested && (
              <span className="num block font-semibold text-gain">
                +{inr(Math.round(fd.value - fd.invested))} <span className="font-normal text-ink-3">interest so far</span>
              </span>
            )}
          </Cell>
        )}
        <Cell
          i={n - 2}
          href="/app/fees"
          label="Fees"
          value={
            d.costs && d.costs.yearly > 0 ? (
              <>
                {inr(d.costs.yearly)}
                <span className="font-sans text-sm font-medium text-ink-3"> a year</span>
              </>
            ) : (
              "—"
            )
          }
        >
          {er != null ? (
            <span className="block">
              <span className="num">{(er * 100).toFixed(2)}%</span> average expense ratio
            </span>
          ) : (
            <span className="block text-xs text-ink-3">Expense ratios aren&apos;t published for these funds</span>
          )}
        </Cell>
        {ex ? (
          <Cell i={n - 1} className={n === 5 ? "xs:col-span-2 lg:col-span-1" : ""} href="/app/exposure" label="Exposure" value={
              <>
                {share(large?.share ?? 0)}
                <span className="font-sans text-sm font-medium text-ink-3"> large cap</span>
              </>
            }>
            <span className="block">
              {ex.market_cap.filter((m) => m.key === "mid" || m.key === "small").map((m) => `${share(m.share)} ${m.key}`).join(" · ")}
              {intl ? ` · ${share(intl.share)} abroad` : ""}
            </span>
            {top && (
              <span className="block truncate text-xs text-ink-3">
                Biggest stock: {top.name} <span className="num">{share(top.share)}</span>
              </span>
            )}
          </Cell>
        ) : (
          <Cell i={n - 1} className={n === 5 ? "xs:col-span-2 lg:col-span-1" : ""} label="Exposure" value={<span className="text-ink-3">Coming soon</span>}>
            <span className="block text-xs text-ink-3">Large, mid and small cap; India and abroad; sectors of your shares</span>
          </Cell>
        )}
      </div>
    </section>
  );
}
