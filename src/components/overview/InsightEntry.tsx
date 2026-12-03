import Link from "next/link";
import type { Insight } from "@/lib/api";
import { inr, tidyName } from "@/lib/format";

/* One insight written as a ledger entry: a tone mark (icon + word, never colour alone), the fact in a
   sentence, then the figures behind it as ruled rows. */

export function ToneMark({ tone }: { tone: Insight["tone"] }) {
  return tone === "warn" ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-haldi-ink">
      <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
        <path d="M8 1.8 15 14H1Z" fill="var(--color-haldi-soft)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 6v3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="8" cy="11.6" r="0.95" fill="currentColor" />
      </svg>
      Worth a look
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink-3">
      <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
        <circle cx="8" cy="8" r="6.6" fill="var(--color-sunk)" stroke="currentColor" strokeWidth="1.4" />
        <path d="M8 7.2v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
      </svg>
      Good to know
    </span>
  );
}

const rowFigure = (r: Insight["rows"][number]) =>
  r.yearly != null ? (
    <span className="num font-semibold text-ink">
      {inr(r.yearly)}
      <span className="font-normal text-ink-3"> a year</span>
    </span>
  ) : r.value != null ? (
    <span className="num text-ink-2">{inr(r.value)}</span>
  ) : null;

/** Full entry, for the Insights page. */
export function InsightEntry({ item, headingLevel = 3, link }: { item: Insight; headingLevel?: 2 | 3; link?: { href: string; label: string } }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const hasYearly = item.rows.some((r) => r.yearly != null);
  return (
    <article className={`relative border-l-[3px] py-5 pl-4 sm:pl-6 ${item.tone === "warn" ? "border-haldi" : "border-rule-strong"}`}>
      <ToneMark tone={item.tone} />
      <H className="mt-1.5 text-[1.0625rem] font-semibold leading-snug text-ink sm:text-lg">{item.title}</H>
      <p className="mt-1.5 max-w-2xl text-sm text-ink-2">{item.body}</p>
      {item.rows.length > 0 && (
        <ul className="mt-4 max-w-3xl border-t border-rule" aria-label={`Holdings in “${item.title}”`}>
          {item.rows.map((r, n) => (
            <li key={`${r.name}-${n}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 border-b border-rule py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block text-ink [overflow-wrap:anywhere]">{tidyName(r.name)}</span>
                {(r.detail || (hasYearly && r.value != null)) && (
                  <span className="num block text-xs text-ink-3">
                    {[r.detail, hasYearly && r.value != null ? `${inr(r.value)} held` : null].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
              <span className="text-right">{rowFigure(r)}</span>
            </li>
          ))}
        </ul>
      )}
      {link && (
        <Link href={link.href} className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          {link.label}
          <span aria-hidden className="ml-1">
            →
          </span>
        </Link>
      )}
    </article>
  );
}
