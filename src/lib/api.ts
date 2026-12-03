export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const TOKEN_KEY = "kosh.token";
export const getToken = () => {
  try {
    return typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (t: string | null) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("kosh.user");
    }
  } catch {}
};

const USER_KEY = "kosh.user";
/** The last signed-in user, so a flaky network on page load doesn't look like being logged out. */
export const cachedUser = (): User | null => {
  try {
    const raw = typeof window === "undefined" ? null : localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
};
export const cacheUser = (u: User | null) => {
  try {
    if (u) localStorage.setItem(USER_KEY, JSON.stringify(u));
    else localStorage.removeItem(USER_KEY);
  } catch {}
};

/** Fired when the API says the session is no longer valid (logged out elsewhere, password changed). */
export const SESSION_ENDED = "kosh:session-ended";

type Opts = { method?: string; body?: unknown; form?: FormData; auth?: boolean };

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!opts.form) headers["content-type"] = "application/json";
  const token = opts.auth === false ? null : getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? (opts.body || opts.form ? "POST" : "GET"),
      headers,
      body: opts.form ?? (opts.body ? JSON.stringify(opts.body) : undefined),
    });
  } catch {
    throw new ApiError(0, "Can't reach Kosh right now. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_ENDED));
    throw new ApiError(res.status, data.error ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

/* ---------- types mirrored from the API ---------- */
export type User = { id: string; email: string; name?: string | null };

/** One account / folio a position sits in (the same ISIN can be in several). */
export type Lot = { id: string; account?: string | null; held_in: "folio" | "demat"; folio?: string | null; units?: number; qty?: number; price?: number; value: number; cost?: number | null; has_transactions?: boolean };

/** Public fund facts (Kuvera scheme data): expense ratio, risk, category, trailing returns. */
export type FundMeta = {
  short_name?: string | null;
  name?: string | null;
  expense_ratio?: number | null;
  expense_ratio_date?: string | null;
  direct?: boolean;
  fund_category?: string | null;
  category?: string | null;
  risk?: string | null;
  aum_cr?: number | null;
  manager?: string | null;
  start_date?: string | null;
  returns?: { "1y"?: number | null; "3y"?: number | null; "5y"?: number | null; as_of?: string | null };
  fund_house?: string | null;
};

export type Fund = {
  id: string;
  kind: "mf";
  name: string;
  statement_name?: string;
  isin?: string;
  amc?: string | null;
  units: number;
  price?: number;
  price_date?: string;
  price_source?: "nse" | null;
  value: number;
  cost?: number | null;
  cost_complete?: boolean;
  gain?: number;
  gain_pct?: number | null;
  xirr?: number | null;
  day_change?: number;
  plan: "direct" | "regular" | "etf" | null;
  asset: string;
  category?: string | null;
  held_in: ("folio" | "demat")[];
  lots: Lot[];
  meta?: FundMeta;
  direct_twin?: { name?: string | null; expense_ratio?: number | null };
};

export type Stock = {
  id: string;
  kind: "stock";
  name: string;
  statement_name?: string;
  isin: string;
  symbol?: string | null;
  qty: number;
  price?: number;
  price_date?: string;
  value: number;
  day_change?: number;
  lots: Lot[];
  sector?: string | null;
  cap?: "large" | "mid" | "small" | null;
};

export type Bond = { id: string; name: string; isin: string; qty: number; value: number; coupon?: number | null; maturity?: string | null; account: string };
export type Nps = { value: number; schemes: { scheme: string; tier?: string; units?: number; nav?: number; value: number }[] } | null;

export type Insight = {
  id: string;
  tone: "warn" | "info";
  title: string;
  body: string;
  rows: { name: string; value?: number; yearly?: number; gap?: number; direct_name?: string; detail?: string }[];
};

export type Statement = {
  family: "rta" | "demat";
  source: string;
  source_label: string;
  detailed: boolean;
  period_from?: string;
  period_to?: string;
  filename: string;
  uploaded_at?: string;
  counts?: Record<string, number>;
  /** Each account's total as printed on the statement, next to what Kosh itemised (eCAS only). */
  accounts?: { label: string; kind: "cdsl" | "nsdl" | "folios" | "nps"; statement: number | null; read: number }[];
  statement_total?: number;
  /** Month-end portfolio value printed on NSDL/CDSL statements (up to 12 months). */
  history?: { month: string; value: number }[];
  mix?: Record<string, number>;
};

export type Costs = {
  yearly: number;
  weighted_expense_ratio: number | null;
  /** Share of fund value we have an expense ratio for. */
  coverage: number | null;
  switch_saving: number;
  ten_year_cost: number;
  rows: { id: string; isin?: string; name: string; plan: Fund["plan"]; value: number; expense_ratio: number; yearly: number; estimated?: boolean; direct_expense_ratio?: number; direct_name?: string; saving?: number }[];
};

/** Exposure: what you really own. Stocks are classified exactly (AMFI market-cap list, NSE industries);
 *  each equity fund's large/mid/small split is estimated from SEBI's rules for its category. */
export type Exposure = {
  available: boolean;
  as_of?: string | null;
  /** Share of Indian equity classified exactly (your direct stocks). The rest is estimated from fund categories. */
  coverage: number;
  equity_value: number;
  /** Your biggest direct stock exposures (summed across accounts). */
  companies: { name: string; isin?: string | null; symbol?: string | null; value: number; share: number; direct: number; via_funds: number; funds: { name: string; value: number }[]; sector?: string | null; cap?: "large" | "mid" | "small" | null }[];
  /** Direct stocks only (exact). */
  sectors: { name: string; value: number; share: number }[];
  /** Indian equity: stocks exact + equity funds estimated. */
  market_cap: { key: "large" | "mid" | "small" | "other"; label: string; value: number; share: number }[];
  geography: { key: "india" | "international"; label: string; value: number; share: number }[];
  /** Funds in the same SEBI category (they tend to own the same companies). */
  overlap: { category: string; funds: string[]; value: number }[];
  fund_categories: { name: string; value: number; count: number }[];
  notes: string[];
};

export type Portfolio =
  | { empty: true }
  | {
      empty: false;
      is_demo: boolean;
      investor?: string | null;
      statements: Statement[];
      prices_updated: { funds?: string; stocks?: string };
      total: number;
      /** The same holdings at the statement's own prices, and the statement date. */
      statement_value?: number;
      statement_date?: string | null;
      day_change: number;
      day_change_pct?: number | null;
      xirr: number | null;
      /** invested = cost of the funds where the statement gives one; invested_value = their value today. */
      mf: { value: number; invested: number; invested_value: number; gain: number; cost_known_for: number; count: number; lots: number };
      stocks: { value: number; count: number; lots: number };
      allocation: { key: string; label: string; value: number; share: number }[];
      accounts: { label: string; kind: string; value: number; count: number; statement?: number | null }[];
      history: { month: string; value: number }[];
      movers: { id: string; name: string; kind: "mf" | "stock"; day_change: number; value: number }[];
      costs: Costs;
      exposure?: Exposure;
      holdings: { mf: Fund[]; stocks: Stock[]; bonds: Bond[]; nps: Nps };
      insights: Insight[];
    };

export type Txn = { date: string; type: string; amount?: number | null; units?: number | null; nav?: number | null };
