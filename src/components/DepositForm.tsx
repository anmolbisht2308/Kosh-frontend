"use client";

import { useId, useState, type FormEvent } from "react";
import type { Deposit } from "@/lib/api";
import { COMPOUNDING_LABEL, PAYOUT_LABEL, addDeposit, editDeposit, estimate, type DepositInput } from "@/lib/deposits";
import { dateIN, inr } from "@/lib/format";
import { toast } from "./ui/Toast";

/* Add or edit one fixed deposit: what the bank's FD receipt says. A live line underneath shows what it
   grows to, so a typo in the rate or a date is obvious before saving. */

const BANKS = ["State Bank of India", "HDFC Bank", "ICICI Bank", "Axis Bank", "Kotak Mahindra Bank", "Bank of Baroda", "Punjab National Bank", "Canara Bank", "Union Bank of India", "IDFC First Bank", "IndusInd Bank", "Yes Bank", "AU Small Finance Bank", "Bajaj Finance", "Post Office"];
const TENURES = [
  { label: "1 yr", months: 12 },
  { label: "2 yr", months: 24 },
  { label: "3 yr", months: 36 },
  { label: "5 yr", months: 60 },
];

const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
function addMonths(iso: string, months: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}
const num = (s: string) => Number(s.replace(/[,₹\s]/g, ""));

export function DepositForm({ initial, onDone, onCancel }: { initial?: Deposit; onDone?: (d: Deposit) => void; onCancel?: () => void }) {
  const id = useId();
  const [bank, setBank] = useState(initial?.bank ?? "");
  const [label, setLabel] = useState(initial?.label ?? "");
  const [principal, setPrincipal] = useState(initial ? String(initial.principal) : "");
  const [rate, setRate] = useState(initial ? String(initial.rate) : "");
  const [start, setStart] = useState(initial?.start ?? todayIST());
  const [maturity, setMaturity] = useState(initial?.maturity ?? "");
  const [payout, setPayout] = useState<Deposit["payout"]>(initial?.payout ?? "cumulative");
  const [compounding, setCompounding] = useState<Deposit["compounding"]>(initial?.compounding ?? "quarterly");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const body: DepositInput = { bank: bank.trim(), label: label.trim() || null, principal: num(principal), rate: num(rate), start, maturity, payout, compounding };
  const atMaturity = maturity && start ? estimate(body) : null;
  const yearly = body.principal > 0 && body.rate > 0 ? (body.principal * body.rate) / 100 : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!body.bank) return setErr("Enter the bank's name");
    if (!(body.principal > 0)) return setErr("Enter the amount you deposited");
    if (!(body.rate > 0 && body.rate <= 20)) return setErr("Enter the interest rate, e.g. 7.1");
    if (!start || !maturity) return setErr("Enter the start and maturity dates");
    if (maturity <= start) return setErr("The maturity date must be after the start date");
    setBusy(true);
    try {
      const d = initial ? await editDeposit(initial.id, body) : await addDeposit(body);
      toast.success(initial ? "Deposit updated" : `${d.bank} deposit added`);
      if (!initial) {
        setBank("");
        setLabel("");
        setPrincipal("");
        setRate("");
        setMaturity("");
      }
      onDone?.(d);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save the deposit");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-bank`} className="label">
            Bank
          </label>
          <input id={`${id}-bank`} className="field" list={`${id}-banks`} value={bank} onChange={(e) => setBank(e.target.value)} maxLength={60} autoComplete="off" placeholder="e.g. State Bank of India" />
          <datalist id={`${id}-banks`}>
            {BANKS.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor={`${id}-label`} className="label">
            Name it <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <input id={`${id}-label`} className="field" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} autoComplete="off" placeholder="e.g. Tax saver, Emergency fund" />
        </div>
        <div>
          <label htmlFor={`${id}-amt`} className="label">
            Amount deposited (₹)
          </label>
          <input id={`${id}-amt`} className="field num" inputMode="decimal" value={principal} onChange={(e) => setPrincipal(e.target.value)} autoComplete="off" placeholder="1,00,000" />
        </div>
        <div>
          <label htmlFor={`${id}-rate`} className="label">
            Interest rate (% a year)
          </label>
          <input id={`${id}-rate`} className="field num" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} autoComplete="off" placeholder="7.1" />
        </div>
        <div>
          <label htmlFor={`${id}-start`} className="label">
            Start date
          </label>
          <input id={`${id}-start`} type="date" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label htmlFor={`${id}-mat`} className="label">
            Maturity date
          </label>
          <input id={`${id}-mat`} type="date" className="field" value={maturity} min={start || undefined} onChange={(e) => setMaturity(e.target.value)} />
          {start && (
            <div className="mt-1.5 flex flex-wrap gap-1.5" role="group" aria-label="Quick tenure">
              {TENURES.map((t) => (
                <button key={t.label} type="button" className="badge min-h-7 hover:bg-rule" onClick={() => setMaturity(addMonths(start, t.months))}>
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-pay`} className="label">
            Interest
          </label>
          <select id={`${id}-pay`} className="field" value={payout} onChange={(e) => setPayout(e.target.value as Deposit["payout"])}>
            {Object.entries(PAYOUT_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        {payout === "cumulative" && (
          <div>
            <label htmlFor={`${id}-comp`} className="label">
              Compounded
            </label>
            <select id={`${id}-comp`} className="field" value={compounding} onChange={(e) => setCompounding(e.target.value as Deposit["compounding"])}>
              {Object.entries(COMPOUNDING_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <p className="rounded-md bg-sunk px-3 py-2.5 text-sm text-ink-2" aria-live="polite">
        {atMaturity != null && maturity > start ? (
          payout === "cumulative" ? (
            <>
              Grows to about <span className="num font-semibold text-ink">{inr(atMaturity)}</span> on {dateIN(maturity)}, so{" "}
              <span className="num font-semibold text-gain">+{inr(atMaturity - body.principal)}</span> interest before tax.
            </>
          ) : (
            <>
              Pays about <span className="num font-semibold text-ink">{inr(yearly! / (payout === "monthly" ? 12 : 4))}</span> {payout === "monthly" ? "a month" : "a quarter"} to your bank account; the{" "}
              <span className="num">{inr(body.principal)}</span> comes back on {dateIN(maturity)}.
            </>
          )
        ) : (
          "Fill in the amount, rate and dates from your FD receipt or bank app to see what it grows to."
        )}
      </p>

      {err && (
        <p role="alert" className="text-sm text-loss">
          {err}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add deposit"}
        </button>
      </div>
    </form>
  );
}
