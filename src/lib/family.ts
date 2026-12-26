"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { api, AUTH_CHANGED, getToken, type ApiError } from "./api";

/* Family: accounts linked by email. One person invites another's email; the other accepts in Kosh;
   then both see each other in the tree and the family dashboard. Either can unlink at any time.

   Both copies below belong to one session, exactly like the portfolio's (see usePortfolio): they remember
   the token they were fetched with, are dropped the moment the session changes, and a reply that lands
   after a switch is thrown away. A family view must never show the previous account's people. */

export type Relation =
  | "spouse" | "partner" | "brother" | "sister" | "sibling" | "cousin" | "other"
  | "mother" | "father" | "parent" | "mother_in_law" | "father_in_law" | "uncle" | "aunt"
  | "grandmother" | "grandfather" | "grandparent"
  | "son" | "daughter" | "child" | "son_in_law" | "daughter_in_law" | "nephew" | "niece"
  | "grandson" | "granddaughter" | "grandchild";

export const RELATION_LABEL: Record<Relation, string> = {
  spouse: "Spouse", partner: "Partner", brother: "Brother", sister: "Sister", sibling: "Sibling", cousin: "Cousin", other: "Family",
  mother: "Mother", father: "Father", parent: "Parent", mother_in_law: "Mother-in-law", father_in_law: "Father-in-law", uncle: "Uncle", aunt: "Aunt",
  grandmother: "Grandmother", grandfather: "Grandfather", grandparent: "Grandparent",
  son: "Son", daughter: "Daughter", child: "Child", son_in_law: "Son-in-law", daughter_in_law: "Daughter-in-law", nephew: "Nephew", niece: "Niece",
  grandson: "Grandson", granddaughter: "Granddaughter", grandchild: "Grandchild",
};
export const relationLabel = (r: string | null | undefined) => RELATION_LABEL[r as Relation] ?? "Family";

/** How many generations above (+) or below (−) you someone sits in the tree. */
export const GENERATION: Record<Relation, number> = {
  spouse: 0, partner: 0, brother: 0, sister: 0, sibling: 0, cousin: 0, other: 0,
  mother: 1, father: 1, parent: 1, mother_in_law: 1, father_in_law: 1, uncle: 1, aunt: 1,
  grandmother: 2, grandfather: 2, grandparent: 2,
  son: -1, daughter: -1, child: -1, son_in_law: -1, daughter_in_law: -1, nephew: -1, niece: -1,
  grandson: -2, granddaughter: -2, grandchild: -2,
};

/** The relation picker, grouped the way people think about family. */
export const RELATION_GROUPS: { label: string; options: Relation[] }[] = [
  { label: "Partner", options: ["spouse", "partner"] },
  { label: "Parents and elders", options: ["mother", "father", "parent", "mother_in_law", "father_in_law", "grandmother", "grandfather", "grandparent", "uncle", "aunt"] },
  { label: "Brothers and sisters", options: ["brother", "sister", "sibling", "cousin"] },
  { label: "Children and younger", options: ["son", "daughter", "child", "son_in_law", "daughter_in_law", "grandson", "granddaughter", "grandchild", "nephew", "niece"] },
  { label: "Someone else", options: ["other"] },
];

export type FamilyMember = { link_id: string; user_id: string; name: string; email: string; relation: Relation; since?: string | null };
export type IncomingInvite = { id: string; name: string; email: string; they_call_you: Relation; suggested: Relation; created_at: string };
export type OutgoingInvite = { id: string; email: string; relation: Relation; created_at: string; expires_at: string };
export type Family = {
  me: { user_id: string; name: string; email: string };
  members: FamilyMember[];
  incoming: IncomingInvite[];
  outgoing: OutgoingInvite[];
  limit: number;
};

export type MemberView = {
  user_id: string;
  name: string;
  email: string;
  relation: Relation | "self";
  empty: boolean;
  is_demo?: boolean;
  total?: number;
  day_change?: number;
  invested?: number | null;
  invested_value?: number | null;
  gain?: number | null;
  accounts?: number;
  holdings_count?: number;
  share?: number | null;
  allocation?: { key: string; label: string; value: number }[];
  top?: { name: string; kind: string; value: number }[];
};
export type FamilyDashboard = {
  members: MemberView[];
  total: number;
  day_change: number;
  invested: number | null;
  invested_value: number | null;
  gain: number | null;
  counted: number;
  allocation: { key: string; label: string; value: number; share: number }[];
  holdings: { name: string; kind: string; value: number; owners: { user_id: string; name: string; value: number }[] }[];
  shared_holdings: number;
};

/* ---------- a per-session cache for one GET ---------- */
type State<T> = { data: T | null; error: string | null; loading: boolean; at: number; owner: string | null };

function sessionStore<T>(path: string, ttl: number) {
  const EMPTY: State<T> = { data: null, error: null, loading: false, at: 0, owner: null };
  let state = EMPTY;
  let inflight: Promise<void> | null = null;
  let generation = 0;
  const listeners = new Set<() => void>();
  const set = (s: Partial<State<T>>) => {
    state = { ...state, ...s };
    listeners.forEach((l) => l());
  };
  const invalidate = () => {
    generation++;
    inflight = null;
    state = EMPTY;
    listeners.forEach((l) => l());
  };
  const load = (force = false) => {
    const owner = getToken();
    if (state.owner !== owner && (state.data || state.error)) invalidate();
    if (inflight) return inflight;
    if (!force && state.data && Date.now() - state.at < ttl) return Promise.resolve();
    const gen = generation;
    set({ loading: true, error: null, owner });
    const req: Promise<void> = api<T>(path)
      .then((data) => {
        if (gen === generation && getToken() === owner) set({ data, loading: false, at: Date.now() });
      })
      .catch((e: ApiError) => {
        if (gen === generation && getToken() === owner) set({ error: e.message || "Couldn't load your family", loading: false });
      })
      .finally(() => {
        if (inflight === req) inflight = null;
      });
    inflight = req;
    return req;
  };
  if (typeof window !== "undefined") {
    window.addEventListener(AUTH_CHANGED, invalidate);
    window.addEventListener("storage", (e) => {
      if (e.key === null || e.key === "kosh.token") invalidate();
    });
  }
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const SERVER: State<T> = { ...EMPTY, loading: true }; // one object: React compares snapshots by identity
  const serverSnapshot = () => SERVER;
  function use() {
    const s = useSyncExternalStore(subscribe, () => state, serverSnapshot);
    const idle = !s.data && !s.loading && !s.error;
    useEffect(() => {
      if (idle && getToken()) load();
    }, [idle]);
    // look again when the view comes back into focus: an invite may have arrived meanwhile
    useEffect(() => {
      const onFocus = () => getToken() && load();
      window.addEventListener("focus", onFocus);
      return () => window.removeEventListener("focus", onFocus);
    }, []);
    const reload = useCallback(() => load(true), []);
    const mine = s.owner === null || s.owner === getToken();
    return { ...(mine ? s : SERVER), reload };
  }
  return { use, load, invalidate };
}

const familyStore = sessionStore<Family>("/api/family", 60_000);
const dashboardStore = sessionStore<FamilyDashboard>("/api/family/dashboard", 2 * 60_000);

export const useFamily = familyStore.use;
export const useFamilyDashboard = dashboardStore.use;

/** After any change (invite, accept, decline, withdraw, unlink): both views are refetched. */
export function familyChanged() {
  familyStore.invalidate();
  dashboardStore.invalidate();
  void familyStore.load(true);
}

/* ---------- actions ---------- */
export const sendInvite = (email: string, relation: Relation) => api<{ invite: OutgoingInvite }>("/api/family/invites", { body: { email, relation } });
export const acceptInvite = (id: string, relation: Relation) => api(`/api/family/invites/${encodeURIComponent(id)}/accept`, { body: { relation } });
export const declineInvite = (id: string) => api(`/api/family/invites/${encodeURIComponent(id)}/decline`, { method: "POST" });
export const withdrawInvite = (id: string) => api(`/api/family/invites/${encodeURIComponent(id)}`, { method: "DELETE" });
export const unlinkMember = (linkId: string) => api(`/api/family/links/${encodeURIComponent(linkId)}`, { method: "DELETE" });
