"use client";

import { useId, useState, type FormEvent } from "react";
import { dateIN, inr, inrShort } from "@/lib/format";
import { todayIST, useResource } from "@/lib/money";
import { addGoal, editGoal, goalMath, removeGoal, type Goal, type GoalInput, type GoalKind, type GoalsView as View } from "@/lib/planning";
import { Field, FormError, num } from "./money/kit";
import { Modal } from "./ui/overlay";
import { toast } from "./ui/Toast";

/* Goals: each with a cost in today's rupees and a date. Kosh adds inflation, projects what's put aside
   plus the monthly amount at an assumed return, and says the monthly amount that closes the gap. */

const KINDS: { kind: GoalKind; label: string; icon: string; grad: string }[] = [
  { kind: "emergency", label: "Emergency fund", icon: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z", grad: "linear-gradient(135deg,#10b981,#0ea5e9)" },
  { kind: "retirement", label: "Retirement", icon: "M4 20h16M6 20V10l6-5 6 5v10M10 20v-5h4v5", grad: "linear-gradient(135deg,#f59e0b,#ef4444)" },
  { kind: "house", label: "Home", icon: "M3 11l9-7 9 7M5 10v10h14V10", grad: "linear-gradient(135deg,#6366f1,#a21caf)" },
  { kind: "education", label: "Education", icon: "M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5", grad: "linear-gradient(135deg,#0ea5e9,#6366f1)" },
  { kind: "car", label: "Car", icon: "M5 16h14M6 16l1.5-5h9l1.5 5M7 19a1 1 0 1 0 0-2M17 19a1 1 0 1 0 0-2", grad: "linear-gradient(135deg,#64748b,#334155)" },
  { kind: "travel", label: "Travel", icon: "M2 16l20-8-8 12-2-5z", grad: "linear-gradient(135deg,#06b6d4,#10b981)" },
  { kind: "wedding", label: "Wedding", icon: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z", grad: "linear-gradient(135deg,#ec4899,#f43f5e)" },
  { kind: "other", label: "Other", icon: "M12 3v18M3 12h18", grad: "linear-gradient(135deg,#8b5cf6,#6366f1)" },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.kind, k])) as Record<GoalKind, (typeof KINDS)[number]>;
const STATUS: Record<Goal["status"], { label: string; cls: string; bar: string }> = {
  on_track: { label: "On track", cls: "bg-gain-soft text-gain", bar: "linear-gradient(90deg,#10b981,#22c55e)" },
  done: { label: "Reached", cls: "bg-gain-soft text-gain", bar: "linear-gradient(90deg,#10b981,#22c55e)" },
  close: { label: "Nearly there", cls: "bg-haldi-soft text-haldi-ink", bar: "linear-gradient(90deg,#f59e0b,#f2a93b)" },
  behind: { label: "Needs more", cls: "bg-loss-soft text-loss", bar: "linear-gradient(90deg,#6366f1,#a21caf)" },
};

const years = (m: number) => (m < 12 ? `${m} month${m === 1 ? "" : "s"}` : `${(m / 12).toFixed(m % 12 ? 1 : 0)} years`);
const inYears = (n: number) => {
  const t = todayIST();
  return `${Number(t.slice(0, 4)) + n}${t.slice(4)}`;
};

export function GoalsView() {
  const { data, error, reload } = useResource<View>("/api/goals");
  const [editing, setEditing] = useState<Goal | Partial<GoalInput> | null>(null);
  const [removing, setRemoving] = useState<Goal | null>(null);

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
  const spend = data.avg_monthly_spend;
  const starters: Partial<GoalInput>[] = [
    { kind: "emergency", name: "Emergency fund", target: spend ? Math.round((spend * 6) / 1000) * 1000 : 300000, by: inYears(1) },
    { kind: "retirement", name: "Retirement", target: 30000000, by: inYears(25) },
    { kind: "education", name: "Child's education", target: 2500000, by: inYears(15) },
    { kind: "house", name: "Home down payment", target: 2000000, by: inYears(5) },
  ];

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Goals</p>
          <h1 className="page-title mt-2">
            {t.count ? (
              <>
                {t.on_track} of {t.count} goal{t.count === 1 ? "" : "s"} on track
              </>
            ) : (
              "What are you saving for?"
            )}
          </h1>
          {t.count > 0 && (
            <p className="mt-2 text-ink-2">
              Putting aside <span className="num font-semibold text-ink">{inr(t.monthly)}</span> a month · these goals need <span className="num font-semibold text-ink">{inr(t.needed_monthly)}</span>
            </p>
          )}
        </div>
        <button className="btn-thread rounded-full px-5" onClick={() => setEditing({})}>
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M8 3v10M3 8h10" />
          </svg>
          Add a goal
        </button>
      </header>

      {t.count === 0 ? (
        <section aria-labelledby="start-title">
          <h2 id="start-title" className="section-title">
            Start with one
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-2">Pick a goal and change the numbers. Kosh adds inflation to the cost and tells you the monthly amount that gets you there.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {starters.map((s) => (
              <li key={s.kind}>
                <button className="card lift flex w-full flex-col items-start p-5 text-left" onClick={() => setEditing(s)}>
                  <KindIcon kind={s.kind!} />
                  <span className="mt-4 font-display font-semibold">{s.name}</span>
                  <span className="mt-1 text-sm text-ink-2">
                    {inrShort(s.target!)} in today&apos;s money{s.kind === "emergency" && spend ? " · 6 months of your spending" : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.goals.map((g, i) => (
            <GoalCard key={g.id} g={g} i={i} onEdit={() => setEditing(g)} onRemove={() => setRemoving(g)} />
          ))}
        </ul>
      )}

      <p className="text-xs leading-relaxed text-ink-3">
        Projections assume a steady yearly return ({data.defaults.return.retirement}% unless you change it; {data.defaults.return.emergency}% for an emergency fund, which belongs somewhere safe) and inflation by goal (education {data.defaults.inflation.education}%, home{" "}
        {data.defaults.inflation.house}%, most others {data.defaults.inflation.other}%). Real returns go up and down; this is arithmetic, not a promise or advice.
      </p>

      {editing && (
        <Modal title={"id" in editing && editing.id ? "Edit goal" : "Add a goal"} onClose={() => setEditing(null)} wide>
          <GoalForm
            initial={editing}
            defaults={data.defaults}
            onDone={() => {
              setEditing(null);
              reload();
            }}
          />
        </Modal>
      )}
      {removing && (
        <Modal title="Remove this goal?" onClose={() => setRemoving(null)}>
          <p className="text-sm text-ink-2">{removing.name} will be taken out of Kosh. Nothing else changes.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <button
              className="btn-primary bg-loss"
              onClick={async () => {
                try {
                  await removeGoal(removing.id);
                  toast.info("Goal removed");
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

function KindIcon({ kind, size = "size-10" }: { kind: GoalKind; size?: string }) {
  const k = KIND[kind];
  return (
    <span aria-hidden className={`grid ${size} shrink-0 place-items-center rounded-xl text-white shadow-[0_8px_18px_-8px_rgb(79_70_229/0.6)]`} style={{ background: k.grad }}>
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={k.icon} />
      </svg>
    </span>
  );
}

function GoalCard({ g, i, onEdit, onRemove }: { g: Goal; i: number; onEdit: () => void; onRemove: () => void }) {
  const s = STATUS[g.status];
  return (
    <li className="card lift relative overflow-hidden p-5 sm:p-6">
      <span aria-hidden className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full opacity-20 blur-2xl" style={{ background: KIND[g.kind].grad }} />
      <div className="relative flex items-start gap-4">
        <KindIcon kind={g.kind} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate font-display text-lg font-semibold tracking-tight">{g.name}</h2>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${s.cls}`}>{s.label}</span>
          </div>
          <p className="text-sm text-ink-3">
            {dateIN(g.by)} · in {years(g.months_left)}
          </p>
        </div>
      </div>

      <div className="relative mt-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="hero-num text-3xl">{inrShort(g.projected)}</p>
          <p className="num text-sm text-ink-3">of {inrShort(g.target_then)}</p>
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-sunk" role="meter" aria-label={`${g.name}: projected ${Math.round(g.progress * 100)}% of the target`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(g.progress * 100)}>
          <span className="fill-bar block h-full rounded-full" style={{ width: `${Math.max(2, g.progress * 100)}%`, background: s.bar, ["--d" as string]: `${0.15 + i * 0.06}s` }} />
        </div>
        <p className="mt-2 text-xs text-ink-3">
          {inr(g.target)} today becomes {inr(g.target_then)} at {g.inflation}% inflation
        </p>
      </div>

      <dl className="relative mt-5 grid grid-cols-2 gap-3 rounded-lg bg-white/60 p-3 text-sm">
        <div>
          <dt className="text-xs text-ink-3">Put aside · monthly</dt>
          <dd className="num font-semibold">
            {inrShort(g.saved)} · {inr(g.monthly)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3">Monthly needed</dt>
          <dd className={`num font-semibold ${g.extra_monthly > 0 ? "text-loss" : "text-gain"}`}>
            {inr(g.needed_monthly)}
            {g.extra_monthly > 0 && <span className="block text-xs font-normal">{inr(g.extra_monthly)} more than now</span>}
          </dd>
        </div>
      </dl>

      <div className="relative mt-4 flex justify-end gap-1">
        <button className="btn-quiet min-h-9 text-xs" onClick={onEdit}>
          Edit
        </button>
        <button className="btn-quiet min-h-9 text-xs text-loss hover:bg-loss-soft" onClick={onRemove}>
          Remove
        </button>
      </div>
    </li>
  );
}

function GoalForm({ initial, defaults, onDone }: { initial: Goal | Partial<GoalInput>; defaults: View["defaults"]; onDone: () => void }) {
  const id = useId();
  const existing = "id" in initial && initial.id ? (initial as Goal) : null;
  const [kind, setKind] = useState<GoalKind>(initial.kind ?? "house");
  const [name, setName] = useState(initial.name ?? "");
  const [target, setTarget] = useState(initial.target ? String(initial.target) : "");
  const [by, setBy] = useState(initial.by ?? inYears(5));
  const [saved, setSaved] = useState(initial.saved ? String(initial.saved) : "");
  const [monthly, setMonthly] = useState(initial.monthly ? String(initial.monthly) : "");
  const [infl, setInfl] = useState(existing?.inflation_set ? String(existing.inflation) : "");
  const [ret, setRet] = useState(existing?.return_set ? String(existing.expected_return) : "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const inflation = infl ? Number(infl) : defaults.inflation[kind];
  const rate = ret ? Number(ret) : defaults.return[kind];
  const preview = num(target) > 0 && by ? goalMath({ target: num(target), by, saved: num(saved) || 0, monthly: num(monthly) || 0, inflation, ret: rate }) : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!(num(target) > 0)) return setErr("Enter what the goal costs today.");
    if (!by || by <= todayIST()) return setErr("Pick a date in the future.");
    const body: GoalInput = { kind, name: name.trim() || KIND[kind].label, target: num(target), by, saved: num(saved) || 0, monthly: num(monthly) || 0, inflation: infl ? Number(infl) : null, expected_return: ret ? Number(ret) : null };
    setBusy(true);
    try {
      if (existing) await editGoal(existing.id, body);
      else await addGoal(body);
      toast.success(existing ? "Goal updated" : "Goal added");
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save the goal");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset>
        <legend className="label">Kind of goal</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              type="button"
              key={k.kind}
              aria-pressed={kind === k.kind}
              onClick={() => setKind(k.kind)}
              className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-sm font-medium transition-all ${kind === k.kind ? "border-transparent bg-white text-ink shadow-[0_1px_3px_rgb(13_16_38/0.1),0_6px_16px_-8px_rgb(79_70_229/0.5)]" : "border-rule text-ink-2 hover:bg-white/70"}`}
            >
              <span className="size-2.5 rounded-full" style={{ background: k.grad }} aria-hidden />
              {k.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}n`} label="Name" optional>
          <input id={`${id}n`} className="field" value={name} maxLength={80} placeholder={KIND[kind].label} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field id={`${id}t`} label="Cost in today's money" hint="Kosh adds inflation up to the date">
          <input id={`${id}t`} className="field num" inputMode="numeric" value={target} placeholder="₹" onChange={(e) => setTarget(e.target.value)} required />
        </Field>
        <Field id={`${id}b`} label="By">
          <input id={`${id}b`} type="date" className="field" value={by} min={todayIST()} onChange={(e) => setBy(e.target.value)} required />
        </Field>
        <Field id={`${id}s`} label="Already put aside" optional>
          <input id={`${id}s`} className="field num" inputMode="numeric" value={saved} placeholder="₹0" onChange={(e) => setSaved(e.target.value)} />
        </Field>
        <Field id={`${id}m`} label="Putting in each month" optional>
          <input id={`${id}m`} className="field num" inputMode="numeric" value={monthly} placeholder="₹0" onChange={(e) => setMonthly(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={`${id}i`} label="Inflation %" optional>
            <input id={`${id}i`} className="field num" inputMode="decimal" value={infl} placeholder={String(defaults.inflation[kind])} onChange={(e) => setInfl(e.target.value)} />
          </Field>
          <Field id={`${id}r`} label="Return %" optional>
            <input id={`${id}r`} className="field num" inputMode="decimal" value={ret} placeholder={String(defaults.return[kind])} onChange={(e) => setRet(e.target.value)} />
          </Field>
        </div>
      </div>

      {preview && (
        <div className="rounded-lg border border-white/70 bg-[linear-gradient(135deg,rgb(79_70_229/0.08),rgb(162_28_175/0.08))] p-4 text-sm" aria-live="polite">
          <p className="text-ink-2">
            In {years(preview.months)} this costs <span className="num font-semibold text-ink">{inr(preview.targetThen)}</span>. You&apos;re heading for <span className="num font-semibold text-ink">{inr(preview.projected)}</span>.
          </p>
          <p className="mt-1 font-semibold text-ink">
            {preview.need > (num(monthly) || 0) ? (
              <>
                Put in <span className="num text-aurora">{inr(preview.need)}</span> a month to get there.
              </>
            ) : (
              <span className="text-gain">That&apos;s enough to reach it.</span>
            )}
          </p>
        </div>
      )}

      <FormError text={err} />
      <div className="flex justify-end">
        <button className="btn-thread rounded-full px-6" disabled={busy}>
          {busy ? "Saving…" : existing ? "Save" : "Add goal"}
        </button>
      </div>
    </form>
  );
}
