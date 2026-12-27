"use client";

import { useCallback, useEffect, useState } from "react";
import { api, AUTH_CHANGED, getToken } from "./api";

/* Spend, SIPs and Insurance: types mirrored from the API (expenses.py, sips.py, insurance.py) and one small
   hook that fetches a private resource for the current session only. A reply for an older session, or
   for a different month, is never shown. */

export function useResource<T>(path: string) {
  const [s, setS] = useState<{ path: string; owner: string | null; data: T | null; error: string | null } | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    const owner = getToken();
    api<T>(path).then(
      (data) => live && setS({ path, owner, data, error: null }),
      (e: Error) => live && setS({ path, owner, data: null, error: e.message || "Couldn't load this" }),
    );
    return () => {
      live = false;
    };
  }, [path, tick]);
  useEffect(() => {
    const drop = () => {
      setS(null);
      setTick((t) => t + 1);
    };
    window.addEventListener(AUTH_CHANGED, drop);
    return () => window.removeEventListener(AUTH_CHANGED, drop);
  }, []);
  const mine = !!s && s.owner === getToken();
  const fresh = mine && s!.path === path;
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return {
    data: fresh ? s!.data : mine && s!.data ? s!.data : null, // a new month keeps the old one on screen while it loads
    stale: !fresh,
    error: fresh ? s!.error : null,
    loading: !fresh,
    reload,
  };
}

export const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
export const monthIST = () => todayIST().slice(0, 7);
export function addMonths(ym: string, n: number) {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + n;
  return `${y + Math.floor(m / 12)}-${String((((m % 12) + 12) % 12) + 1).padStart(2, "0")}`;
}
export const monthName = (ym: string, short = false) =>
  new Date(`${ym}-15T00:00:00+05:30`).toLocaleDateString("en-IN", { month: short ? "short" : "long", year: "numeric", timeZone: "Asia/Kolkata" });

/* ---------------- Spend ---------------- */
export type Kind = "expense" | "income";
export type Method = "upi" | "card" | "cash" | "netbanking" | "auto_debit" | "wallet" | "other";
export const METHOD_LABEL: Record<Method, string> = { upi: "UPI", card: "Card", cash: "Cash", netbanking: "Net banking", auto_debit: "Auto-debit", wallet: "Wallet", other: "Other" };
export type Entry = { id: string; kind: Kind; amount: number; category: string; date: string; note: string | null; method: Method; source: "manual" | "import" | "rule" | "insurance"; rule_id?: string | null };
export type EntryInput = Pick<Entry, "kind" | "amount" | "category" | "date" | "note" | "method">;
export type Rule = { id: string; kind: Kind; amount: number; category: string; note: string; method: Method; day: number; start: string; next: string };
export type Insight = { tone: "warn" | "good" | "info"; text: string };
export type SpendSummary = {
  month: string;
  spent: number;
  income: number;
  invested: number;
  saved: number;
  savings_rate: number | null;
  last_month_spent: number;
  heading_to: number;
  days: number;
  elapsed: number;
  is_current: boolean;
  budget: number | null;
  by_category: { category: string; label: string; amount: number; share: number; last_month: number; budget?: number | null }[];
  by_method: { method: Method; amount: number }[];
  daily: { date: string; amount: number }[];
  budgets: { category: string; label: string; budget: number; spent: number; left: number; used: number; heading_to: number; over: boolean; will_go_over: boolean }[];
  trend: { month: string; spent: number; income: number; invested: number }[];
  top: { name: string; amount: number; count: number }[];
  insights: Insight[];
};
export type SpendMonth = {
  month: string;
  first_month: string | null;
  entries: Entry[];
  summary: SpendSummary;
  budgets: Record<string, number>;
  rules: Rule[];
  categories: { expense: Record<string, string>; income: Record<string, string>; not_spending: string[] };
  count: number;
};

export const EXPENSE_CATS: Record<string, string> = {
  food: "Food & dining", groceries: "Groceries", transport: "Transport", fuel: "Fuel", shopping: "Shopping", bills: "Bills & utilities", rent: "Rent", emi: "Loan EMIs",
  health: "Health & fitness", education: "Education", entertainment: "Entertainment", travel: "Travel", subscriptions: "Subscriptions", personal: "Personal care",
  home: "Home & repairs", family: "Family & kids", gifts: "Gifts & donations", insurance: "Insurance", taxes: "Taxes & fees", cash: "Cash withdrawn", other: "Other",
  investments: "Investments", transfers: "Card bills & transfers",
};
export const INCOME_CATS: Record<string, string> = {
  salary: "Salary", business: "Business", freelance: "Freelance", interest: "Interest", dividend: "Dividends", rent_in: "Rent received", refund: "Refunds & cashback",
  gift_in: "Gifts received", other_in: "Other income", transfer_in: "Transfers in",
};
export const NOT_SPENDING = new Set(["investments", "transfers"]);
export const catLabel = (c: string) => EXPENSE_CATS[c] ?? INCOME_CATS[c] ?? c;

/* A fixed colour per category (never by rank), from the app's palette. */
const CAT_COLOR: Record<string, string> = {
  food: "var(--color-a-stocks)", groceries: "var(--color-a-debt)", transport: "var(--color-a-equity)", fuel: "var(--color-a-crypto)", shopping: "var(--color-a-us)",
  bills: "var(--color-a-international)", rent: "var(--color-maroon)", emi: "var(--color-loss)", health: "var(--color-gain)", education: "var(--color-info)",
  entertainment: "var(--color-k-hybrid)", travel: "var(--color-k-equity_in)", subscriptions: "var(--color-k-crypto)", insurance: "var(--color-a-hybrid)",
  investments: "var(--color-haldi)", transfers: "var(--color-a-other)",
};
export const catColor = (c: string) => CAT_COLOR[c] ?? "var(--color-ink-3)";

export const addEntry = (e: EntryInput) => api<{ entry: Entry }>("/api/expenses", { body: e }).then((r) => r.entry);
export const editEntry = (id: string, e: EntryInput) => api<{ entry: Entry }>(`/api/expenses/${encodeURIComponent(id)}`, { method: "PUT", body: e }).then((r) => r.entry);
export const removeEntry = (id: string) => api(`/api/expenses/${encodeURIComponent(id)}`, { method: "DELETE" });
export const saveBudgets = (budgets: Record<string, number>) => api("/api/expenses/budgets", { method: "PUT", body: { budgets } });
export const addRule = (r: Omit<Rule, "id" | "next">) => api<{ rule: Rule }>("/api/expenses/rules", { body: r });
export const removeRule = (id: string) => api(`/api/expenses/rules/${encodeURIComponent(id)}`, { method: "DELETE" });
export type ImportResult = { rows: number; added: number; already_there: number; months: string[]; latest_month: string | null; uncategorised: number };
export function importStatement(file: File) {
  const form = new FormData();
  form.append("file", file);
  return api<ImportResult>("/api/expenses/import", { form });
}

/* "250 swiggy", "1.2k petrol yesterday", "salary 85000", "cash 40 chai" -> an entry to confirm. */
const QUICK: [string, RegExp][] = [
  ["groceries", /\b(blinkit|zepto|bigbasket|instamart|dmart|jiomart|grocer(y|ies)|vegetables?|sabzi|milk|kirana|fruits?)\b/i],
  ["food", /\b(swiggy|zomato|food|lunch|dinner|breakfast|chai|tea|coffee|cafe|restaurant|pizza|burger|biryani|snacks?|dominos|mcd|kfc|starbucks|eat(ing)? out)\b/i],
  ["fuel", /\b(petrol|diesel|fuel|cng)\b/i],
  ["transport", /\b(uber|ola|rapido|cab|taxi|auto|metro|bus|parking|toll|fastag)\b/i],
  ["travel", /\b(flight|train|irctc|hotel|trip|makemytrip|goibibo|indigo|airbnb|oyo)\b/i],
  ["rent", /\brent\b/i],
  ["emi", /\b(emi|loan)\b/i],
  ["bills", /\b(electricity|bill|recharge|wifi|broadband|internet|gas|water|mobile|phone bill|dth|maintenance)\b/i],
  ["subscriptions", /\b(netflix|spotify|prime|hotstar|youtube|subscription|icloud|chatgpt)\b/i],
  ["shopping", /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|clothes|shoes|shopping|gadget)\b/i],
  ["health", /\b(medicine|pharmacy|doctor|hospital|clinic|gym|medical|tests?|apollo)\b/i],
  ["entertainment", /\b(movie|movies|pvr|inox|bookmyshow|concert|game|games)\b/i],
  ["education", /\b(fees|school|college|course|books?|tuition|udemy|coursera)\b/i],
  ["personal", /\b(salon|haircut|spa|parlour|grooming)\b/i],
  ["gifts", /\b(gift|donation|temple|charity)\b/i],
  ["insurance", /\b(insurance|premium|lic)\b/i],
  ["investments", /\b(sip|mutual fund|stocks?|zerodha|groww|ppf|nps|invest(ed|ment)?)\b/i],
  ["family", /\b(kids?|toys?|daycare)\b/i],
  ["home", /\b(plumber|electrician|repair|furniture)\b/i],
];
const QUICK_IN: [string, RegExp][] = [
  ["salary", /\b(salary|sal|payroll|stipend)\b/i],
  ["freelance", /\b(freelance|client|invoice|upwork|fiverr)\b/i],
  ["interest", /\binterest\b/i],
  ["dividend", /\bdividends?\b/i],
  ["refund", /\b(refund|cashback)\b/i],
  ["rent_in", /\b(rent received|tenant)\b/i],
  ["gift_in", /\b(gift received|got a gift)\b/i],
];
const INCOME_WORDS = /\b(salary|sal|received|got|refund|cashback|interest|dividends?|credited|income|earned|stipend|freelance|invoice|tenant)\b/i;
const FILLER = new Set(["on", "for", "at", "to", "the", "a", "an", "paid", "spent", "via", "by", "rs", "inr", "today", "yesterday", "got", "received", "credited", "of", "in"]);

export function quickParse(text: string, today = todayIST()): (EntryInput & { dateLabel: string }) | null {
  const t = text.trim();
  const m = t.match(/(?:₹|rs\.?\s?|inr\s?)?(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|l|lakh|lac)?\b/i);
  if (!m) return null;
  let amount = Number(m[1].replace(/,/g, ""));
  const unit = (m[2] || "").toLowerCase();
  if (unit === "k" || unit === "thousand") amount *= 1000;
  if (unit === "l" || unit === "lakh" || unit === "lac") amount *= 100000;
  if (!(amount > 0) || amount > 1e9) return null;
  let rest = (t.slice(0, m.index) + " " + t.slice((m.index ?? 0) + m[0].length)).trim();
  let date = today;
  let dateLabel = "Today";
  const shift = (days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const ago = rest.match(/\b(\d{1,2}) days? ago\b/i);
  if (/\byesterday\b/i.test(rest)) {
    date = shift(1);
    dateLabel = "Yesterday";
  } else if (/\bday before( yesterday)?\b/i.test(rest)) {
    date = shift(2);
    dateLabel = "2 days ago";
  } else if (ago) {
    date = shift(Number(ago[1]));
    dateLabel = `${ago[1]} days ago`;
    rest = rest.replace(ago[0], " ");
  } else {
    const dm = rest.match(/\b(\d{1,2})[/-](\d{1,2})\b/);
    if (dm) {
      const y = Number(today.slice(0, 4));
      let iso = `${y}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}`;
      if (iso > today) iso = `${y - 1}${iso.slice(4)}`;
      if (!Number.isNaN(Date.parse(iso))) {
        date = iso;
        dateLabel = iso;
        rest = rest.replace(dm[0], " ");
      }
    }
  }
  rest = rest.replace(/\b(yesterday|day before yesterday|day before|today)\b/gi, " ");
  let method: Method = "upi";
  if (/\bcash\b/i.test(rest)) method = "cash";
  else if (/\b(card|credit card|debit card)\b/i.test(rest)) method = "card";
  else if (/\b(netbanking|neft|imps)\b/i.test(rest)) method = "netbanking";
  rest = rest.replace(/\b(cash|card|credit card|debit card|upi|gpay|phonepe|paytm|netbanking|neft|imps)\b/gi, " ");
  const kind: Kind = INCOME_WORDS.test(rest) ? "income" : "expense";
  const cat = (kind === "income" ? QUICK_IN : QUICK).find(([, rx]) => rx.test(rest))?.[0] ?? (kind === "income" ? "other_in" : "other");
  const words = rest.split(/\s+/).filter((w) => w && !FILLER.has(w.toLowerCase()));
  const note = words.join(" ").slice(0, 80);
  return { kind, amount: Math.round(amount * 100) / 100, category: cat, date, note: note ? note[0].toUpperCase() + note.slice(1) : null, method, dateLabel };
}

/* ---------------- SIPs ---------------- */
export type PlanType = "sip" | "stepup" | "flexi" | "trigger" | "stock" | "gold" | "stp" | "swp" | "rd" | "ppf" | "nps" | "other";
export type Frequency = "daily" | "weekly" | "fortnightly" | "monthly" | "quarterly" | "yearly";
export type StepUp = { kind: "percent" | "amount"; value: number; every?: number };
export type Plan = {
  id: string;
  type: PlanType;
  type_label: string;
  name: string;
  to_name: string | null;
  scheme_code: string | null;
  isin: string | null;
  amount: number;
  frequency: Frequency;
  day: number | null;
  start: string;
  end: string | null;
  perpetual: boolean;
  stepup: StepUp | null;
  rate: number | null;
  platform: string | null;
  mandate: "nach" | "upi_autopay" | "manual" | "card" | null;
  goal: string | null;
  pauses: { start: string; end: string | null }[];
  status: "active" | "paused" | "ended" | "upcoming";
  flow: "out" | "in" | "move";
  instalments: number;
  invested: number;
  current_amount: number;
  per_month: number;
  next: { date: string; amount: number }[];
  remaining: number | null;
  units: number | null;
  value: number | null;
  valued_upto: string | null;
  gain: number | null;
  xirr: number | null;
  held: { value: number; accounts: string[] } | null;
};
export type PlanInput = Partial<Pick<Plan, "scheme_code" | "isin" | "to_name" | "end" | "stepup" | "rate" | "platform" | "mandate" | "goal">> &
  Pick<Plan, "type" | "name" | "amount" | "frequency" | "start"> & { day: number };
export type Upcoming = { date: string; amount: number; name: string; id: string; type: PlanType; flow: Plan["flow"] };
export type SipView = {
  plans: Plan[];
  totals: {
    plans: number;
    active: number;
    paused: number;
    per_month_out: number;
    per_month_in: number;
    per_year_out: number;
    invested: number;
    valued_invested: number;
    value: number | null;
    next_30_days: Upcoming[];
    next_7_days_total: number;
    next_7_days: Upcoming[];
    by_type: { type: PlanType; label: string; per_month: number; count: number }[];
  };
  types: Record<PlanType, string>;
  today: string;
};
export type Scheme = { name: string; scheme_code: string; isin: string; plan: string | null; option: string | null; nav: number | null };

export const PLAN_TYPES: { type: PlanType; label: string; about: string; fund?: boolean }[] = [
  { type: "sip", label: "SIP", about: "A fixed amount into a mutual fund on a set day, usually monthly.", fund: true },
  { type: "stepup", label: "Step-up SIP", about: "The amount rises every year, by a % or a fixed sum, as your income grows.", fund: true },
  { type: "flexi", label: "Flexible SIP", about: "The amount can change each time; enter the usual amount.", fund: true },
  { type: "trigger", label: "Trigger SIP", about: "Invests when a condition is met (an index level, a date, a NAV).", fund: true },
  { type: "stp", label: "STP (transfer)", about: "Moves money on a schedule from one fund (often liquid) into another. Not new money from your bank.", fund: true },
  { type: "swp", label: "SWP (withdrawal)", about: "Takes a fixed amount out of a fund on a schedule: a regular income from your savings.", fund: true },
  { type: "stock", label: "Stock / ETF SIP", about: "Buys a stock or ETF regularly through your broker." },
  { type: "gold", label: "Gold SIP", about: "Regular buys of digital gold, a gold fund or a gold ETF." },
  { type: "rd", label: "Recurring deposit", about: "A fixed monthly deposit at a bank or post office, earning a fixed rate." },
  { type: "ppf", label: "PPF", about: "Public Provident Fund: up to ₹1.5 L a year, 15-year lock-in, rate set by the government each quarter." },
  { type: "nps", label: "NPS", about: "National Pension System contributions, invested until retirement." },
  { type: "other", label: "Other plan", about: "Anything else you pay into on a schedule." },
];
export const FREQ_LABEL: Record<Frequency, string> = { daily: "Every working day", weekly: "Every week", fortnightly: "Every two weeks", monthly: "Every month", quarterly: "Every quarter", yearly: "Every year" };
export const PER_MONTH: Record<Frequency, number> = { daily: 21, weekly: 52 / 12, fortnightly: 26 / 12, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 };
export const MANDATE_LABEL = { nach: "NACH / e-mandate", upi_autopay: "UPI AutoPay", manual: "I pay each time", card: "Card" } as const;

export const searchSchemes = (q: string) => api<{ schemes: Scheme[] }>(`/api/sips/schemes?q=${encodeURIComponent(q)}`).then((r) => r.schemes);
export const addPlan = (p: PlanInput) => api<{ plan: Plan }>("/api/sips", { body: p }).then((r) => r.plan);
export const editPlan = (id: string, p: PlanInput) => api<{ plan: Plan }>(`/api/sips/${encodeURIComponent(id)}`, { method: "PUT", body: p }).then((r) => r.plan);
export const pausePlan = (id: string, paused: boolean) => api<{ plan: Plan }>(`/api/sips/${encodeURIComponent(id)}/pause`, { body: { paused } }).then((r) => r.plan);
export const removePlan = (id: string) => api(`/api/sips/${encodeURIComponent(id)}`, { method: "DELETE" });

/** What a monthly amount could grow to: monthly compounding, an optional yearly step-up. An illustration only. */
export function project(monthly: number, years: number, ratePct: number, stepPct = 0) {
  const r = ratePct / 100 / 12;
  let value = 0;
  let invested = 0;
  let amt = monthly;
  const points: { label: string; value: number; invested: number }[] = [];
  for (let m = 1; m <= years * 12; m++) {
    value = (value + amt) * (1 + r);
    invested += amt;
    if (m % 12 === 0) {
      points.push({ label: `Yr ${m / 12}`, value, invested });
      amt *= 1 + stepPct / 100;
    }
  }
  return { value, invested, points };
}

/* ---------------- Insurance ---------------- */
export type PolicyType =
  | "term" | "endowment" | "money_back" | "ulip" | "whole_life" | "pension" | "child" | "health" | "family_floater" | "senior_health" | "super_topup"
  | "critical_illness" | "group_health" | "personal_accident" | "car" | "two_wheeler" | "home" | "travel" | "other";
export type PFrequency = "monthly" | "quarterly" | "half_yearly" | "yearly" | "single";
export type PMode = "auto_debit" | "upi_autopay" | "credit_card" | "netbanking" | "cheque" | "cash" | "salary" | "employer";
export type Member = "self" | "spouse" | "children" | "father" | "mother" | "parents" | "parents_in_law" | "family" | "vehicle" | "home" | "other";
export type Policy = {
  id: string;
  type: PolicyType;
  type_label: string;
  group: "life" | "health" | "accident" | "motor" | "home" | "travel" | "other";
  insurer: string;
  name: string | null;
  ref: string | null;
  covered: Member[];
  senior: boolean;
  cover: number;
  cover_label: string;
  premium: number;
  frequency: PFrequency;
  frequency_label: string;
  mode: PMode;
  mode_label: string;
  start: string;
  end: string | null;
  pay_till: string | null;
  next_due: string | null;
  maturity_value: number | null;
  fund_value: number | null;
  riders: string[];
  nominee: string | null;
  item: string | null;
  notes: string | null;
  per_year: number;
  status: "active" | "due" | "grace" | "lapsed" | "expired" | "matured" | "paid_up";
  status_text: string | null;
  tax: string | null;
  paid_so_far: number;
  payments_made: number;
  payments_left: number;
  left_to_pay: number;
  renews: boolean;
  live: boolean;
};
export type PolicyInput = Omit<Policy, "id" | "type_label" | "group" | "cover_label" | "frequency_label" | "mode_label" | "per_year" | "status" | "status_text" | "tax" | "paid_so_far" | "payments_made" | "payments_left" | "left_to_pay" | "renews" | "live">;
export type TypeInfo = { label: string; group: string; cover: string; tax: string | null; about: string; premium: string };
export type InsuranceView = {
  policies: Policy[];
  totals: { count: number; live: number; per_year: number; per_month: number; by_group: { group: string; per_year: number; count: number }[]; fund_value: number | null; next_due: Policy | null };
  cover: { life: number; term: number; accident: number; health: { member: Member; base: number; topup: number; critical: number; employer: number; shared: boolean }[]; motor: { id: string; item: string; end: string | null; status: string }[] };
  tax: { c80: number; c80_premiums: number; c80_cap: number; d80_self: number; d80_self_paid: number; d80_self_cap: number; d80_parents: number; d80_parents_paid: number; d80_parents_cap: number; notes: string[]; regime: string };
  checks: Insight[];
  calendar: { month: string; amount: number; items: { id: string; date: string; amount: number; name: string; overdue?: boolean }[] }[];
  income: number | null;
  types: Record<PolicyType, TypeInfo>;
  frequencies: Record<PFrequency, string>;
  modes: Record<PMode, string>;
};
export const GROUP_LABEL: Record<Policy["group"], string> = { life: "Life", health: "Health", accident: "Personal accident", motor: "Motor", home: "Home", travel: "Travel", other: "Other" };
export const MEMBER_LABEL: Record<Member, string> = {
  self: "Me", spouse: "Spouse", children: "Children", father: "Father", mother: "Mother", parents: "Parents", parents_in_law: "Parents-in-law", family: "Whole family",
  vehicle: "Vehicle", home: "Home", other: "Someone else",
};
export const addPolicy = (p: PolicyInput) => api<{ policy: Policy }>("/api/insurance", { body: p }).then((r) => r.policy);
export const editPolicy = (id: string, p: PolicyInput) => api<{ policy: Policy }>(`/api/insurance/${encodeURIComponent(id)}`, { method: "PUT", body: p }).then((r) => r.policy);
export const removePolicy = (id: string) => api(`/api/insurance/${encodeURIComponent(id)}`, { method: "DELETE" });
export const markPaid = (id: string, body: { amount?: number; paid_on?: string; add_to_spend: boolean }) =>
  api<{ policy: Policy; spend: Entry | null }>(`/api/insurance/${encodeURIComponent(id)}/paid`, { body });

/* ---------------- overview ---------------- */
export type Glance = {
  spend: { month: string; spent: number; income: number; budget: number | null; count: number };
  sips: { plans: number; per_month_out: number; next_7_days: Upcoming[]; next_7_days_total: number };
  premiums: { id: string; name: string; next_due: string | null; premium: number; status: string; status_text: string | null }[];
};
