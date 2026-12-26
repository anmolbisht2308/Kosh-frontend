import { api, type Deposit } from "./api";
import { invalidatePortfolio } from "./usePortfolio";

/* Fixed deposits are added by hand: no statement Kosh reads lists them. Kosh values each one from its own
   amount, rate and dates (see the API's deposits.py); the same formula runs here for the live preview. */

export type DepositInput = Pick<Deposit, "bank" | "principal" | "rate" | "start" | "maturity" | "compounding" | "payout"> & { label?: string | null };

export const PAYOUT_LABEL: Record<Deposit["payout"], string> = {
  cumulative: "Added to the deposit (cumulative)",
  quarterly: "Paid out every quarter",
  monthly: "Paid out every month",
};
export const COMPOUNDING_LABEL: Record<Deposit["compounding"], string> = {
  quarterly: "Every quarter (most banks)",
  monthly: "Every month",
  half_yearly: "Every six months",
  yearly: "Every year",
  simple: "Simple interest (short deposits)",
};
const PERIODS = { monthly: 12, quarterly: 4, half_yearly: 2, yearly: 1 } as const;

/** What a cumulative deposit grows to by `upto` (payout deposits stay at the principal). */
export function estimate(d: Pick<DepositInput, "principal" | "rate" | "start" | "maturity" | "compounding" | "payout">, upto: string = d.maturity) {
  const days = (Date.parse(upto) - Date.parse(d.start)) / 86_400_000;
  if (!(d.principal > 0) || !(d.rate > 0) || !(days > 0)) return null;
  if (d.payout !== "cumulative") return d.principal;
  const years = days / 365;
  const r = d.rate / 100;
  if (d.compounding === "simple") return d.principal * (1 + r * years);
  const n = PERIODS[d.compounding];
  return d.principal * (1 + r / n) ** (n * years);
}

export async function addDeposit(d: DepositInput) {
  const r = await api<{ deposit: Deposit }>("/api/deposits", { body: d });
  invalidatePortfolio();
  return r.deposit;
}
export async function editDeposit(id: string, d: DepositInput) {
  const r = await api<{ deposit: Deposit }>(`/api/deposits/${encodeURIComponent(id)}`, { method: "PUT", body: d });
  invalidatePortfolio();
  return r.deposit;
}
export async function removeDeposit(id: string) {
  await api(`/api/deposits/${encodeURIComponent(id)}`, { method: "DELETE" });
  invalidatePortfolio();
}

/** "3 years 2 months left" / "12 days left" */
export function timeLeft(days: number) {
  if (days <= 0) return "matured";
  if (days < 60) return `${days} day${days === 1 ? "" : "s"} left`;
  const months = Math.round(days / 30.44);
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y && `${y} year${y === 1 ? "" : "s"}`, m && `${m} month${m === 1 ? "" : "s"}`].filter(Boolean).join(" ") + " left";
}
