"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { invalidatePortfolio, loadPortfolio, usePortfolio } from "@/lib/usePortfolio";
import { toast } from "../ui/Toast";
import { Gullak, Kalam } from "../ui/Illustrations";
import type { Full } from "./kit";

/* Every portfolio section goes through this gate: loading skeleton, error with retry, the empty ledger
   (no statement yet) and the sample-portfolio banner. Sections only render with real data. */

const MAIN = "mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8";

export function PortfolioGate({ label, skeleton, children }: { label: string; skeleton: ReactNode; children: (d: Full) => ReactNode }) {
  const { data, error, reload } = usePortfolio();
  if (!data) {
    if (error)
      return (
        <main className={MAIN}>
          <LoadError message={error} onRetry={reload} />
        </main>
      );
    return (
      <main className={MAIN} aria-busy="true" aria-label={`Loading ${label}`}>
        {skeleton}
      </main>
    );
  }
  if (data.empty)
    return (
      <main className={MAIN}>
        <EmptyLedger />
      </main>
    );
  return (
    <main className={MAIN}>
      {data.is_demo && <DemoBanner d={data} />}
      {children(data)}
    </main>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <section role="alert" className="rise mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <Kalam className="h-auto w-28" />
      <h1 className="mt-5 section-title">Couldn&apos;t load your portfolio</h1>
      <p className="mt-1.5 text-sm text-ink-2">{message}</p>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onRetry();
          } finally {
            setBusy(false);
          }
        }}
        className="btn-ghost mt-5"
      >
        {busy ? "Trying again…" : "Try again"}
      </button>
    </section>
  );
}

/** No statement yet: one gullak, one next step, and a sample to look around with. */
export function EmptyLedger() {
  const [busy, setBusy] = useState(false);
  const tryDemo = async () => {
    setBusy(true);
    try {
      await api("/api/demo", { method: "POST" });
      toast.success("Sample portfolio loaded");
      await loadPortfolio(true);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rise relative mx-auto max-w-2xl rounded-lg border border-rule bg-card py-10 pl-12 pr-6 sm:py-14 sm:pl-16 sm:pr-12" aria-labelledby="empty-h">
      <span aria-hidden className="absolute inset-y-0 left-6 w-[5px] border-x border-margin sm:left-8" />
      <Gullak className="h-24 w-24 sm:h-28 sm:w-28" />
      <h1 id="empty-h" className="mt-5 page-title">
        Let&apos;s see everything you own
      </h1>
      <p className="mt-3 max-w-md text-ink-2">
        Add the holdings statement from each app you invest with: your demat accounts, your mutual fund app and your US stocks account. Kosh puts them all in one place.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        <Link href="/app/upload" className="btn-primary">
          Add your statements
        </Link>
        <button disabled={busy} onClick={tryDemo} className="btn-ghost">
          {busy ? "Loading sample…" : "Try a sample portfolio"}
        </button>
      </div>
      <p className="mt-4 text-sm text-ink-2">
        Only have bank FDs?{" "}
        <Link href="/app/upload?type=fd" className="font-semibold text-ink underline decoration-rule-strong underline-offset-4">
          Add a fixed deposit
        </Link>
      </p>
      <p className="mt-6 max-w-md text-xs text-ink-3">Your files are read in memory and thrown away. Only the holdings are kept, and you can delete them any time.</p>
    </section>
  );
}

/** The sample portfolio is clearly marked, with a way out either side. */
export function DemoBanner({ d }: { d: Full }) {
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try {
      try {
        for (const s of d.uploads) await api(`/api/statements/${encodeURIComponent(s.id)}`, { method: "DELETE" });
      } finally {
        invalidatePortfolio(); // even if one removal failed, show what's really left
      }
      toast.info("Sample removed");
      await loadPortfolio(true);
    } catch (e) {
      toast.error(e);
      setBusy(false);
    }
  };
  return (
    <div className="rise mb-6 flex flex-col gap-3 rounded-lg border border-haldi/60 bg-haldi-soft px-4 py-3 text-sm text-ink sm:flex-row sm:items-center sm:justify-between">
      <p>
        <b>This is a sample portfolio.</b> Real funds and stocks with live prices, made-up investor.
      </p>
      <div className="flex shrink-0 flex-wrap gap-2">
        <button onClick={remove} disabled={busy} className="btn-quiet">
          {busy ? "Removing…" : "Remove sample"}
        </button>
        <Link href="/app/upload" className="btn-primary">
          Use my own statements
        </Link>
      </div>
    </div>
  );
}

/** A section heading with an optional link on the right. */
export function SectionHead({ id, title, sub, href, cta }: { id: string; title: string; sub?: string; href?: string; cta?: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {sub && <p className="mt-0.5 text-sm text-ink-3">{sub}</p>}
      </div>
      {href && cta && (
        <Link href={href} className="-mr-2 inline-flex min-h-10 shrink-0 items-center rounded-md px-2 text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
          {cta}
          <span aria-hidden className="ml-1">
            →
          </span>
        </Link>
      )}
    </div>
  );
}
