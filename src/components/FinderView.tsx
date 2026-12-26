"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AUTH_CHANGED } from "@/lib/api";
import {
  answer,
  getQuiz,
  nextQuestion,
  remaining,
  type Answered,
  type Answers,
  type Card,
  type CardResult,
  type FundPick,
  type FundResult,
  type Quiz,
  type QuizName,
} from "@/lib/finder";
import { inr } from "@/lib/format";

/* Find: answer a few questions, get the one credit card or the two mutual funds that fit. Every possible set
   of answers is worked out on the server ahead of time, so the answer comes straight from that table. */

const TABS: { id: QuizName; label: string; blurb: string }[] = [
  { id: "cards", label: "Credit card", blurb: "One card that fits how you spend" },
  { id: "funds", label: "Mutual fund", blurb: "Two funds that fit your goal" },
];

type State =
  | { step: "loading" }
  | { step: "error"; message: string }
  | { step: "asking"; quiz: Quiz; answers: Answers; prev?: Answers }
  | { step: "working"; quiz: Quiz; answers: Answers }
  | { step: "done"; quiz: Quiz; answers: Answers; result: Answered<CardResult> | Answered<FundResult> };

export function FinderView() {
  const params = useSearchParams();
  const router = useRouter();
  const kind: QuizName = params.get("type") === "funds" ? "funds" : "cards";
  return (
    <div className="mx-auto max-w-3xl">
      <header className="rise">
        <p className="eyebrow">Find</p>
        <h1 className="mt-2 page-title">Find the right card or fund</h1>
        <p className="mt-2 max-w-xl text-ink-2">A few quick questions, then one clear answer. No ads, no bank or fund house pays us, and nothing you answer leaves Kosh.</p>
      </header>

      <div role="tablist" aria-label="What to find" className="segmented mt-6">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={kind === t.id}
            className="seg"
            onClick={() => kind !== t.id && router.replace(`/app/find?type=${t.id}`, { scroll: false })}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Finder key={kind} kind={kind} />
    </div>
  );
}

function Finder({ kind }: { kind: QuizName }) {
  const [state, setState] = useState<State>({ step: "loading" });
  const seq = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const fetchQuiz = useCallback((name: QuizName) => {
    const mine = ++seq.current;
    getQuiz(name)
      .then((quiz) => mine === seq.current && setState({ step: "asking", quiz, answers: {} }))
      .catch((e: Error) => mine === seq.current && setState({ step: "error", message: e.message }));
  }, []);

  const load = useCallback(
    (name: QuizName) => {
      setState({ step: "loading" });
      fetchQuiz(name);
    },
    [fetchQuiz],
  );

  useEffect(() => {
    fetchQuiz(kind);
  }, [kind, fetchQuiz]);

  // results can say which funds you already hold: never let them outlive the session they were fetched in
  useEffect(() => {
    const reset = () => load(kind);
    window.addEventListener(AUTH_CHANGED, reset);
    return () => window.removeEventListener(AUTH_CHANGED, reset);
  }, [kind, load]);

  const focusQuestion = () => requestAnimationFrame(() => headingRef.current?.focus());

  const choose = (quiz: Quiz, answers: Answers, qid: string, option: string) => {
    const next = { ...answers, [qid]: option };
    if (nextQuestion(quiz, next)) {
      setState((s) => ({ step: "asking", quiz, answers: next, prev: s.step === "asking" ? s.prev : undefined }));
      focusQuestion();
      return;
    }
    const mine = ++seq.current;
    setState({ step: "working", quiz, answers: next });
    answer<CardResult | FundResult>(quiz.name, next)
      .then((result) => {
        if (mine !== seq.current) return;
        setState({ step: "done", quiz, answers: next, result: result as Answered<CardResult> | Answered<FundResult> });
        requestAnimationFrame(() => document.getElementById("finder-result")?.focus());
      })
      .catch((e: Error) => mine === seq.current && setState({ step: "error", message: e.message }));
  };

  const back = (quiz: Quiz, answers: Answers) => {
    const asked = quiz.questions.filter((q) => q.id in answers);
    const last = asked[asked.length - 1];
    if (!last) return;
    const rest = { ...answers };
    delete rest[last.id];
    // remember what was chosen, so going back shows it selected
    setState((s) => ({ step: "asking", quiz, answers: rest, prev: { ...(s.step === "asking" ? s.prev : {}), ...answers } }));
    focusQuestion();
  };

  return (
    <div className="mt-6">
        {state.step === "loading" && <QuestionSkeleton />}
        {state.step === "error" && (
          <div role="alert" className="panel px-5 py-6">
            <p className="font-semibold text-ink">That didn&apos;t work</p>
            <p className="mt-1 text-sm text-ink-2">{state.message}</p>
            <button type="button" className="btn-ghost mt-4" onClick={() => load(kind)}>
              Try again
            </button>
          </div>
        )}
        {(state.step === "asking" || state.step === "working") && (
          <Asking
            quiz={state.quiz}
            answers={state.answers}
            prev={state.step === "asking" ? state.prev : undefined}
            working={state.step === "working"}
            headingRef={headingRef}
            onChoose={(qid, o) => choose(state.quiz, state.answers, qid, o)}
            onBack={() => back(state.quiz, state.answers)}
          />
        )}
        {state.step === "done" && (
          <div id="finder-result" tabIndex={-1} className="outline-none">
            {state.quiz.name === "cards" ? (
              <CardAnswer r={(state.result as Answered<CardResult>).result} />
            ) : (
              <FundAnswer r={(state.result as Answered<FundResult>).result} />
            )}
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <button type="button" className="btn-ghost" onClick={() => back(state.quiz, state.answers)}>
                Change my last answer
              </button>
              <button type="button" className="btn-quiet" onClick={() => setState({ step: "asking", quiz: state.quiz, answers: {} })}>
                Start again
              </button>
            </div>
            <p className="mt-6 text-xs text-ink-3">
              Picked from all <span className="num">{state.result.paths.toLocaleString("en-IN")}</span> possible answer combinations, worked out in advance
              {state.quiz.name === "funds" && state.quiz.funds ? ` across ${state.quiz.funds.toLocaleString("en-IN")} funds` : ""}
              {state.quiz.name === "cards" && state.quiz.cards ? ` across ${state.quiz.cards} cards` : ""}.
            </p>
          </div>
        )}
    </div>
  );
}

function Asking({
  quiz,
  answers,
  prev,
  working,
  headingRef,
  onChoose,
  onBack,
}: {
  quiz: Quiz;
  answers: Answers;
  prev?: Answers;
  working: boolean;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onChoose: (qid: string, option: string) => void;
  onBack: () => void;
}) {
  const q = nextQuestion(quiz, answers);
  const done = Object.keys(answers).length;
  const total = done + remaining(quiz, answers);
  const progress = working ? 1 : total ? done / total : 0;
  const current = working ? null : q;
  return (
    <section className="panel overflow-hidden" aria-labelledby="finder-q" aria-busy={working}>
      <div className="h-1 bg-sunk" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
        <div className="h-full bg-haldi transition-[width] duration-300" style={{ width: `${Math.max(progress, 0.04) * 100}%` }} />
      </div>
      <div className="px-5 py-6 sm:px-7 sm:py-8">
        <div className="flex items-center justify-between gap-3">
          <p className="eyebrow">{working ? "Finding your answer" : `Question ${done + 1}`}</p>
          {done > 0 && !working && (
            <button type="button" className="btn-quiet -my-2 -mr-3" onClick={onBack}>
              ← Back
            </button>
          )}
        </div>
        {current ? (
          <>
            <h2 id="finder-q" ref={headingRef} tabIndex={-1} className="mt-2 font-display text-xl font-bold leading-snug text-ink outline-none sm:text-2xl">
              {current.text}
            </h2>
            {current.hint && <p className="mt-1 text-sm text-ink-3">{current.hint}</p>}
            <div role="radiogroup" aria-labelledby="finder-q" className="mt-5 grid gap-2 sm:grid-cols-2">
              {current.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={(answers[current.id] ?? prev?.[current.id]) === o.id}
                  onClick={() => onChoose(current.id, o.id)}
                  className="group flex min-h-14 flex-col items-start justify-center rounded-md border border-rule-strong bg-card px-4 py-3 text-left transition-colors hover:border-ink hover:bg-sunk aria-checked:border-ink aria-checked:bg-haldi-soft"
                >
                  <span className="font-semibold text-ink">{o.label}</span>
                  {o.hint && <span className="mt-0.5 text-sm text-ink-3">{o.hint}</span>}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-3 flex items-center gap-3 text-ink-2" role="status">
            <span className="pulse-dot inline-block h-2.5 w-2.5 rounded-full bg-haldi" aria-hidden />
            Checking your answers…
          </div>
        )}
      </div>
    </section>
  );
}

function QuestionSkeleton() {
  return (
    <div className="panel px-5 py-8 sm:px-7" aria-busy="true" aria-label="Loading questions">
      <div className="skeleton h-3 w-24 rounded" />
      <div className="skeleton mt-4 h-7 w-3/4 rounded" />
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-14 rounded-md" />
        ))}
      </div>
    </div>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 16 16" className="mt-0.5 h-4 w-4 shrink-0 text-gain" aria-hidden>
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Notes({ notes, disclaimer }: { notes: string[]; disclaimer: string }) {
  return (
    <>
      {notes.length > 0 && (
        <ul className="mt-4 space-y-2">
          {notes.map((n) => (
            <li key={n} className="rounded-md border border-haldi/40 bg-haldi-soft px-4 py-3 text-sm text-ink-2">
              {n}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs leading-relaxed text-ink-3">{disclaimer}</p>
    </>
  );
}

const feeText = (c: Card) => (c.joining === 0 && c.annual === 0 ? "Lifetime free" : `${inr(c.annual)} a year`);

function CardAnswer({ r }: { r: CardResult }) {
  const c = r.pick;
  const v = c.value;
  return (
    <section aria-labelledby="card-h">
      <p className="eyebrow">Your best card</p>
      <article className="panel mt-3 overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule bg-[linear-gradient(135deg,#1a1712,#3a332a)] px-5 py-6 text-white sm:px-7">
          <div className="min-w-0">
            <h2 id="card-h" className="font-display text-2xl font-bold leading-tight">
              {c.name}
            </h2>
            <p className="mt-1 text-sm text-white/75">
              {c.bank} · {c.networks.map((n) => (n === "rupay" ? "RuPay" : n === "amex" ? "Amex" : n[0].toUpperCase() + n.slice(1))).join(" / ")}
            </p>
          </div>
          {v && (
            <div className="sm:text-right">
              <p className="text-xs uppercase tracking-wider text-white/70">Worth to you, a year</p>
              <p className="num font-display text-2xl font-bold text-haldi">{v.net >= 0 ? `about ${inr(v.net)}` : `−${inr(-v.net)}`}</p>
            </div>
          )}
        </div>
        <div className="px-5 py-5 sm:px-7">
          <ul className="space-y-2">
            {c.why.map((w) => (
              <li key={w} className="flex gap-2 text-ink">
                <Tick />
                <span>{w}</span>
              </li>
            ))}
          </ul>
          {v && (
            <dl className="mt-5 grid grid-cols-3 gap-3 rounded-md bg-sunk px-4 py-3 text-sm">
              <div>
                <dt className="text-ink-3">Rewards</dt>
                <dd className="num font-semibold text-ink">{inr(v.rewards)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Perks</dt>
                <dd className="num font-semibold text-ink">{inr(v.perks)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">Fee you&apos;d pay</dt>
                <dd className="num font-semibold text-ink">{v.fee ? inr(v.fee) : "₹0"}</dd>
              </div>
            </dl>
          )}
          {c.highlights.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-semibold text-ink">Also good to know</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-2">
                {c.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </>
          )}
          {c.caveat && <p className="mt-3 text-sm text-ink-2">⚠ {c.caveat}</p>}
          <a href={c.url} target="_blank" rel="noopener noreferrer" className="btn-thread mt-5">
            Check it on the bank&apos;s site ↗
          </a>
        </div>
      </article>
      <p className="mt-3 text-sm text-ink-3">Based on: {r.summary}</p>

      {r.others.length > 0 && (
        <>
          <h3 className="mt-8 section-title">Close behind</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {r.others.map((o) => (
              <li key={o.id} className="panel px-4 py-4">
                <p className="font-semibold text-ink">{o.name}</p>
                <p className="text-sm text-ink-3">
                  {o.bank} · {feeText(o)}
                  {o.value ? ` · worth about ${inr(Math.max(o.value.net, 0))}` : ""}
                </p>
                <ul className="mt-2 space-y-1 text-sm text-ink-2">
                  {o.why.map((w) => (
                    <li key={w}>· {w}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
      <Notes notes={r.notes} disclaimer={r.disclaimer} />
    </section>
  );
}

function FundAnswer({ r }: { r: FundResult }) {
  if (r.status === "no_data" || r.picks.length === 0) {
    return (
      <div className="panel px-5 py-6" role="status">
        <p className="font-semibold text-ink">Fund data is still loading</p>
        <p className="mt-1 text-sm text-ink-2">Kosh refreshes fund returns and fees in the background. Try again in a few minutes.</p>
      </div>
    );
  }
  return (
    <section aria-labelledby="fund-h">
      <p className="eyebrow">{r.profile}</p>
      <h2 id="fund-h" className="mt-2 section-title">
        {r.picks.length === 2 ? "Two funds that fit" : "A fund that fits"}
      </h2>
      <p className="mt-1 max-w-2xl text-ink-2">{r.summary}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {r.picks.map((p) => (
          <FundCard key={p.isin} p={p} />
        ))}
      </div>
      <Notes notes={r.notes} disclaimer={r.disclaimer} />
      <p className="mt-3 text-sm text-ink-3">
        Buy the Direct plan (lower fees) through the fund house&apos;s site or any app you already use.{" "}
        <Link href="/app/fees" className="font-medium text-ink underline underline-offset-2">
          See what your current funds cost
        </Link>
        .
      </p>
    </section>
  );
}

function FundCard({ p }: { p: FundPick }) {
  const top = p.role === "Top pick";
  return (
    <article className={`panel flex flex-col px-5 py-5 ${top ? "border-ink" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`stamp ${top ? "border-haldi-ink text-haldi-ink" : "border-rule-strong text-ink-3"}`}>{p.role}</span>
        <span className="badge">{p.category}</span>
        {p.held && <span className="stamp border-gain text-gain">You hold this</span>}
      </div>
      <h3 className="mt-3 font-display text-lg font-bold leading-snug text-ink">{p.name}</h3>
      <p className="text-sm text-ink-3">
        {p.house}
        {p.since ? ` · since ${p.since}` : ""}
        {p.risk ? ` · ${p.risk}` : ""}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        {p.facts.map((f) => (
          <div key={f.label}>
            <dt className="text-ink-3">{f.label}</dt>
            <dd className="num font-semibold text-ink">{f.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ink-2">
        It {p.about}. {p.why}
      </p>
    </article>
  );
}
