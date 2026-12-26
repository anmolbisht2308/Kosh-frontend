"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RELATION_GROUPS, RELATION_LABEL, type Relation } from "@/lib/family";

export const MAIN = "mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8";

/** Tree | Dashboard, the two pages of the family section. */
export function FamilyTabs({ incoming = 0 }: { incoming?: number }) {
  const path = usePathname();
  const tabs = [
    { href: "/app/family", label: "Family tree" },
    { href: "/app/family/dashboard", label: "Family dashboard" },
  ];
  return (
    <nav className="segmented" aria-label="Family">
      {tabs.map((t) => {
        const on = path === t.href || path === `${t.href}/`;
        return (
          <Link key={t.href} href={t.href} className="seg" aria-current={on ? "page" : undefined} aria-selected={on}>
            {t.label}
            {t.href === "/app/family" && incoming > 0 && <span className="num grid min-w-5 place-items-center rounded-full bg-haldi px-1 text-[11px] font-bold text-ink">{incoming}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/** A round initial, maroon for you (the brand object), ink outline for family. */
export function Avatar({ name, self, size = "md" }: { name: string; self?: boolean; size?: "sm" | "md" }) {
  const dims = size === "sm" ? "size-8 text-xs" : "size-10 text-sm";
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-display font-bold ${dims} ${self ? "bg-maroon text-white" : "border-2 border-ink bg-card text-ink"}`}>
      {(name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

export function RelationSelect({ id, value, onChange, label }: { id: string; value: Relation; onChange: (r: Relation) => void; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select id={id} className="field" value={value} onChange={(e) => onChange(e.target.value as Relation)}>
        {RELATION_GROUPS.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((r) => (
              <option key={r} value={r}>
                {r === "other" ? "Other family" : RELATION_LABEL[r]}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
