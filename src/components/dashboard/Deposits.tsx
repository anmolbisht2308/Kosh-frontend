"use client";

import { useEffect, useState } from "react";
import type { Deposit } from "@/lib/api";
import { PAYOUT_LABEL, removeDeposit, timeLeft } from "@/lib/deposits";
import { dateIN, inr, inrShort } from "@/lib/format";
import { DepositForm } from "../DepositForm";
import { Modal } from "../ui/overlay";
import { toast } from "../ui/Toast";

/* Fixed deposits on the Holdings page: each one's value today (interest so far), what it pays at maturity
   and how long is left. Added, edited and removed here; no statement carries them. */

/** Fired by the "+ Add FD" button in the Holdings header to open the form here. */
export const ADD_FD_EVENT = "kosh:add-fd";

export function Deposits({ fds, isDemo }: { fds: Deposit[]; isDemo: boolean }) {
  const [editing, setEditing] = useState<Deposit | "new" | null>(null);
  const [removing, setRemoving] = useState<Deposit | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const open = () => setEditing("new");
    window.addEventListener(ADD_FD_EVENT, open);
    if (window.location.hash === "#fd") requestAnimationFrame(() => document.getElementById("fd")?.scrollIntoView({ block: "start" }));
    return () => window.removeEventListener(ADD_FD_EVENT, open);
  }, []);
  const total = fds.reduce((a, d) => a + d.value, 0);
  const atMaturity = fds.reduce((a, d) => a + d.maturity_value, 0);

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await removeDeposit(removing.id);
      toast.info("Deposit removed");
      setRemoving(null);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="fd" className="mt-10 scroll-mt-24" aria-labelledby="fd-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="fd-h" className="section-title">
            Fixed deposits
          </h2>
          <p className="mt-0.5 text-sm text-ink-3">
            {fds.length ? `${fds.length} deposit${fds.length === 1 ? "" : "s"} · ${inrShort(total)} today · ${inrShort(atMaturity)} at maturity` : "Bank and post office FDs, added by you"}
          </p>
        </div>
        {!isDemo && (
          <button className="btn-ghost" onClick={() => setEditing("new")}>
            + Add FD
          </button>
        )}
      </div>
      {fds.length > 0 && (
        <ul className="panel mt-3 divide-y divide-rule">
          {fds.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-semibold">
                  {d.bank}
                  {d.label && <span className="font-normal text-ink-3"> · {d.label}</span>}
                </p>
                <p className="num text-xs text-ink-3">
                  {inr(d.principal)} at {d.rate}% · {d.payout === "cumulative" ? "cumulative" : PAYOUT_LABEL[d.payout].toLowerCase()} · {d.matured ? `matured ${dateIN(d.maturity)}` : `matures ${dateIN(d.maturity)}, ${timeLeft(d.days_left)}`}
                </p>
              </div>
              <div className="text-right">
                <p className="num font-semibold">{inr(d.value)}</p>
                <p className="num text-xs text-ink-3">
                  {d.payout === "cumulative" ? (d.matured ? "maturity amount" : `${inr(d.maturity_value)} at maturity`) : `${inr(d.interest_paid_out ?? 0)} interest paid so far`}
                </p>
              </div>
              {!isDemo && (
                <div className="flex shrink-0 gap-1">
                  <button className="btn-quiet" onClick={() => setEditing(d)} aria-label={`Edit ${d.name}`}>
                    Edit
                  </button>
                  <button className="btn-quiet text-loss hover:bg-loss-soft" onClick={() => setRemoving(d)} aria-label={`Remove ${d.name}`}>
                    Remove
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {fds.length > 0 && <p className="mt-2 text-xs text-ink-3">Worked out from the amount, rate and dates you entered, before tax. Your bank&apos;s figure can differ slightly (TDS, early withdrawal, its own day count).</p>}

      {editing && (
        <Modal title={editing === "new" ? "Add a fixed deposit" : `Edit ${editing.bank} deposit`} onClose={() => setEditing(null)} wide>
          <DepositForm initial={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
        </Modal>
      )}
      {removing && (
        <Modal title="Remove this deposit?" onClose={() => setRemoving(null)}>
          <p className="text-sm text-ink-2">
            {removing.name}, {inr(removing.principal)} at {removing.rate}%, will be taken out of Kosh. This doesn&apos;t touch the deposit at your bank.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <button className="btn-primary bg-loss hover:bg-loss/90" disabled={busy} onClick={remove}>
              {busy ? "Removing…" : "Remove"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
