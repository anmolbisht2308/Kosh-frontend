"use client";

import { useEffect, useState } from "react";

type Item = { id: number; kind: "success" | "error" | "info"; text: string };
let push: ((i: Omit<Item, "id">) => void) | null = null;
let seq = 0;

const msg = (x: unknown) => (x instanceof Error ? x.message : typeof x === "string" ? x : "Something went wrong");
export const toast = {
  success: (text: string) => push?.({ kind: "success", text }),
  info: (text: string) => push?.({ kind: "info", text }),
  error: (x: unknown) => push?.({ kind: "error", text: msg(x) }),
};

const MARK: Record<Item["kind"], { cls: string; path: string }> = {
  success: { cls: "bg-gain text-white", path: "M4 8.5l2.6 2.5L12 5.5" },
  error: { cls: "bg-loss text-white", path: "M8 4.5v4.2M8 11.3v.2" },
  info: { cls: "bg-ink text-white", path: "M8 7.3v4.2M8 4.6v.2" },
};

/** Small notes that pop up at the bottom and leave on their own (errors stay a little longer and can be closed). */
export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);
  const drop = (id: number) => setItems((all) => all.filter((x) => x.id !== id));
  useEffect(() => {
    push = (i) => {
      const id = ++seq;
      setItems((all) => [...all.slice(-2), { ...i, id }]);
      setTimeout(() => setItems((all) => all.filter((x) => x.id !== id)), i.kind === "error" ? 6000 : 3500);
    };
    return () => {
      push = null;
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-[90] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          role={t.kind === "error" ? "alert" : "status"}
          className={`rise pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg border bg-card py-2.5 pl-3 text-sm font-medium text-ink shadow-pop ${t.kind === "error" ? "border-loss/30 pr-1.5" : "border-rule pr-3.5"}`}
        >
          <span className={`mt-px grid size-5 shrink-0 place-items-center rounded-full ${MARK[t.kind].cls}`} aria-hidden>
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d={MARK[t.kind].path} />
            </svg>
          </span>
          <span className="min-w-0 flex-1 py-px">{t.text}</span>
          {t.kind === "error" && (
            <button type="button" onClick={() => drop(t.id)} aria-label="Dismiss" className="-my-1 grid size-8 shrink-0 place-items-center rounded-md text-ink-3 hover:bg-sunk hover:text-ink">
              <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
