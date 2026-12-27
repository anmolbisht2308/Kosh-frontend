"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useFamily } from "@/lib/family";

/* Sections of the signed-in app. A ledger has tabs down its edge; ours sit under the header. */
export const SECTIONS = [
  { href: "/app", label: "Overview" },
  { href: "/app/holdings", label: "Holdings" },
  { href: "/app/spend", label: "Spend" },
  { href: "/app/sips", label: "SIPs" },
  { href: "/app/insurance", label: "Insurance" },
  { href: "/app/exposure", label: "Exposure" },
  { href: "/app/fees", label: "Fees" },
  { href: "/app/insights", label: "Insights" },
  { href: "/app/ask", label: "Ask" },
  { href: "/app/find", label: "Find" },
  { href: "/app/family", label: "Family" },
] as const;

export function AppNav() {
  const path = usePathname();
  const invites = useFamily().data?.incoming.length ?? 0;
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // on a phone the tabs scroll sideways: keep the current one in view
    bar.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);
  if (path.startsWith("/app/upload") || path.startsWith("/app/settings")) return null;
  return (
    <nav aria-label="Portfolio sections" className="sticky top-14 z-40 border-b border-rule bg-paper/95 backdrop-blur-md sm:top-16">
      <div ref={bar} className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
        {SECTIONS.map((s) => {
          const active = s.href === "/app" ? path === "/app" : path.startsWith(s.href);
          return (
            <Link
              key={s.href}
              href={s.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-11 shrink-0 items-center px-3 text-sm font-medium transition-colors ${active ? "text-ink" : "text-ink-3 hover:text-ink"}`}
            >
              {s.label}
              {s.href === "/app/family" && invites > 0 && (
                <span className="num ml-1.5 grid min-w-5 place-items-center rounded-full bg-haldi px-1 text-[11px] font-bold text-ink" aria-label={`${invites} invite${invites === 1 ? "" : "s"} waiting`}>
                  {invites}
                </span>
              )}
              {active && <span className="absolute inset-x-3 -bottom-px h-[3px] rounded-t-full bg-haldi" />}
            </Link>
          );
        })}
        <Link href="/app/upload" className="ml-auto flex h-11 shrink-0 items-center gap-1.5 px-3 text-sm font-medium text-ink-3 hover:text-ink sm:hidden">
          + Statements
        </Link>
      </div>
    </nav>
  );
}
