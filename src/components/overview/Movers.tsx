import Link from "next/link";
import type { Fund } from "@/lib/api";
import { pct, signedInr, tidyName } from "@/lib/format";
import { SectionHead } from "./States";
import { PlanStamp, type Full } from "./kit";

type Mover = Full["movers"][number];
type Lookup = { plan: (id: string) => Fund["plan"] | undefined; symbol: (id: string) => string | null | undefined };

function MoverRow({ m, i, look }: { m: Mover; i: number; look: Lookup }) {
  const prev = m.value - m.day_change;
  const plan = look.plan(m.id);
  const up = m.day_change > 0;
  return (
    <li className="rise" style={{ ["--d" as string]: `${0.05 + i * 0.04}s` }}>
      <Link href="/app/holdings" className="-mx-2 grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-md px-2 py-2 hover:bg-sunk">
        <span className="min-w-0">
          <span className="block truncate text-sm text-ink">{tidyName(m.name)}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-3">{m.kind === "stock" ? <span>{look.symbol(m.id) ?? "Stock"}</span> : m.kind === "us" ? <span>{look.symbol(m.id) ?? "US stock"} · US</span> : m.kind === "crypto" ? <span>{look.symbol(m.id) ?? "Crypto"} · Crypto</span> : plan ? <PlanStamp plan={plan} /> : <span>Fund</span>}</span>
        </span>
        <span className={`num text-right text-sm font-semibold ${up ? "text-gain" : "text-loss"}`}>
          <span aria-hidden>{up ? "▲ " : "▼ "}</span>
          {signedInr(Math.round(m.day_change))}
          {prev > 0 && <span className="block text-xs font-medium">{pct(m.day_change / prev, 2)}</span>}
        </span>
      </Link>
    </li>
  );
}

function MoverList({ title, items, none, look }: { title: string; items: Mover[]; none: string; look: Lookup }) {
  return (
    <div className="min-w-0">
      <h3 className="eyebrow border-b border-rule pb-2">{title}</h3>
      {items.length ? (
        <ul className="mt-1 divide-y divide-rule">
          {items.map((m, i) => (
            <MoverRow key={m.id} m={m} i={i} look={look} />
          ))}
        </ul>
      ) : (
        <p className="py-3 text-sm text-ink-3">{none}</p>
      )}
    </div>
  );
}

/** Today's biggest rupee moves, up and down, each a way into Holdings. */
export function Movers({ d }: { d: Full }) {
  if (!d.movers.length) return null;
  const funds = new Map(d.holdings.mf.map((f) => [f.id, f.plan]));
  const stocks = new Map([...d.holdings.stocks, ...(d.holdings.us ?? []), ...(d.holdings.crypto ?? [])].map((s) => [s.id, s.symbol]));
  const look: Lookup = { plan: (id) => funds.get(id), symbol: (id) => stocks.get(id) };
  const ups = d.movers.filter((m) => m.day_change > 0).sort((a, b) => b.day_change - a.day_change).slice(0, 4);
  const downs = d.movers.filter((m) => m.day_change < 0).sort((a, b) => a.day_change - b.day_change).slice(0, 4);
  return (
    <section aria-labelledby="mov-h">
      <SectionHead id="mov-h" title="Today's movers" sub="Biggest changes in rupees" href="/app/holdings" cta="All holdings" />
      <div className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
        <MoverList title="Up" items={ups} none="Nothing you hold went up." look={look} />
        <MoverList title="Down" items={downs} none="Nothing you hold went down." look={look} />
      </div>
    </section>
  );
}
