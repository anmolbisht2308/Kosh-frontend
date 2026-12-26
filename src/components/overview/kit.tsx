import type { Fund, Insight, Portfolio } from "@/lib/api";

/* Small helpers shared by Overview, Fees and Insights. Kept here so the shared lib files stay untouched. */

export type Full = Extract<Portfolio, { empty: false }>;

/** Asset colours from the tokens; keys the palette doesn't name fall back to "other". */
const ASSET_VAR: Record<string, string> = {
  equity: "var(--color-a-equity)",
  stocks: "var(--color-a-stocks)",
  us: "var(--color-a-us)",
  crypto: "var(--color-a-crypto)",
  international: "var(--color-a-international)",
  gold: "var(--color-a-gold)",
  silver: "var(--color-k-silver)",
  debt: "var(--color-a-debt)",
  hybrid: "var(--color-a-hybrid)",
  fd: "var(--color-a-debt)",
  bonds: "var(--color-a-debt)",
};
export const assetColor = (key: string) => ASSET_VAR[key] ?? "var(--color-a-other)";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2025-11" → "Nov 25" */
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return m >= 1 && m <= 12 ? `${MONTHS[m - 1]} ${String(y).slice(-2)}` : ym;
};

/** "4 Dec, 3:58 am" in India time. */
export const whenIN = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).toLowerCase();
  return `${day}, ${time}`;
};

/** First name from the account, or from the statement (a CAS prints names in capitals). Never the sample's made-up investor. */
export function firstName(userName: string | null | undefined, d: Full) {
  const raw = (userName || (d.is_demo ? "" : d.investor) || "").trim().split(/\s+/)[0] ?? "";
  return raw ? raw[0].toUpperCase() + raw.slice(1).toLowerCase() : "";
}

/* Depository participants as printed on the statement → the app people know them by. */
const BROKERS: [RegExp, string][] = [
  [/^RAISE SECURITIES/i, "Dhan"],
  [/^(BILLIONBRAINS|GROWW)/i, "Groww"],
  [/^INDSTOCKS/i, "INDstocks"],
  [/^KOTAK SECURITIES/i, "Kotak Neo"],
  [/^PAYTM MONEY/i, "Paytm Money"],
  [/^ZERODHA/i, "Zerodha"],
  [/^(RKSV|UPSTOX)/i, "Upstox"],
  [/^ANGEL/i, "Angel One"],
  [/^ICICI SECURITIES/i, "ICICIdirect"],
  [/^HDFC SECURITIES/i, "HDFC Securities"],
  [/^(NEXTBILLION|5PAISA)/i, "5paisa"],
];
const titleCase = (s: string) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** Account row → [friendly name, depository, masked client id, the name as printed]. */
export function accountName(a: { label: string; kind: string }): { name: string; where: string; tail: string; printed: string } {
  if (a.kind === "folios") {
    const app = a.label.replace(/\s*mutual funds$/i, "").trim();
    return { name: /folio|CAS/i.test(a.label) ? "Mutual fund folios" : app || a.label, where: "Mutual funds", tail: "", printed: a.label };
  }
  if (a.kind === "nps") return { name: "NPS", where: "Pension account", tail: "", printed: a.label };
  const tail = a.label.match(/••\s?\d+$/)?.[0]?.replace(/\s/g, "") ?? "";
  const broker = a.label.replace(/\s*••\s?\d+$/, "").trim();
  const known = BROKERS.find(([re]) => re.test(broker))?.[1];
  // labels Kosh writes itself are already readable; the all-caps ones come from older CAS uploads
  const name = known ?? (broker === broker.toUpperCase() ? titleCase(broker.replace(/\s+(PRIVATE\s+)?LIMITED$|\s+PVT\.?\s+LTD\.?$|\s+LTD\.?$/i, "")) : broker);
  if (a.kind === "fd") return { name: "Fixed deposits", where: "Bank deposits", tail: "", printed: a.label };
  const where = a.kind === "cdsl" ? "CDSL demat" : a.kind === "nsdl" ? "NSDL demat" : a.kind === "us" ? "US stocks" : a.kind === "crypto" ? "Crypto wallet" : a.kind === "mixed" ? "Stocks + US" : "Demat";
  return { name, where, tail, printed: broker };
}

/** Rubber-stamp plan label. */
export function PlanStamp({ plan }: { plan: Fund["plan"] | undefined }) {
  if (plan === "direct") return <span className="stamp border-gain text-gain">Direct</span>;
  if (plan === "regular") return <span className="stamp border-haldi-ink text-haldi-ink">Regular</span>;
  if (plan === "etf") return <span className="stamp border-ink-3 text-ink-2">ETF</span>;
  return null;
}

/* ---- insights ---- */
export type Group = "costs" | "concentration" | "overlap" | "statement";
export const GROUPS: { key: Group; label: string; blurb: string }[] = [
  { key: "costs", label: "Costs", blurb: "What your funds charge you" },
  { key: "concentration", label: "Concentration", blurb: "How much rides on a few holdings" },
  { key: "overlap", label: "Overlap", blurb: "Funds alike, and holdings split across accounts" },
  { key: "statement", label: "Statement", blurb: "How complete and current your statement is" },
];
export function insightGroup(i: Insight): Group {
  const id = i.id.toLowerCase();
  if (/^(regular|cost|fee|expense|commission)/.test(id)) return "costs";
  if (/^(overlap|same-category|split|duplicate)/.test(id)) return "overlap";
  if (/^(concentration|stock-top|top|single|sector)/.test(id)) return "concentration";
  return "statement";
}
/** Warnings first, then the API's own order. */
export const rankInsights = (items: Insight[]) => items.map((it, n) => ({ it, n })).sort((a, b) => (a.it.tone === b.it.tone ? a.n - b.n : a.it.tone === "warn" ? -1 : 1)).map((x) => x.it);
