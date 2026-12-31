"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/* The landing page's hero object: the bahi-khata. As the visitor scrolls through a tall section, a sticky
   stage unties the thread, swings the cloth cover open around its spine and writes a sample ledger line by
   line. Everything is driven by a few CSS variables set from one scroll handler (no re-renders):
     --u  thread untied 0→1    --o  cover open 0→1    --w  entries written 0→1    --sx  1 when there is room for a spread
   Reduced motion: no scroll story, the open ledger is shown fully written. */

const ROWS = [
  { name: "Parag Parikh Flexi Cap", stamp: "Direct", detail: "Mutual fund", amount: "₹4,61,509", note: "+17.1% a yr", tone: "gain" },
  { name: "HDFC Bank", stamp: "NSE", detail: "Stock · 30 shares", amount: "₹59,820", note: "+₹612 today", tone: "gain" },
  { name: "Nippon India ETF Gold BeES", stamp: "ETF", detail: "1,200 units", amount: "₹1,14,960", note: "+21.4% a yr", tone: "gain" },
  { name: "HDFC Mid Cap", stamp: "Regular", detail: "Mutual fund", amount: "₹2,36,784", note: "₹2,130 a yr extra", tone: "plain" },
  { name: "SBI Large Cap", stamp: "Regular", detail: "Mutual fund", amount: "₹1,33,720", note: "−₹418 today", tone: "loss" },
] as const;
const TOTAL = "₹10,06,793";
const TODAY = "+₹3,214 today";
const SPLIT = [
  { label: "Equity funds", share: 0.826, color: "var(--color-a-equity)" },
  { label: "Gold", share: 0.114, color: "var(--color-a-gold)" },
  { label: "Stocks", share: 0.06, color: "var(--color-a-stocks)" },
];
const TREND = [7.62, 7.9, 7.71, 8.12, 8.4, 8.31, 8.77, 9.05, 8.86, 9.38, 9.71, 10.07];

const STAMP: Record<string, string> = {
  Direct: "border-gain text-gain",
  Regular: "border-haldi-ink text-haldi-ink",
  ETF: "border-ink-3 text-ink-2",
  NSE: "border-ink-3 text-ink-2",
};

const PW = 400; // one page, px (narrower on phones)
const PH = 516; // 16 ruled lines of 2rem + borders
const LINES = ROWS.length + 2; // entries written one after another: 5 holdings, the total, today's change

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** A line of the ledger writes itself left to right once --w reaches its turn. */
const written = (i: number): CSSProperties => ({
  clipPath: `inset(0 calc((1 - clamp(0, var(--w, 0) * ${LINES} - ${i}, 1)) * 100%) 0 0)`,
});

export function LedgerStory({ intro }: { intro: ReactNode }) {
  const sec = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cue = useRef<HTMLParagraphElement>(null);
  const cap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const S = sec.current;
    const I = inner.current;
    const T = text.current;
    const G = stage.current;
    const Q = cue.current;
    const C = cap.current;
    if (!S || !I || !T || !G || !Q || !C) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let g = { top: 0, travel: 1, y0: 0, yF: 0, s0: 0.6, sF: 1 };
    let raf = 0;

    const update = () => {
      raf = 0;
      const still = mq.matches;
      const r = S.getBoundingClientRect();
      const p = still ? 1 : clamp01((g.top - r.top) / g.travel);
      const fade = still ? 0 : clamp01((p - 0.03) / 0.16);
      const m = still ? 1 : ease(clamp01((p - 0.02) / 0.3));
      const u = still ? 1 : clamp01((p - 0.05) / 0.15);
      const o = still ? 1 : ease(clamp01((p - 0.17) / 0.28));
      const w = still ? 1 : clamp01((p - 0.47) / 0.36);
      const c = still ? 1 : clamp01((p - 0.82) / 0.08);
      T.style.opacity = String(1 - fade);
      T.style.transform = fade ? `translateY(${(-fade * 48).toFixed(1)}px)` : "";
      T.inert = fade > 0.5;
      const y = still ? g.y0 : lerp(g.y0, g.yF, m);
      const s = still ? g.sF : lerp(g.s0, g.sF, m);
      G.style.transform = `translate3d(-50%, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
      G.style.setProperty("--u", u.toFixed(3));
      G.style.setProperty("--o", o.toFixed(3));
      G.style.setProperty("--w", w.toFixed(3));
      G.style.opacity = "1";
      Q.style.opacity = still ? "0" : String(1 - clamp01(p / 0.05));
      C.style.opacity = String(c);
      C.inert = c < 0.5;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const measure = () => {
      const still = mq.matches;
      C.style.bottom = "auto";
      const top = parseFloat(getComputedStyle(I).top) || 0;
      const W = I.clientWidth;
      const H = window.innerHeight - top;
      const pw = Math.min(PW, W - 32);
      const spread = W >= 2 * PW + 96 ? 1 : 0;
      const th = T.offsetHeight;
      const capH = C.offsetHeight + 24;
      const fit = (H - capH - 24) / PH;
      const sF = Math.max(0.55, Math.min(1.15, fit, (W - 32) / (pw * (1 + spread))));
      const s0 = Math.max(0.4, Math.min(0.64, sF, (H - th - 64) / PH)); // closed: leaves room for the scroll cue
      G.style.width = `${pw}px`;
      G.style.setProperty("--sx", String(spread));
      if (still) {
        I.style.height = `${th + 20 + PH * sF + capH + 16}px`;
        C.style.top = `${th + 20 + PH * sF + 20}px`;
        g = { top, travel: 1, y0: th + 20, yF: th + 20, s0: sF, sF };
      } else {
        I.style.height = "";
        const yF = Math.max(12, (H - capH - PH * sF) / 2 + 4);
        C.style.top = `${yF + PH * sF + 20}px`; // the caption sits just under the open ledger
        g = { top, travel: Math.max(1, S.offsetHeight - I.offsetHeight), y0: th + 12, yF, s0, sF };
      }
      update();
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(T);
    ro.observe(I);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    mq.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
      mq.removeEventListener("change", measure);
    };
  }, []);

  return (
    <section ref={sec} aria-labelledby="hero-title" className="relative h-[230svh] motion-reduce:h-auto">
      <div ref={inner} className="sticky top-14 h-[calc(100svh-3.5rem)] overflow-hidden sm:top-16 sm:h-[calc(100svh-4rem)] motion-reduce:relative motion-reduce:top-0 sm:motion-reduce:top-0">
        <div ref={text} className="relative z-10 will-change-transform">
          {intro}
        </div>

        <div
          ref={stage}
          role="img"
          aria-label={`A sample Kosh ledger, not real data: Parag Parikh Flexi Cap ${ROWS[0].amount}, HDFC Bank ${ROWS[1].amount}, Nippon India ETF Gold BeES ${ROWS[2].amount}, HDFC Mid Cap ${ROWS[3].amount}, SBI Large Cap ${ROWS[4].amount}. Total ${TOTAL}, ${TODAY}.`}
          className="absolute left-1/2 top-0 opacity-0 transition-opacity duration-500"
          style={{ width: PW, height: PH, transformOrigin: "50% 0", perspective: "2400px", transform: "translate3d(-50%, 0, 0) scale(0.6)" }}
        >
          <div className="relative h-full w-full" style={{ transformStyle: "preserve-3d", transform: "translateX(calc(var(--o, 0) * var(--sx, 0) * 50%))" }}>
            <LedgerPage />
            <Cover />
          </div>
        </div>

        <p ref={cue} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center motion-reduce:hidden">
          <span className="inline-flex items-center gap-1.5 glass rounded-full px-3 py-1.5 text-xs font-medium text-ink-2">
            Scroll to open the ledger
            <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M8 3v10M4 9l4 4 4-4" />
            </svg>
          </span>
        </p>

        <div ref={cap} className="absolute inset-x-0 bottom-3 z-10 px-4 opacity-0">
          <p className="mx-auto flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-2 text-center text-sm text-ink-2">
            <span>A sample ledger. Yours writes itself from your own holdings statements in about two minutes.</span>
            <Link href="/signup" className="btn-thread min-h-10 rounded-full">
              Start free
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/* ───────────── the right-hand page: holdings written line by line ───────────── */

function LedgerPage() {
  return (
    <div
      className="ledger absolute inset-0 overflow-hidden rounded-[4px_8px_8px_4px] border-2 border-ink pt-8 pl-12 pr-4 text-ink"
      style={{ boxShadow: "3px 3px 0 -1px var(--color-card), 3px 3px 0 0 var(--color-ink), 6px 6px 0 -1px var(--color-card), 6px 6px 0 0 var(--color-ink)" }}
    >
      <div className="flex h-8 items-center justify-between gap-3">
        <span className="font-display text-[15px] font-bold">Holdings</span>
        <span className="stamp -rotate-2 border-margin text-maroon">Sample</span>
      </div>
      <div className="flex h-8 items-center justify-between gap-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
        <span>Holding</span>
        <span>Value today</span>
      </div>
      <ol>
        {ROWS.map((r, i) => (
          <li key={r.name} className="relative" style={written(i)}>
            <span className="num absolute -left-12 top-0 flex h-8 w-7 items-center justify-center text-[11px] text-ink-3">{i + 1}</span>
            <div className="flex h-8 items-center justify-between gap-3">
              <span className="truncate text-[13.5px] font-semibold">{r.name}</span>
              <span className="num shrink-0 text-[13.5px] font-semibold">{r.amount}</span>
            </div>
            <div className="flex h-8 items-center justify-between gap-2 text-xs">
              <span className="flex min-w-0 items-center gap-1.5 text-ink-3">
                <span className={`stamp shrink-0 px-1 text-[10px] ${STAMP[r.stamp]}`}>{r.stamp}</span>
                <span className="truncate">{r.detail}</span>
              </span>
              <span className={`num shrink-0 ${r.tone === "gain" ? "text-gain" : r.tone === "loss" ? "text-loss" : "text-ink-3"}`}>{r.note}</span>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex h-16 items-center justify-between gap-3" style={written(ROWS.length)}>
        <span className="text-sm font-semibold">Total</span>
        <span className="num total-rule font-display text-[1.4rem] font-bold leading-[2]">{TOTAL}</span>
      </div>
      <div className="flex h-8 items-center justify-end" style={written(ROWS.length + 1)}>
        <span className="num text-sm font-semibold text-gain">
          ▲ {TODAY} <span className="font-medium text-ink-3">· +0.32%</span>
        </span>
      </div>
    </div>
  );
}

/* ───────────── the cloth cover: front (thread, label) and inside (net worth) ───────────── */

const face: CSSProperties = { backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" };

function Cover() {
  return (
    <div
      className="absolute -bottom-2 -left-1.5 -top-2 right-3"
      style={{
        transformOrigin: "0 50%",
        transformStyle: "preserve-3d",
        transform: "rotateY(calc(var(--o, 0) * -180deg))",
        // with no room for a spread the cover swings away and fades, leaving the page centred
        opacity: "calc(1 - (1 - var(--sx, 0)) * clamp(0, (var(--o, 0) - 0.45) * 2.4, 1))",
      }}
    >
      {/* front */}
      <div className="absolute inset-0 overflow-hidden rounded-[10px] border-[3px] border-ink bg-[linear-gradient(150deg,#4338ca_0%,#6d28d9_55%,#86198f_100%)]" style={face}>
        <span className="absolute inset-y-0 left-[12%] w-[7px] bg-maroon-deep" />
        {[9, 23, 37, 51, 65, 79, 93].map((t) => (
          <span key={t} className="absolute left-[calc(12%-6px)] h-[3px] w-[19px] rounded-full bg-haldi" style={{ top: `${t}%` }} />
        ))}
        <div className="absolute left-[29%] right-[9%] top-[25%] h-[21%] rounded-md border-[3px] border-ink bg-card p-1.5">
          <div className="grid h-full place-items-center rounded-[3px] border-[1.5px] border-margin">
            <span className="font-display text-[3.4rem] font-extrabold leading-none text-maroon" lang="hi">
              कोष
            </span>
          </div>
        </div>
        {/* the thread, wound round twice: pulled away to the right as it unties */}
        {[64.5, 68.5].map((t) => (
          <span
            key={t}
            className="absolute -inset-x-1 h-[9px] rounded-full border-2 border-ink bg-haldi"
            style={{ top: `${t}%`, transformOrigin: "100% 50%", transform: "scaleX(calc(1 - clamp(0, (var(--u, 0) - 0.3) / 0.7, 1)))" }}
          />
        ))}
        <svg
          viewBox="0 0 80 70"
          className="absolute left-[56%] top-[61%] w-[26%]"
          style={{
            transform: "translate(-50%, calc(var(--u, 0) * 90px)) rotate(calc(var(--u, 0) * 70deg))",
            opacity: "calc(1 - var(--u, 0) * 2.2)",
          }}
        >
          <path d="M40 22 c-14 -18 -34 -14 -30 0 c4 12 22 6 30 0 c8 6 26 12 30 0 c4 -14 -16 -18 -30 0 Z" fill="var(--color-haldi)" stroke="var(--color-ink)" strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M34 27 l-10 34 M46 27 l12 32" stroke="var(--color-ink)" strokeWidth={6} strokeLinecap="round" />
          <path d="M34 27 l-10 34 M46 27 l12 32" stroke="var(--color-haldi)" strokeWidth={3} strokeLinecap="round" />
        </svg>
      </div>

      {/* inside of the cover: the left-hand page of the spread */}
      <div className="absolute inset-0 rounded-[10px] border-[3px] border-ink bg-maroon p-2" style={{ ...face, transform: "rotateY(180deg)" }}>
        <div className="ledger h-full overflow-hidden rounded-[4px] pl-12 pr-4 pt-8 text-ink">
          <div className="flex h-8 items-center justify-between gap-3">
            <span className="font-display text-[15px] font-bold">Net worth</span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">Sample</span>
          </div>
          <p className="num flex h-16 items-center font-display text-[2.4rem] font-bold leading-none">{TOTAL}</p>
          <p className="num flex h-8 items-center text-sm font-semibold text-gain">▲ {TODAY}</p>
          <p className="flex h-8 items-center text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">12 months</p>
          <svg viewBox="0 0 220 88" className="h-24 w-full" preserveAspectRatio="none">
            <path
              d={TREND.map((v, i) => `${i ? "L" : "M"}${(i * 220) / (TREND.length - 1)},${(80 - ((v - 7.4) / 2.9) * 72).toFixed(1)}`).join(" ")}
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <p className="flex h-8 items-center text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">Where it is</p>
          <div className="flex h-8 items-center">
            <div className="flex h-3 w-full overflow-hidden rounded-[3px] border border-ink">
              {SPLIT.map((s, i) => (
                <span key={s.label} style={{ width: `${s.share * 100}%`, background: s.color, borderRight: i < SPLIT.length - 1 ? "1.5px solid var(--color-card)" : undefined }} />
              ))}
            </div>
          </div>
          {SPLIT.map((s) => (
            <p key={s.label} className="flex h-8 items-center justify-between gap-3 text-[13px]">
              <span className="flex items-center gap-2">
                <span className="size-2.5 rounded-[2px] border border-ink" style={{ background: s.color }} />
                {s.label}
              </span>
              <span className="num font-semibold">{(s.share * 100).toFixed(0)}%</span>
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
