"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { askStatus, askStream, type AskSource, type AskStatus, type Turn } from "@/lib/ask";
import { useAuth } from "./Auth";
import type { Full } from "./overview/kit";
import { PortfolioGate } from "./overview/States";
import { Kalam } from "./ui/Illustrations";
import { Markdown } from "./ui/Markdown";

/* Ask: questions about the investor's own portfolio, answered by a language model that sees a private digest
   of the holdings, notes retrieved for each question, and tools that compute exact figures (see the API's
   assistant.py). Chats are kept only in this browser. */

type Msg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  state?: "thinking" | "streaming" | "done" | "error" | "stopped";
  activity?: string;
  tools?: string[];
  sources?: AskSource[];
  model?: string;
  error?: string;
  scope?: { label: string; holdings: number; carried: boolean };
  unverified?: string[];
};

const KEEP = 40;
const storeKey = (uid: string) => `kosh.ask.${uid}`;
const newId = () => Math.random().toString(36).slice(2, 10);

function load(uid: string): Msg[] {
  try {
    const raw = localStorage.getItem(storeKey(uid));
    const list = raw ? (JSON.parse(raw) as Msg[]) : [];
    // an answer cut off by closing the tab is shown as stopped, not as forever streaming
    return list.map((m) => (m.state === "streaming" || m.state === "thinking" ? { ...m, state: "stopped" } : m));
  } catch {
    return [];
  }
}

export function AskView() {
  return (
    <PortfolioGate label="the assistant" skeleton={<AskSkeleton />}>
      {(d) => <Ask d={d} />}
    </PortfolioGate>
  );
}

function suggestionsFor(d: Full): string[] {
  const all = [...d.holdings.mf, ...d.holdings.stocks, ...d.holdings.us, ...(d.holdings.crypto ?? [])].sort((a, b) => b.value - a.value);
  const top = all[0]?.name;
  const regular = d.holdings.mf.some((m) => m.plan === "regular");
  const out = ["How is my money split, and is that balanced?", "Which holdings are losing money, and by how much?"];
  const demat = d.accounts.filter((a) => a.kind === "demat" && a.count >= 3);
  if (demat.length > 1) out.unshift(`How good is the mix of stocks in my ${demat[0].label.replace(/\s*•+\s*\d+$/, "")} account?`);
  if (top && d.total && all[0].value / d.total > 0.12) out.push(`Is ${top} too big a part of my portfolio?`);
  if (regular) out.push("What would switching my Regular plans to Direct save, and what does it cost?");
  else out.push("How much do I pay in fund fees each year?");
  if (d.holdings.us.length) out.push("How are my US stocks doing in rupees?");
  out.push("What are the three most useful things I could improve?");
  return out.slice(0, 6);
}

function Ask({ d }: { d: Full }) {
  const { user } = useAuth();
  const uid = user?.id ?? "anon";
  const [msgs, setMsgs] = useState<Msg[]>(() => load(uid));
  const [status, setStatus] = useState<AskStatus | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [announce, setAnnounce] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const stick = useRef(true);
  const busy = msgs.some((m) => m.state === "thinking" || m.state === "streaming");
  const suggestions = useMemo(() => suggestionsFor(d), [d]);

  useEffect(() => {
    let live = true;
    askStatus()
      .then((s) => live && setStatus(s))
      .catch((e) => live && setStatusErr(e instanceof Error ? e.message : "Couldn't check the assistant"));
    return () => {
      live = false;
    };
  }, []);

  // keep the chat in this browser only
  useEffect(() => {
    try {
      localStorage.setItem(storeKey(uid), JSON.stringify(msgs.slice(-KEEP)));
    } catch {}
  }, [msgs, uid]);

  // follow the answer as it streams, unless the reader has scrolled up
  useEffect(() => {
    const onScroll = () => {
      stick.current = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 160;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (stick.current) endRef.current?.scrollIntoView({ block: "end", behavior: busy ? "auto" : "smooth" });
  }, [msgs, busy]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const patch = (id: string, f: (m: Msg) => Msg) => setMsgs((list) => list.map((m) => (m.id === id ? f(m) : m)));

  async function send(raw: string) {
    const question = raw.trim().slice(0, 1000);
    if (!question || busy || !status?.enabled) return;
    const history: Turn[] = msgs
      .filter((m) => m.text.trim() && (m.role === "user" || m.state === "done"))
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.text }));
    const q: Msg = { id: newId(), role: "user", text: question };
    const a: Msg = { id: newId(), role: "assistant", text: "", state: "thinking", activity: "Reading your portfolio", tools: [] };
    setMsgs((list) => [...list, q, a]);
    setDraft("");
    setAnnounce("");
    stick.current = true;
    const ctl = new AbortController();
    abortRef.current = ctl;
    let roundStart = 0;
    let text = "";
    try {
      await askStream(
        question,
        history,
        (ev) => {
          switch (ev.type) {
            case "sources":
              patch(a.id, (m) => ({ ...m, sources: ev.items }));
              break;
            case "scope":
              patch(a.id, (m) => ({ ...m, scope: { label: ev.label, holdings: ev.holdings, carried: ev.carried }, activity: `Looking at ${ev.label}` }));
              break;
            case "wait":
              patch(a.id, (m) => ({ ...m, activity: `The free model is busy, waiting ${Math.ceil(ev.seconds)}s for it`, state: m.text ? m.state : "thinking" }));
              break;
            case "check":
              patch(a.id, (m) => ({ ...m, unverified: ev.unverified }));
              break;
            case "round":
              roundStart = text.length;
              break;
            case "delta":
              text += ev.text;
              patch(a.id, (m) => ({ ...m, text, state: "streaming", activity: undefined }));
              break;
            case "tool":
              patch(a.id, (m) => ({ ...m, activity: ev.label, tools: [...(m.tools ?? []), ev.name], state: m.text ? m.state : "thinking" }));
              break;
            case "reset":
              text = text.slice(0, roundStart);
              patch(a.id, (m) => ({ ...m, text }));
              break;
            case "done":
              patch(a.id, (m) => ({ ...m, state: "done", activity: undefined, model: ev.model }));
              setAnnounce("Answer ready");
              break;
            case "error":
              patch(a.id, (m) => ({ ...m, state: "error", activity: undefined, error: ev.message }));
              setAnnounce(ev.message);
              break;
            case "usage":
              setStatus((s) => (s ? { ...s, used: ev.used, limit: ev.limit } : s));
              break;
          }
        },
        ctl.signal,
      );
      patch(a.id, (m) => (m.state === "thinking" || m.state === "streaming" ? { ...m, state: m.text ? "done" : "error", error: m.text ? undefined : "No answer came back. Try again." } : m));
    } catch (e) {
      if ((e as Error).name === "AbortError") patch(a.id, (m) => ({ ...m, state: "stopped", activity: undefined }));
      else {
        const message = e instanceof ApiError ? e.message : "Something went wrong. Try again.";
        patch(a.id, (m) => ({ ...m, state: "error", activity: undefined, error: message }));
        setAnnounce(message);
      }
    } finally {
      if (abortRef.current === ctl) abortRef.current = null;
      inputRef.current?.focus({ preventScroll: true });
    }
  }

  function retry(id: string) {
    const i = msgs.findIndex((m) => m.id === id);
    const q = [...msgs.slice(0, i)].reverse().find((m) => m.role === "user");
    if (!q) return;
    setMsgs((list) => list.filter((m) => m.id !== id && m.id !== q.id));
    void send(q.text);
  }

  const left = status ? Math.max(0, status.limit - status.used) : null;
  const disabled = !status?.enabled;

  return (
    <div className="mx-auto max-w-3xl">
      <header className="rise flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Ask</p>
          <h1 className="mt-2 page-title">Ask about your portfolio</h1>
          <p className="mt-2 max-w-xl text-ink-2">Answers come from your own holdings, with exact figures worked out by Kosh. Ask what you own, how it&apos;s doing, or what could be better.</p>
        </div>
        {msgs.length > 0 && (
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => {
              setMsgs([]);
              inputRef.current?.focus();
            }}
          >
            New chat
          </button>
        )}
      </header>

      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {statusErr && (
        <p role="alert" className="mt-6 rounded-md border border-loss/40 bg-loss-soft px-4 py-3 text-sm text-loss">
          {statusErr}
        </p>
      )}

      {status && disabled && (
        <section className="rise mt-8 flex flex-col items-start rounded-lg border border-rule bg-card px-6 py-8" aria-labelledby="off-h">
          <Kalam className="h-auto w-24" />
          <h2 id="off-h" className="mt-4 section-title">
            The assistant isn&apos;t switched on yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-ink-2">It needs an AI model key on Kosh&apos;s server. Everything else in Kosh works as usual.</p>
        </section>
      )}

      {!disabled && msgs.length === 0 && (
        <section className="rise mt-8" aria-labelledby="try-h" style={{ ["--d" as string]: "0.05s" }}>
          <h2 id="try-h" className="text-sm font-medium text-ink-3">
            Try one of these
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {suggestions.map((s) => (
              <li key={s}>
                <button type="button" onClick={() => void send(s)} className="flex min-h-12 w-full items-center rounded-md border border-rule bg-card px-4 py-2.5 text-left text-sm text-ink transition-colors hover:border-rule-strong hover:bg-sunk/60">
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {msgs.length > 0 && (
        <ol className="mt-8 space-y-6" aria-label="Conversation">
          {msgs.map((m) =>
            m.role === "user" ? (
              <li key={m.id} className="flex justify-end">
                <p className="max-w-[85%] whitespace-pre-wrap rounded-lg rounded-br-sm bg-ink px-4 py-2.5 text-[0.95rem] text-white">{m.text}</p>
              </li>
            ) : (
              <li key={m.id} className="border-l-2 border-haldi/70 pl-4 sm:pl-5" aria-busy={m.state === "thinking" || m.state === "streaming"}>
                {m.scope && (
                  <p className="mb-2">
                    <span className="badge">
                      {m.scope.carried ? "Still looking at" : "Looking at"} {m.scope.label} · {m.scope.holdings} holding{m.scope.holdings === 1 ? "" : "s"}
                    </span>
                  </p>
                )}
                {m.activity && (
                  <p className="mb-2 flex items-center gap-2 text-sm text-ink-3">
                    <span className="pulse-dot size-2 rounded-full bg-haldi" aria-hidden />
                    {m.activity}…
                  </p>
                )}
                {m.text && <Markdown text={m.text} />}
                {m.state === "streaming" && <span className="ml-0.5 inline-block h-4 w-1.5 translate-y-0.5 animate-pulse bg-ink-3" aria-hidden />}
                {m.state === "error" && (
                  <div role="alert" className="mt-1 flex flex-wrap items-center gap-3 text-sm text-loss">
                    <span>{m.error}</span>
                    <button type="button" className="btn-quiet min-h-9 px-2 text-ink" onClick={() => retry(m.id)} disabled={busy}>
                      Try again
                    </button>
                  </div>
                )}
                {m.state === "stopped" && <p className="mt-1 text-xs text-ink-3">Stopped.</p>}
                {m.state === "done" && m.unverified?.length ? (
                  <p className="mt-3 rounded-md bg-haldi-soft px-3 py-2 text-xs text-haldi-ink">
                    Kosh couldn&apos;t trace {m.unverified.length === 1 ? "this figure" : "these figures"} to your data: <span className="num">{m.unverified.join(", ")}</span>. Treat {m.unverified.length === 1 ? "it" : "them"} with care.
                  </p>
                ) : null}
                {m.state === "done" && (m.sources?.length || m.tools?.length) ? <Provenance m={m} /> : null}
              </li>
            ),
          )}
        </ol>
      )}
      <div ref={endRef} />

      {!disabled && status && (
        <form
          className="sticky bottom-0 z-30 -mx-4 mt-8 border-t border-rule bg-paper/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md sm:mx-0 sm:rounded-t-lg sm:border-x sm:px-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
        >
          <label htmlFor="ask-input" className="sr-only">
            Your question
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="ask-input"
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
              rows={1}
              maxLength={1000}
              placeholder={left === 0 ? "That's all the questions for today" : "Ask about your holdings…"}
              disabled={left === 0}
              className="field max-h-40 min-h-11 flex-1 resize-none [field-sizing:content]"
            />
            {busy ? (
              <button type="button" className="btn-ghost min-h-11" onClick={() => abortRef.current?.abort()}>
                Stop
              </button>
            ) : (
              <button type="submit" className="btn-primary min-h-11" disabled={!draft.trim() || left === 0}>
                Ask
              </button>
            )}
          </div>
          <p className="mt-2 text-xs text-ink-3">
            {left != null && (
              <>
                <span className="num">{left}</span> of {status.limit} questions left today ·{" "}
              </>
            )}
            AI can get things wrong; check figures against your statements. Not investment advice.
          </p>
        </form>
      )}

      {!disabled && status && (
        <p className="mt-6 text-xs leading-relaxed text-ink-3">
          Answers use {status.model ?? "an AI model"}. To answer, Kosh sends your question and a summary of your holdings (names, amounts and gains, never your name, email or folio numbers)
          {status.provider === "groq" ? " to Groq, which doesn't keep request data by default" : " to the model's provider"}. Chats are saved only in this browser. Kosh isn&apos;t a SEBI-registered investment adviser.
        </p>
      )}
    </div>
  );
}

function Provenance({ m }: { m: Msg }) {
  const own = (m.sources ?? []).filter((s) => s.kind !== "note").slice(0, 4);
  const notes = (m.sources ?? []).filter((s) => s.kind === "note").slice(0, 2);
  const looked = m.tools?.length ?? 0;
  if (!own.length && !notes.length && !looked) return null;
  return (
    <p className="mt-3 text-xs text-ink-3">
      {[own.length ? `From your data: ${own.map((s) => s.title).join(", ")}` : null, notes.length ? `Notes: ${notes.map((s) => s.title).join(", ")}` : null, looked ? `${looked} calculation${looked > 1 ? "s" : ""}` : null]
        .filter(Boolean)
        .join(" · ")}
      {m.model ? ` · ${m.model}` : ""}
    </p>
  );
}

function AskSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-3">
        <div className="skeleton h-3 w-16" />
        <div className="skeleton h-8 w-72" />
        <div className="skeleton h-4 w-full max-w-md" />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-12" />
        ))}
      </div>
    </div>
  );
}
