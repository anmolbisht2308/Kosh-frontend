import type { Metadata } from "next";
import Link from "next/link";
import { Kalam } from "@/components/ui/Illustrations";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70svh] max-w-xl flex-col items-center justify-center px-4 py-12 text-center">
      <div className="ledger w-full max-w-sm rounded-lg border border-rule-strong py-6 pl-12 pr-5 text-left" aria-hidden>
        <p className="flex h-8 items-center justify-between font-display text-[15px] font-bold">
          Page <span className="num font-sans text-xs font-semibold uppercase tracking-[0.12em] text-ink-3">Folio 404</span>
        </p>
        <p className="flex h-8 items-center text-sm text-ink-3 line-through decoration-margin decoration-2">this entry was never written</p>
        <div className="flex h-8 items-center">
          <Kalam className="h-7 w-auto" />
        </div>
      </div>
      <h1 className="page-title mt-8">Nothing here</h1>
      <p className="mt-2 text-ink-2">That page doesn&apos;t exist. It may have moved, or the link has a typo.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/app" className="btn-primary min-h-11">
          My portfolio
        </Link>
        <Link href="/" className="btn-ghost min-h-11">
          Home
        </Link>
      </div>
    </main>
  );
}
