"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

/* One set of rules for every dropdown and popup:
   - opening a popup closes any open dropdown
   - Esc closes the top-most thing; a tap outside closes dropdowns
   - dropdowns close when the page changes
   - the page behind a popup doesn't scroll, and focus moves into the popup and back */

const CLOSE_MENUS = "kosh:close-menus";
export const closeMenus = () => window.dispatchEvent(new Event(CLOSE_MENUS));
let openModals = 0;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export function useMenu<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  const path = usePathname();
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    closeRef.current();
  }, [path]);
  useEffect(() => {
    if (!open) return;
    const shut = () => closeRef.current();
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) shut();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openModals === 0) shut();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener(CLOSE_MENUS, shut);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(CLOSE_MENUS, shut);
    };
  }, [open]);
  return ref;
}

/** Accessible popup: bottom sheet on phones, centred card on larger screens. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    closeMenus();
    openModals++;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key !== "Tab" || !panel.current) return;
      // keep Tab inside the popup: the page behind it is inert while it's open
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === panel.current || !panel.current.contains(at))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (at === last || !panel.current.contains(at))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      openModals--;
      if (openModals === 0) html.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-[rgb(13_16_38/0.35)] backdrop-blur-[3px]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`rise relative max-h-[88svh] w-full overflow-y-auto overscroll-contain rounded-t-xl border border-white/70 bg-white/95 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-pop outline-none sm:rounded-xl sm:px-6 sm:pb-6 sm:pt-5 ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}
      >
        <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-rule-strong sm:hidden" />
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-rule pb-3">
          <h2 className="font-display text-xl font-bold leading-snug text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-sunk hover:text-ink">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
