# Kosh design system: the bahi-khata

Kosh reads your free CAS statement and writes one ledger of everything you own. Its look borrows from the
**bahi-khata**, the red cloth account book tied with a yellow thread that Indian shopkeepers have kept for
generations: ledger paper with faint rules, the maroon cloth, the haldi thread, ink. Not a fintech template:
no gradients, glows, glass, neon or stock 3D coins.

Tokens: `src/app/globals.css` (`@theme`). Shared pieces: `components/ui/Charts.tsx` (TrendChart, StackBar,
BarRows, useCountUp), `components/ui/Illustrations.tsx` (BahiCover, Gullak, Coins, Kalam, KoshMark),
`lib/usePortfolio.ts` (shared data), `lib/format.ts` (₹ formatting), `components/AppNav.tsx` (sections).

## Principles
1. **Numbers first.** The investor came for one answer: what is it all worth and what changed. Big numbers are
   set in Martel (`font-display`), everything else in Geist. Figures use `num` (tabular) and Indian grouping.
2. **A ledger, not a dashboard of cards.** Group with rules and spacing. Use `panel` only for distinct objects.
   Never nest panels. No shadows except menus/dialogs (`shadow-pop`).
3. **One thread of colour.** Haldi (`haldi`) marks the current tab, the live point on a chart and at most one
   `btn-thread` per screen. Primary actions are ink (`btn-primary`). Maroon is for the brand object only.
4. **Gains/losses**: `text-gain` / `text-loss`, always with a sign (+/−) or arrow. Never colour alone.
5. **Every state designed**: skeletons shaped like the content, empty states with a Gullak/Kalam and one next
   step, errors with retry. A summary CAS has no purchase costs for demat holdings: say "cost not on
   statement", never show a misleading 0 or %.
6. **Motion that explains**: the net-worth number counts up (`useCountUp`), lines draw (`.draw`), bars grow
   (`.grow-x`), lists rise on mount (`.rise` with `--d` stagger ≤ 0.4s). No scroll-triggered hiding, no
   looping decoration. Everything respects reduced motion (handled in CSS/hooks).
7. **Phones first** (360px): no sideways page scroll, tap targets ≥ 40px, tables become stacked rows.

## Tokens
| Role | Class | Value |
|---|---|---|
| Page | `bg-paper` | #F8F4EA ledger paper |
| Panel | `bg-card` | #FFFDF8 |
| Sunk / hover / track | `bg-sunk` | #F1EBDC |
| Rules, borders | `border-rule` / `border-rule-strong` | #E7DDC7 / #D6C8A8 |
| Text | `text-ink` / `text-ink-2` / `text-ink-3` | 17:1 / 8:1 / 5.1:1 |
| Brand cloth | `bg-maroon` | #7B1F1A (logo, landing book, avatar) |
| Thread | `bg-haldi`, `text-haldi-ink`, `bg-haldi-soft` | #E3A21A / #8A5A06 / #FBEFD2 |
| Ledger margin | `border-margin` | #C8473C (the red margin line) |
| Gain / loss | `text-gain` `bg-gain-soft` / `text-loss` `bg-loss-soft` | |
| Assets | `--color-a-equity` `a-stocks` `a-international` `a-gold` `a-debt` `a-hybrid` `a-other` | fixed per asset |

Radius: `rounded-sm` 6 badges · `rounded-md` 8 buttons/inputs · `rounded-lg` 12 panels · `rounded-xl` 16 dialogs.

## Classes
- Layout: `<main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">` under the sticky header + section nav.
- Type: `page-title` (Martel 28–32px), `section-title`, `eyebrow`, `num`, `total-rule` (double underline for totals).
- Buttons: `btn-primary` (ink), `btn-ghost` (outlined), `btn-quiet`, `btn-thread` (haldi, once per screen).
- Forms: `label`, `field`, `hint`. Errors under the field, `role="alert"`, `text-loss`.
- Badges: `badge`; plan/source labels as `stamp` (rubber stamp): Direct = `stamp border-gain text-gain`,
  Regular = `stamp border-haldi-ink text-haldi-ink`, ETF = `stamp border-ink-3 text-ink-2`.
- Tabs inside a page: `segmented` + `seg` with `aria-selected`/`aria-pressed`.
- `ledger`: ruled paper with a red double margin (for statement-like panels: accounts, the landing ledger).

## Writing
Plain words, sentence case, rupees in Indian format (₹12,34,567 or ₹12.3 L). Kosh states facts about the
investor's own holdings; it never tells anyone what to buy or sell.
