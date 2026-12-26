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
/** Fired whenever the signed-in session changes (log in, sign up, log out, new token). Anything cached
    for the previous session must be dropped, so one account never sees another's data. */
export const AUTH_CHANGED = "kosh:auth-changed";

export const setToken = (t: string | null) => {
  const before = getToken();
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem("kosh.user");
      // Ask chats name holdings and amounts: don't leave them on a shared computer after logging out
      for (const k of Object.keys(localStorage)) if (k.startsWith("kosh.ask.")) localStorage.removeItem(k);
    }
  } catch {}
  if (before !== t && typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_CHANGED));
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

/** Fired when the API says the session is no longer valid (logged out elsewhere, password changed).
    `detail` is the token that was refused, so a slow reply for an old session can't end a newer one. */
export const SESSION_ENDED = "kosh:session-ended";
export const sessionEnded = (token: string) => {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(SESSION_ENDED, { detail: token }));
};

/** `token` pins a call to the session it started in (a batch of uploads must not switch accounts midway). */
type Opts = { method?: string; body?: unknown; form?: FormData; auth?: boolean; token?: string | null };

export async function api<T>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!opts.form) headers["content-type"] = "application/json";
  const token = opts.auth === false ? null : opts.token !== undefined ? opts.token : getToken();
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
    if (res.status === 401 && token) sessionEnded(token);
    throw new ApiError(res.status, data.error ?? "Something went wrong. Please try again.");
  }
  return data as T;
}

/** Download a private file (the CSV export) with this session's login. */
export async function downloadFile(path: string, filename: string) {
  const token = getToken();
  const res = await fetch(`${API_URL}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }).catch(() => {
    throw new ApiError(0, "Can't reach Kosh right now. Check your internet and try again.");
  });
  if (!res.ok) {
    if (res.status === 401 && token) sessionEnded(token);
    throw new ApiError(res.status, (await res.json().catch(() => ({}))).error ?? "Nothing to export yet");
  }
  saveBlob(await res.blob(), filename);
}

/** Hand a blob to the browser as a download. The URL is freed a moment later, not straight away,
    because some browsers cancel a download whose URL is revoked during the click. */
export function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

/* ---------- types mirrored from the API ---------- */
export type User = { id: string; email: string; name?: string | null };

/** One account / folio a position sits in (the same ISIN can be in several). */
export type Lot = { id: string; account?: string | null; account_id?: string | null; value_usd?: number | null; price_usd?: number | null; network?: string | null; symbol?: string; held_in: "folio" | "demat"; folio?: string | null; units?: number; qty?: number; price?: number; value: number; cost?: number | null; has_transactions?: boolean };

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
  isin?: string | null;
  symbol?: string | null;
  qty: number;
  price?: number;
  price_date?: string;
  value: number;
  day_change?: number;
  cost?: number | null;
  cost_complete?: boolean;
  gain?: number;
  gain_pct?: number | null;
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

/** One uploaded holdings statement = one account (a demat, a fund app's folios, or a US stocks account), or a crypto wallet. */
export type Account = {
  id: string;
  label: string;
  broker?: string | null;
  kind: "demat" | "mf" | "us" | "mixed" | "crypto" | "fd";
  /** Crypto wallets: the public address and which networks it covers. */
  address?: string;
  network?: string;
  filename?: string | null;
  as_of?: string | null;
  uploaded_at?: string | null;
  counts?: Record<string, number>;
  /** What the statement itself adds up to, in its own currency. */
  total?: number | null;
  currency?: "INR" | "USD";
  /** Funds listed by name only that Kosh couldn't match to a scheme (valued at the statement's price). */
  unmatched_funds?: number;
  /** A CAS uploaded before Kosh switched to holdings statements. */
  legacy?: boolean;
};

/** A US-listed stock or ETF, priced in dollars and shown in rupees at today's rate. */
export type UsStock = {
  id: string;
  kind: "us";
  isin?: null;
  statement_name?: string;
  name: string;
  symbol: string;
  qty: number;
  price_usd?: number | null;
  value_usd: number;
  price?: number | null;
  price_date?: string;
  value: number;
  cost?: number | null;
  gain?: number;
  gain_pct?: number | null;
  day_change?: number;
  fx?: number;
  lots: Lot[];
};

/** A coin or token across your wallets, read live from the blockchain and priced in rupees (CoinGecko). */
export type Crypto = {
  id: string;
  kind: "crypto";
  isin?: null;
  statement_name?: undefined;
  coin: string;
  name: string;
  symbol: string;
  qty: number;
  price?: number | null;
  price_date?: string;
  value: number;
  cost?: null;
  gain?: undefined;
  gain_pct?: undefined;
  day_change?: number;
  networks: string[];
  lots: Lot[];
};

/** A fixed deposit the person added by hand, valued from its own rate and dates. */
export type Deposit = {
  id: string;
  kind: "fd";
  name: string;
  bank: string;
  label?: string | null;
  principal: number;
  rate: number;
  start: string;
  maturity: string;
  compounding: "quarterly" | "monthly" | "half_yearly" | "yearly" | "simple";
  payout: "cumulative" | "monthly" | "quarterly";
  value: number;
  maturity_value: number;
  interest: number;
  interest_paid_out?: number | null;
  cost: number;
  gain: number;
  days_left: number;
  matured: boolean;
  lots: Lot[];
};

/** One slice of the overview chart: an asset class, or a subcategory inside one. */
export type MixSlice = {
  key: string;
  label: string;
  value: number;
  /** of the whole portfolio */
  share: number;
  /** what was paid, for the holdings whose statement gives a cost (null when none does) */
  invested: number | null;
  /** today's value of just those holdings, so gain compares like with like */
  invested_value: number | null;
  gain: number | null;
  count: number;
  cost_known: number;
  day_change: number;
  share_in_class?: number;
  subs?: MixSlice[];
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
  /** Share of all equity classified exactly (shares you hold directly, Indian and US). The rest is estimated from fund categories. */
  coverage: number;
  equity_value: number;
  /** Indian equity only: what market cap and sectors are measured against. */
  india_equity?: number;
  /** US shares held directly, in rupees (counted as international). */
  us_value?: number;
  /** Your biggest direct stock exposures (summed across accounts). */
  companies: { name: string; isin?: string | null; symbol?: string | null; value: number; share: number; direct: number; via_funds: number; funds: { name: string; value: number }[]; sector?: string | null; cap?: "large" | "mid" | "small" | null; abroad?: boolean }[];
  /** Direct stocks only (exact). */
  sectors: { name: string; value: number; share: number }[];
  /** Indian equity: stocks exact + equity funds estimated. */
  market_cap: { key: "large" | "mid" | "small" | "other"; label: string; value: number; share: number }[];
  geography: { key: "india" | "international"; label: string; value: number; share: number; parts?: { key: "us_stocks" | "funds"; label: string; value: number; count: number }[] }[];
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
      uploads: Account[];
      prices_updated: { funds?: string; stocks?: string; fx?: string };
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
      us: { value: number; count: number; lots: number; usd_inr: number | null; value_usd: number };
      crypto?: { value: number; count: number; lots: number; wallets: number };
      fd?: { value: number; count: number; invested: number; maturity_value: number };
      /** Stocks (Indian and US) where the statement gives a buy cost. */
      equity_gain: { invested: number; invested_value: number; gain: number; cost_known_for: number };
      allocation: { key: string; label: string; value: number; share: number }[];
      breakdown?: MixSlice[];
      accounts: { label: string; kind: string; value: number; count: number; statement?: number | null }[];
      history: { month: string; value: number }[];
      movers: { id: string; name: string; kind: "mf" | "stock" | "us" | "crypto"; day_change: number; value: number }[];
      costs: Costs;
      exposure?: Exposure;
      holdings: { mf: Fund[]; stocks: Stock[]; us: UsStock[]; crypto?: Crypto[]; bonds: Bond[]; nps: Nps; fd?: Deposit[] };
      insights: Insight[];
    };

export type Txn = { date: string; type: string; amount?: number | null; units?: number | null; nav?: number | null };
