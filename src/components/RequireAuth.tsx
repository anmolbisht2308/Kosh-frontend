"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "./Auth";
import { useHydrated } from "@/lib/useHydrated";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready: authReady, leavingTo } = useAuth();
  const ready = useHydrated() && authReady;
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace(leavingTo ?? "/login");
  }, [ready, user, router, leavingTo]);
  if (!ready || !user)
    return (
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8" aria-busy="true" aria-label="Loading">
        {/* shaped like the overview: title, the big number, a chart, then ledger rows */}
        <div className="skeleton h-3 w-28" />
        <div className="skeleton mt-3 h-10 w-56 max-w-full" />
        <div className="skeleton mt-2 h-4 w-40" />
        <div className="skeleton mt-6 h-44 w-full rounded-lg" />
        <div className="mt-8 divide-y divide-rule border-y border-rule">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0 flex-1">
                <div className="skeleton h-4 w-3/5 max-w-64" />
                <div className="skeleton mt-2 h-3 w-24" />
              </div>
              <div className="skeleton h-4 w-20" />
            </div>
          ))}
        </div>
      </main>
    );
  return <>{children}</>;
}
