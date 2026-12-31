import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/Logo";
import { LedgerStory } from "@/components/landing/LedgerStory";
import { BahiCover, Coins, Gullak, Kalam } from "@/components/ui/Illustrations";
import { SITE_DESCRIPTION, SITE_URL } from "@/lib/site";

const faqs = [
  {
    q: "What is Kosh?",
    a: "Kosh (कोश, “treasury”) is a free portfolio tracker for Indian investors. Upload the holdings statement from each app you invest with (Zerodha, Groww, Dhan, Upstox, INDmoney and others) and Kosh shows all your mutual funds, Indian stocks and US stocks in one place, valued at today's prices.",
  },
  {
    q: "Is it really free?",
    a: "Yes. Kosh uses free public data (AMFI, NSE and daily US closing prices) and the statements your apps already give you, so there's nothing to pay for.",
  },
  {
    q: "Do you need my broker or bank login?",
    a: "No. Kosh never connects to your broker, bank or mutual fund accounts. It only reads the statement you upload, so it can't buy, sell or move anything.",
  },
  {
    q: "Which statements does it read?",
    a: "The holdings statement your broker or fund app lets you download, as Excel, CSV or PDF: one per demat account, one from your mutual fund app, and one from your US stocks account. Upload them all and Kosh counts each holding once. Crypto wallets (MetaMask, Bitcoin, Solana) can be added by their public address, watch-only.",
  },
  {
    q: "Will Kosh tell me what to buy?",
    a: "No. Kosh shows facts about what you already own: values, returns, costs and how concentrated you are. It isn't a registered adviser and doesn't give investment advice.",
  },
  {
    q: "How up to date is it?",
    a: "Prices update daily. Your holdings are as of your latest statement, so upload a fresh one after you buy or sell.",
  },
];

const MORE = [
  {
    title: "Tax harvesting, worked out for you",
    text: "Kosh walks your fund purchases oldest-first, the way redemptions really work, and shows how much long-term gain you can book this year inside the ₹1.25 lakh that's tax-free, which units turn long-term soon, and what you've already booked.",
    icon: "M4 19h16M7 15l3-3 3 2 5-6M17 8h2v2",
    glow: "linear-gradient(135deg,#4f46e5,#a21caf)",
  },
  {
    title: "Goals with a real monthly number",
    text: "A home, a child's education, retirement: set the cost in today's rupees and Kosh adds inflation and tells you the SIP that gets you there.",
    icon: "M12 3v4M12 17v4M3 12h4M17 12h4M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
    glow: "linear-gradient(135deg,#0ea5e9,#6366f1)",
  },
  {
    title: "Spend, SIPs and insurance",
    text: "Track spending with budgets, every kind of SIP and premium, with what's due next on your overview.",
    icon: "M3 7h18M3 12h18M3 17h10",
    glow: "linear-gradient(135deg,#10b981,#0ea5e9)",
  },
  {
    title: "Ask in plain words",
    text: "“Which fund costs me the most?” Answers come from your own numbers, and every figure is checked.",
    icon: "M4 5h16v11H8l-4 4z",
    glow: "linear-gradient(135deg,#f59e0b,#ec4899)",
  },
  {
    title: "Family, together",
    text: "Link accounts by email and see the household's money on one dashboard. Either side can unlink.",
    icon: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5",
    glow: "linear-gradient(135deg,#ec4899,#8b5cf6)",
  },
];

function StructuredData() {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Kosh", alternateName: ["Kosh portfolio tracker", "Kosh Money"], url: `${SITE_URL}/`, inLanguage: "en-IN", publisher: { "@id": `${SITE_URL}/#org` } },
      { "@type": "Organization", "@id": `${SITE_URL}/#org`, name: "Kosh", url: `${SITE_URL}/`, logo: `${SITE_URL}/icon-512.png` },
      {
        "@type": "WebApplication",
        name: "Kosh",
        url: `${SITE_URL}/`,
        applicationCategory: "FinanceApplication",
        operatingSystem: "Web",
        description: SITE_DESCRIPTION,
        offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
        publisher: { "@id": `${SITE_URL}/#org` },
      },
      { "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/* ───────────── hero copy (sits above the ledger in the scroll story) ───────────── */

function Intro() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-7 text-center sm:px-6 sm:pt-12">
      <p className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-2 shadow-[0_6px_20px_-10px_rgb(79_70_229/0.5)]">
        <span className="bg-aurora size-2 rounded-full" aria-hidden />
        Free for every Indian investor · no broker login
      </p>
      <h1 id="hero-title" className="mt-4 font-display text-[2.3rem] font-bold leading-[1.05] tracking-[-0.04em] text-ink xs:text-[2.6rem] sm:text-6xl lg:text-[4.2rem]">
        Your whole portfolio, in <span className="text-aurora sheen bg-[linear-gradient(100deg,#4338ca,#7c3aed,#a21caf,#7c3aed,#4338ca)] pb-1">one ledger</span>.
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-[0.95rem] text-ink-2 sm:text-lg">
        Upload the holdings statement from each app you use, whether that&apos;s a demat, a mutual fund app or a US stocks account. Kosh lists every fund, ETF and stock you own at today&apos;s prices. Nothing to link, no broker login.
      </p>
      <div className="mt-5 flex justify-center gap-3 sm:mt-7">
        <Link href="/signup" className="btn-thread min-h-12 rounded-full px-6 text-[0.95rem]">
          Start free
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </Link>
        <a href="#how" className="btn-ghost min-h-12 rounded-full px-6 text-[0.95rem]">
          How it works
        </a>
      </div>
    </div>
  );
}

/* ───────────── what the ledger shows: five entries, each with its own small specimen ───────────── */

function Specimen({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="panel p-4 sm:p-5" role="img" aria-label={label}>
      {children}
    </div>
  );
}

const TREND = [7.62, 7.9, 7.71, 8.12, 8.4, 8.31, 8.77, 9.05, 8.86, 9.38, 9.71, 10.07];

const shows: { key: string; title: string; text: string; specimen: ReactNode }[] = [
  {
    key: "Overview",
    title: "What it's all worth, and how it moved",
    text: "Your net worth across every account, today's change, and your gain on what you paid. Fund NAVs from AMFI, share prices from NSE and US stock prices in rupees, every day.",
    specimen: (
      <Specimen label="Sample: net worth ₹10,06,793, up ₹3,214 today, rising over 12 months">
        <p className="eyebrow">Net worth</p>
        <p className="num mt-1 font-display text-[1.75rem] font-bold leading-tight">₹10,06,793</p>
        <p className="num text-sm font-semibold text-gain">▲ +₹3,214 today</p>
        <svg viewBox="0 0 240 64" className="mt-3 h-16 w-full" preserveAspectRatio="none" aria-hidden>
          <path
            d={`${TREND.map((v, i) => `${i ? "L" : "M"}${(i * 240) / 11},${(58 - ((v - 7.4) / 2.9) * 52).toFixed(1)}`).join(" ")} L240,64 L0,64 Z`}
            fill="var(--color-haldi-soft)"
          />
          <path d={TREND.map((v, i) => `${i ? "L" : "M"}${(i * 240) / 11},${(58 - ((v - 7.4) / 2.9) * 52).toFixed(1)}`).join(" ")} fill="none" stroke="var(--color-ink)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
        <p className="mt-1 flex justify-between text-[11px] text-ink-3">
          <span>Dec 2025</span>
          <span>Today</span>
        </p>
      </Specimen>
    ),
  },
  {
    key: "Holdings",
    title: "Every holding, counted once",
    text: "Funds from your mutual fund app, shares and ETFs from every demat, and your US stocks, merged across accounts into one list. Sort it, search it, see each holding's plan, units and cost.",
    specimen: (
      <Specimen label="Sample: three accounts merged into one holdings list">
        <div className="flex flex-wrap gap-1.5">
          {["Zerodha demat", "Groww funds", "US stocks"].map((a) => (
            <span key={a} className="badge">
              {a}
            </span>
          ))}
        </div>
        <p className="my-2 flex items-center gap-2 text-xs text-ink-3">
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M8 3v10M4 9l4 4 4-4" />
          </svg>
          one list
        </p>
        <ul className="divide-y divide-rule border-y border-rule text-sm">
          {[
            ["Parag Parikh Flexi Cap", "Direct", "border-gain text-gain", "₹4,61,509", "2 folios"],
            ["HDFC Mid Cap", "Regular", "border-haldi-ink text-haldi-ink", "₹2,36,784", "1 folio"],
            ["Nippon India Gold BeES", "ETF", "border-ink-3 text-ink-2", "₹1,14,960", "2 demats"],
          ].map(([n, s, c, v, f]) => (
            <li key={n} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{n}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-3">
                  <span className={`stamp ${c}`}>{s}</span>
                  {f}
                </span>
              </span>
              <span className="num shrink-0 font-semibold">{v}</span>
            </li>
          ))}
        </ul>
      </Specimen>
    ),
  },
  {
    key: "Exposure",
    title: "What you really own",
    text: "How your money splits across large, mid and small companies, India and abroad, and which sectors your shares sit in. Your own shares are classified exactly; your funds are placed by the rules for their category.",
    specimen: (
      <Specimen label="Sample: 48% large cap, 33% mid cap, 19% small cap; 94% India, 6% abroad">
        <p className="eyebrow">Company size</p>
        <div className="mt-2 flex h-3 overflow-hidden rounded-[3px] border border-ink">
          <span className="w-[48%] bg-a-equity" style={{ borderRight: "1.5px solid var(--color-card)" }} />
          <span className="w-[33%] bg-a-equity/70" style={{ borderRight: "1.5px solid var(--color-card)" }} />
          <span className="w-[19%] bg-a-equity/40" />
        </div>
        <ul className="mt-2.5 space-y-1 text-[13px]">
          {[
            ["Large cap", "48%"],
            ["Mid cap", "33%"],
            ["Small cap", "19%"],
          ].map(([k, v]) => (
            <li key={k} className="flex items-center justify-between gap-2">
              <span>{k}</span>
              <span className="num font-semibold">{v}</span>
            </li>
          ))}
          <li className="flex items-center justify-between gap-2 border-t border-rule pt-1.5">
            <span>India · abroad</span>
            <span className="num font-semibold">94% · 6%</span>
          </li>
        </ul>
      </Specimen>
    ),
  },
  {
    key: "Fees",
    title: "What your funds cost a year",
    text: "Expense ratios turned into rupees: what each fund takes from you every year. If you hold Regular plans, see roughly how much less you would pay in the Direct plan of the same fund.",
    specimen: (
      <Specimen label="Sample: funds cost ₹8,140 a year; Direct plans would cost about ₹3,676 a year less">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Fund costs</p>
            <p className="num mt-1 font-display text-[1.75rem] font-bold leading-tight">
              ₹8,140 <span className="font-sans text-sm font-medium text-ink-3">a year</span>
            </p>
          </div>
          <Coins className="w-14 shrink-0" />
        </div>
        <div className="mt-3 border-t border-rule pt-3 text-sm">
          <p className="flex items-center gap-2">
            <span className="stamp border-haldi-ink text-haldi-ink">Regular</span>
            <svg viewBox="0 0 16 16" className="size-3.5 text-ink-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
            <span className="stamp border-gain text-gain">Direct</span>
          </p>
          <p className="mt-1.5 text-ink-2">
            about <b className="num text-gain">₹3,676 a year</b> less
          </p>
        </div>
      </Specimen>
    ),
  },
  {
    key: "Insights",
    title: "Plain notes, not tips",
    text: "Short facts worth knowing about your own money: how concentrated you are, which funds overlap, what Regular plans cost. Kosh never tells you what to buy or sell.",
    specimen: (
      <Specimen label="Sample notes: top 3 funds are 64% of your mutual funds; three of your funds are flexi cap funds">
        <ul className="space-y-2.5 text-sm">
          <li className="flex gap-2.5">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ink" />
            <span>
              Your top 3 funds are <b className="num">64%</b> of your mutual funds.
            </span>
          </li>
          <li className="flex gap-2.5 border-t border-rule pt-2.5">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ink" />
            <span>
              <b className="num">3</b> of your funds are flexi cap funds, which tend to own the same big companies.
            </span>
          </li>
        </ul>
      </Specimen>
    ),
  },
];

const steps = [
  { title: "Download your holdings", text: "Every broker and fund app has a holdings report under Reports. Download it as Excel, CSV or PDF: one for each demat, your fund app and your US stocks account." },
  { title: "Upload them together", text: "Drop all the files at once. Kosh reads them in memory and never stores the files. Upload a newer one later and it replaces the old copy." },
  { title: "See everything", text: "Every fund, ETF and stock, Indian and US, at today's prices, with gains, costs and what you really own, counted once." },
];

const privacy = [
  ["Your files and any password", "never stored"],
  ["PAN, phone number, address", "not kept"],
  ["Bank or broker login", "never asked for"],
  ["Buying, selling, moving money", "impossible"],
  ["Deleting everything", "one click"],
];

export default function Landing() {
  return (
    <main className="overflow-x-clip">
      <StructuredData />

      <LedgerStory intro={<Intro />} />

      {/* reads-from strip: a quiet proof line right after the story */}
      <div className="border-y border-white/60 bg-white/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 py-5 text-center sm:flex-row sm:justify-center sm:gap-5 sm:px-6">
          <p className="eyebrow">Reads statements from</p>
          <ul className="flex flex-wrap justify-center gap-2">
            {["Zerodha", "Groww", "Dhan", "Upstox", "INDmoney", "Excel · CSV · PDF"].map((x) => (
              <li key={x} className="stamp border-ink-3 px-2 py-0.5 text-xs text-ink-2">
                {x}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section aria-labelledby="shows-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="grid gap-10 lg:grid-cols-[20rem_1fr] lg:gap-16">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow">What your ledger shows</p>
            <h2 id="shows-title" className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              The numbers your apps don&apos;t add up for you
            </h2>
            <p className="mt-4 text-ink-2">Five sections, one statement. Everything is worked out from what you actually hold, never from a model portfolio.</p>
            <Kalam className="mt-8 hidden w-40 lg:block" />
          </div>
          <ol className="border-t border-rule-strong">
            {shows.map((s, i) => (
              <li key={s.key} className="grid gap-5 border-b border-rule py-8 sm:grid-cols-[minmax(0,1fr)_18rem] sm:gap-8 md:py-10">
                <div>
                  <p className="flex items-baseline gap-3">
                    <span className="num font-display text-sm font-bold text-maroon">{String(i + 1).padStart(2, "0")}</span>
                    <span className="eyebrow">{s.key}</span>
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold leading-snug sm:text-2xl">{s.title}</h3>
                  <p className="mt-2 text-ink-2">{s.text}</p>
                </div>
                {s.specimen}
              </li>
            ))}
          </ol>
        </div>
        <p className="mt-6 text-sm text-ink-3">Figures above are a sample portfolio, not real data.</p>
      </section>

      <section aria-labelledby="more-title" className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 md:pb-24">
        <p className="eyebrow">Beyond the ledger</p>
        <h2 id="more-title" className="mt-2 max-w-2xl font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Everything else your money needs, <span className="text-aurora">free</span>
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MORE.map((m, i) => (
            <li key={m.title} className={`card lift relative overflow-hidden p-5 sm:p-6 ${i === 0 ? "lg:col-span-2" : ""}`}>
              <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-36 rounded-full opacity-25 blur-2xl" style={{ background: m.glow }} />
              <span aria-hidden className="grid size-10 place-items-center rounded-xl text-white shadow-[0_8px_18px_-8px_rgb(79_70_229/0.7)]" style={{ background: m.glow }}>
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d={m.icon} />
                </svg>
              </span>
              <h3 className="mt-4 font-display text-lg font-semibold tracking-tight">{m.title}</h3>
              <p className="mt-1.5 text-sm text-ink-2">{m.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="how" aria-labelledby="how-title" className="border-y border-white/60 bg-white/45 py-16 md:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="eyebrow">How it works</p>
          <h2 id="how-title" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Three steps, about two minutes
          </h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
            {steps.map((s, i) => (
              <li key={s.title} className="relative grid grid-cols-[2.5rem_1fr] gap-4 md:block">
                {i < steps.length - 1 && (
                  <span aria-hidden className="absolute -bottom-8 left-[18.5px] top-10 w-[3px] bg-aurora md:-right-10 md:bottom-auto md:left-10 md:top-[18.5px] md:h-[3px] md:w-auto" />
                )}
                <span className="num bg-aurora relative grid size-10 place-items-center rounded-full font-display text-base font-bold text-white shadow-[0_8px_20px_-8px_rgb(124_58_237/0.7)] ring-4 ring-white">{i + 1}</span>
                <div className="md:mt-5">
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-ink-2">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <Link href="/signup" className="btn-primary min-h-11 px-5">
              Start free
            </Link>
            <span className="text-sm text-ink-3">No card, no phone number.</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="privacy-title" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_minmax(0,28rem)] md:gap-16">
          <div>
            <p className="eyebrow">Private by design</p>
            <h2 id="privacy-title" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Your statement is read, not kept
            </h2>
            <p className="mt-4 max-w-lg text-ink-2">
              Kosh opens each statement in memory, writes down the list of holdings and throws the file away. It can&apos;t trade, can&apos;t withdraw and never sees your bank. Passwords are stored only as a one-way hash.
            </p>
            <Gullak className="mt-8 hidden w-24 md:block" />
          </div>
          <div className="ledger rounded-lg border border-rule-strong pb-2 pl-12 pr-5 pt-8">
            <p className="flex h-8 items-center font-display text-[15px] font-bold">What Kosh keeps</p>
            <ul>
              {privacy.map(([what, how]) => (
                <li key={what} className="flex min-h-8 items-center justify-between gap-3 text-sm">
                  <span>{what}</span>
                  <span className="flex shrink-0 items-center gap-1.5 font-semibold text-gain">
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M3 8.5l3.2 3L13 4.5" />
                    </svg>
                    {how}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-title" className="border-t border-white/60 bg-white/45 py-16 md:py-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 id="faq-title" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Questions about Kosh
          </h2>
          <div className="mt-8 border-t border-rule-strong">
            {faqs.map((f) => (
              <details key={f.q} className="group border-b border-rule">
                <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-rule-strong text-ink-2 transition-transform duration-200 group-open:rotate-45" aria-hidden>
                    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M8 3v10M3 8h10" />
                    </svg>
                  </span>
                </summary>
                <p className="pb-5 pr-10 text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="cta-title" className="border-t border-rule">
        <div className="mx-auto flex max-w-3xl flex-col items-center px-4 py-16 text-center sm:px-6 md:py-24">
          <BahiCover className="w-28 -rotate-3 sm:w-32" />
          <h2 id="cta-title" className="mt-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Open your own ledger
          </h2>
          <p className="mt-3 max-w-md text-ink-2">Free, with the statement you already have. Most people see everything in about two minutes.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn-thread min-h-11 px-6 text-[0.95rem]">
              Start free
            </Link>
            <Link href="/login" className="btn-quiet min-h-11 px-4 text-[0.95rem]">
              I have an account
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-rule py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 text-sm text-ink-3 sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div className="flex flex-col gap-2">
            <Logo className="text-base text-ink" />
            <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-1">
              <Link href="/signup" className="inline-flex min-h-10 items-center hover:text-ink">
                Sign up
              </Link>
              <Link href="/login" className="inline-flex min-h-10 items-center hover:text-ink">
                Log in
              </Link>
              <a href="#how" className="inline-flex min-h-10 items-center hover:text-ink">
                How it works
              </a>
              <a href="#faq" className="inline-flex min-h-10 items-center hover:text-ink">
                FAQ
              </a>
            </nav>
          </div>
          <p className="max-w-xl">Kosh shows information about your own investments. It is not a SEBI-registered investment adviser and nothing here is investment advice. Prices: AMFI and NSE, end of day.</p>
        </div>
      </footer>
    </main>
  );
}
