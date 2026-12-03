import Link from "next/link";
import { ToneMark } from "./InsightEntry";
import { SectionHead } from "./States";
import { rankInsights, type Full } from "./kit";

/** The three insights most worth a look, each one line of fact; the rest live on /app/insights. */
export function InsightsPreview({ d }: { d: Full }) {
  if (!d.insights.length) return null;
  const top = rankInsights(d.insights).slice(0, 3);
  const more = d.insights.length;
  return (
    <section aria-labelledby="ins-h">
      <SectionHead id="ins-h" title="Worth knowing" sub="Facts about your holdings, not advice" href="/app/insights" cta={more > 3 ? `All ${more} insights` : "Insights"} />
      <ul className="mt-4 grid md:grid-cols-3">
        {top.map((it, i) => (
          <li key={it.id} className="rise border-t border-rule last:border-b md:border-r md:px-5 md:first:pl-0 md:last:border-b-0 md:last:border-r-0 md:last:pr-0" style={{ ["--d" as string]: `${0.05 + i * 0.05}s` }}>
            <Link href={it.id === "regular-plans" ? "/app/fees" : "/app/insights"} className="-mx-3 block h-full rounded-md px-3 py-4 hover:bg-sunk/60">
              <ToneMark tone={it.tone} />
              <h3 className="mt-1.5 font-semibold leading-snug text-ink">{it.title}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-ink-2">{it.body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
