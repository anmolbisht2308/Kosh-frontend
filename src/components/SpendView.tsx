"use client";

import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { downloadFile } from "@/lib/api";
import { dateIN, inr, inrShort } from "@/lib/format";
import {
  EXPENSE_CATS, INCOME_CATS, METHOD_LABEL, NOT_SPENDING, addEntry, addMonths, addRule, catColor, catLabel, editEntry, importStatement, monthIST, monthName, quickParse,
  removeEntry, removeRule, saveBudgets, todayIST, useResource, type Entry, type EntryInput, type ImportResult, type Kind, type Method, type SpendMonth,
} from "@/lib/money";
import { Columns, EmptyCard, Field, FormError, InsightList, Meter, Tile, Tiles, num } from "./money/kit";
import { Modal } from "./ui/overlay";
import { toast } from "./ui/Toast";

/* Spend: what came in and went out this month, by category, against a budget. Type "250 swiggy" to add an
   entry, import a bank statement for the rest, and set rent or a subscription to repeat every month. */

const SPEND_CATS = Object.keys(EXPENSE_CATS).filter((c) => !NOT_SPENDING.has(c));

export function SpendView() {
  const [month, setMonth] = useState(monthIST());
  const { data, loading, error, reload } = useResource<SpendMonth>(`/api/expenses?month=${month}`);
  const [editing, setEditing] = useState<Entry | "new" | null>(null);
  const [modal, setModal] = useState<"import" | "budgets" | "rule" | null>(null);
  const current = month === monthIST();

  if (!data && error)
    return (
      <div className="panel p-6 text-sm text-ink-2" role="alert">
        {error}{" "}
        <button className="btn-quiet" onClick={reload}>
          Try again
        </button>
      </div>
    );
  if (!data) return <SpendSkeleton />;
  const s = data.summary;
  const fresh = !data.count;

  return (
    <div className="space-y-10" aria-busy={loading}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="eyebrow">Spend</p>
          <div className="mt-1 flex items-center gap-1">
            <button className="btn-quiet px-2" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
              ‹
            </button>
            <h1 className="page-title min-w-0" aria-live="polite">
              {monthName(month)}
            </h1>
            <button className="btn-quiet px-2" onClick={() => setMonth(addMonths(month, 1))} disabled={current} aria-label="Next month">
              ›
            </button>
            {!current && (
              <button className="badge ml-1 min-h-7 hover:bg-rule" onClick={() => setMonth(monthIST())}>
                This month
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => setModal("import")}>
            Import statement
          </button>
          {data.count > 0 && (
            <button className="btn-ghost" onClick={() => downloadFile("/api/expenses/export.csv", "kosh-spending.csv").catch(toast.error)}>
              Download CSV
            </button>
          )}
          <button className="btn-thread" onClick={() => setEditing("new")}>
            + Add entry
          </button>
        </div>
      </header>

      <QuickAdd onAdded={(e) => (e.date.slice(0, 7) === month ? reload() : setMonth(e.date.slice(0, 7)))} />

      {fresh ? (
        <div className="grid gap-4 md:grid-cols-3">
          <EmptyCard title="Type it in" action={<button className="btn-ghost" onClick={() => setEditing("new")}>Add an entry</button>}>
            Write <span className="font-semibold text-ink">&quot;250 swiggy&quot;</span> or <span className="font-semibold text-ink">&quot;salary 85000&quot;</span> in the box above. Kosh picks the
            category, date and how you paid.
          </EmptyCard>
          <EmptyCard title="Import your bank statement" action={<button className="btn-ghost" onClick={() => setModal("import")}>Import a statement</button>}>
            Download the statement as Excel or CSV from net banking. Every transaction is sorted into a category; importing it again adds nothing twice.
          </EmptyCard>
          <EmptyCard title="Set what repeats" action={<button className="btn-ghost" onClick={() => setModal("rule")}>Add rent, salary or a subscription</button>}>
            Rent, salary, school fees, Netflix: add them once and they appear every month on their day.
          </EmptyCard>
        </div>
      ) : (
        <>
          <Tiles>
            <Tile
              label={s.is_current ? "Spent so far" : "Spent"}
              value={inr(s.spent)}
              note={s.last_month_spent ? `${inr(s.last_month_spent)} the month before` : s.invested ? `${inr(s.invested)} invested, not counted` : "Investments and card bills aren't counted"}
            />
            <Tile label="Came in" value={inr(s.income)} note={s.income ? "Salary, interest, refunds and other income" : "Add salary or other income to see what you keep"} tone={s.income ? "gain" : undefined} />
            <Tile
              label={s.saved >= 0 ? "Kept" : "Overspent"}
              value={s.income ? inr(Math.abs(s.saved)) : "—"}
              tone={s.income ? (s.saved >= 0 ? "gain" : "loss") : undefined}
              note={s.savings_rate != null ? `${s.saved >= 0 ? `${Math.round(s.savings_rate * 100)}% of what came in` : "more than came in"}${s.invested ? ` · ${inrShort(s.invested)} went into investments` : ""}` : "Needs income for the month"}
            />
            <Tile
              label={s.budget ? (s.spent > s.budget ? "Over budget by" : "Budget left") : s.is_current ? "Heading to" : "Daily average"}
              value={s.budget ? inr(Math.abs(s.budget - s.spent)) : s.is_current ? inr(s.heading_to) : inr(s.spent / s.days)}
              tone={s.budget && s.spent > s.budget ? "loss" : undefined}
              note={
                s.budget ? (
                  <>
                    of {inr(s.budget)}
                    {s.is_current && ` · heading to ${inrShort(s.heading_to)}`}{" "}
                    <button className="underline decoration-rule-strong underline-offset-2 hover:text-ink" onClick={() => setModal("budgets")}>
                      Edit
                    </button>
                  </>
                ) : (
                  <button className="underline decoration-rule-strong underline-offset-2 hover:text-ink" onClick={() => setModal("budgets")}>
                    Set a monthly budget
                  </button>
                )
              }
            >
              {s.budget ? <span className="mt-2 block"><Meter used={s.spent / s.budget} warn={s.heading_to > s.budget} label="Budget used" /></span> : null}
            </Tile>
          </Tiles>

          <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="min-w-0 space-y-10">
              <Categories data={data} onBudgets={() => setModal("budgets")} />
              {s.spent > 0 && (
                <section aria-labelledby="daily-h">
                  <h2 id="daily-h" className="section-title">
                    Day by day
                  </h2>
                  <div className="mt-4">
                    <Columns
                      label={`Spending each day of ${monthName(month)}`}
                      bars={s.daily.map((d) => ({ key: d.date, label: String(Number(d.date.slice(8))), values: [d.amount], mark: d.date === todayIST() }))}
                      every={5}
                      height={120}
                    />
                  </div>
                </section>
              )}
            </div>
            <div className="min-w-0 space-y-10">
              <InsightList items={s.insights} />
              <section aria-labelledby="trend-h">
                <h2 id="trend-h" className="section-title">
                  Six months
                </h2>
                <div className="mt-4">
                  <Columns
                    label="Spent and came in, last six months"
                    series={["Spent", "Came in"]}
                    bars={s.trend.map((t) => ({ key: t.month, label: monthName(t.month, true).split(" ")[0], values: [t.spent, t.income], mark: t.month === month }))}
                    height={130}
                  />
                </div>
              </section>
              {s.by_method.length > 0 && (
                <section aria-labelledby="method-h">
                  <h2 id="method-h" className="section-title">
                    How you paid
                  </h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {s.by_method.map((m) => (
                      <li key={m.method} className="badge text-sm">
                        {METHOD_LABEL[m.method]} <span className="num font-semibold text-ink">{inrShort(m.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </>
      )}

      <Repeating data={data} onAdd={() => setModal("rule")} onChange={reload} />
      {!fresh && <Entries data={data} onEdit={setEditing} />}

      <p className="border-t border-rule pt-6 text-center text-xs text-ink-3">
        Investments and card bills are kept but not counted as spending, so a card bill doesn&apos;t count your shopping twice. Imported statements are read once; Kosh keeps the date,
        amount, category and a short name, not the statement.
      </p>

      {editing && (
        <Modal title={editing === "new" ? "Add an entry" : "Edit entry"} onClose={() => setEditing(null)} wide>
          <EntryForm
            initial={editing === "new" ? undefined : editing}
            onDone={(e) => {
              setEditing(null);
              if (e && e.date.slice(0, 7) !== month) setMonth(e.date.slice(0, 7));
              else reload();
            }}
          />
        </Modal>
      )}
      {modal === "import" && (
        <Modal title="Import a bank or card statement" onClose={() => setModal(null)} wide>
          <ImportForm
            onDone={(r) => {
              setModal(null);
              if (r.latest_month && r.latest_month !== month) setMonth(r.latest_month);
              else reload();
            }}
          />
        </Modal>
      )}
      {modal === "budgets" && (
        <Modal title="Monthly budgets" onClose={() => setModal(null)} wide>
          <BudgetForm data={data} onDone={() => { setModal(null); reload(); }} />
        </Modal>
      )}
      {modal === "rule" && (
        <Modal title="Add something that repeats monthly" onClose={() => setModal(null)} wide>
          <RuleForm onDone={() => { setModal(null); reload(); }} />
        </Modal>
      )}
    </div>
  );
}

/* ---------------- quick add ---------------- */
function QuickAdd({ onAdded }: { onAdded: (e: Entry) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => quickParse(text), [text]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!parsed) return toast.error("Start with an amount, e.g. 250 swiggy");
    setBusy(true);
    try {
      const { dateLabel: _, ...body } = parsed;
      void _;
      const saved = await addEntry(body);
      toast.success(`${saved.kind === "income" ? "+" : ""}${inr(saved.amount)} · ${catLabel(saved.category)} added`);
      setText("");
      onAdded(saved);
      input.current?.focus();
    } catch (x) {
      toast.error(x);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="panel p-3 sm:p-4" aria-label="Quick add">
      <label htmlFor="quick" className="sr-only">
        Quick add an entry
      </label>
      <div className="flex gap-2">
        <input
          id="quick"
          ref={input}
          className="field"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder='Type "250 swiggy", "1.2k petrol yesterday" or "salary 85000"'
          autoComplete="off"
          enterKeyHint="done"
          maxLength={120}
        />
        <button type="submit" className="btn-primary" disabled={busy || !parsed}>
          {busy ? "Adding…" : "Add"}
        </button>
      </div>
      <p className="mt-2 min-h-5 text-sm text-ink-3" aria-live="polite">
        {parsed ? (
          <>
            <span className={`num font-semibold ${parsed.kind === "income" ? "text-gain" : "text-ink"}`}>
              {parsed.kind === "income" ? "+" : ""}
              {inr(parsed.amount)}
            </span>{" "}
            · <span className="inline-block size-2 rounded-full align-middle" style={{ background: catColor(parsed.category) }} aria-hidden /> {catLabel(parsed.category)} · {parsed.dateLabel} ·{" "}
            {METHOD_LABEL[parsed.method]}
            {parsed.note && <> · {parsed.note}</>}
          </>
        ) : text ? (
          "Start with an amount, like 250 or ₹1,200"
        ) : (
          "Kosh reads the amount, category, day and how you paid. Press Enter to save."
        )}
      </p>
    </form>
  );
}

/* ---------------- categories and budgets ---------------- */
function Categories({ data, onBudgets }: { data: SpendMonth; onBudgets: () => void }) {
  const s = data.summary;
  const rows = s.by_category;
  const budgetOnly = s.budgets.filter((b) => !rows.some((r) => r.category === b.category));
  if (!rows.length && !budgetOnly.length) return null;
  const top = Math.max(...rows.map((r) => Math.max(r.amount, r.budget ?? 0)), ...budgetOnly.map((b) => b.budget), 1);
  return (
    <section aria-labelledby="cat-h">
      <div className="flex items-end justify-between gap-3">
        <h2 id="cat-h" className="section-title">
          Where it went
        </h2>
        <button className="btn-quiet min-h-8 text-ink-2" onClick={onBudgets}>
          {Object.keys(data.budgets).length ? "Edit budgets" : "Set budgets"}
        </button>
      </div>
      <ul className="mt-4 space-y-3.5">
        {rows.map((r, i) => {
          const b = s.budgets.find((x) => x.category === r.category);
          return (
            <li key={r.category} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: catColor(r.category) }} aria-hidden />
                <span className="truncate">{r.label}</span>
                {b && (
                  <span className={`badge ${b.over ? "bg-loss-soft text-loss" : b.will_go_over ? "bg-haldi-soft text-haldi-ink" : ""}`}>
                    {b.over ? `${inrShort(-b.left)} over` : b.will_go_over ? "may go over" : `${inrShort(b.left)} left`}
                  </span>
                )}
              </span>
              <span className="num text-sm font-semibold">
                {inr(r.amount)}
                <span className="ml-1.5 font-normal text-ink-3">{Math.round(r.share * 100)}%</span>
              </span>
              <span className="relative col-span-2 h-2 rounded-full bg-sunk">
                <span className="grow-x absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(1.5, (r.amount / top) * 100)}%`, background: catColor(r.category), ["--d" as string]: `${Math.min(i, 10) * 0.04}s` }} />
                {r.budget ? <span className="absolute -inset-y-1 w-0.5 rounded bg-ink" style={{ left: `${Math.min(100, (r.budget / top) * 100)}%` }} title={`Budget ${inr(r.budget)}`} aria-label={`Budget ${inr(r.budget)}`} /> : null}
              </span>
            </li>
          );
        })}
        {budgetOnly.map((b) => (
          <li key={b.category} className="flex items-center justify-between text-sm text-ink-3">
            <span>{b.label}</span>
            <span className="num">nothing yet of {inr(b.budget)}</span>
          </li>
        ))}
      </ul>
      {s.top.length > 0 && (
        <p className="mt-5 text-sm text-ink-3">
          Most spent at:{" "}
          {s.top.slice(0, 4).map((t, i) => (
            <span key={t.name}>
              {i > 0 && " · "}
              <span className="text-ink-2">{t.name}</span> <span className="num">{inrShort(t.amount)}</span>
              {t.count > 1 && <span> ({t.count}×)</span>}
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

function BudgetForm({ data, onDone }: { data: SpendMonth; onDone: () => void }) {
  const id = useId();
  const avg = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of data.summary.by_category) m[c.category] = c.amount;
    return m;
  }, [data]);
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(data.budgets).map(([k, v]) => [k, String(v)])));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sumCats = SPEND_CATS.reduce((t, c) => t + (num(vals[c] ?? "") || 0), 0);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(vals)) {
      const n = num(v);
      if (v.trim() && !(n >= 0)) return setErr(`Check the amount for ${k === "_total" ? "the whole month" : catLabel(k)}`);
      if (n > 0) out[k] = n;
    }
    setBusy(true);
    try {
      await saveBudgets(out);
      toast.success("Budgets saved");
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id={`${id}-total`} label="For the whole month (₹)" optional hint={sumCats ? `Leave empty to use the categories' total, ${inr(sumCats)}.` : "One number for everything, or set categories below."}>
        <input id={`${id}-total`} className="field num" inputMode="decimal" value={vals._total ?? ""} onChange={(e) => setVals({ ...vals, _total: e.target.value })} placeholder="40,000" />
      </Field>
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {SPEND_CATS.map((c) => (
          <div key={c} className="flex items-center gap-2">
            <label htmlFor={`${id}-${c}`} className="flex min-w-0 flex-1 items-center gap-2 text-sm">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: catColor(c) }} aria-hidden />
              <span className="truncate">{EXPENSE_CATS[c]}</span>
              {avg[c] ? <span className="num shrink-0 text-xs text-ink-3">{inrShort(avg[c])} now</span> : null}
            </label>
            <input id={`${id}-${c}`} className="field num w-28 min-h-9 py-1" inputMode="decimal" value={vals[c] ?? ""} onChange={(e) => setVals({ ...vals, [c]: e.target.value })} placeholder="—" />
          </div>
        ))}
      </div>
      <FormError text={err} />
      <div className="flex justify-end gap-2">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save budgets"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- repeating entries ---------------- */
function Repeating({ data, onAdd, onChange }: { data: SpendMonth; onAdd: () => void; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  if (!data.rules.length && !data.count) return null;
  const stop = async (id: string) => {
    setBusy(id);
    try {
      await removeRule(id);
      toast.info("Stopped. Entries already added stay.");
      onChange();
    } catch (x) {
      toast.error(x);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-labelledby="rules-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="rules-h" className="section-title">
            Every month
          </h2>
          <p className="mt-0.5 text-sm text-ink-3">Added automatically on their day: rent, salary, EMIs, subscriptions.</p>
        </div>
        <button className="btn-ghost" onClick={onAdd}>
          + Repeat monthly
        </button>
      </div>
      {data.rules.length > 0 && (
        <ul className="panel mt-3 divide-y divide-rule">
          {data.rules.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: catColor(r.category) }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="font-medium">{r.note}</span>{" "}
                <span className="text-sm text-ink-3">
                  {catLabel(r.category).toLowerCase() !== r.note.toLowerCase() && `· ${catLabel(r.category)} `}· on the {ordinal(r.day)} · next {dateIN(r.next)}
                </span>
              </span>
              <span className={`num font-semibold ${r.kind === "income" ? "text-gain" : ""}`}>
                {r.kind === "income" ? "+" : ""}
                {inr(r.amount)}
              </span>
              <button className="btn-quiet min-h-8 text-loss hover:bg-loss-soft" onClick={() => stop(r.id)} disabled={busy === r.id} aria-label={`Stop repeating ${r.note}`}>
                Stop
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

function RuleForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [kind, setKind] = useState<Kind>("expense");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("rent");
  const [day, setDay] = useState("1");
  const [start, setStart] = useState(monthIST());
  const [method, setMethod] = useState<Method>("auto_debit");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!note.trim()) return setErr("Name it, e.g. Rent or Netflix");
    if (!(num(amount) > 0)) return setErr("Enter the amount");
    setBusy(true);
    try {
      await addRule({ kind, note: note.trim(), amount: num(amount), category, day: Number(day), start, method });
      toast.success(`${note.trim()} will be added every month`);
      onDone();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <KindSwitch kind={kind} onChange={(k) => { setKind(k); setCategory(k === "income" ? "salary" : "rent"); }} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-note`} label="Name">
          <input id={`${id}-note`} className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={60} placeholder={kind === "income" ? "Salary" : "Rent, Netflix, SIP…"} />
        </Field>
        <Field id={`${id}-amt`} label="Amount (₹)">
          <input id={`${id}-amt`} className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="20,000" />
        </Field>
        <Field id={`${id}-cat`} label="Category">
          <CategorySelect id={`${id}-cat`} kind={kind} value={category} onChange={setCategory} />
        </Field>
        <Field id={`${id}-day`} label="Day of the month">
          <select id={`${id}-day`} className="field" value={day} onChange={(e) => setDay(e.target.value)}>
            {Array.from({ length: 28 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {ordinal(i + 1)}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-start`} label="Starting from" hint="Months before this one are filled in too.">
          <input id={`${id}-start`} type="month" className="field" value={start} max={addMonths(monthIST(), 12)} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field id={`${id}-m`} label="Paid by">
          <MethodSelect id={`${id}-m`} value={method} onChange={setMethod} />
        </Field>
      </div>
      <FormError text={err} />
      <div className="flex justify-end">
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Repeat every month"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- entries ---------------- */
function Entries({ data, onEdit }: { data: SpendMonth; onEdit: (e: Entry) => void }) {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | Kind>("all");
  const [cat, setCat] = useState("");
  const list = data.entries.filter(
    (e) => (kind === "all" || e.kind === kind) && (!cat || e.category === cat) && (!q || `${e.note ?? ""} ${catLabel(e.category)} ${e.amount}`.toLowerCase().includes(q.toLowerCase())),
  );
  const days = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of list) m.set(e.date, [...(m.get(e.date) ?? []), e]);
    return [...m.entries()];
  }, [list]);
  const used = [...new Set(data.entries.map((e) => e.category))];
  return (
    <section aria-labelledby="entries-h">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="entries-h" className="section-title">
          Entries <span className="num font-normal text-ink-3">{data.entries.length}</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <div className="segmented" role="group" aria-label="Show">
            {(["all", "expense", "income"] as const).map((k) => (
              <button key={k} className="seg" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k === "all" ? "All" : k === "expense" ? "Spent" : "Came in"}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor="entry-cat">
            Category
          </label>
          <select id="entry-cat" className="field min-h-9 w-auto py-1 text-sm" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {used.map((c) => (
              <option key={c} value={c}>
                {catLabel(c)}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="entry-q">
            Search entries
          </label>
          <input id="entry-q" className="field min-h-9 w-40 py-1 text-sm" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {days.length === 0 ? (
        <p className="mt-4 text-sm text-ink-3">{data.entries.length ? "Nothing matches." : "No entries this month yet."}</p>
      ) : (
        <div className="panel mt-3 divide-y divide-rule">
          {days.map(([d, items]) => {
            const out = items.filter((e) => e.kind === "expense" && !NOT_SPENDING.has(e.category)).reduce((t, e) => t + e.amount, 0);
            return (
              <div key={d}>
                <p className="flex justify-between bg-sunk/50 px-4 py-1.5 text-xs font-semibold text-ink-3">
                  <span>{dateIN(d)}</span>
                  {out > 0 && <span className="num">−{inr(out)}</span>}
                </p>
                <ul className="divide-y divide-rule/70">
                  {items.map((e) => (
                    <li key={e.id}>
                      <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-sunk/40" onClick={() => onEdit(e)} aria-label={`Edit ${e.note ?? catLabel(e.category)} ${inr(e.amount)}`}>
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: catColor(e.category) }} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{e.note ?? catLabel(e.category)}</span>
                          <span className="block truncate text-xs text-ink-3">
                            {catLabel(e.category)} · {METHOD_LABEL[e.method]}
                            {e.source === "import" ? " · from statement" : e.source === "rule" ? " · repeats monthly" : e.source === "insurance" ? " · premium" : ""}
                          </span>
                        </span>
                        <span className={`num text-sm font-semibold ${e.kind === "income" ? "text-gain" : NOT_SPENDING.has(e.category) ? "text-ink-3" : ""}`}>
                          {e.kind === "income" ? "+" : "−"}
                          {inr(e.amount)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function KindSwitch({ kind, onChange }: { kind: Kind; onChange: (k: Kind) => void }) {
  return (
    <div className="segmented" role="group" aria-label="Money out or in">
      <button type="button" className="seg" aria-pressed={kind === "expense"} onClick={() => onChange("expense")}>
        Money out
      </button>
      <button type="button" className="seg" aria-pressed={kind === "income"} onClick={() => onChange("income")}>
        Money in
      </button>
    </div>
  );
}

function CategorySelect({ id, kind, value, onChange }: { id: string; kind: Kind; value: string; onChange: (c: string) => void }) {
  const cats = kind === "income" ? INCOME_CATS : EXPENSE_CATS;
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(cats)
        .filter(([k]) => !NOT_SPENDING.has(k))
        .map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      {kind === "expense" && (
        <optgroup label="Not counted as spending">
          {[...NOT_SPENDING].map((k) => (
            <option key={k} value={k}>
              {EXPENSE_CATS[k]}
            </option>
          ))}
        </optgroup>
      )}
    </select>
  );
}

function MethodSelect({ id, value, onChange }: { id: string; value: Method; onChange: (m: Method) => void }) {
  return (
    <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as Method)}>
      {Object.entries(METHOD_LABEL).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}

function EntryForm({ initial, onDone }: { initial?: Entry; onDone: (e: Entry | null) => void }) {
  const id = useId();
  const [kind, setKind] = useState<Kind>(initial?.kind ?? "expense");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [category, setCategory] = useState(initial?.category ?? "food");
  const [date, setDate] = useState(initial?.date ?? todayIST());
  const [note, setNote] = useState(initial?.note ?? "");
  const [method, setMethod] = useState<Method>(initial?.method ?? "upi");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!(num(amount) > 0)) return setErr("Enter the amount");
    if (!date || date > todayIST()) return setErr("Pick a date up to today");
    const body: EntryInput = { kind, amount: num(amount), category, date, note: note.trim() || null, method };
    setBusy(true);
    try {
      const saved = initial ? await editEntry(initial.id, body) : await addEntry(body);
      toast.success(initial ? "Entry updated" : "Entry added");
      onDone(saved);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!initial) return;
    setBusy(true);
    try {
      await removeEntry(initial.id);
      toast.info(initial.rule_id ? "Removed for this month; it still repeats next month" : "Entry removed");
      onDone(null);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't remove");
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <KindSwitch kind={kind} onChange={(k) => { setKind(k); setCategory(k === "income" ? "salary" : "food"); }} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-amt`} label="Amount (₹)">
          <input id={`${id}-amt`} className="field num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250" autoFocus={!initial} />
        </Field>
        <Field id={`${id}-cat`} label="Category">
          <CategorySelect id={`${id}-cat`} kind={kind} value={category} onChange={setCategory} />
        </Field>
        <Field id={`${id}-date`} label="Date">
          <input id={`${id}-date`} type="date" className="field" value={date} max={todayIST()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field id={`${id}-m`} label={kind === "income" ? "Received by" : "Paid by"}>
          <MethodSelect id={`${id}-m`} value={method} onChange={setMethod} />
        </Field>
        <div className="sm:col-span-2">
          <Field id={`${id}-note`} label="Name" optional>
            <input id={`${id}-note`} className="field" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="Swiggy, Rent, Mom's medicines…" />
          </Field>
        </div>
      </div>
      <FormError text={err} />
      <div className="flex flex-wrap justify-between gap-2">
        {initial ? (
          <button type="button" className="btn-quiet text-loss hover:bg-loss-soft" onClick={remove} disabled={busy}>
            Remove
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add entry"}
        </button>
      </div>
    </form>
  );
}

/* ---------------- import ---------------- */
const BANK_HELP: [string, string][] = [
  ["HDFC Bank", "NetBanking → Accounts → Account statement → pick dates → Download as Excel or Delimited (CSV)."],
  ["SBI", "YONO / OnlineSBI → My Accounts → Account statement → Download in Excel."],
  ["ICICI Bank", "Internet banking → Bank accounts → Statement → Download as XLS."],
  ["Axis Bank", "Internet banking → Accounts → Statement → Download in Excel or CSV."],
  ["Kotak", "Net banking → Statements → Account statement → Download as Excel or CSV."],
  ["Credit cards", "Most card portals offer the statement as Excel or CSV; PDFs vary too much to read reliably."],
];

function ImportForm({ onDone }: { onDone: (r: ImportResult) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    setErr(null);
    setBusy(true);
    try {
      const r = await importStatement(f);
      setResult(r);
      toast.success(r.added ? `${r.added} entries added` : "Nothing new: these were already in");
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Couldn't read that file");
    } finally {
      setBusy(false);
    }
  };
  if (result)
    return (
      <div className="space-y-4">
        <p className="text-ink-2">
          Read <span className="num font-semibold text-ink">{result.rows}</span> transactions from {result.months.length === 1 ? monthName(result.months[0]) : `${monthName(result.months[0])} to ${monthName(result.months.at(-1)!)}`}.{" "}
          <span className="num font-semibold text-ink">{result.added}</span> added
          {result.already_there > 0 && (
            <>
              , <span className="num">{result.already_there}</span> were already in Kosh
            </>
          )}
          .
        </p>
        {result.uncategorised > 0 && <p className="text-sm text-ink-3">{result.uncategorised} landed in Other: tap any entry to change its category.</p>}
        <div className="flex justify-end">
          <button className="btn-primary" onClick={() => onDone(result)}>
            See the month
          </button>
        </div>
      </div>
    );
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        Upload a bank or credit card statement as <strong>Excel or CSV</strong>. Kosh sorts each transaction into a category from the merchant&apos;s name (Swiggy → Food, Zerodha →
        Investments). Importing the same statement again adds nothing twice. The file itself isn&apos;t kept.
      </p>
      <label className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-rule-strong bg-sunk/40 px-4 py-8 text-center hover:bg-sunk ${busy ? "opacity-60" : ""}`}>
        <span className="font-semibold">{busy ? "Reading…" : "Choose a statement file"}</span>
        <span className="text-xs text-ink-3">.xlsx, .xls or .csv, up to 5 MB</span>
        <input type="file" className="sr-only" accept=".csv,.xls,.xlsx,.txt" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} aria-label="Statement file" />
      </label>
      <FormError text={err} />
      <details className="text-sm">
        <summary className="cursor-pointer font-medium text-ink-2">Where to download it</summary>
        <ul className="mt-2 space-y-1.5 text-ink-3">
          {BANK_HELP.map(([b, t]) => (
            <li key={b}>
              <span className="font-medium text-ink-2">{b}:</span> {t}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function SpendSkeleton() {
  return (
    <div className="space-y-10">
      <div className="skeleton h-9 w-56" />
      <div className="skeleton h-20 w-full" />
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-rule bg-rule xs:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="bg-card p-5">
            <div className="skeleton h-3 w-16" />
            <div className="skeleton mt-3 h-7 w-28" />
          </div>
        ))}
      </div>
      <div className="skeleton h-64 w-full" />
    </div>
  );
}
