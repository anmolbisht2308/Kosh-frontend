"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, cachedUser, cacheUser, getToken, SESSION_ENDED, setToken, type User } from "@/lib/api";
import { toast } from "@/components/ui/Toast";
import { invalidatePortfolio } from "@/lib/usePortfolio";

type Ctx = {
  user: User | null;
  ready: boolean;
  signIn: (token: string, user: User) => void;
  /** Clears the session. `next` is where the app is headed, so login guards don't bounce to /login first. */
  logout: (next?: string) => void;
  leavingTo: string | null;
};

const AuthCtx = createContext<Ctx | null>(null);
export const useAuth = () => {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth must be inside AuthProvider");
  return c;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [leavingTo, setLeavingTo] = useState<string | null>(null);

  useEffect(() => {
    const check = getToken()
      ? api<{ user: User }>("/api/auth/me")
          .then((r) => {
            setUser(r.user);
            cacheUser(r.user);
          })
          .catch((e) => {
            // Only a 401 means the session is over. A network blip or a server hiccup keeps you signed in.
            if (e instanceof ApiError && e.status === 401) setToken(null);
            else setUser(cachedUser());
          })
      : Promise.resolve();
    check.finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const ended = (e: Event) => {
      const refused = (e as CustomEvent<string>).detail;
      // only the session that was refused ends: a slow reply for an older token is ignored
      if (!getToken() || (refused && refused !== getToken())) return;
      setToken(null);
      setLeavingTo("/login");
      setUser(null);
      toast.info("Your session has ended. Please log in again.");
    };
    window.addEventListener(SESSION_ENDED, ended);
    // Another tab logged in, out, or as someone else: start this tab over on the new session
    // instead of showing one account's screens with another account's token.
    let seen = getToken();
    const otherTab = (e: StorageEvent) => {
      if (e.key !== null && e.key !== "kosh.token") return;
      const now = getToken();
      if (now === seen) return;
      seen = now;
      // A recovery code is on screen and is shown only once: don't wipe it. Say what happened instead.
      if (document.querySelector("[data-shown-once]")) {
        toast.info("You logged in or out in another tab. Save this code, then reload this page.");
        return;
      }
      window.location.reload();
    };
    window.addEventListener("storage", otherTab);
    return () => {
      window.removeEventListener(SESSION_ENDED, ended);
      window.removeEventListener("storage", otherTab);
    };
  }, []);

  const signIn = useCallback((token: string, u: User) => {
    invalidatePortfolio(); // never carry the previous account's numbers into this one
    setToken(token);
    cacheUser(u);
    setLeavingTo(null);
    setUser(u);
  }, []);
  const logout = useCallback((next?: string) => {
    setToken(null);
    invalidatePortfolio();
    setLeavingTo(next ?? null);
    setUser(null);
  }, []);

  return <AuthCtx.Provider value={{ user, ready, signIn, logout, leavingTo }}>{children}</AuthCtx.Provider>;
}
