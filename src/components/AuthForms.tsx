"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api, ApiError, type User } from "@/lib/api";
import { useAuth } from "./Auth";
import { RecoveryCode } from "./RecoveryCode";

type AuthResult = { token: string; user: User; recovery_code?: string };

/* A calm centred page of the ledger: ruled paper with the red margin, one form per page. */
function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[calc(100svh-4rem)] max-w-[30rem] flex-col justify-center px-4 py-8 sm:px-6 sm:py-12">
      <div className="ledger rise rounded-lg border border-rule-strong py-7 pl-11 pr-5 sm:py-9 sm:pl-14 sm:pr-9">{children}</div>
      <p className="mt-5 flex items-start justify-center gap-2 text-center text-xs text-ink-3">
        <LockIcon />
        <span>Passwords are stored as a one-way hash. Your statements are read in memory and never saved.</span>
      </p>
    </main>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" className="mt-px size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

function Title({ children, lead }: { children: ReactNode; lead: ReactNode }) {
  return (
    <>
      <h1 className="page-title">{children}</h1>
      <p className="mt-1.5 text-ink-2">{lead}</p>
    </>
  );
}

function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-start gap-2 rounded-md border border-loss/25 bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
      <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <circle cx="8" cy="8" r="6.25" />
        <path d="M8 4.75v3.75M8 11.1v.15" />
      </svg>
      <span>{children}</span>
    </p>
  );
}

const linkCls = "font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink";

/* Fields are uncontrolled and read from the form on submit: anything typed before the page finished
   loading is kept (a controlled input would be reset to "" when React takes over). */
const field = (f: FormData, k: string) => String(f.get(k) ?? "");

function PasswordField({ id, label, autoComplete, hint }: { id: string; label: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input id={id} name={id} type={show ? "text" : "password"} required minLength={autoComplete === "new-password" ? 8 : undefined} maxLength={128} autoComplete={autoComplete} className="field pr-20" aria-describedby={hint ? `${id}-hint` : undefined} />
        <button type="button" onClick={() => setShow(!show)} className="absolute right-1.5 top-1/2 inline-flex min-h-8 -translate-y-1/2 items-center rounded-md px-2.5 text-sm font-semibold text-ink-2 hover:bg-sunk hover:text-ink" aria-label={show ? "Hide password" : "Show password"}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  );
}

function useRedirectIfSignedIn() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (ready && user && !busy) router.replace("/app");
  }, [ready, user, busy, router]);
  return setBusy;
}

export function LoginForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useRedirectIfSignedIn();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = field(f, "email");
    const password = field(f, "password");
    setBusy(true);
    setErr(null);
    try {
      const r = await api<AuthResult>("/api/auth/login", { body: { email, password }, auth: false });
      signIn(r.token, r.user);
      router.push("/app");
    } catch (x) {
      setErr((x as ApiError).message);
      setBusy(false);
    }
  };
  return (
    <Shell>
      <Title lead="Log in to see your portfolio.">Welcome back</Title>
      <form onSubmit={submit} className="mt-6 space-y-5" noValidate={false}>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" maxLength={254} className="field" />
        </div>
        <PasswordField id="password" label="Password" autoComplete="current-password" />
        {err && <FormError>{err}</FormError>}
        <button disabled={busy} className="btn-primary min-h-11 w-full">
          {busy ? "Logging in…" : "Log in"}
        </button>
      </form>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-rule pt-4 text-sm">
        <Link href="/recover" className={linkCls}>
          Forgot password?
        </Link>
        <span className="text-ink-2">
          New here?{" "}
          <Link href="/signup" className={linkCls}>
            Create an account
          </Link>
        </span>
      </div>
    </Shell>
  );
}

export function SignupForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(null);
  const holdRedirect = useRedirectIfSignedIn();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = field(f, "name").trim();
    const email = field(f, "email");
    const password = field(f, "password");
    if (password.length < 8) return setErr("Use at least 8 characters for your password");
    setBusy(true);
    setErr(null);
    try {
      const r = await api<AuthResult>("/api/auth/signup", { body: { email, password, name: name || undefined }, auth: false });
      holdRedirect(true); // stay here to show the recovery code first
      setResult(r);
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  if (result?.recovery_code)
    return (
      <Shell>
        <RecoveryCode
          code={result.recovery_code}
          doneLabel="Go to my portfolio"
          onDone={() => {
            signIn(result.token, result.user);
            router.push("/app");
          }}
        />
      </Shell>
    );

  return (
    <Shell>
      <Title lead="Takes 30 seconds. No card, no phone number.">Create your free account</Title>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <div>
          <label htmlFor="name" className="label">
            Your name <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input id="name" name="name" autoComplete="name" maxLength={60} className="field" />
        </div>
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" maxLength={254} className="field" />
        </div>
        <PasswordField id="password" label="Password" autoComplete="new-password" hint="At least 8 characters. A short sentence is easy to remember and hard to guess." />
        <label className="flex cursor-pointer items-start gap-3 rounded-md border border-rule bg-card p-3 text-sm text-ink-2">
          <input type="checkbox" name="agree" required className="mt-0.5 size-5 shrink-0 accent-[var(--color-ink)]" />
          <span>
            I understand Kosh shows information about my own investments and is <b>not investment advice</b>.
          </span>
        </label>
        {err && <FormError>{err}</FormError>}
        <button disabled={busy} className="btn-primary min-h-11 w-full">
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>
      <p className="mt-6 border-t border-rule pt-4 text-sm text-ink-2">
        Already have an account?{" "}
        <Link href="/login" className={linkCls}>
          Log in
        </Link>
      </p>
    </Shell>
  );
}

export function RecoverForm() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult | null>(null);
  const holdRedirect = useRedirectIfSignedIn();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = field(f, "email");
    const code = field(f, "code").toUpperCase();
    const password = field(f, "password");
    if (password.length < 8) return setErr("Use at least 8 characters for your new password");
    setBusy(true);
    setErr(null);
    try {
      const r = await api<AuthResult>("/api/auth/recover", { body: { email, recovery_code: code, new_password: password }, auth: false });
      holdRedirect(true);
      setResult(r);
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  if (result?.recovery_code)
    return (
      <Shell>
        <p role="status" className="mb-5 flex items-start gap-2 rounded-md border border-gain/25 bg-gain-soft px-3 py-2.5 text-sm font-medium text-gain">
          <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 8.5l3.2 3L13 4.5" />
          </svg>
          <span>Password changed. Your old recovery code no longer works.</span>
        </p>
        <RecoveryCode
          code={result.recovery_code}
          doneLabel="Go to my portfolio"
          onDone={() => {
            signIn(result.token, result.user);
            router.push("/app");
          }}
        />
      </Shell>
    );

  return (
    <Shell>
      <Title lead="Use the recovery code you saved when you signed up.">Forgot your password?</Title>
      <form onSubmit={submit} className="mt-6 space-y-5">
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" maxLength={254} className="field" />
        </div>
        <div>
          <label htmlFor="code" className="label">
            Recovery code
          </label>
          <input id="code" required autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX" name="code" maxLength={40} className="field font-mono uppercase tracking-widest" />
        </div>
        <PasswordField id="password" label="New password" autoComplete="new-password" hint="At least 8 characters." />
        {err && <FormError>{err}</FormError>}
        <button disabled={busy} className="btn-primary min-h-11 w-full">
          {busy ? "Checking…" : "Set new password"}
        </button>
      </form>
      <p className="mt-6 border-t border-rule pt-4 text-sm text-ink-2">
        Lost the code too? For your safety we can&apos;t reset it another way. You can{" "}
        <Link href="/signup" className={linkCls}>
          create a new account
        </Link>{" "}
        and upload your statement again in a minute.
      </p>
    </Shell>
  );
}
