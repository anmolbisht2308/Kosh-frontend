"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { api, ApiError, type Statement } from "@/lib/api";
import { invalidatePortfolio } from "@/lib/usePortfolio";
import { toast } from "./ui/Toast";

const SOURCES = [
  {
    id: "ecas",
    label: "NSDL / CDSL",
    title: "Stocks + mutual funds",
    best: true,
    password: "Your PAN in capitals, e.g. ABCDE1234F.",
    steps: [
      <>
        If you have a demat account, NSDL or CDSL already emails you this every month. Search your inbox for <q>Consolidated Account Statement</q>.
      </>,
      <>
        No email? Request it free at{" "}
        <a href="https://nsdl.co.in" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          nsdl.co.in
        </a>{" "}
        (NSDL CAS) or{" "}
        <a href="https://www.cdslindia.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          cdslindia.com
        </a>{" "}
        (CDSL eCAS) with your PAN.
      </>,
      <>Password: your PAN in capitals, e.g. ABCDE1234F.</>,
    ],
  },
  {
    id: "cams",
    label: "CAMS + KFintech",
    title: "Mutual funds with full history",
    best: false,
    password: "The password you set when you requested it.",
    steps: [
      <>
        Go to{" "}
        <a href="https://www.camsonline.com" target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          camsonline.com
        </a>{" "}
        → Investors → Statements → CAS - CAMS+KFintech.
      </>,
      <>Choose “Detailed”, period “Since inception”, and set a password you&apos;ll remember.</>,
      <>It arrives by email in a few minutes. This one shows every SIP, so Kosh can work out your true yearly return (XIRR).</>,
    ],
  },
] as const;

/* What the reader sees while the statement is being read. The API answers in one go, so these are paced
   to how long each part usually takes rather than measured. */
const STAGES = ["Uploading the PDF", "Opening it with your password", "Reading your holdings", "Valuing them at today's prices"];

type Done = { statement: Statement };

export function Upload() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<(typeof SOURCES)[number]["id"]>("ecas");
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const src = SOURCES.find((s) => s.id === source) ?? SOURCES[0];

  useEffect(() => {
    if (!busy) return;
    const timers = [900, 2200, 4200].map((ms, i) => setTimeout(() => setStage(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [busy]);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => router.push("/app"), 2200);
    return () => clearTimeout(t);
  }, [done, router]);

  const pick = (f: File | undefined | null) => {
    setErr(null);
    if (!f) return;
    if (f.type && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setErr("Please choose the CAS PDF file");
    if (f.size > 10 * 1024 * 1024) return setErr("That file is over 10 MB. CAS statements are usually under 2 MB.");
    setFile(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDrag(false);
    pick(e.dataTransfer.files?.[0]);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return setErr("Choose your CAS PDF first");
    setBusy(true);
    setStage(0);
    setErr(null);
    const form = new FormData();
    form.append("file", file);
    form.append("password", password);
    try {
      const r = await api<Done>("/api/statements", { form });
      invalidatePortfolio(); // the dashboard reloads fresh numbers
      const parts = countsText(r.statement);
      toast.success(`${r.statement.source_label} statement added${parts ? `: ${parts}` : ""}`);
      setDone(r);
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) return <Success statement={done.statement} />;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <p className="eyebrow">Add a statement</p>
      <h1 className="page-title mt-1.5">Upload your CAS</h1>
      <p className="mt-2 max-w-2xl text-ink-2">A CAS (Consolidated Account Statement) is free and lists everything you hold. You can add one of each kind; Kosh combines them and never counts a fund twice.</p>

      <form onSubmit={submit} className="mt-8">
        <ol>
          <Step
            n={1}
            title="Get your CAS"
            aside={
              <a href="#cas-pick" className="inline-flex min-h-10 items-center text-sm font-semibold text-ink-2 underline decoration-rule-strong underline-offset-4 hover:text-ink">
                I have it
              </a>
            }
          >
            <div className="segmented grid w-full grid-cols-2 sm:inline-flex sm:w-auto" role="group" aria-label="Which statement">
              {SOURCES.map((s) => (
                <button key={s.id} type="button" aria-pressed={source === s.id} onClick={() => setSource(s.id)} className="seg min-h-10">
                  {s.label}
                </button>
              ))}
            </div>
            <div className="panel mt-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{src.title}</h3>
                {src.best && <span className="stamp border-gain text-gain">Most complete</span>}
              </div>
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

          <Step n={2} title="Choose the PDF" id="cas-pick">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              className={`relative rounded-lg border-2 border-dashed transition-colors ${drag ? "border-ink bg-haldi-soft" : file ? "border-rule-strong bg-card" : "border-rule-strong bg-card hover:border-ink-3"}`}
            >
              <input ref={input} id="cas-file" type="file" accept="application/pdf,.pdf" className="peer sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              {file ? (
                <div className="flex items-center gap-3 p-4">
                  <PdfIcon done />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{file.name}</p>
                    <p className="num text-sm text-ink-3">{Math.max(1, Math.round(file.size / 1024))} KB · ready</p>
                  </div>
                  <button type="button" onClick={() => input.current?.click()} className="btn-quiet shrink-0">
                    Change
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center px-4 py-8 text-center">
                  <PdfIcon />
                  <p className="mt-3 font-semibold">Drop your CAS PDF here</p>
                  <p className="text-sm text-ink-3">or</p>
                  <label htmlFor="cas-file" className="btn-ghost mt-2 cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink">
                    Choose file
                  </label>
                  <p className="hint mt-3">PDF, up to 10 MB</p>
                </div>
              )}
            </div>
          </Step>

          <Step n={3} title="Enter its password" last>
            <label htmlFor="pdf-password" className="label">
              PDF password
            </label>
            <div className="relative">
              <input
                id="pdf-password"
                type={show ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field pr-20"
                aria-describedby="pdf-password-hint"
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                className="absolute right-1.5 top-1/2 inline-flex min-h-8 -translate-y-1/2 items-center rounded-md px-2.5 text-sm font-semibold text-ink-2 hover:bg-sunk hover:text-ink"
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? "Hide" : "Show"}
              </button>
            </div>
            <p id="pdf-password-hint" className="hint">
              <b className="font-semibold text-ink-2">NSDL/CDSL:</b> your PAN in capitals. <b className="font-semibold text-ink-2">CAMS/KFintech:</b> the password you set when requesting it. Used once to open the file,
              never saved.
            </p>

            {err && (
              <p role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-loss/25 bg-loss-soft px-3 py-2.5 text-sm font-medium text-loss">
                <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                  <circle cx="8" cy="8" r="6.25" />
                  <path d="M8 4.75v3.75M8 11.1v.15" />
                </svg>
                <span>{err}</span>
              </p>
            )}

            <button disabled={busy} className="btn-primary mt-5 min-h-12 w-full text-[0.95rem]">
              {busy ? (
                <>
                  <span className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" aria-hidden />
                  Reading your statement…
                </>
              ) : (
                "Add to my portfolio"
              )}
            </button>
            {busy && <Progress stage={stage} />}
            <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-3">
              <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="7" width="10" height="7" rx="1.5" />
                <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
              </svg>
              Read in memory, then discarded. Kosh keeps only the list of holdings.
            </p>
          </Step>
        </ol>
      </form>
    </main>
  );
}

const countsText = (s: Statement) => {
  const c = s.counts ?? {};
  return [c.mf ? `${c.mf} fund${c.mf === 1 ? "" : "s"}` : "", c.stocks ? `${c.stocks} stock${c.stocks === 1 ? "" : "s"}` : "", c.bonds ? `${c.bonds} bond${c.bonds === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ");
};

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

function Progress({ stage }: { stage: number }) {
  return (
    <div className="mt-4" role="status" aria-live="polite">
      <div className="h-1.5 overflow-hidden rounded-full bg-sunk">
        <div className="h-full rounded-full bg-ink transition-[width] duration-700 ease-out" style={{ width: `${18 + stage * 24}%` }} />
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {STAGES.map((s, i) => (
          <li key={s} className={`flex items-center gap-2 ${i < stage ? "text-ink-2" : i === stage ? "font-medium text-ink" : "text-ink-3"}`}>
            <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${i < stage ? "border-gain bg-gain text-white" : i === stage ? "border-ink" : "border-rule-strong"}`} aria-hidden>
              {i < stage && (
                <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3.5 8.5l3 3L12.5 5" />
                </svg>
              )}
            </span>
            {s}
            {i < stage && <span className="sr-only">, done</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Success({ statement }: { statement: Statement }) {
  const parts = countsText(statement);
  return (
    <main className="mx-auto flex min-h-[calc(100svh-8rem)] max-w-lg flex-col justify-center px-4 py-10 sm:px-6">
      <div className="ledger rise rounded-lg border border-rule-strong py-8 pl-11 pr-5 sm:pl-14 sm:pr-8" role="status">
        <span className="stamp -rotate-2 border-gain px-2 py-0.5 text-xs text-gain">Done</span>
        <h1 className="page-title mt-3">Statement added</h1>
        <p className="mt-2 text-ink-2">
          {statement.source_label} statement read
          {parts ? (
            <>
              : <b className="font-semibold text-ink">{parts}</b>
            </>
          ) : (
            ""
          )}
          . The PDF has been discarded.
        </p>
        <p className="mt-4 flex items-center gap-2 text-sm text-ink-3">
          <span className="size-3.5 animate-spin rounded-full border-2 border-rule-strong border-t-ink motion-reduce:animate-none" aria-hidden />
          Opening your portfolio…
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/app" className="btn-primary min-h-11">
            See my portfolio
          </Link>
          <Link href="/app/settings" className="btn-quiet min-h-11">
            Manage statements
          </Link>
        </div>
      </div>
    </main>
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
