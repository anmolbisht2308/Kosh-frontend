"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { api, ApiError, getToken, type Account } from "@/lib/api";
import { dateIN, inr } from "@/lib/format";
import { invalidatePortfolio } from "@/lib/usePortfolio";
import { toast } from "./ui/Toast";
import { DepositForm } from "./DepositForm";


/* Where each app keeps its holdings statement. Menus move around, so this says where to look, not every click. */
const SOURCES = [
  {
    id: "stocks",
    label: "Stocks",
    title: "Indian stocks and ETFs (one file per demat)",
    steps: [
      <>
        <b className="font-semibold text-ink">Zerodha:</b> Console → Portfolio → Holdings → Download (Excel).
      </>,
      <>
        <b className="font-semibold text-ink">Groww, Upstox, Angel One, Dhan, INDstocks:</b> Reports (or Statements) → Holdings → download the Excel, CSV or PDF.
      </>,
      <>Your depository participant&apos;s demat holding statement (PDF) works too. Add one file for each demat account you have.</>,
    ],
  },
  {
    id: "mf",
    label: "Mutual funds",
    title: "Mutual funds (from your fund app)",
    steps: [
      <>
        <b className="font-semibold text-ink">Groww, Kuvera, Coin, INDmoney, Paytm Money:</b> Reports → Mutual fund holdings → download Excel or CSV.
      </>,
      <>Apps that also track funds you bought elsewhere (“external” funds) give you everything in one file.</>,
      <>Funds listed by name are matched to the official AMFI list, so they get live NAVs and Direct vs Regular costs.</>,
    ],
  },
  {
    id: "us",
    label: "US stocks",
    title: "US stocks and ETFs",
    steps: [
      <>
        <b className="font-semibold text-ink">INDmoney, Vested and similar:</b> US stocks → Reports → Holdings → download Excel or CSV.
      </>,
      <>Kosh reads the dollar prices, updates them daily and shows the value in rupees at today&apos;s rate.</>,
    ],
  },
  {
    id: "crypto",
    label: "Crypto",
    title: "Crypto wallets (watch-only)",
    steps: [
      <>
        <b className="font-semibold text-ink">MetaMask:</b> press Connect MetaMask below, or copy the 0x… address shown under your account name. Kosh checks Ethereum, Linea, Polygon, BNB Chain, Arbitrum, Base, Optimism and Avalanche.
      </>,
      <>
        <b className="font-semibold text-ink">Bitcoin or Solana (Phantom and others):</b> copy your wallet&apos;s receiving address and paste it below.
      </>,
      <>Kosh only reads the public address. It never asks for your recovery phrase or private key, and can&apos;t move anything. Never type your recovery phrase anywhere.</>,
    ],
  },
  {
    id: "fd",
    label: "Fixed deposits",
    title: "Fixed deposits (bank or post office)",
    steps: [
      <>No statement lists FDs in a way Kosh can read, so you add each one by hand. It takes a few seconds.</>,
      <>
        Open your <b className="font-semibold text-ink">FD receipt or your bank app</b> (Deposits → Fixed deposits) and note the amount, interest rate, start date and maturity date.
      </>,
      <>Kosh works out what each deposit is worth today and at maturity, and counts it in your net worth.</>,
    ],
  },
] as const;

const ACCEPT = ".xlsx,.xls,.csv,.pdf,application/pdf,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel";
const MAX = 10 * 1024 * 1024;

type Item = { key: string; file: File; password: string; state: "ready" | "reading" | "done" | "error"; error?: string; account?: Account; replaced?: boolean };
type Result = { account: Account; replaced: boolean };

const isPdf = (f: File) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function Upload() {
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<(typeof SOURCES)[number]["id"]>("stocks");
  // /app/upload?type=fd (or mf, us, crypto) opens on that tab, so links from elsewhere land on the right form
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("type");
    const hit = SOURCES.find((s) => s.id === t);
    if (!hit) return;
    const raf = requestAnimationFrame(() => {
      setSource(hit.id);
      requestAnimationFrame(() => document.getElementById("statement-pick")?.scrollIntoView({ block: "start" }));
    });
    return () => cancelAnimationFrame(raf);
  }, []);
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const src = SOURCES.find((s) => s.id === source) ?? SOURCES[0];

  const add = (files: FileList | File[] | null | undefined) => {
    setErr(null);
    if (!files) return;
    const next: Item[] = [];
    const problems: string[] = [];
    for (const f of Array.from(files)) {
      if (!/\.(xlsx|xls|csv|pdf)$/i.test(f.name)) problems.push(`${f.name}: choose an Excel (.xlsx or .xls), CSV or PDF file`);
      else if (f.size > MAX) problems.push(`${f.name}: over 10 MB`);
      else next.push({ key: `${f.name}-${f.size}-${f.lastModified}`, file: f, password: "", state: "ready" });
    }
    setItems((cur) => [...cur.filter((c) => c.state !== "done"), ...next.filter((n) => !cur.some((c) => c.key === n.key))].slice(0, 12));
    if (problems.length) setErr(problems.join(". "));
  };

  const update = (key: string, patch: Partial<Item>) => setItems((cur) => cur.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    add(e.dataTransfer.files);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const todo = items.filter((i) => i.state === "ready");
    if (!todo.length) return setErr("Choose at least one statement first");
    setBusy(true);
    setErr(null);
    let ok = 0;
    const token = getToken(); // every file goes to the account that started the batch, even if you log out midway
    for (const it of todo) {
      if (getToken() !== token) {
        update(it.key, { state: "error", error: "Not uploaded: you logged out" });
        continue;
      }
      update(it.key, { state: "reading", error: undefined });
      const form = new FormData();
      form.append("file", it.file);
      form.append("password", it.password);
      try {
        const r = await api<Result>("/api/statements", { form, token });
        update(it.key, { state: "done", account: r.account, replaced: r.replaced });
        ok++;
      } catch (x) {
        update(it.key, { state: "error", error: (x as ApiError).message });
      }
    }
    setBusy(false);
    if (ok) {
      invalidatePortfolio(); // the dashboard reloads fresh numbers
      toast.success(`${ok} statement${ok === 1 ? "" : "s"} added`);
    }
  };

  const pending = items.filter((i) => i.state === "ready").length;
  const done = items.filter((i) => i.state === "done");

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <p className="eyebrow">Add statements</p>
      <h1 className="page-title mt-1.5">Upload your holdings</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        Add the holdings statement from each app you invest with: every demat, your mutual fund app and your US stocks account. Kosh puts them together in one view and never counts a holding twice. Uploading the same account again replaces it.{" "}
        <button type="button" onClick={() => { setSource("fd"); requestAnimationFrame(() => document.getElementById("statement-pick")?.scrollIntoView({ behavior: "smooth", block: "start" })); }} className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          Have a fixed deposit? Add it here.
        </button>
      </p>

      <div className="mt-8">
        <ol>
          <Step
            n={1}
            title="Download your statements"
            aside={
              <a href="#statement-pick" className="inline-flex min-h-10 items-center text-sm font-semibold text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink">
                I have them
              </a>
            }
          >
            <div className="segmented grid w-full grid-cols-2 sm:inline-flex sm:w-auto" role="group" aria-label="What you hold">
              {SOURCES.map((s) => (
                <button key={s.id} type="button" aria-pressed={source === s.id} onClick={() => setSource(s.id)} className="seg min-h-10">
                  {s.label}
                </button>
              ))}
            </div>
            <div className="panel mt-3 p-4 sm:p-5">
              <h3 className="font-semibold">{src.title}</h3>
              <ol className="mt-3 space-y-2.5 text-sm text-ink-2">
                {src.steps.map((t, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="num mt-px grid size-5 shrink-0 place-items-center rounded-full bg-sunk text-[11px] font-semibold text-ink">{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            </div>
          </Step>

          {source === "crypto" ? (
            <Step n={2} title="Add your wallet" id="statement-pick" last>
              <WalletForm />
            </Step>
          ) : source === "fd" ? (
            <Step n={2} title="Add a deposit" id="statement-pick" last>
              <div className="panel p-4 sm:p-5">
                <DepositForm />
              </div>
              <p className="mt-3 text-sm text-ink-2">
                Added deposits are listed under{" "}
                <Link href="/app/holdings" className="font-semibold text-ink underline decoration-rule-strong underline-offset-4">
                  Holdings
                </Link>
                , where you can edit or remove them.
              </p>
            </Step>
          ) : (
          <Step n={2} title="Add the files" id="statement-pick" last>
            <form onSubmit={submit}>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              className={`relative rounded-lg border-2 border-dashed transition-colors ${drag ? "border-ink bg-haldi-soft" : "border-rule-strong bg-card hover:border-ink-3"}`}
            >
              <input
                ref={input}
                id="statement-files"
                type="file"
                multiple
                accept={ACCEPT}
                className="peer sr-only"
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
              <div className="flex flex-col items-center px-4 py-7 text-center">
                <PdfIcon />
                <p className="mt-3 font-semibold">Drop your statements here</p>
                <p className="text-sm text-ink-3">or</p>
                <label htmlFor="statement-files" className="btn-ghost mt-2 cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                  Choose files
                </label>
                <p className="hint mt-3">Excel (.xlsx or .xls), CSV or PDF · several at once · up to 10 MB each</p>
              </div>
            </div>

            {items.length > 0 && (
              <ul className="mt-4 divide-y divide-rule rounded-lg border border-rule bg-card" aria-label="Files to add">
                {items.map((it) => (
                  <FileRow key={it.key} it={it} busy={busy} onPassword={(v) => update(it.key, { password: v })} onRemove={() => setItems((cur) => cur.filter((c) => c.key !== it.key))} />
                ))}
              </ul>
            )}

            {err && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-loss/25 bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
                <AlertIcon />
                <span>{err}</span>
              </p>
            )}

            {pending > 0 || busy ? (
              <button disabled={busy} className="btn-primary mt-5 min-h-12 w-full text-[0.95rem]">
                {busy ? (
                  <>
                    <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" aria-hidden />
                    Reading your statements…
                  </>
                ) : (
                  `Add ${pending} statement${pending === 1 ? "" : "s"} to my portfolio`
                )}
              </button>
            ) : null}
            {done.length > 0 && !busy && (
              <div className="mt-5 flex flex-wrap gap-3" role="status">
                <Link href="/app" className="btn-primary min-h-11">
                  See my portfolio
                </Link>
                <button type="button" onClick={() => input.current?.click()} className="btn-quiet min-h-11">
                  Add another
                </button>
                <Link href="/app/settings#st-statements" className="btn-quiet min-h-11">
                  Manage accounts
                </Link>
              </div>
            )}
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-3">
              <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="7" width="10" height="7" rx="1.5" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
              </svg>
              Read in memory, then discarded. Kosh keeps only the list of holdings.
            </p>
            </form>
          </Step>
          )}
        </ol>
      </div>
    </main>
  );
}

type Eip1193 = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> };
type Added = { address: string; state: "reading" | "done" | "error"; error?: string; account?: Account; replaced?: boolean };

/** Watch-only wallets: connect MetaMask (address only, no signing) or paste any address. */
function WalletForm() {
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Added[]>([]);
  const eth = typeof window !== "undefined" ? (window as unknown as { ethereum?: Eip1193 }).ethereum : undefined;

  const save = async (addr: string, source: "metamask" | "pasted", name?: string) => {
    setAdded((cur) => [...cur.filter((a) => a.address !== addr), { address: addr, state: "reading" }]);
    try {
      const r = await api<Result>("/api/wallets", { body: { address: addr, label: name || undefined, source } });
      setAdded((cur) => cur.map((a) => (a.address === addr ? { address: addr, state: "done", account: r.account, replaced: r.replaced } : a)));
      return true;
    } catch (x) {
      // a pasted address that fails is a typo: say so above the field rather than listing it
      if (source === "pasted") {
        setAdded((cur) => cur.filter((a) => a.address !== addr));
        setErr((x as ApiError).message);
      } else setAdded((cur) => cur.map((a) => (a.address === addr ? { address: addr, state: "error", error: (x as ApiError).message } : a)));
      return false;
    }
  };

  const connect = async () => {
    if (!eth) return;
    setErr(null);
    setBusy(true);
    try {
      // Ask MetaMask to show its account picker every time. eth_requestAccounts alone quietly returns
      // accounts this site was granted before, which on a shared browser may be someone else's.
      await eth.request({ method: "wallet_requestPermissions", params: [{ eth_accounts: {} }] }).catch((x: { code?: number }) => {
        if (x?.code === 4001) throw x;
      });
      const accounts = ((await eth.request({ method: "eth_requestAccounts" })) as string[]) ?? [];
      if (!accounts.length) throw new Error("MetaMask didn't share an address");
      let ok = 0;
      for (const a of accounts.slice(0, 5)) if (await save(a, "metamask")) ok++;
      if (ok) {
        invalidatePortfolio();
        toast.success(`${ok} wallet${ok === 1 ? "" : "s"} added`);
      }
    } catch (x) {
      const code = (x as { code?: number }).code;
      setErr(code === 4001 ? "You closed the MetaMask window. Press Connect again, or paste the address instead." : (x as Error).message || "MetaMask didn't connect");
    } finally {
      setBusy(false);
    }
  };

  const paste = async (e: FormEvent) => {
    e.preventDefault();
    const a = address.trim();
    if (!a) return setErr("Paste a wallet address first");
    if (a.split(/\s+/).length >= 12) {
      // never send something shaped like a recovery phrase anywhere, not even to Kosh
      setAddress("");
      return setErr("That looks like a recovery phrase. Never share it with anyone, Kosh included. Kosh only needs the public address.");
    }
    setErr(null);
    setBusy(true);
    if (await save(a, "pasted", label.trim())) {
      invalidatePortfolio();
      toast.success("Wallet added");
      setAddress("");
      setLabel("");
    }
    setBusy(false);
  };

  const done = added.filter((a) => a.state === "done");
  return (
    <div>
      <div className="panel p-4 sm:p-5">
        <h3 className="font-semibold">MetaMask</h3>
        {eth ? (
          <>
            <p className="mt-1 text-sm text-ink-2">MetaMask asks which account to share. Kosh gets the address only: no signing, no permissions to spend.</p>
            <button type="button" onClick={connect} disabled={busy} className="btn-primary mt-3 min-h-11">
              <FoxIcon />
              Connect MetaMask
            </button>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink-2">
            MetaMask isn&apos;t in this browser. On a phone, open Kosh inside the MetaMask app&apos;s browser, or copy your address from MetaMask and paste it below.
          </p>
        )}
      </div>

      <form onSubmit={paste} className="panel mt-3 p-4 sm:p-5">
        <h3 className="font-semibold">Paste an address</h3>
        <label htmlFor="wallet-address" className="mt-3 block text-sm font-medium">
          Wallet address
        </label>
        <input
          id="wallet-address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="0x…, bc1… or a Solana address"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={busy}
          className="field mt-1.5 min-h-11 font-mono text-sm"
        />
        <label htmlFor="wallet-label" className="mt-3 block text-sm font-medium">
          Name <span className="font-normal text-ink-3">(optional)</span>
        </label>
        <input id="wallet-label" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} placeholder="e.g. Ledger, Phantom" disabled={busy} className="field mt-1.5 min-h-11 text-sm" />
        <button disabled={busy} className="btn-ghost mt-4 min-h-11">
          {busy ? "Reading the blockchain…" : "Add wallet"}
        </button>
      </form>

      {added.length > 0 && (
        <ul className="mt-4 divide-y divide-rule rounded-lg border border-rule bg-card" aria-label="Wallets added">
          {added.map((a) => (
            <li key={a.address} className="flex items-start gap-3 p-3 sm:p-4">
              <StateDot state={a.state} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{a.account?.label ?? `${a.address.slice(0, 6)}…${a.address.slice(-4)}`}</p>
                <p className="text-sm text-ink-3">
                  {a.state === "reading" && "Reading balances…"}
                  {a.state === "done" && a.account && (
                    <>
                      {a.replaced ? "Already added, balances refreshed" : "Added"}: {a.account.counts?.crypto ? `${a.account.counts.crypto} coin${a.account.counts.crypto === 1 ? "" : "s"}` : "no coins Kosh tracks yet"}
                      {a.account.total ? ` · ${inr(a.account.total)}` : ""}
                    </>
                  )}
                  {a.state === "error" && <span className="font-medium text-loss">{a.error}</span>}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {err && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-loss/25 bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
          <AlertIcon />
          <span>{err}</span>
        </p>
      )}

      {done.length > 0 && !busy && (
        <div className="mt-5 flex flex-wrap gap-3" role="status">
          <Link href="/app" className="btn-primary min-h-11">
            See my portfolio
          </Link>
          <Link href="/app/settings#st-statements" className="btn-quiet min-h-11">
            Manage accounts
          </Link>
        </div>
      )}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-3">
        Watch-only. Balances are public on the blockchain; Kosh keeps the address so it can check them.
      </p>
    </div>
  );
}

function FoxIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
      <path d="M3 3l5.5 4h3L17 3l-1.2 6.5L17 14l-4.5 3h-5L3 14l1.2-4.5z" />
      <path d="M7.5 11.5h.01M12.5 11.5h.01" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export const countsText = (a: Pick<Account, "counts">) => {
  const c = a.counts ?? {};
  const n = (k: string, one: string, many = `${one}s`) => (c[k] ? `${c[k]} ${c[k] === 1 ? one : many}` : "");
  return [n("stocks", "stock"), n("mf", "fund"), n("us", "US stock"), n("bonds", "bond"), n("crypto", "coin"), n("fd", "deposit")].filter(Boolean).join(", ");
};

function FileRow({ it, busy, onPassword, onRemove }: { it: Item; busy: boolean; onPassword: (v: string) => void; onRemove: () => void }) {
  const pdf = isPdf(it.file);
  const id = `pw-${it.key.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <li className="p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <StateDot state={it.state} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{it.state === "done" && it.account ? it.account.label : it.file.name}</p>
          <p className="text-sm text-ink-3">
            {it.state === "ready" && <span className="num">{Math.max(1, Math.round(it.file.size / 1024))} KB · ready</span>}
            {it.state === "reading" && "Reading…"}
            {it.state === "done" && it.account && (
              <>
                {it.replaced ? "Replaced the earlier copy" : "Added"}
                {countsText(it.account) ? `: ${countsText(it.account)}` : ""}
                {it.account.as_of ? ` · as of ${dateIN(it.account.as_of)}` : ""}
                {it.account.unmatched_funds ? ` · ${it.account.unmatched_funds} fund${it.account.unmatched_funds === 1 ? "" : "s"} not matched, valued at the statement's price` : ""}
              </>
            )}
            {it.state === "error" && <span className="font-medium text-loss">{it.error}</span>}
          </p>
          {pdf && it.state !== "done" && (
            <div className="mt-2 max-w-xs">
              <label htmlFor={id} className="sr-only">
                Password for {it.file.name}
              </label>
              <input
                id={id}
                type="password"
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
                value={it.password}
                onChange={(e) => onPassword(e.target.value)}
                placeholder="PDF password, if it has one"
                className="field min-h-10 text-sm"
              />
            </div>
          )}
        </div>
        {it.state !== "reading" && it.state !== "done" && !busy && (
          <button type="button" onClick={onRemove} className="btn-quiet shrink-0 min-h-10" aria-label={`Remove ${it.file.name}`}>
            Remove
          </button>
        )}
      </div>
    </li>
  );
}

function StateDot({ state }: { state: Item["state"] }) {
  if (state === "reading") return <span className="mt-1 size-4 shrink-0 animate-spin rounded-full border-2 border-rule-strong border-t-ink motion-reduce:animate-none" aria-hidden />;
  const cls = state === "done" ? "border-gain bg-gain text-white" : state === "error" ? "border-loss bg-loss text-white" : "border-rule-strong";
  return (
    <span className={`mt-1 grid size-4 shrink-0 place-items-center rounded-full border ${cls}`} aria-hidden>
      {state === "done" && (
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3.5 8.5l3 3L12.5 5" />
        </svg>
      )}
      {state === "error" && (
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M5 5l6 6M11 5l-6 6" />
        </svg>
      )}
    </span>
  );
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.75v3.75M8 11.1v.15" />
    </svg>
  );
}

/** A numbered step on a haldi thread that runs down the left. */
function Step({ n, title, children, aside, last, id }: { n: number; title: string; children: ReactNode; aside?: ReactNode; last?: boolean; id?: string }) {
  return (
    <li id={id} className={`relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[2.25rem_minmax(0,1fr)] sm:gap-x-4 ${last ? "" : "pb-8"}`}>
      {!last && <span aria-hidden className="absolute bottom-0 left-[14.5px] top-9 w-[3px] rounded-full bg-haldi sm:left-[16.5px]" />}
      <span className="num relative grid size-8 place-items-center rounded-full border-2 border-ink bg-card font-display text-sm font-bold sm:size-9">{n}</span>
      <div className="min-w-0">
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 sm:min-h-9">
          <h2 className="section-title">{title}</h2>
          {aside}
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </li>
  );
}

function PdfIcon({ done }: { done?: boolean }) {
  return (
    <svg viewBox="0 0 40 48" className="h-12 w-10 shrink-0" aria-hidden>
      <path d="M4 3h22l10 10v32H4z" fill="var(--color-card)" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M26 3v10h10" fill="var(--color-sunk)" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M10 22h20M10 28h20M10 34h12" stroke="var(--color-rule-strong)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M8 3v42" stroke="var(--color-margin)" strokeWidth="1.5" />
      {done && (
        <g>
          <circle cx="31" cy="40" r="8" fill="var(--color-gain)" stroke="var(--color-card)" strokeWidth="2" />
          <path d="M27.5 40.2l2.4 2.3 4.6-4.8" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
}
