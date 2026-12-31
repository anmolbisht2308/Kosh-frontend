import { api } from "./api";

/* Tax and Goals: types mirrored from the API (tax.py, goals.py). */

export type TaxClass = "equity" | "debt" | "other";
export type Buckets = { equity_st: number; equity_lt: number; slab: number; other_lt: number };

export type TaxReport =
  | { empty: true }
  | {
      empty: false;
      fy: { label: string; start: string; end: string; days_left: number; prev_label: string };
      exemption: { limit: number; used: number; left: number };
      booked: Buckets;
      booked_prev: Buckets;
      tax_on_booked: number;
      sales: { fund: string; sold: string; units: number; gain: number; term: "long" | "short"; class: TaxClass }[];
      unrealized: { equity_st: number; equity_lt: number; other_st: number; other_lt: number; equity_tax_if_sold: number };
      funds: { id: string; name: string; class: TaxClass; elss: boolean; value: number; st_gain: number; lt_gain: number; st_value: number; lt_value: number; locked_value: number; first_lot_loss: boolean }[];
      harvest: { fund: string; units: number; amount: number; gain: number; tax_saved_later: number }[];
      harvest_gain: number;
      losses: { fund: string; loss: number; short: number; long: number; class: TaxClass }[];
      soon: { fund: string; on: string; days: number; units: number; gain: number; saves: number; class: TaxClass; lots: number; last?: string }[];
      no_history: { name: string; value: number; why: string }[];
      stocks: { count: number; gain: number };
      rates: { stcg_equity: number; ltcg: number };
    };

export type GoalKind = "emergency" | "house" | "education" | "retirement" | "car" | "travel" | "wedding" | "other";
export type Goal = {
  id: string;
  kind: GoalKind;
  kind_label: string;
  name: string;
  target: number;
  by: string;
  saved: number;
  monthly: number;
  inflation: number;
  expected_return: number;
  inflation_set: boolean;
  return_set: boolean;
  months_left: number;
  target_then: number;
  projected: number;
  gap: number;
  needed_monthly: number;
  extra_monthly: number;
  progress: number;
  funded_now: number;
  status: "on_track" | "close" | "behind" | "done";
};
export type GoalInput = { kind: GoalKind; name: string; target: number; by: string; saved: number; monthly: number; inflation: number | null; expected_return: number | null };
export type GoalsView = {
  goals: Goal[];
  totals: { count: number; monthly: number; needed_monthly: number; on_track: number };
  avg_monthly_spend: number | null;
  defaults: { inflation: Record<GoalKind, number>; return: Record<GoalKind, number>; labels: Record<GoalKind, string> };
};

export const addGoal = (g: GoalInput) => api<{ goal: Goal }>("/api/goals", { body: g }).then((r) => r.goal);
export const editGoal = (id: string, g: GoalInput) => api<{ goal: Goal }>(`/api/goals/${encodeURIComponent(id)}`, { method: "PUT", body: g }).then((r) => r.goal);
export const removeGoal = (id: string) => api(`/api/goals/${encodeURIComponent(id)}`, { method: "DELETE" });

/** Same arithmetic as goals.py, for the live preview while typing. */
export function goalMath(g: { target: number; by: string; saved: number; monthly: number; inflation: number; ret: number }, today = new Date()) {
  const by = new Date(`${g.by}T00:00:00+05:30`);
  let months = (by.getFullYear() - today.getFullYear()) * 12 + (by.getMonth() - today.getMonth()) - (by.getDate() < today.getDate() ? 1 : 0);
  months = Math.max(0, months);
  const r = Math.pow(1 + g.ret / 100, 1 / 12) - 1;
  const growth = Math.pow(1 + r, months);
  const targetThen = g.target * Math.pow(1 + g.inflation / 100, months / 12);
  const annuity = r === 0 ? months : ((growth - 1) / r) * (1 + r);
  const projected = g.saved * growth + g.monthly * annuity;
  const gap = targetThen - g.saved * growth;
  const need = months <= 0 ? Math.max(0, targetThen - g.saved) : gap <= 0 ? 0 : gap / annuity;
  return { months, targetThen, projected, need };
}
