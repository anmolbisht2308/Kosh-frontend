/* Hand-drawn ledger objects in one style: ink outline, flat fills, no gradients. Decorative (aria-hidden).
   The bahi-khata (maroon cloth ledger tied with a haldi thread) is Kosh's own object; the gullak, coins
   and kalam appear as quiet spot illustrations in empty states and the landing page. */
import type { SVGProps } from "react";

export const LEDGER = {
  ink: "#1a1712",
  paper: "#fffdf8",
  page: "#f8f4ea",
  rule: "#e7ddc7",
  margin: "#c8473c",
  maroon: "#7b1f1a",
  maroonDeep: "#5c1511",
  haldi: "#e3a21a",
  clay: "#c2693d",
  clayDeep: "#9a4c26",
  brass: "#d9a441",
} as const;

type P = SVGProps<SVGSVGElement>;
const line = { stroke: LEDGER.ink, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

/** The closed bahi-khata: cloth cover, stitched spine, thread wound round and tied. 240×300. */
export function BahiCover({ label = "कोष", ...props }: P & { label?: string }) {
  return (
    <svg viewBox="0 0 240 300" aria-hidden {...props}>
      {/* page block peeking out */}
      <rect x="30" y="18" width="196" height="270" rx="6" fill={LEDGER.paper} {...line} />
      <path d="M216 26 V280" stroke={LEDGER.rule} strokeWidth={2} />
      <path d="M210 26 V280" stroke={LEDGER.rule} strokeWidth={2} />
      {/* cloth cover */}
      <rect x="14" y="10" width="200" height="280" rx="8" fill={LEDGER.maroon} {...line} />
      <path d="M40 12 V288" stroke={LEDGER.maroonDeep} strokeWidth={6} />
      {/* spine stitches */}
      {[40, 80, 120, 160, 200, 240].map((y) => (
        <path key={y} d={`M33 ${y} h14`} stroke={LEDGER.haldi} strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {/* label patch */}
      <rect x="72" y="84" width="112" height="60" rx="4" fill={LEDGER.paper} {...line} />
      <rect x="78" y="90" width="100" height="48" rx="2" fill="none" stroke={LEDGER.margin} strokeWidth={1.5} />
      <text x="128" y="126" textAnchor="middle" fontSize="30" fontWeight={800} fill={LEDGER.maroon} style={{ fontFamily: "var(--kf-display), serif" }}>
        {label}
      </text>
      {/* the thread: wound round twice and tied */}
      <path d="M14 196 H214" stroke={LEDGER.ink} strokeWidth={7} strokeLinecap="round" />
      <path d="M14 196 H214" stroke={LEDGER.haldi} strokeWidth={4} strokeLinecap="round" />
      <path d="M14 206 H214" stroke={LEDGER.ink} strokeWidth={7} strokeLinecap="round" />
      <path d="M14 206 H214" stroke={LEDGER.haldi} strokeWidth={4} strokeLinecap="round" />
      <path d="M124 201 c-14 -18 -34 -14 -30 0 c4 12 22 6 30 0 c8 6 26 12 30 0 c4 -14 -16 -18 -30 0 Z" fill={LEDGER.haldi} {...line} strokeWidth={2.5} />
      <path d="M118 206 l-10 34 M130 206 l12 32" stroke={LEDGER.ink} strokeWidth={5.5} strokeLinecap="round" />
      <path d="M118 206 l-10 34 M130 206 l12 32" stroke={LEDGER.haldi} strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}

/** A clay gullak (money pot) with a coin going in. 120×120. */
export function Gullak(props: P) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden {...props}>
      <ellipse cx="60" cy="110" rx="34" ry="5" fill={LEDGER.ink} opacity={0.1} />
      <path d="M60 30 C 22 30 14 64 22 84 C 28 100 44 106 60 106 C 76 106 92 100 98 84 C 106 64 98 30 60 30 Z" fill={LEDGER.clay} {...line} />
      <path d="M42 30 C 44 22 52 18 60 18 C 68 18 76 22 78 30" fill={LEDGER.clayDeep} {...line} />
      <rect x="48" y="40" width="24" height="5" rx="2.5" fill={LEDGER.ink} />
      <path d="M30 72 C 44 80 76 80 90 72" fill="none" stroke={LEDGER.ink} strokeWidth={2} opacity={0.35} />
      <g transform="translate(60 14) rotate(8)">
        <ellipse rx="10" ry="10" fill={LEDGER.brass} {...line} strokeWidth={2.5} />
        <text y="4.5" textAnchor="middle" fontSize="12" fontWeight={800} fill={LEDGER.ink}>
          ₹
        </text>
      </g>
    </svg>
  );
}

/** A stack of coins. 100×90. */
export function Coins(props: P) {
  const coin = (y: number, x = 0) => (
    <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
      <path d="M14 0 h52 v8 a26 7 0 0 1 -52 0 Z" fill={LEDGER.brass} {...line} strokeWidth={2.5} />
      <ellipse cx="40" cy="0" rx="26" ry="7" fill={LEDGER.haldi} {...line} strokeWidth={2.5} />
    </g>
  );
  return (
    <svg viewBox="0 0 100 90" aria-hidden {...props}>
      {[70, 60, 50, 40, 30].map((y) => coin(y))}
      {[72, 62].map((y) => coin(y, 22))}
    </svg>
  );
}

/** A kalam (dip pen) mid-stroke, writing a line. 140×60. */
export function Kalam(props: P) {
  return (
    <svg viewBox="0 0 140 60" aria-hidden {...props}>
      <path d="M6 50 C 30 44 52 54 76 46" fill="none" stroke={LEDGER.ink} strokeWidth={2.5} strokeLinecap="round" />
      <g transform="rotate(-38 92 36)">
        <rect x="88" y="-30" width="10" height="64" rx="3" fill={LEDGER.maroon} {...line} strokeWidth={2.5} />
        <path d="M88 34 L93 50 L98 34 Z" fill={LEDGER.brass} {...line} strokeWidth={2.5} />
      </g>
    </svg>
  );
}

/** Kosh mark: the bahi-khata seen small, with its thread. */
export function KoshMark({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <rect x="5" y="2.5" width="23" height="27" rx="3" fill={LEDGER.paper} stroke={LEDGER.ink} strokeWidth={1.6} />
      <rect x="3" y="1.5" width="22" height="29" rx="3" fill={LEDGER.maroon} stroke={LEDGER.ink} strokeWidth={1.6} />
      <path d="M7 2 V30" stroke={LEDGER.maroonDeep} strokeWidth={1.6} />
      <path d="M3 20 H25" stroke={LEDGER.haldi} strokeWidth={2.4} />
      <circle cx="15" cy="20" r="2.6" fill={LEDGER.haldi} stroke={LEDGER.ink} strokeWidth={1.2} />
    </svg>
  );
}
