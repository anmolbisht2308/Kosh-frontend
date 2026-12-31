"use client";

import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { dateIN, inr, inrShort, pct } from "@/lib/format";
import {
  FREQ_LABEL, MANDATE_LABEL, PER_MONTH, PLAN_TYPES, addPlan, editPlan, pausePlan, project, removePlan, searchSchemes, todayIST, useResource,
  type Frequency, type Plan, type PlanInput, type PlanType, type Scheme, type SipView,
} from "@/lib/money";
import { Columns, EmptyCard, Field, FormError, Tile, Tiles, num } from "./money/kit";
import { Modal } from "./ui/overlay";
import { toast } from "./ui/Toast";

/* SIPs: every systematic plan in one list (SIP, step-up, flexible, trigger, STP, SWP, stock, gold, RD, PPF,
   NPS), with what goes out each month, the debits coming up, what's been put in, and for mutual funds what
   the units bought are worth today. */

const STATUS: Record<Plan["status"], { label: string; cls: string }> = {
  active: { label: "Running", cls: "border-gain text-gain" },
  paused: { label: "Paused", cls: "border-haldi-ink text-haldi-ink" },
  ended: { label: "Ended", cls: "border-ink-3 text-ink-3" },
  upcoming: { label: "Starts soon", cls: "border-info text-info" },
};

export function SipsView() {
  const { data, error, reload } = useResource<SipView>("/api/sips");
  const [editing, setEditing] = useState<Plan | "new" | null>(null);
  const [removing, setRemoving] = useState<Plan | null>(null);

  if (!data && error)
    return (
      <div className="panel p-6 text-sm text-ink-2" role="alert">
        {error}{" "}
        <button className="btn-quiet" onClick={reload}>
          Try again
        </button>
      </div>
    );
  if (!data) return <div className="skeleton h-96 w-full" />;
  const t = data.totals;

  const pause = async (p: Plan) => {
    try {
      await pausePlan(p.id, p.status !== "paused");
      toast.info(p.status === "paused" ? "Resumed" : "Paused from today");
      reload();
    } catch (x) {
      toast.error(x);
    }
  };

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">SIPs &amp; plans</p>
          <h1 className="mt-2 font-display text-[1.75rem] font-bold leading-tight tracking-tight sm:text-[2.25rem]">
            {t.plans ? (
              <>
                <span className="num">{inr(t.per_month_out)}</span> goes in every month
              </>
            ) : (
              "Every SIP, RD and plan in one list"
            )}
          </h1>
          {t.plans > 0 && (
            <p className="mt-1 text-ink-2">
              {t.active} running{t.paused ? `, ${t.paused} paused` : ""} · <span className="num">{inrShort(t.per_year_out)}</span> a year
              {t.per_month_in > 0 && (
                <>
                  {" "}
                  · <span className="num text-gain">{inr(t.per_month_in)}</span> a month comes back by SWP
                </>
              )}
            </p>
          )}
        </div>
        <button className="btn-thread" onClick={() => setEditing("new")}>
          + Add a plan
        </button>
      </header>

      {!t.plans ? (
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyCard title="Add your first SIP" action={<button className="btn-primary" onClick={() => setEditing("new")}>Add a SIP</button>}>
            Pick the fund from AMFI&apos;s list, the amount and the date. Kosh works out every instalment so far, the next debit, and what the units bought are worth today from the
            fund&apos;s daily NAV.
          </EmptyCard>
          <Kinds />
        </div>
      ) : (
        <>
          <Tiles>
            <Tile label="Every month" value={inr(t.per_month_out)} note={t.by_type.map((b) => `${b.label} ${inrShort(b.per_month)}`).slice(0, 3).join(" · ")} />
            <Tile
              label="Next 7 days"
              value={inr(t.next_7_days_total)}
              note={t.next_7_days.length ? `${t.next_7_days.length} debit${t.next_7_days.length === 1 ? "" : "s"}, first on ${dateIN(t.next_7_days[0].date)}` : "Nothing due this week"}
            />
            <Tile label="Put in so far" value={inr(t.invested)} note="From each plan's start date and schedule" />
            <Tile
              label="Worth today"
              value={t.value != null ? inr(t.value) : "—"}
              tone={t.value != null ? (t.value >= t.valued_invested ? "gain" : "loss") : undefined}
              note={t.value != null ? `${t.value >= t.valued_invested ? "+" : ""}${inr(t.value - t.valued_invested)} on ${inrShort(t.valued_invested)} put in, where Kosh can value it` : "Pick funds from the list to see their value"}
            />
          </Tiles>

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <section aria-labelledby="plans-h" className="min-w-0">
              <h2 id="plans-h" className="section-title">
                Your plans
              </h2>
              <ul className="mt-3 space-y-3">
                {data.plans.map((p) => (
                  <PlanCard key={p.id} p={p} onEdit={() => setEditing(p)} onPause={() => pause(p)} onRemove={() => setRemoving(p)} />
                ))}
              </ul>
            </section>
            <div className="min-w-0 space-y-10">
              <Upcoming data={data} />
              <Projection data={data} />
            </div>
          </div>
          <Kinds />
        </>
      )}

      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
        A record of your plans: none of this is added to your net worth (your funds already count there, from your statements). Worked out from the schedule you entered. A missed debit, a pause you didn&apos;t record or exit loads make the real figure differ; your statement in Holdings has the exact value.
        NAVs from AMFI via mfapi.in.
      </p>

      {editing && (
        <Modal title={editing === "new" ? "Add a plan" : `Edit ${editing.name}`} onClose={() => setEditing(null)} wide>
          <PlanForm initial={editing === "new" ? undefined : editing} onDone={() => { setEditing(null); reload(); }} />
        </Modal>
      )}
      {removing && (
        <Modal title="Remove this plan?" onClose={() => setRemoving(null)}>
          <p className="text-sm text-ink-2">{removing.name} will be taken out of Kosh. This doesn&apos;t stop the SIP or mandate with your bank or fund house.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <button
              className="btn-primary bg-loss hover:bg-loss/90"
              onClick={async () => {
                try {
                  await removePlan(removing.id);
                  toast.info("Plan removed");
                  setRemoving(null);
                  reload();
                } catch (x) {
                  toast.error(x);
                }
              }}
            >
              Remove
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function PlanCard({ p, onEdit, onPause, onRemove }: { p: Plan; onEdit: () => void; onPause: () => void; onRemove: () => void }) {
  const st = STATUS[p.status];
  const freq = FREQ_LABEL[p.frequency].toLowerCase();
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="stamp border-ink text-ink">{p.type_label}</span>
            <span className={`stamp ${st.cls}`}>{st.label}</span>
            {p.perpetual && p.status !== "ended" && <span className="badge">No end date</span>}
            {p.goal && <span className="badge">{p.goal}</span>}
          </p>
          <h3 className="mt-2 font-semibold leading-snug">
            {p.name}
            {p.to_name && <span className="font-normal text-ink-3"> → {p.to_name}</span>}
          </h3>
          <p className="num mt-0.5 text-sm text-ink-3">
            {inr(p.current_amount)} {freq}
            {p.day && ["monthly", "quarterly", "yearly"].includes(p.frequency) ? ` on the ${p.day}${p.day === 1 ? "st" : p.day === 2 ? "nd" : p.day === 3 ? "rd" : "th"}` : ""} · since {dateIN(p.start)}
            {p.end && ` · until ${dateIN(p.end)}`}
            {p.platform && ` · ${p.platform}`}
          </p>
          {p.stepup && (
            <p className="mt-0.5 text-sm text-ink-3">
              Steps up {p.stepup.kind === "percent" ? `${p.stepup.value}%` : inr(p.stepup.value)} every {p.stepup.every && p.stepup.every !== 12 ? `${p.stepup.every} months` : "year"} (started at {inr(p.amount)})
            </p>
          )}
        </div>
        <div className="text-right">
          {p.value != null ? (
            <>
              <p className="num text-lg font-bold">{inr(p.value)}</p>
              <p className={`num text-xs ${p.gain! >= 0 ? "text-gain" : "text-loss"}`}>
                {p.gain! >= 0 ? "+" : ""}
                {inr(p.gain)} {p.xirr != null && `· XIRR ${pct(p.xirr)}`}
              </p>
            </>
          ) : (
            <p className="num text-lg font-bold">{inr(p.invested)}</p>
          )}
          <p className="text-xs text-ink-3">
            {p.flow === "in" ? "taken out" : p.flow === "move" ? "moved" : "put in"} {p.value != null ? inr(p.invested) : ""} · {p.instalments} instalment{p.instalments === 1 ? "" : "s"}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
        <p className="text-sm text-ink-2">
          {p.next.length ? (
            <>
              Next: <span className="font-medium text-ink">{dateIN(p.next[0].date)}</span> · <span className="num">{inr(p.next[0].amount)}</span>
              {p.remaining != null && <span className="text-ink-3"> · {inrShort(p.remaining)} still to go</span>}
            </>
          ) : p.status === "ended" ? (
            "Finished"
          ) : (
            "Nothing scheduled"
          )}
          {p.held && (
            <span className="ml-2 badge bg-gain-soft text-gain" title={p.held.accounts.join(", ")}>
              In Holdings: {inrShort(p.held.value)}
            </span>
          )}
        </p>
        <div className="flex gap-1">
          {p.status !== "ended" && (
            <button className="btn-quiet min-h-8" onClick={onPause}>
              {p.status === "paused" ? "Resume" : "Pause"}
            </button>
          )}
          <button className="btn-quiet min-h-8" onClick={onEdit} aria-label={`Edit ${p.name}`}>
            Edit
          </button>
          <button className="btn-quiet min-h-8 text-loss hover:bg-loss-soft" onClick={onRemove} aria-label={`Remove ${p.name}`}>
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}

function Upcoming({ data }: { data: SipView }) {
  const rows = data.totals.next_30_days;
  return (
    <section aria-labelledby="up-h">
      <h2 id="up-h" className="section-title">
        Next 30 days
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-3">No debits in the next 30 days.</p>
      ) : (
        <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-card">
          {rows.slice(0, 12).map((r) => (
            <li key={`${r.id}-${r.date}`} className="flex items-center gap-3 px-4 py-2.5">
              <span className="grid w-11 shrink-0 place-items-center rounded-md bg-sunk py-1 text-center leading-none">
                <span className="num text-base font-bold">{Number(r.date.slice(8))}</span>
                <span className="text-[10px] uppercase text-ink-3">{new Date(`${r.date}T00:00:00+05:30`).toLocaleDateString("en-IN", { month: "short", timeZone: "Asia/Kolkata" })}</span>
              </span>
              <span className="min-w-0 flex-1 truncate text-sm">{r.name}</span>
              <span className={`num text-sm font-semibold ${r.flow === "in" ? "text-gain" : r.flow === "move" ? "text-ink-3" : ""}`}>
                {r.flow === "in" ? "+" : r.flow === "move" ? "⇄ " : "−"}
                {inr(r.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && <p className="mt-2 text-xs text-ink-3">Keep at least {inr(data.totals.next_7_days_total)} in the bank this week for the debits to go through.</p>}
    </section>
  );
}

function Projection({ data }: { data: SipView }) {
  const id = useId();
  const [monthly, setMonthly] = useState(String(Math.round(data.totals.per_month_out) || 5000));
  const [years, setYears] = useState(10);
  const [rate, setRate] = useState("12");
  const [step, setStep] = useState("0");
  const r = useMemo(() => project(num(monthly) || 0, years, num(rate) || 0, num(step) || 0), [monthly, years, rate, step]);
  return (
    <section aria-labelledby="proj-h">
      <h2 id="proj-h" className="section-title">
        What it could grow to
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Field id={`${id}-m`} label="Each month (₹)">
          <input id={`${id}-m`} className="field num" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
        </Field>
        <Field id={`${id}-r`} label="Return a year (%)">
          <input id={`${id}-r`} className="field num" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
        </Field>
        <Field id={`${id}-s`} label="Step-up a year (%)">
          <input id={`${id}-s`} className="field num" inputMode="decimal" value={step} onChange={(e) => setStep(e.target.value)} />
        </Field>
        <Field id={`${id}-y`} label={`For ${years} years`}>
          <input id={`${id}-y`} type="range" min={1} max={30} value={years} onChange={(e) => setYears(Number(e.target.value))} className="mt-3 w-full accent-[var(--color-ink)]" />
        </Field>
      </div>
      <p className="mt-4 text-ink-2">
        <span className="num text-2xl font-bold text-ink">{inrShort(r.value)}</span> from <span className="num">{inrShort(r.invested)}</span> put in
      </p>
      {r.points.length > 1 && (
        <div className="mt-3">
          <Columns
            label="Projected value and money put in, by year"
            series={["Could be worth", "Put in"]}
            colors={["var(--color-ink)", "var(--color-rule-strong)"]}
            bars={r.points.map((p) => ({ key: p.label, label: p.label.replace("Yr ", ""), values: [p.value, p.invested] }))}
            every={Math.ceil(r.points.length / 6)}
            height={110}
          />
        </div>
      )}
      <p className="mt-2 text-xs text-ink-3">An illustration at a steady {rate || 0}% a year. Real returns go up and down, and nothing here is promised.</p>
    </section>
  );
}

function Kinds() {
  return (
    <details className="panel p-5 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span className="section-title">Kinds of SIP and plan Kosh tracks</span>
        <span className="text-ink-3" aria-hidden>
          ▾
        </span>
      </summary>
      <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {PLAN_TYPES.map((t) => (
          <div key={t.type}>
            <dt className="font-semibold">{t.label}</dt>
            <dd className="text-sm text-ink-2">{t.about}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/* ---------------- add / edit ---------------- */
function PlanForm({ initial, onDone }: { initial?: Plan; onDone: () => void }) {
  const id = useId();
  const [type, setType] = useState<PlanType>(initial?.type ?? "sip");
  const [name, setName] = useState(initial?.name ?? "");
  const [scheme, setScheme] = useState<{ code: string | null; isin: string | null }>({ code: initial?.scheme_code ?? null, isin: initial?.isin ?? null });
  const [toName, setToName] = useState(initial?.to_name ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [frequency, setFrequency] = useState<Frequency>(initial?.frequency ?? "monthly");
  const [day, setDay] = useState(String(initial?.day ?? 5));
  const [start, setStart] = useState(initial?.start ?? todayIST());
  const [hasEnd, setHasEnd] = useState(!!initial?.end);
  const [end, setEnd] = useState(initial?.end ?? "");
  const [stepKind, setStepKind] = useState<"percent" | "amount">(initial?.stepup?.kind ?? "percent");
  const [stepValue, setStepValue] = useState(initial?.stepup ? String(initial.stepup.value) : "10");
  const [rate, setRate] = useState(initial?.rate ? String(initial.rate) : "");
  const [platform, setPlatform] = useState(initial?.platform ?? "");
  const [mandate, setMandate] = useState<Plan["mandate"]>(initial?.mandate ?? null);
  const [goal, setGoal] = useState(initial?.goal ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const info = PLAN_TYPES.find((t) => t.type === type)!;
  const fundType = !!info.fund;
  const usesDay = ["monthly", "quarterly", "yearly"].includes(frequency);
  const freqs: Frequency[] = type === "ppf" ? ["monthly", "quarterly", "yearly"] : type === "rd" ? ["monthly"] : ["daily", "weekly", "fortnightly", "monthly", "quarterly"];
  const amt = num(amount);
  const steps = type === "stepup";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!name.trim()) return setErr(fundType ? "Pick the fund or type its name" : "Enter a name for the plan");
    if (!(amt > 0)) return setErr("Enter the amount");
    if (!start) return setErr("Enter the start date");
    if (hasEnd && (!end || end <= start)) return setErr("The end date must be after the start date");
    if (type === "rd" && !(num(rate) > 0)) return setErr("Enter the RD's interest rate");
    if (steps && !(num(stepValue) > 0)) return setErr("Enter how much it steps up each year");
    const body: PlanInput = {
      type, name: name.trim(), amount: amt, frequency: freqs.includes(frequency) ? frequency : freqs[0], day: Number(day), start, end: hasEnd ? end : null,
      scheme_code: fundType ? scheme.code : null, isin: fundType ? scheme.isin : null, to_name: type === "stp" ? toName.trim() || null : null,
      stepup: steps ? { kind: stepKind, value: num(stepValue), every: 12 } : null, rate: ["rd", "ppf"].includes(type) && num(rate) > 0 ? num(rate) : null,
      platform: platform.trim() || null, mandate, goal: goal.trim() || null,
    };
    setBusy(true);
    try {
      if (initial) await editPlan(initial.id, body);
      else await addPlan(body);
      toast.success(initial ? "Plan updated" : `${info.label} added`);
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id={`${id}-type`} label="Kind of plan" hint={info.about}>
        <select id={`${id}-type`} className="field" value={type} onChange={(e) => setType(e.target.value as PlanType)}>
          {PLAN_TYPES.map((t) => (
            <option key={t.type} value={t.type}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      {fundType ? (
        <FundPicker id={`${id}-fund`} label={type === "stp" ? "From fund" : type === "swp" ? "Withdraw from fund" : "Fund"} name={name} picked={!!scheme.code} onName={(n) => { setName(n); setScheme({ code: null, isin: null }); }} onPick={(s) => { setName(s.name); setScheme({ code: s.scheme_code, isin: s.isin }); }} />
      ) : (
        <Field id={`${id}-name`} label={type === "rd" ? "Bank and RD" : type === "stock" ? "Stock or ETF" : "Name"}>
          <input id={`${id}-name`} className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={type === "rd" ? "SBI RD" : type === "stock" ? "NIFTYBEES" : type === "gold" ? "Digital gold" : type === "ppf" ? "PPF at SBI" : "Name"} />
        </Field>
      )}
      {type === "stp" && (
        <Field id={`${id}-to`} label="Into fund">
          <input id={`${id}-to`} className="field" value={toName} onChange={(e) => setToName(e.target.value)} maxLength={120} placeholder="The equity fund it moves into" />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-amt`} label={steps ? "Starting amount (₹)" : type === "flexi" ? "Usual amount (₹)" : "Amount (₹)"}>
          <input id={`${id}-amt`} className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="5,000" />
        </Field>
        <Field id={`${id}-freq`} label="How often">
          <select id={`${id}-freq`} className="field" value={freqs.includes(frequency) ? frequency : freqs[0]} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            {freqs.map((f) => (
              <option key={f} value={f}>
                {FREQ_LABEL[f]}
              </option>
            ))}
          </select>
        </Field>
        {usesDay && (
          <Field id={`${id}-day`} label="Debit day">
            <select id={`${id}-day`} className="field" value={day} onChange={(e) => setDay(e.target.value)}>
              {Array.from({ length: 28 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field id={`${id}-start`} label="Started on" hint="Past instalments are counted from this date.">
          <input id={`${id}-start`} type="date" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <div>
          <label className="label flex items-center gap-2">
            <input type="checkbox" checked={!hasEnd} onChange={(e) => setHasEnd(!e.target.checked)} className="size-4 accent-[var(--color-ink)]" />
            No end date (perpetual)
          </label>
          {hasEnd && (
            <>
              <label htmlFor={`${id}-end`} className="sr-only">
                Ends on
              </label>
              <input id={`${id}-end`} type="date" className="field" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
            </>
          )}
        </div>
        {steps && (
          <Field id={`${id}-step`} label="Steps up every year by">
            <div className="flex gap-2">
              <input id={`${id}-step`} className="field num" inputMode="decimal" value={stepValue} onChange={(e) => setStepValue(e.target.value)} />
              <select className="field w-28" value={stepKind} onChange={(e) => setStepKind(e.target.value as "percent" | "amount")} aria-label="Step-up in">
                <option value="percent">%</option>
                <option value="amount">₹</option>
              </select>
            </div>
          </Field>
        )}
        {(type === "rd" || type === "ppf") && (
          <Field id={`${id}-rate`} label="Interest rate (% a year)" hint={type === "ppf" ? "7.1% if left empty (the rate since 2020)." : undefined}>
            <input id={`${id}-rate`} className="field num" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder={type === "ppf" ? "7.1" : "6.8"} />
          </Field>
        )}
        <Field id={`${id}-plat`} label="Where" optional>
          <input id={`${id}-plat`} className="field" value={platform} onChange={(e) => setPlatform(e.target.value)} maxLength={40} placeholder="Groww, Zerodha Coin, bank…" />
        </Field>
        <Field id={`${id}-man`} label="Paid by" optional>
          <select id={`${id}-man`} className="field" value={mandate ?? ""} onChange={(e) => setMandate((e.target.value || null) as Plan["mandate"])}>
            <option value="">—</option>
            {Object.entries(MANDATE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-goal`} label="Goal" optional>
          <input id={`${id}-goal`} className="field" value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={40} placeholder="Retirement, Home, Child's education" />
        </Field>
      </div>
      {amt > 0 && (
        <p className="rounded-md bg-sunk px-3 py-2.5 text-sm text-ink-2" aria-live="polite">
          About <span className="num font-semibold text-ink">{inr(amt * PER_MONTH[freqs.includes(frequency) ? frequency : freqs[0]])}</span> a month
          {steps && num(stepValue) > 0 && (
            <>
              , rising to <span className="num font-semibold text-ink">{inr(stepKind === "percent" ? amt * (1 + num(stepValue) / 100) ** 5 : amt + 5 * num(stepValue))}</span> after five step-ups
            </>
          )}
          {type === "ppf" && amt * 12 * PER_MONTH[frequency] > 150000 && <span className="text-loss"> · PPF takes at most ₹1.5 L a year</span>}.
        </p>
      )}
      <FormError text={err} />
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add plan"}
        </button>
      </div>
    </form>
  );
}

function FundPicker({ id, label, name, picked, onName, onPick }: { id: string; label: string; name: string; picked: boolean; onName: (n: string) => void; onPick: (s: Scheme) => void }) {
  const [results, setResults] = useState<{ q: string; items: Scheme[] } | null>(null);
  const [open, setOpen] = useState(false);
  const q = name.trim();
  useEffect(() => {
    if (picked || q.length < 3) return;
    let live = true;
    const t = setTimeout(() => {
      searchSchemes(q).then(
        (items) => live && setResults({ q, items }),
        () => live && setResults({ q, items: [] }),
      );
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, picked]);
  const items = results && results.q === q && !picked ? results.items : [];
  return (
    <div className="relative">
      <Field id={id} label={label} hint={picked ? "Picked from AMFI's list: Kosh will value the units from its daily NAV." : "Type 3 letters to search AMFI's list, e.g. parag flexi direct"}>
        <input
          id={id}
          className="field"
          value={name}
          onChange={(e) => {
            onName(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          role="combobox"
          aria-expanded={open && items.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          autoComplete="off"
          maxLength={120}
          placeholder="Search a mutual fund"
        />
      </Field>
      {open && items.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-[4.6rem] z-20 max-h-64 overflow-y-auto rounded-md border border-rule-strong bg-solid shadow-lg">
          {items.map((s) => (
            <li key={s.isin} role="option" aria-selected={false}>
              <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-sunk" onMouseDown={(e) => e.preventDefault()} onClick={() => { onPick(s); setOpen(false); }}>
                <span className="block">{s.name}</span>
                <span className="num text-xs text-ink-3">
                  {s.plan === "direct" ? "Direct" : s.plan === "regular" ? "Regular" : ""} {s.option === "growth" ? "· Growth" : s.option ? `· ${s.option}` : ""} {s.nav ? `· NAV ₹${s.nav}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
