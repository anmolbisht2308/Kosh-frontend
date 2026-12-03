import { inr, share } from "@/lib/format";
import { StackBar } from "../ui/Charts";
import { SectionHead } from "./States";
import { assetColor, type Full } from "./kit";

/** One stacked bar and a legend that doubles as the table (label, rupees, share). */
export function Allocation({ d }: { d: Full }) {
  const parts = d.allocation.filter((a) => a.value > 0).map((a) => ({ ...a, color: assetColor(a.key) }));
  if (!parts.length) return null;
  return (
    <section aria-labelledby="alloc-h">
      <SectionHead id="alloc-h" title="Where your money is" sub="By kind of asset" />
      <div className="mt-4">
        <StackBar parts={parts} height={18} />
      </div>
      <ul className="mt-4 border-t border-rule">
        {parts.map((p, i) => (
          <li key={p.key} className="rise grid grid-cols-[auto_minmax(0,1fr)_auto_3.25rem] items-baseline gap-x-3 border-b border-rule py-2.5 text-sm" style={{ ["--d" as string]: `${0.05 + i * 0.04}s` }}>
            <span className="h-2.5 w-2.5 translate-y-px self-center rounded-[2px] border border-ink/30" style={{ background: p.color }} aria-hidden />
            <span className="truncate text-ink">{p.label}</span>
            <span className="num text-ink-2">{inr(p.value)}</span>
            <span className="num text-right font-semibold text-ink">{share(p.share)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
