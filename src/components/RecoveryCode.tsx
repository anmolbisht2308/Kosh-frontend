"use client";

import { useState } from "react";
import { toast } from "./ui/Toast";

/** Shown once after sign-up or recovery. It's the only way back in if the password is forgotten. */
export function RecoveryCode({ code, onDone, doneLabel = "Continue" }: { code: string; onDone: () => void; doneLabel?: string }) {
  const [saved, setSaved] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Recovery code copied");
    } catch {
      toast.info("Select the code and copy it by hand");
    }
  };
  const download = () => {
    const blob = new Blob([`Kosh recovery code\n\n${code}\n\nUse this with your email to set a new password if you forget it.\nKeep it somewhere safe. Anyone with it and your email can get into your Kosh account.\n`], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kosh-recovery-code.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="rise">
      <p className="eyebrow">One more step</p>
      <h1 className="page-title mt-2">Save your recovery code</h1>
      <p className="mt-2 text-ink-2">If you ever forget your password, this code and your email get you back in. We can&apos;t show it again.</p>
      <div className="relative mt-6 rounded-md border-2 border-dashed border-haldi-ink/60 bg-haldi-soft px-3 pb-5 pt-6 text-center">
        <span className="stamp absolute -top-2.5 left-3 -rotate-2 border-haldi-ink bg-haldi-soft text-haldi-ink">Keep safe</span>
        <p className="num select-all font-mono text-[1.35rem] font-semibold tracking-[0.14em] text-ink xs:text-2xl sm:text-[1.75rem]" aria-label={`Recovery code ${code.split("").join(" ")}`}>
          {code}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={copy} className="btn-ghost">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
            <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" />
          </svg>
          Copy
        </button>
        <button type="button" onClick={download} className="btn-ghost">
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M8 2.5v8M4.5 7l3.5 3.5L11.5 7M3 13.5h10" />
          </svg>
          Download
        </button>
      </div>
      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-md border border-rule bg-card p-3 text-sm text-ink">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[var(--color-ink)]" />
        I&apos;ve saved my recovery code somewhere safe
      </label>
      <button onClick={onDone} disabled={!saved} className="btn-primary mt-4 min-h-11 w-full">
        {doneLabel}
      </button>
    </div>
  );
}
