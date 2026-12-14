"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { api, API_URL, ApiError, getToken, setToken, type Account } from "@/lib/api";
import { dateIN, inr, tidyName } from "@/lib/format";
import { invalidatePortfolio, loadPortfolio, usePortfolio } from "@/lib/usePortfolio";
import { useAuth } from "./Auth";
import { RecoveryCode } from "./RecoveryCode";
import { countsText } from "./Upload";
import { Kalam } from "./ui/Illustrations";
import { Modal } from "./ui/overlay";
import { toast } from "./ui/Toast";

/* Settings: the accounts Kosh has read (one ledger entry per uploaded statement), what Kosh keeps, and the account itself. */

function Section({ id, title, lead, children, danger }: { id: string; title: string; lead?: ReactNode; children: ReactNode; danger?: boolean }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-10 gap-y-4 border-t border-rule py-8 md:grid-cols-[14rem_minmax(0,1fr)]">
      <div>
        <h2 id={id} className={`section-title ${danger ? "text-loss" : ""}`}>
          {title}
        </h2>
        {lead && <p className="mt-1.5 text-sm text-ink-3">{lead}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const shortAccount = (s: string) =>
  tidyName(
    s
      .replace(/\b(PRIVATE LIMITED|PVT\.? LTD\.?|LIMITED|LTD\.?)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim(),
  );

const uploadedAt = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
};

/** "Groww Invest Tech ••1116": the name may be cut short on a phone, the last 4 digits never are. */
function AccountName({ label }: { label: string }) {
  const short = shortAccount(label);
  const m = short.match(/^(.*?)\s*(••\s*\w+)$/);
  if (!m) return <span className="block truncate">{short}</span>;
  return (
    <span className="flex min-w-0 items-baseline gap-1" title={short}>
      <span className="truncate">{m[1]}</span>
      <span className="num shrink-0 text-ink-2">{m[2]}</span>
    </span>
  );
}

const KIND_LABEL: Record<Account["kind"], string> = { demat: "Demat", mf: "Mutual funds", us: "US stocks", mixed: "Stocks + US", crypto: "Crypto wallet" };
const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** One uploaded account as a ledger entry: what it is, what it holds, how fresh it is. */
function AccountEntry({ a, onRemove, busy }: { a: Account; onRemove: () => void; busy: boolean }) {
  const up = uploadedAt(a.uploaded_at ?? undefined);
  const parts = countsText(a);
  return (
    <li className="ledger rounded-lg border border-rule pb-2 pl-12 pr-3 sm:pr-5">
      <div className="flex items-start justify-between gap-x-4">
        <div className="min-w-0">
          <div className="font-display text-lg font-bold leading-8 text-ink">
            <AccountName label={a.label} />
          </div>
          <p className="text-sm leading-8 text-ink-2">
            <span className={`stamp mr-2 align-[1px] leading-4 ${a.legacy ? "border-haldi-ink text-haldi-ink" : "border-ink-3 text-ink-2"}`}>{a.legacy ? "Earlier CAS" : KIND_LABEL[a.kind] ?? "Holdings"}</span>
            <span className="whitespace-nowrap">{a.kind === "crypto" ? `${a.network ?? "Wallet"} · live` : a.as_of ? `As of ${dateIN(a.as_of)}` : "Date not on statement"}</span>
          </p>
          <p className="truncate text-sm leading-8 text-ink-3">
            {[parts, a.total != null && a.total > 0 ? a.kind === "crypto" ? `${inr(a.total)} now` : `${a.currency === "USD" ? usd(a.total) : inr(a.total)} on the statement` : "", a.unmatched_funds ? `${a.unmatched_funds} not matched to a scheme` : ""].filter(Boolean).join(" · ")}
          </p>
          {up && (
            <p className="truncate text-xs leading-8 text-ink-3" title={a.filename ?? undefined}>
              Added {up}
            </p>
          )}
        </div>
        <button onClick={onRemove} disabled={busy} className="btn-quiet -my-1 shrink-0 text-loss hover:bg-loss-soft">
          {busy ? "Removing…" : "Remove"}
        </button>
      </div>
    </li>
  );
}

export function Settings() {
  const { user, logout } = useAuth();
  const { data, error, loading, reload } = usePortfolio();
  const statements: Account[] | null = data ? (data.empty ? [] : data.uploads) : null;
  const [dialog, setDialog] = useState<null | "password" | "recovery" | "delete">(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const exportCsv = async () => {
    try {
      const res = await fetch(`${API_URL}/api/portfolio/export.csv`, { headers: { authorization: `Bearer ${getToken()}` } });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Nothing to export yet");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = "kosh-portfolio.csv";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast.error(e);
    }
  };

  const remove = async (s: Account) => {
    if (!confirm(`Remove ${s.label} and its holdings from Kosh?`)) return;
    setRemoving(s.id);
    try {
      await api(`/api/statements/${encodeURIComponent(s.id)}`, { method: "DELETE" });
      toast.info("Account removed");
      invalidatePortfolio();
      await loadPortfolio(true);
    } catch (e) {
      toast.error(e);
    } finally {
      setRemoving(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="rise">
        <p className="eyebrow">Settings</p>
        <h1 className="page-title mt-2">Account & privacy</h1>
        <p className="mt-2 text-sm text-ink-2">
          Signed in as <b className="font-semibold text-ink">{user?.email}</b>
        </p>
      </div>

      <div className="mt-8">
        <Section
          id="st-statements"
          title="Your accounts"
          lead="One entry per statement or crypto wallet you've added. Upload a newer statement from the same account and it replaces the old one. Wallets update on their own."
        >
          {error && !data ? (
            <p role="alert" className="text-sm text-loss">
              {error}{" "}
              <button onClick={reload} disabled={loading} className="min-h-10 font-semibold underline underline-offset-4">
                Try again
              </button>
            </p>
          ) : statements === null ? (
            <div className="space-y-3" aria-busy="true" aria-label="Loading your accounts">
              <div className="skeleton h-40" />
            </div>
          ) : statements.length === 0 ? (
            <div className="ledger flex flex-col items-start rounded-lg border border-rule pb-6 pl-12 pr-5">
              <Kalam className="mt-2 h-12 w-28" />
              <p className="font-semibold leading-8 text-ink">No accounts yet.</p>
              <p className="text-sm leading-8 text-ink-2">Add the holdings statement from each app you invest with and Kosh writes up everything you own.</p>
              <Link href="/app/upload" className="btn-primary mt-3">
                Add statements
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {statements.map((s) => (
                <AccountEntry key={s.id} a={s} busy={removing === s.id} onRemove={() => remove(s)} />
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {statements && statements.length > 0 && (
              <Link href="/app/upload" className="btn-primary">
                Add or update a statement
              </Link>
            )}
            <button onClick={exportCsv} className="btn-ghost">
              Download my holdings (CSV)
            </button>
          </div>
        </Section>

        <Section id="st-privacy" title="What Kosh keeps" lead="Your statement is read, then the file is thrown away.">
          <ul className="divide-y divide-rule text-sm">
            {[
              ["Kept", "Your email, your name if you gave one, and a one-way hash of your password and recovery code."],
              ["Kept", "The holdings read from your statements: fund and stock names, ISINs and tickers, units, folio numbers and buy cost."],
              ["Shortened", "Demat, client and account numbers are shortened to their last 4 digits."],
              ["Never kept", "The file itself, its password, your PAN, phone number or address."],
            ].map(([k, v]) => (
              <li key={v} className="grid gap-x-3 gap-y-0.5 py-2.5 first:pt-0 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
                <span className={`text-xs font-semibold uppercase tracking-wider ${k === "Never kept" ? "text-gain" : "text-ink-3"}`}>{k}</span>
                <span className="text-ink-2">{v}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="st-account" title="Your account" lead="Changing your password logs you out everywhere else.">
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setDialog("password")} className="btn-ghost">
              Change password
            </button>
            <button onClick={() => setDialog("recovery")} className="btn-ghost">
              New recovery code
            </button>
          </div>
          <p className="hint mt-3">A recovery code lets you set a new password if you forget it. Making a new one retires the old one.</p>
        </Section>

        <Section id="st-delete" title="Delete account" danger>
          <p className="text-sm text-ink-2">Deletes your account and every holding we have for you, straight away. This can&apos;t be undone.</p>
          <button onClick={() => setDialog("delete")} className="btn mt-4 bg-loss text-white hover:bg-loss/90">
            Delete my account
          </button>
        </Section>
      </div>

      {dialog === "password" && <PasswordDialog onClose={() => setDialog(null)} />}
      {dialog === "recovery" && <RecoveryDialog onClose={() => setDialog(null)} />}
      {dialog === "delete" && (
        <DeleteDialog
          onClose={() => setDialog(null)}
          onDeleted={() => {
            invalidatePortfolio();
            logout("/");
            toast.info("Your account and data are deleted");
          }}
        />
      )}
    </main>
  );
}

function PasswordConfirm({ id, value, onChange, label = "Your password" }: { id: string; value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} type="password" required autoComplete="current-password" value={value} onChange={(e) => onChange(e.target.value)} className="field" />
    </div>
  );
}

function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-loss-soft px-3 py-2 text-sm font-medium text-loss">
      {children}
    </p>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return setErr("Use at least 8 characters for your new password");
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ token: string }>("/api/me/password", { body: { current_password: current, new_password: next } });
      setToken(r.token);
      toast.success("Password changed. Other devices are logged out.");
      onClose();
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="Change password" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <PasswordConfirm id="cur" label="Current password" value={current} onChange={setCurrent} />
        <div>
          <label htmlFor="new" className="label">
            New password
          </label>
          <input id="new" type="password" required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className="field" aria-describedby="new-hint" />
          <p id="new-hint" className="hint">
            At least 8 characters. Other devices are logged out.
          </p>
        </div>
        {err && <FormError>{err}</FormError>}
        <button disabled={busy} className="btn-primary w-full">
          {busy ? "Saving…" : "Change password"}
        </button>
      </form>
    </Modal>
  );
}

function RecoveryDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ recovery_code: string }>("/api/me/recovery-code", { body: { password } });
      setCode(r.recovery_code);
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title="New recovery code" onClose={onClose}>
      {code ? (
        <RecoveryCode code={code} onDone={onClose} doneLabel="Done" />
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-ink-2">Your old code stops working as soon as you make a new one.</p>
          <PasswordConfirm id="rc-pw" value={password} onChange={setPassword} />
          {err && <FormError>{err}</FormError>}
          <button disabled={busy} className="btn-primary w-full">
            {busy ? "Making…" : "Make a new code"}
          </button>
        </form>
      )}
    </Modal>
  );
}

function DeleteDialog({ onClose, onDeleted }: { onClose: () => void; onDeleted: () => void }) {
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await api("/api/me/delete", { body: { password } });
      onDeleted();
    } catch (x) {
      setErr((x as ApiError).message);
      setBusy(false);
    }
  };
  return (
    <Modal title="Delete your account?" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-ink-2">Your account, statements and holdings are deleted permanently.</p>
        <PasswordConfirm id="del-pw" value={password} onChange={setPassword} />
        {err && <FormError>{err}</FormError>}
        <button disabled={busy} className="btn w-full bg-loss text-white hover:bg-loss/90">
          {busy ? "Deleting…" : "Delete everything"}
        </button>
      </form>
    </Modal>
  );
}
