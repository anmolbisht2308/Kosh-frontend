"use client";

import Link from "next/link";
import { dateIN, inr, inrShort, signedInr, tidyName, tone, units } from "@/lib/format";
import { useResource } from "@/lib/money";
import type { TaxClass, TaxReport } from "@/lib/planning";
import { EmptyCard } from "./money/kit";

/* Tax: capital gains worked out from the person's own fund transactions (oldest units first, the way
   redemptions really work), the ₹1.25 lakh of long-term equity gains that's tax-free each year, a plan
   for booking that much, units that turn long-term soon, and losses that could offset gains. */

const CLASS: Record<TaxClass, string> = { equity: "Equity", debt: "Debt", other: "Gold / intl / other" };
type Full = Extract<TaxReport, { empty: false }>;

export function TaxView() {
  const { data, error, reload } = useResource<TaxReport>("/api/tax");
  if (!data && error)
    return (
      <div className="panel p-6 text-sm text-ink-2" role="alert">
        {error}{" "}
        <button className="btn-quiet" onClick={reload}>
          Try again
        </button>
      </div>
    );
  if (!data) return <div className="skeleton h-96 w-full" />;
  if (data.empty)
    return (
      <EmptyCard
        title="Add a statement to see your capital gains"
        action={
          <Link href="/app/upload" className="btn-thread">
            Add statements
          </Link>
        }
      >
        Kosh works out gains from the purchase and redemption history in your mutual fund statement, so it needs one first.
      </EmptyCard>
    );
  return <Report d={data} />;
}

function Report({ d }: { d: Full }) {
  const used = d.exemption.used / d.exemption.limit;
  const booked = d.booked.equity_st + d.booked.equity_lt + d.booked.slab + d.booked.other_lt;
  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">
            Tax · {d.fy.label} · {d.fy.days_left} days to 31 March
          </p>
          <h1 className="page-title mt-2">Capital gains &amp; harvesting</h1>
          <p className="mt-2 max-w-2xl text-ink-2">From your own fund transactions, oldest units first, at today&apos;s NAV. Rules for {d.fy.label}: equity held over 12 months is long-term at 12.5% above ₹1.25 lakh a year; shorter is 20%.</p>
        </div>
      </header>

      {/* the headline: how much of this year's tax-free ₹1.25 lakh is left */}
      <section className="glass-dark relative overflow-hidden rounded-xl p-6 sm:p-8" aria-label="Tax-free long-term gains this year">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 left-10 size-64 rounded-full bg-sky-400/20 blur-3xl" />
        <div className="relative grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">Tax-free long-term gains left in {d.fy.label}</p>
            <p className="hero-num mt-3 text-5xl text-white sm:text-6xl">{inr(d.exemption.left)}</p>
            <p className="mt-2 text-sm text-white/75">
              of {inr(d.exemption.limit)} · {inr(d.exemption.used)} booked so far this year
            </p>
            <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/15" role="meter" aria-label="Share of the exemption used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(used * 100)}>
              <span className="fill-bar block h-full rounded-full bg-[linear-gradient(90deg,#fbbf24,#f472b6)]" style={{ width: `${Math.max(2, Math.min(100, used * 100))}%` }} />
            </div>
          </div>
          {d.harvest.length > 0 ? (
            <div className="rounded-lg border border-white/15 bg-white/10 p-4 md:w-72">
              <p className="text-sm text-white/80">Booking the plan below would use</p>
              <p className="hero-num mt-1 text-2xl text-white">{inr(d.harvest_gain)}</p>
              <p className="mt-1 text-xs text-white/70">and lift your cost, saving up to {inr(d.harvest.reduce((a, h) => a + h.tax_saved_later, 0))} of tax when you sell later.</p>
            </div>
          ) : (
            <p className="max-w-xs text-sm text-white/75">{d.exemption.left > 0 ? "None of your funds has long-term gains to book right now." : "This year's exemption is used up."}</p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule xs:grid-cols-2 lg:grid-cols-4">
        <Stat label={`Booked in ${d.fy.label}`} value={signedInr(booked)} tone={booked} note={`${d.sales.length} sale${d.sales.length === 1 ? "" : "s"} from your statements`} />
        <Stat label="Short-term equity" value={signedInr(d.booked.equity_st)} tone={d.booked.equity_st} note="taxed at 20%" />
        <Stat label="Long-term equity" value={signedInr(d.booked.equity_lt)} tone={d.booked.equity_lt} note="12.5% above ₹1.25 lakh" />
        <Stat label="Estimated tax on these" value={inr(d.tax_on_booked)} note={d.booked.slab ? `plus slab-rate tax on ${inr(d.booked.slab)}` : "before any slab-rate gains"} />
      </div>

      {d.harvest.length > 0 && (
        <section aria-labelledby="harvest-title">
          <h2 id="harvest-title" className="section-title">
            Book {inrShort(d.harvest_gain)} of gains tax-free
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-ink-2">
            Redeem these units and buy the same fund back the next day. You pay no tax on gains inside the ₹1.25 lakh, and your new purchase price is higher, so less is taxed when you finally sell. Units are taken oldest first, so only these long-term ones are sold.
          </p>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {d.harvest.map((h, i) => (
              <li key={h.fund} className="card lift p-4 sm:p-5" style={{ ["--d" as string]: `${0.1 + i * 0.08}s` }}>
                <p className="font-medium leading-snug text-ink">{tidyName(h.fund)}</p>
                <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-ink-3">Redeem</dt>
                    <dd className="num font-semibold">{units(h.units)} units</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-3">About</dt>
                    <dd className="num font-semibold">{inr(h.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-3">Gain booked</dt>
                    <dd className="num font-semibold text-gain">{inr(h.gain)}</dd>
                  </div>
                </dl>
                <p className="mt-3 rounded-md bg-gain-soft px-3 py-2 text-xs text-gain">Saves up to {inr(h.tax_saved_later)} of tax later</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-3">Check for an exit load before you redeem (most equity funds charge none after a year). The plan stops 2% short of the limit because NAVs move before your redemption is processed.</p>
        </section>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="soon-title" className="panel p-5 sm:p-6">
          <h2 id="soon-title" className="section-title">
            Turning long-term soon
          </h2>
          <p className="mt-1 text-sm text-ink-2">Selling these before the date means short-term tax at 20%; after it, 12.5% and inside the yearly exemption.</p>
          {d.soon.length ? (
            <ul className="mt-4 divide-y divide-rule">
              {d.soon.map((s) => (
                <li key={`${s.fund}${s.on}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{tidyName(s.fund)}</p>
                    <p className="text-xs text-ink-3">
                      {units(s.units)} units · gain {inr(s.gain)}
                      {s.lots > 1 && s.last ? ` · ${s.lots} purchases, the last on ${dateIN(s.last)}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="num text-sm font-semibold">{s.lots > 1 ? "from " : ""}{dateIN(s.on)}</p>
                    <p className="text-xs text-ink-3">in {s.days} day{s.days === 1 ? "" : "s"}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-md bg-sunk px-3 py-3 text-sm text-ink-3">No units with gains turn long-term in the next 60 days.</p>
          )}
        </section>

        <section aria-labelledby="loss-title" className="panel p-5 sm:p-6">
          <h2 id="loss-title" className="section-title">
            Losses that could offset gains
          </h2>
          <p className="mt-1 text-sm text-ink-2">A booked short-term loss can be set off against any capital gain; a long-term loss only against long-term gains. Unused losses carry forward 8 years if you file on time.</p>
          {d.losses.length ? (
            <ul className="mt-4 divide-y divide-rule">
              {d.losses.map((l) => (
                <li key={l.fund} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{tidyName(l.fund)}</p>
                    <p className="text-xs text-ink-3">
                      {CLASS[l.class]}
                      {l.short > 0 && ` · short-term ${inr(l.short)}`}
                      {l.long > 0 && ` · long-term ${inr(l.long)}`}
                    </p>
                  </div>
                  <p className="num shrink-0 text-sm font-semibold text-loss">−{inr(l.loss)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-md bg-sunk px-3 py-3 text-sm text-ink-3">None of your funds is at a loss worth booking.</p>
          )}
        </section>
      </div>

      <section aria-labelledby="funds-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="funds-title" className="section-title">
            If you sold everything today
          </h2>
          <p className="text-sm text-ink-2">
            Equity tax about <span className="num font-semibold text-ink">{inr(d.unrealized.equity_tax_if_sold)}</span>
          </p>
        </div>
        <div className="panel mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs text-ink-3">
                <th className="px-4 py-3 font-medium">Fund</th>
                <th className="px-4 py-3 font-medium">Taxed as</th>
                <th className="px-4 py-3 text-right font-medium">Short-term gain</th>
                <th className="px-4 py-3 text-right font-medium">Long-term gain</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {d.funds.map((f) => (
                <tr key={f.id} className="transition-colors hover:bg-white/60">
                  <td className="px-4 py-3">
                    <p className="font-medium leading-snug">{tidyName(f.name)}</p>
                    <p className="num text-xs text-ink-3">
                      {inr(f.value)}
                      {f.locked_value > 0 && ` · ${inr(f.locked_value)} still in the 3-year ELSS lock-in`}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-ink-2">{CLASS[f.class]}</td>
                  <td className={`num px-4 py-3 text-right ${tone(f.st_gain)}`}>{signedInr(f.st_gain)}</td>
                  <td className={`num px-4 py-3 text-right ${tone(f.lt_gain)}`}>{signedInr(f.lt_gain)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.no_history.length > 0 && (
          <p className="mt-3 text-xs text-ink-3">
            Not counted: {d.no_history.map((n) => `${tidyName(n.name)} (${n.why})`).join("; ")}. Stocks are left out because broker statements give an average price but not purchase dates
            {d.stocks.count ? `; their gain on paper is ${signedInr(d.stocks.gain)}` : ""}.
          </p>
        )}
      </section>

      {d.sales.length > 0 && (
        <section aria-labelledby="sales-title">
          <h2 id="sales-title" className="section-title">
            Sales in {d.fy.label}
          </h2>
          <ul className="panel mt-3 divide-y divide-rule">
            {d.sales.map((s, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{tidyName(s.fund)}</p>
                  <p className="text-xs text-ink-3">
                    {dateIN(s.sold)} · {units(s.units)} units · {s.term}-term {CLASS[s.class].toLowerCase()}
                  </p>
                </div>
                <p className={`num shrink-0 font-semibold ${tone(s.gain)}`}>{signedInr(s.gain)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs leading-relaxed text-ink-3">
        Worked out from your statements for your own planning; your fund house&apos;s capital gains statement is what to file with. Units bought before 1 Feb 2018 use the 31 Jan 2018 NAV where it&apos;s higher (grandfathering). Debt funds bought from April 2023 are taxed at your slab rate. Kosh isn&apos;t a tax adviser.
      </p>
    </div>
  );
}

function Stat({ label, value, note, tone: t }: { label: string; value: string; note?: string; tone?: number }) {
  return (
    <div className="min-w-0 p-4 sm:p-5">
      <p className="eyebrow">{label}</p>
      <p className={`num mt-2 truncate font-display text-2xl font-bold tracking-tight ${t == null ? "text-ink" : tone(t)}`}>{value}</p>
      {note && <p className="mt-1 text-xs leading-snug text-ink-3">{note}</p>}
    </div>
  );
}
