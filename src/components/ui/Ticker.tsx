"use client";

import { useEffect, useState } from "react";

/** A figure whose digits roll into place like a market ticker board, and that flashes green or red when it moves.
 *  `text` is what is shown (already formatted); `value` is the number behind it, used only for the flash direction. */
export function Ticker({ text, value, className = "" }: { text: string; value?: number; className?: string }) {
  const [shown, setShown] = useState<string>(() => text.replace(/\d/g, "0"));
  const [last, setLast] = useState(value);
  const [flash, setFlash] = useState<"up" | "down" | null>(null);

  // a new number: remember which way it went (adjusting state during render, so no extra effect pass)
  if (value !== last) {
    setLast(value);
    if (last != null && value != null) setFlash(value > last ? "up" : "down");
  }

  useEffect(() => {
    // one frame at the old digits, then roll to the new ones
    const id = requestAnimationFrame(() => setShown(text));
    return () => cancelAnimationFrame(id);
  }, [text]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 900);
    return () => clearTimeout(t);
  }, [flash, last]);

  // columns are keyed from the right, so ₹9,99,999 → ₹10,00,000 rolls instead of jumping
  const chars = shown.split("");
  return (
    <span className={`ticker num ${flash ? `ticker-${flash}` : ""} ${className}`} role="img" aria-label={text}>
      <span aria-hidden className="inline-flex">
        {chars.map((ch, i) => {
          const fromRight = chars.length - i;
          if (!/\d/.test(ch)) {
            return (
              <span key={`s${fromRight}`} className="ticker-sym">
                {ch}
              </span>
            );
          }
          return (
            <span key={`d${fromRight}`} className="ticker-col">
              <span className="ticker-reel" style={{ transform: `translateY(-${Number(ch) * 10}%)`, transitionDelay: `${Math.min(fromRight, 12) * 28}ms` }}>
                {"0123456789".split("").map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
