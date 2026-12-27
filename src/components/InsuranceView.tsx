"use client";

import { useId, useState, type FormEvent } from "react";
import { dateIN, inr, inrShort } from "@/lib/format";
import {
  GROUP_LABEL, MEMBER_LABEL, addPolicy, editPolicy, markPaid, monthName, removePolicy, todayIST, useResource,
  type InsuranceView as View, type Member, type PFrequency, type PMode, type Policy, type PolicyInput, type PolicyType,
} from "@/lib/money";
import { Columns, EmptyCard, Field, FormError, InsightList, Tile, Tiles, num } from "./money/kit";
import { Modal } from "./ui/overlay";
import { toast } from "./ui/Toast";

/* Insurance: every policy (life, health, accident, motor, home, travel) with its cover, what the premium is,
   how and how often it's paid, when it's due next, and what that adds up to: cover per person, a year of
   premiums, gaps worth knowing about and what counts for 80C and 80D. */

const STATUS: Record<Policy["status"], { label: string; cls: string }> = {
  active: { label: "In force", cls: "border-gain text-gain" },
  due: { label: "Due soon", cls: "border-haldi-ink text-haldi-ink" },
  grace: { label: "Grace period", cls: "border-loss text-loss" },
  lapsed: { label: "May have lapsed", cls: "border-loss text-loss" },
  expired: { label: "Expired", cls: "border-loss text-loss" },
  matured: { label: "Matured", cls: "border-ink-3 text-ink-3" },
  paid_up: { label: "Fully paid", cls: "border-info text-info" },
};
const GROUPS: Policy["group"][] = ["life", "health", "accident", "motor", "home", "travel", "other"];
const INSURERS = [
  "LIC", "HDFC Life", "ICICI Prudential Life", "SBI Life", "Max Life", "Tata AIA", "Bajaj Allianz Life", "Kotak Life", "Aditya Birla Sun Life", "PNB MetLife",
  "Star Health", "Niva Bupa", "Care Health", "HDFC ERGO", "ICICI Lombard", "Bajaj Allianz General", "Tata AIG", "Aditya Birla Health", "ManipalCigna", "SBI General",
  "Acko", "Go Digit", "New India Assurance", "United India", "National Insurance", "Oriental Insurance", "Reliance General",
];

export function InsuranceView() {
  const { data, error, reload } = useResource<View>("/api/insurance");
  const [editing, setEditing] = useState<Policy | "new" | null>(null);
  const [paying, setPaying] = useState<Policy | null>(null);
  const [removing, setRemoving] = useState<Policy | null>(null);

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
  const self = data.cover.health.find((h) => h.member === "self") ?? data.cover.health[0];

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Insurance</p>
          <h1 className="mt-2 font-display text-[1.75rem] font-bold leading-tight tracking-tight sm:text-[2.25rem]">
            {t.count ? (
              <>
                You pay <span className="num">{inr(t.per_year)}</span> a year for cover
              </>
            ) : (
              "Every policy, its cover and its next premium"
            )}
          </h1>
          {t.count > 0 && (
            <p className="mt-1 text-ink-2">
              {t.live} polic{t.live === 1 ? "y" : "ies"} in force · about <span className="num">{inr(t.per_month)}</span> a month
            </p>
          )}
        </div>
        <button className="btn-thread" onClick={() => setEditing("new")}>
          + Add a policy
        </button>
      </header>

      {!t.count ? (
        <div className="grid gap-4 md:grid-cols-2">
          <EmptyCard title="Add your first policy" action={<button className="btn-primary" onClick={() => setEditing("new")}>Add a policy</button>}>
            Term, health, car, bike, home, travel, LIC endowment or ULIP: enter what the policy document says. Kosh reminds you before each premium, shows the cover for each person and what
            counts for tax.
          </EmptyCard>
          <Guide data={data} />
        </div>
      ) : (
        <>
          <Tiles>
            <Tile label="Life cover" value={inrShort(data.cover.life)} note={data.cover.term ? `${inrShort(data.cover.term)} of it from term plans` : "No term plan listed"} />
            <Tile
              label={self ? `Health cover · ${MEMBER_LABEL[self.member]}` : "Health cover"}
              value={self ? inrShort(self.base) : "—"}
              note={self ? [self.topup && `+${inrShort(self.topup)} top-up`, self.critical && `+${inrShort(self.critical)} critical illness`, self.shared && "shared (floater)"].filter(Boolean).join(" · ") || "Base sum insured" : "No health policy listed"}
            />
            <Tile label="Premiums a year" value={inr(t.per_year)} note={t.by_group.map((g) => `${GROUP_LABEL[g.group as Policy["group"]]} ${inrShort(g.per_year)}`).join(" · ")} />
            <Tile
              label="Next premium"
              value={t.next_due ? inr(t.next_due.premium) : "—"}
              tone={t.next_due && t.next_due.status === "grace" ? "loss" : undefined}
              note={t.next_due ? `${t.next_due.insurer} ${t.next_due.type_label.toLowerCase()} · ${dateIN(t.next_due.next_due)}` : "Nothing due"}
            />
          </Tiles>

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="min-w-0 space-y-8">
              {GROUPS.filter((g) => data.policies.some((p) => p.group === g)).map((g) => (
                <section key={g} aria-labelledby={`g-${g}`}>
                  <h2 id={`g-${g}`} className="section-title">
                    {GROUP_LABEL[g]}
                  </h2>
                  <ul className="mt-3 space-y-3">
                    {data.policies
                      .filter((p) => p.group === g)
                      .map((p) => (
                        <PolicyCard key={p.id} p={p} onEdit={() => setEditing(p)} onPay={() => setPaying(p)} onRemove={() => setRemoving(p)} />
                      ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="min-w-0 space-y-10">
              <InsightList items={data.checks} title="Worth checking" />
              <Calendar data={data} />
              <Cover data={data} />
              <Tax data={data} />
            </div>
          </div>
          <Guide data={data} />
        </>
      )}

      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
        Worked out from what you entered. The policy document and your insurer decide what&apos;s covered. Tax rules are general and as of 2026; check with a CA. Only the last four characters of
        a policy number are kept.
      </p>

      {editing && (
        <Modal title={editing === "new" ? "Add a policy" : `Edit ${editing.insurer} ${editing.type_label.toLowerCase()}`} onClose={() => setEditing(null)} wide>
          <PolicyForm data={data} initial={editing === "new" ? undefined : editing} onDone={() => { setEditing(null); reload(); }} />
        </Modal>
      )}
      {paying && (
        <Modal title={paying.renews ? "Mark as renewed" : "Mark premium as paid"} onClose={() => setPaying(null)}>
          <PaidForm p={paying} onDone={() => { setPaying(null); reload(); }} />
        </Modal>
      )}
      {removing && (
        <Modal title="Remove this policy?" onClose={() => setRemoving(null)}>
          <p className="text-sm text-ink-2">
            {removing.insurer} {removing.type_label.toLowerCase()} will be taken out of Kosh. This doesn&apos;t cancel the policy.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setRemoving(null)}>
              Keep it
            </button>
            <button
              className="btn-primary bg-loss hover:bg-loss/90"
              onClick={async () => {
                try {
                  await removePolicy(removing.id);
                  toast.info("Policy removed");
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

function PolicyCard({ p, onEdit, onPay, onRemove }: { p: Policy; onEdit: () => void; onPay: () => void; onRemove: () => void }) {
  const st = STATUS[p.status];
  const canPay = p.frequency !== "single" && p.mode !== "employer" && !!p.next_due && ["due", "grace", "lapsed", "expired"].includes(p.status);
  return (
    <li className="panel p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <p className="flex flex-wrap items-center gap-1.5">
            <span className="stamp border-ink text-ink">{p.type_label}</span>
            <span className={`stamp ${st.cls}`}>{st.label}</span>
            {p.tax && <span className="badge">{p.tax}</span>}
          </p>
          <h3 className="mt-2 font-semibold leading-snug">
            {p.insurer}
            {p.name && <span className="font-normal text-ink-3"> · {p.name}</span>}
            {p.item && <span className="font-normal text-ink-3"> · {p.item}</span>}
          </h3>
          <p className="mt-0.5 text-sm text-ink-3">
            {p.group !== "motor" && p.group !== "home" && `Covers ${p.covered.map((m) => MEMBER_LABEL[m]).join(", ")}`}
            {p.senior && " (60+)"}
            {p.ref && ` · policy ••${p.ref}`}
            {p.nominee && ` · nominee ${p.nominee}`}
          </p>
        </div>
        <div className="text-right">
          <p className="num text-lg font-bold">{p.cover ? inrShort(p.cover) : "—"}</p>
          <p className="text-xs text-ink-3">{p.cover_label}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-rule pt-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-ink-3">Premium</dt>
          <dd className="num font-medium">{p.mode === "employer" ? "Paid by employer" : `${inr(p.premium)} ${p.frequency === "single" ? "once" : p.frequency_label.toLowerCase()}`}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3">Paid by</dt>
          <dd className="font-medium">{p.mode_label}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-3">{p.renews ? "Renews" : p.next_due ? "Next premium" : p.end ? "Cover until" : "Started"}</dt>
          <dd className="font-medium">{dateIN(p.renews ? p.end : p.next_due ?? p.end ?? p.start)}</dd>
        </div>
        {!p.renews && p.frequency !== "single" && p.mode !== "employer" && (
          <div className="col-span-2 sm:col-span-3">
            <dt className="sr-only">Premiums</dt>
            <dd className="text-xs text-ink-3">
              {p.payments_made} premium{p.payments_made === 1 ? "" : "s"} paid (about {inrShort(p.paid_so_far)})
              {p.payments_left > 0 && ` · ${p.payments_left} to go (${inrShort(p.left_to_pay)}) until ${dateIN(p.pay_till)}`}
              {p.pay_till && p.end && p.pay_till < p.end && " · limited pay: cover runs on after the last premium"}
              {p.maturity_value ? ` · ${inrShort(p.maturity_value)} at maturity` : ""}
              {p.fund_value ? ` · fund value ${inrShort(p.fund_value)}` : ""}
            </dd>
          </div>
        )}
      </dl>
      {p.status_text && p.status !== "active" && (
        <p className={`mt-3 rounded-md px-3 py-2 text-sm ${["grace", "lapsed", "expired"].includes(p.status) ? "bg-loss-soft text-loss" : "bg-sunk text-ink-2"}`}>{p.status_text}</p>
      )}
      <div className="mt-3 flex flex-wrap justify-end gap-1">
        {canPay && (
          <button className="btn-primary min-h-8" onClick={onPay}>
            {p.renews ? "Mark renewed" : "Mark paid"}
          </button>
        )}
        <button className="btn-quiet min-h-8" onClick={onEdit} aria-label={`Edit ${p.insurer} ${p.type_label}`}>
          Edit
        </button>
        <button className="btn-quiet min-h-8 text-loss hover:bg-loss-soft" onClick={onRemove} aria-label={`Remove ${p.insurer} ${p.type_label}`}>
          Remove
        </button>
      </div>
    </li>
  );
}

function Calendar({ data }: { data: View }) {
  const total = data.calendar.reduce((s, m) => s + m.amount, 0);
  if (!total) return null;
  const soon = data.calendar.flatMap((m) => m.items).slice(0, 5);
  return (
    <section aria-labelledby="cal-h">
      <h2 id="cal-h" className="section-title">
        Premiums, next 12 months
      </h2>
      <p className="mt-0.5 text-sm text-ink-3">
        <span className="num">{inr(total)}</span> in all
      </p>
      <div className="mt-4">
        <Columns label="Premiums due each month for the next twelve months" bars={data.calendar.map((m) => ({ key: m.month, label: monthName(m.month, true).split(" ")[0], values: [m.amount] }))} height={110} colors={["var(--color-a-equity)"]} />
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {soon.map((i) => (
          <li key={`${i.id}-${i.date}`} className="flex justify-between gap-3">
            <span className="min-w-0 truncate">
              <span className={i.overdue ? "font-semibold text-loss" : "text-ink-3"}>{dateIN(i.date)}</span> · {i.name}
            </span>
            <span className="num font-medium">{inr(i.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Cover({ data }: { data: View }) {
  const c = data.cover;
  if (!c.health.length && !c.life && !c.accident) return null;
  return (
    <section aria-labelledby="cov-h">
      <h2 id="cov-h" className="section-title">
        Who is covered for what
      </h2>
      <div className="mt-3 overflow-x-auto rounded-lg border border-rule bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-rule text-left text-xs text-ink-3">
              <th className="px-3 py-2 font-medium">Person</th>
              <th className="px-3 py-2 text-right font-medium">Health</th>
              <th className="px-3 py-2 text-right font-medium">Top-up</th>
              <th className="px-3 py-2 text-right font-medium">Critical illness</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {c.health.map((h) => (
              <tr key={h.member}>
                <td className="px-3 py-2">
                  {MEMBER_LABEL[h.member]}
                  {h.shared && <span className="ml-1 text-xs text-ink-3">shared</span>}
                  {h.employer > 0 && <span className="ml-1 text-xs text-ink-3">{h.employer === h.base ? "employer only" : `${inrShort(h.employer)} employer`}</span>}
                </td>
                <td className="num px-3 py-2 text-right">{h.base ? inrShort(h.base) : "—"}</td>
                <td className="num px-3 py-2 text-right">{h.topup ? inrShort(h.topup) : "—"}</td>
                <td className="num px-3 py-2 text-right">{h.critical ? inrShort(h.critical) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-ink-3">
        Life cover {inrShort(c.life)}
        {data.income ? ` · ${(c.life / data.income).toFixed(1)}× a year's income` : ""}
        {c.accident ? ` · accident cover ${inrShort(c.accident)}` : ""}
      </p>
    </section>
  );
}

function Tax({ data }: { data: View }) {
  const x = data.tax;
  if (!x.c80_premiums && !x.d80_self_paid && !x.d80_parents_paid && !x.notes.length) return null;
  const rows = [
    { label: "80C · life premiums", amount: x.c80, paid: x.c80_premiums, cap: x.c80_cap, note: "cap shared with PPF, ELSS, EPF, home loan principal" },
    { label: "80D · you, spouse, children", amount: x.d80_self, paid: x.d80_self_paid, cap: x.d80_self_cap, note: x.d80_self_cap > 25000 ? "senior citizen limit" : "" },
    { label: "80D · parents", amount: x.d80_parents, paid: x.d80_parents_paid, cap: x.d80_parents_cap, note: x.d80_parents_cap > 25000 ? "senior citizen limit" : "" },
  ].filter((r) => r.paid);
  return (
    <section aria-labelledby="tax-h">
      <h2 id="tax-h" className="section-title">
        Tax deductions
      </h2>
      <ul className="mt-3 space-y-2.5 text-sm">
        {rows.map((r) => (
          <li key={r.label} className="flex justify-between gap-3">
            <span>
              {r.label}
              <span className="block text-xs text-ink-3">
                {inr(r.paid)} paid · up to {inr(r.cap)}
                {r.note && ` · ${r.note}`}
              </span>
            </span>
            <span className="num font-semibold">{inr(r.amount)}</span>
          </li>
        ))}
      </ul>
      {x.notes.map((n) => (
        <p key={n} className="mt-2 text-xs text-ink-3">
          {n}
        </p>
      ))}
      <p className="mt-2 text-xs text-ink-3">{x.regime}</p>
    </section>
  );
}

function Guide({ data }: { data: View }) {
  return (
    <details className="panel p-5 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span className="section-title">Each type of insurance and how its premium works</span>
        <span className="text-ink-3" aria-hidden>
          ▾
        </span>
      </summary>
      <div className="mt-4 space-y-6">
        {GROUPS.map((g) => {
          const types = (Object.entries(data.types) as [PolicyType, View["types"][PolicyType]][]).filter(([, v]) => v.group === g);
          if (!types.length) return null;
          return (
            <div key={g}>
              <h3 className="eyebrow">{GROUP_LABEL[g]}</h3>
              <dl className="mt-2 grid gap-x-8 gap-y-4 md:grid-cols-2">
                {types.map(([k, v]) => (
                  <div key={k}>
                    <dt className="font-semibold">
                      {v.label} {v.tax && <span className="badge ml-1">{v.tax}</span>}
                    </dt>
                    <dd className="mt-0.5 text-sm text-ink-2">{v.about}</dd>
                    <dd className="mt-1 text-sm text-ink-3">
                      <span className="font-medium text-ink-2">Premium: </span>
                      {v.premium}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        })}
        <div>
          <h3 className="eyebrow">Ways to pay a premium</h3>
          <ul className="mt-2 grid gap-x-8 gap-y-1.5 text-sm text-ink-2 md:grid-cols-2">
            <li><span className="font-medium text-ink">How often:</span> monthly, quarterly, half-yearly, yearly (usually cheapest), or once (single premium).</li>
            <li><span className="font-medium text-ink">For how long:</span> regular pay (whole term), limited pay (fewer years than the cover), or single pay.</li>
            <li><span className="font-medium text-ink">How:</span> auto-debit (NACH e-mandate), UPI AutoPay, credit card, net banking, cheque or salary deduction. Cash doesn&apos;t count for 80D.</li>
            <li><span className="font-medium text-ink">Grace period:</span> 30 days after the due date (15 for monthly) for life policies; health renewals get one too, but claims in the gap may not be paid. Motor has none.</li>
          </ul>
        </div>
      </div>
    </details>
  );
}

/* ---------------- mark paid ---------------- */
function PaidForm({ p, onDone }: { p: Policy; onDone: () => void }) {
  const id = useId();
  const [amount, setAmount] = useState(String(p.premium));
  const [on, setOn] = useState(todayIST());
  const [spend, setSpend] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!(num(amount) > 0)) return setErr("Enter the amount paid");
    setBusy(true);
    try {
      const r = await markPaid(p.id, { amount: num(amount), paid_on: on, add_to_spend: spend });
      toast.success(r.policy.next_due ? `Next ${p.renews ? "renewal" : "premium"}: ${dateIN(r.policy.next_due)}` : "All premiums paid");
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-ink-2">
        {p.insurer} {p.type_label.toLowerCase()}, due {dateIN(p.next_due)}. {p.renews ? "The cover moves on a year." : "The next due date moves on one period."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-a`} label="Amount paid (₹)" hint={p.renews ? "Renewal premiums often change: enter this year's." : undefined}>
          <input id={`${id}-a`} className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field id={`${id}-d`} label="Paid on">
          <input id={`${id}-d`} type="date" className="field" value={on} max={todayIST()} onChange={(e) => setOn(e.target.value)} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-[var(--color-ink)]" checked={spend} onChange={(e) => setSpend(e.target.checked)} />
        Add it to Spend as an Insurance expense
      </label>
      <FormError text={err} />
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : p.renews ? "Mark renewed" : "Mark paid"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- add / edit ---------------- */
const MEMBERS: Member[] = ["self", "spouse", "children", "father", "mother", "parents", "parents_in_law", "family", "other"];

function PolicyForm({ data, initial, onDone }: { data: View; initial?: Policy; onDone: () => void }) {
  const id = useId();
  const [type, setType] = useState<PolicyType>(initial?.type ?? "term");
  const [insurer, setInsurer] = useState(initial?.insurer ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [ref, setRef] = useState(initial?.ref ?? "");
  const [covered, setCovered] = useState<Member[]>(initial?.covered ?? ["self"]);
  const [senior, setSenior] = useState(initial?.senior ?? false);
  const [cover, setCover] = useState(initial?.cover ? String(initial.cover) : "");
  const [premium, setPremium] = useState(initial ? String(initial.premium) : "");
  const [frequency, setFrequency] = useState<PFrequency>(initial?.frequency ?? "yearly");
  const [mode, setMode] = useState<PMode>(initial?.mode ?? "auto_debit");
  const [start, setStart] = useState(initial?.start ?? "");
  const [end, setEnd] = useState(initial?.end ?? "");
  const [payTill, setPayTill] = useState(initial?.pay_till && initial.pay_till !== initial.end ? initial.pay_till : "");
  const [nextDue, setNextDue] = useState(initial?.next_due ?? "");
  const [maturity, setMaturity] = useState(initial?.maturity_value ? String(initial.maturity_value) : "");
  const [fund, setFund] = useState(initial?.fund_value ? String(initial.fund_value) : "");
  const [item, setItem] = useState(initial?.item ?? "");
  const [nominee, setNominee] = useState(initial?.nominee ?? "");
  const [riders, setRiders] = useState((initial?.riders ?? []).join(", "));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const info = data.types[type];
  const group = info.group;
  const renews = group !== "life";
  const savings = ["endowment", "money_back", "ulip", "whole_life", "pension", "child"].includes(type);
  const motorOrHome = group === "motor" || group === "home";
  const health = group === "health";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!insurer.trim()) return setErr("Enter the insurer's name");
    if (mode !== "employer" && !(num(premium) > 0)) return setErr("Enter the premium you pay each time");
    if (!start) return setErr("Enter the date the policy started");
    if (end && end <= start) return setErr("The end date must be after the start date");
    if (!motorOrHome && !covered.length) return setErr("Pick who is covered");
    const body: PolicyInput = {
      type, insurer: insurer.trim(), name: name.trim() || null, ref: ref.trim() || null, covered: group === "motor" ? ["vehicle"] : group === "home" ? ["home"] : covered, senior,
      cover: num(cover) || 0, premium: mode === "employer" ? num(premium) || 0 : num(premium), frequency, mode, start, end: end || null,
      pay_till: !renews && payTill ? payTill : null, next_due: frequency === "single" ? null : nextDue || null,
      maturity_value: savings && num(maturity) > 0 ? num(maturity) : null, fund_value: savings && num(fund) > 0 ? num(fund) : null,
      riders: riders.split(",").map((r) => r.trim()).filter(Boolean).slice(0, 8), nominee: nominee.trim() || null, item: motorOrHome ? item.trim() || null : null,
      notes: notes.trim() || null,
    };
    setBusy(true);
    try {
      if (initial) await editPolicy(initial.id, body);
      else await addPolicy(body);
      toast.success(initial ? "Policy updated" : `${info.label} policy added`);
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  const toggle = (m: Member) => setCovered((c) => (c.includes(m) ? c.filter((x) => x !== m) : [...c, m]));
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id={`${id}-type`} label="Type of policy">
        <select id={`${id}-type`} className="field" value={type} onChange={(e) => setType(e.target.value as PolicyType)}>
          {GROUPS.map((g) => (
            <optgroup key={g} label={GROUP_LABEL[g]}>
              {(Object.entries(data.types) as [PolicyType, View["types"][PolicyType]][])
                .filter(([, v]) => v.group === g)
                .map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <div className="rounded-md bg-sunk px-3 py-2.5 text-sm text-ink-2">
        <p>{info.about}</p>
        <p className="mt-1 text-ink-3">
          <span className="font-medium text-ink-2">Premium: </span>
          {info.premium}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-ins`} label="Insurer">
          <input id={`${id}-ins`} className="field" list={`${id}-insurers`} value={insurer} onChange={(e) => setInsurer(e.target.value)} maxLength={60} autoComplete="off" placeholder="HDFC Life, Star Health, LIC…" />
          <datalist id={`${id}-insurers`}>
            {INSURERS.map((i) => (
              <option key={i} value={i} />
            ))}
          </datalist>
        </Field>
        <Field id={`${id}-name`} label="Plan name" optional>
          <input id={`${id}-name`} className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Click 2 Protect, Jeevan Anand" />
        </Field>
        {motorOrHome && (
          <Field id={`${id}-item`} label={group === "motor" ? "Vehicle" : "Property"} optional>
            <input id={`${id}-item`} className="field" value={item} onChange={(e) => setItem(e.target.value)} maxLength={40} placeholder={group === "motor" ? "Honda City" : "Pune flat"} />
          </Field>
        )}
        <Field id={`${id}-cover`} label={`${info.cover} (₹)`} hint={group === "motor" ? "Insured declared value, on the policy schedule." : undefined}>
          <input id={`${id}-cover`} className="field num" inputMode="decimal" value={cover} onChange={(e) => setCover(e.target.value)} placeholder={group === "life" ? "1,00,00,000" : "5,00,000"} />
        </Field>
        <Field id={`${id}-prem`} label="Premium each time (₹, with GST)">
          <input id={`${id}-prem`} className="field num" inputMode="decimal" value={premium} onChange={(e) => setPremium(e.target.value)} placeholder={mode === "employer" ? "0" : "15,000"} />
        </Field>
        <Field id={`${id}-freq`} label="How often">
          <select id={`${id}-freq`} className="field" value={frequency} onChange={(e) => setFrequency(e.target.value as PFrequency)}>
            {Object.entries(data.frequencies).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-mode`} label="Paid by">
          <select id={`${id}-mode`} className="field" value={mode} onChange={(e) => setMode(e.target.value as PMode)}>
            {Object.entries(data.modes).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-start`} label="Started on">
          <input id={`${id}-start`} type="date" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field id={`${id}-end`} label={renews ? "Renewal date" : savings ? "Maturity date" : "Cover ends"} optional={renews} hint={renews ? "A year after the start if left empty." : undefined}>
          <input id={`${id}-end`} type="date" className="field" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        {!renews && frequency !== "single" && (
          <Field id={`${id}-pt`} label="Last premium on" optional hint="For limited pay: premiums stop before the cover ends.">
            <input id={`${id}-pt`} type="date" className="field" value={payTill} min={start || undefined} max={end || undefined} onChange={(e) => setPayTill(e.target.value)} />
          </Field>
        )}
        {frequency !== "single" && mode !== "employer" && (
          <Field id={`${id}-due`} label="Next premium due" optional={renews} hint={renews ? "The renewal date if left empty." : "From the premium notice or the insurer's app."}>
            <input id={`${id}-due`} type="date" className="field" value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
          </Field>
        )}
        {savings && (
          <>
            <Field id={`${id}-mat`} label="Amount at maturity (₹)" optional hint="Guaranteed or illustrated, from the policy.">
              <input id={`${id}-mat`} className="field num" inputMode="decimal" value={maturity} onChange={(e) => setMaturity(e.target.value)} />
            </Field>
            <Field id={`${id}-fund`} label={type === "ulip" ? "Fund value today (₹)" : "Surrender value today (₹)"} optional>
              <input id={`${id}-fund`} className="field num" inputMode="decimal" value={fund} onChange={(e) => setFund(e.target.value)} />
            </Field>
          </>
        )}
        <Field id={`${id}-ref`} label="Policy number" optional hint="Only the last 4 characters are kept.">
          <input id={`${id}-ref`} className="field" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={30} autoComplete="off" />
        </Field>
        <Field id={`${id}-nom`} label="Nominee" optional>
          <input id={`${id}-nom`} className="field" value={nominee} onChange={(e) => setNominee(e.target.value)} maxLength={60} />
        </Field>
      </div>
      {!motorOrHome && (
        <fieldset>
          <legend className="label">Who is covered</legend>
          <div className="flex flex-wrap gap-2">
            {MEMBERS.map((m) => (
              <button key={m} type="button" className="seg border border-rule-strong" aria-pressed={covered.includes(m)} onClick={() => toggle(m)}>
                {MEMBER_LABEL[m]}
              </button>
            ))}
          </div>
          {health && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--color-ink)]" checked={senior} onChange={(e) => setSenior(e.target.checked)} />
              Someone covered is 60 or older (higher 80D limit)
            </label>
          )}
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-riders`} label="Riders / add-ons" optional hint="Comma separated, e.g. accidental death, waiver of premium, zero depreciation.">
          <input id={`${id}-riders`} className="field" value={riders} onChange={(e) => setRiders(e.target.value)} maxLength={300} />
        </Field>
        <Field id={`${id}-notes`} label="Notes" optional>
          <input id={`${id}-notes`} className="field" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="Agent's number, claim helpline…" />
        </Field>
      </div>
      {num(premium) > 0 && frequency !== "single" && mode !== "employer" && (
        <p className="rounded-md bg-sunk px-3 py-2.5 text-sm text-ink-2" aria-live="polite">
          That&apos;s <span className="num font-semibold text-ink">{inr(num(premium) * { monthly: 12, quarterly: 4, half_yearly: 2, yearly: 1, single: 0 }[frequency])}</span> a year
          {num(cover) > 0 && (
            <>
              {" "}
              for <span className="num font-semibold text-ink">{inrShort(num(cover))}</span> of cover
            </>
          )}
          .
        </p>
      )}
      <FormError text={err} />
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add policy"}
        </button>
      </div>
    </form>
  );
}
