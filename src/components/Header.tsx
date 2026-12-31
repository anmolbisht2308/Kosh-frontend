"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "./Auth";
import { Logo } from "./Logo";
import { useMenu } from "./ui/overlay";
import { useHydrated } from "@/lib/useHydrated";

const appLinks = [
  { href: "/app", label: "Portfolio" },
  { href: "/app/upload", label: "Add statements" },
];
const isOn = (path: string, href: string) => (href === "/app" ? path === "/app" || (path.startsWith("/app/") && !path.startsWith("/app/upload") && !path.startsWith("/app/settings")) : path.startsWith(href));

function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useMenu<HTMLDivElement>(open, () => setOpen(false));
  if (!user) return null;
  const initial = (user.name || user.email).slice(0, 1).toUpperCase();
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)} aria-label="Account" aria-haspopup="menu" aria-expanded={open} className="bg-aurora grid size-9 place-items-center rounded-full font-display text-sm font-bold text-white shadow-[0_4px_14px_-4px_rgb(124_58_237/0.6)] ring-2 ring-white transition-transform hover:scale-105">
        {initial}
      </button>
      {open && (
        <div role="menu" className="glass rise absolute right-0 top-11 z-50 w-60 overflow-hidden rounded-lg p-1 shadow-pop">
          <p className="truncate px-3 pb-1.5 pt-2 text-xs text-ink-3">{user.email}</p>
          <Link role="menuitem" href="/app" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm hover:bg-sunk">
            Portfolio
          </Link>
          <Link role="menuitem" href="/app/upload" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm hover:bg-sunk">
            Add statements
          </Link>
          <Link role="menuitem" href="/app/upload?type=fd" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm hover:bg-sunk">
            Add a fixed deposit
          </Link>
          <Link role="menuitem" href="/app/family" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm hover:bg-sunk">
            Family
          </Link>
          <Link role="menuitem" href="/app/settings" onClick={() => setOpen(false)} className="block rounded-md px-3 py-2 text-sm hover:bg-sunk">
            Settings & privacy
          </Link>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              logout("/");
            }}
            className="block w-full rounded-md px-3 py-2 text-left text-sm text-loss hover:bg-loss-soft"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

export function Header() {
  const path = usePathname();
  const auth = useAuth();
  const hydrated = useHydrated();
  const ready = hydrated && auth.ready;
  const user = ready ? auth.user : null;
  const inApp = path.startsWith("/app");
  return (
    <header className="glass sticky top-0 z-50 border-x-0 border-t-0 border-b-rule">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link href={user ? "/app" : "/"} aria-label="Kosh home" className="shrink-0">
          <Logo />
        </Link>
        {user && inApp && (
          <nav aria-label="App" className="hidden items-center gap-1 sm:flex">
            {appLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isOn(path, l.href) ? "page" : undefined}
                className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${isOn(path, l.href) ? "bg-sunk text-ink" : "text-ink-3 hover:text-ink"}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        )}
        <div className="flex items-center gap-2">
          {!ready ? (
            <span className="h-10 w-24" />
          ) : user ? (
            <>
              {!inApp && (
                <Link href="/app" className="btn-primary">
                  My portfolio
                </Link>
              )}
              <AccountMenu />
            </>
          ) : (
            <>
              <Link href="/login" className="btn-quiet">
                Log in
              </Link>
              <Link href="/signup" className="btn-primary">
                Start free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
