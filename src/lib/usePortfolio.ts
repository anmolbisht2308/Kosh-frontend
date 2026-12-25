"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api, AUTH_CHANGED, getToken, type ApiError, type Portfolio } from "./api";

/* One shared copy of /api/portfolio for every dashboard section (Overview, Holdings, Exposure, Fees,
   Insights), so switching sections is instant. Refetched when stale (5 min) or after an upload.

   The copy belongs to one session: it remembers the token it was fetched with, it is dropped the
   moment the session changes (log out, sign up, log in as someone else, another tab), and a request
   that was still in flight for the old session is thrown away when it lands. */

type State = { data: Portfolio | null; error: string | null; loading: boolean; at: number; owner: string | null };
const EMPTY: State = { data: null, error: null, loading: false, at: 0, owner: null };
let state: State = EMPTY;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  emit();
};
let inflight: Promise<void> | null = null;
let generation = 0; // bumped on every invalidation; a response from an older generation is discarded

export function loadPortfolio(force = false) {
  const owner = getToken();
  if (state.owner !== owner && (state.data || state.error)) invalidatePortfolio();
  if (inflight) return inflight;
  if (!force && state.data && Date.now() - state.at < 5 * 60_000) return Promise.resolve();
  const gen = generation;
  set({ loading: true, error: null, owner });
  const req: Promise<void> = api<Portfolio>("/api/portfolio")
    .then((data) => {
      if (gen === generation && getToken() === owner) set({ data, loading: false, at: Date.now() });
    })
    .catch((e: ApiError) => {
      if (gen === generation && getToken() === owner) set({ error: e.message || "Couldn't load your portfolio", loading: false });
    })
    .finally(() => {
      if (inflight === req) inflight = null;
    });
  inflight = req;
  return req;
}

/** Forget the cached portfolio (after an upload, a removed statement, or any change of session). */
export function invalidatePortfolio() {
  generation++;
  inflight = null;
  state = EMPTY;
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener(AUTH_CHANGED, invalidatePortfolio);
  // Another tab logged in or out: this tab's token changed underneath it.
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key === "kosh.token") invalidatePortfolio();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => state;
const serverSnapshot = (): State => ({ ...EMPTY, loading: true });

export function usePortfolio() {
  const s = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const idle = !s.data && !s.loading && !s.error;
  useEffect(() => {
    // On mount, and again whenever the cache was dropped (new session, upload) while this view stays open.
    if (idle && getToken()) loadPortfolio();
  }, [idle]);
  const reload = useCallback(() => loadPortfolio(true), []);
  // Never hand back data fetched for a different session, even for one render.
  const mine = s.owner === null || s.owner === getToken();
  return { ...(mine ? s : { ...EMPTY, loading: true }), reload };
}
