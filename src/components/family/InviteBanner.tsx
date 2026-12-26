"use client";

import Link from "next/link";
import { useFamily } from "@/lib/family";

/* On the overview: a family member asked to link. Shown even before any statement is uploaded, since
   being invited is often why someone signs up. */
export function InviteBanner() {
  const { data } = useFamily();
  const inv = data?.incoming ?? [];
  if (!inv.length) return null;
  const first = inv[0];
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
      <div role="status" className="rise flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-haldi bg-haldi-soft/50 px-4 py-3">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-haldi font-display text-sm font-bold text-ink">
          {first.name.slice(0, 1).toUpperCase()}
        </span>
        <p className="min-w-0 flex-1 text-sm text-ink">
          <span className="font-semibold">{first.name}</span> wants to link with you as family
          {inv.length > 1 ? ` (and ${inv.length - 1} more invite${inv.length > 2 ? "s" : ""})` : ""}.
        </p>
        <Link href="/app/family" className="btn-primary shrink-0">
          Review
        </Link>
      </div>
    </div>
  );
}
