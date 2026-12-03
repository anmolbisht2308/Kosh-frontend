"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api, type ApiError, type Portfolio } from "./api";

/* One shared copy of /api/portfolio for every dashboard section (Overview, Holdings, Exposure, Fees,
   Insights), so switching sections is instant. Refetched when stale (5 min) or after an upload. */

type State = { data: Portfolio | null; error: string | null; loading: boolean; at: number };
let state: State = { data: null, error: null, loading: false, at: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  emit();
};
let inflight: Promise<void> | null = null;

export function loadPortfolio(force = false) {
  if (inflight) return inflight;
  if (!force && state.data && Date.now() - state.at < 5 * 60_000) return Promise.resolve();
  set({ loading: true, error: null });
  inflight = api<Portfolio>("/api/portfolio")
    .then((data) => set({ data, loading: false, at: Date.now() }))
    .catch((e: ApiError) => set({ error: e.message || "Couldn't load your portfolio", loading: false }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Forget the cached portfolio (after an upload, a removed statement or logging out). */
export function invalidatePortfolio() {
  state = { data: null, error: null, loading: false, at: 0 };
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => state;
const serverSnapshot = (): State => ({ data: null, error: null, loading: true, at: 0 });

export function usePortfolio() {
  const s = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  useEffect(() => {
    loadPortfolio();
  }, []);
  const reload = useCallback(() => loadPortfolio(true), []);
  return { ...s, reload };
}
