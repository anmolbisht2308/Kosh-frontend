import Link from "next/link";
import { inr, inrShort, share } from "@/lib/format";
import { SectionHead } from "./States";
import { accountName, type Full } from "./kit";

/* Where the money sits: each broker's demat and the fund folios, written on a ledger page. Every row is
   exactly two ruled lines (2 × 2rem) so the text sits on the page's own rules. */
export function Accounts({ d }: { d: Full }) {
  const rows = d.accounts.filter((a) => a.value > 0 || a.count > 0).sort((a, b) => b.value - a.value);
  if (!rows.length) return null;
  const total = rows.reduce((t, a) => t + a.value, 0);
  return (
    <section aria-labelledby="acc-h">
      <SectionHead id="acc-h" title="Accounts" sub={`${rows.length} place${rows.length === 1 ? "" : "s"} your money sits`} />
      <div className="ledger mt-4 overflow-hidden rounded-lg border border-rule pl-10 pr-4 sm:pl-12 sm:pr-5">
        <ul>
          {rows.map((a, i) => {
            const n = accountName(a);
            const unit = a.kind === "folios" ? "fund" : a.kind === "crypto" ? "coin" : "holding";
            return (
              <li key={a.label} className="rise grid h-16 grid-cols-[minmax(0,1fr)_auto] grid-rows-2 items-end gap-x-4 leading-none" style={{ ["--d" as string]: `${0.05 + i * 0.04}s` }}>
                <span className="truncate pb-2 font-medium text-ink" title={n.printed}>
                  {n.name}
                </span>
                <span className="num pb-2 text-right font-semibold text-ink">{inrShort(a.value)}</span>
                <span className="num truncate pb-2.5 text-xs text-ink-3">{[n.where, n.tail, `${a.count} ${unit}${a.count === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</span>
                <span className="num pb-2.5 text-right text-xs text-ink-3">{total ? share(a.value / total) : ""}</span>
              </li>
            );
          })}
        </ul>
        <p className="flex h-8 items-end justify-between gap-3 pb-2 text-sm leading-none">
          <span className="font-semibold text-ink">Across all accounts</span>
          <span className="num total-rule font-semibold text-ink">{inr(total)}</span>
        </p>
      </div>
      {!d.is_demo && (
        <p className="mt-2 text-sm">
          <Link href="/app/upload?type=fd" className="font-semibold text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink">
            + Add a fixed deposit
          </Link>
        </p>
      )}
    </section>
  );
}
