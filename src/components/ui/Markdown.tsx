import { Fragment, type ReactNode } from "react";

/* A small Markdown renderer for assistant answers: paragraphs, headings, bullet and numbered lists, tables,
   bold, italics and inline code. It builds React elements only (no innerHTML), so model output can never
   inject markup, and links stay plain text. Half-streamed input renders sensibly at every step. */

function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${key}-${i++}`;
    if (t.startsWith("**") || t.startsWith("__")) out.push(<strong key={k} className="font-semibold text-ink">{t.slice(2, -2)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={k} className="rounded-sm bg-sunk px-1 py-px text-[0.9em]">{t.slice(1, -1)}</code>);
    else out.push(<em key={k}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
const isRule = (row: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(row);
const numeric = (c: string) => /^[−+-]?\s*[₹$]?\s*[\d,]+(\.\d+)?\s*(%|L|Cr|lakh|crore)?$/i.test(c.replace(/\(.*\)/, "").trim());

/* Lists nest by indentation (two or more spaces deeper than the item above), like CommonMark. */
const LI = /^(\s*)([-*•]|\d+[.)])\s+(.*)$/;
type ListItem = { text: string; kids: List[] };
type List = { ordered: boolean; items: ListItem[] };
const indentOf = (s: string) => (s.replace(/\t/g, "    ").match(/^ */) ?? [""])[0].length;

function parseList(lines: string[], start: number, base: number): [List, number] {
  const first = LI.exec(lines[start]);
  const ordered = !!first && /\d/.test(first[2]);
  const items: ListItem[] = [];
  let i = start;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      // a blank line keeps the list going only if another item at this depth or deeper follows
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && LI.test(lines[j]) && indentOf(lines[j]) >= base) {
        i = j;
        continue;
      }
      break;
    }
    const ind = indentOf(line);
    const m = LI.exec(line);
    if (ind < base) break;
    if (m) {
      if (ind >= base + 2 && items.length) {
        const [sub, next] = parseList(lines, i, ind);
        items[items.length - 1].kids.push(sub);
        i = next;
        continue;
      }
      if (/\d/.test(m[2]) !== ordered && items.length) break; // a different kind of list at the same depth
      items.push({ text: m[3], kids: [] });
      i++;
      continue;
    }
    if (ind >= base + 2 && items.length) {
      items[items.length - 1].text += " " + line.trim(); // a wrapped line of the item above
      i++;
      continue;
    }
    break;
  }
  return [{ ordered, items }, i];
}

function renderList(list: List, key: string, depth = 0): ReactNode {
  const L = list.ordered ? "ol" : "ul";
  const marker = list.ordered ? "list-decimal" : depth % 2 ? "list-[circle]" : "list-disc";
  return (
    <L key={key} className={`space-y-1 pl-5 ${marker} marker:text-ink-3 ${depth ? "mt-1" : ""}`}>
      {list.items.map((it, n) => (
        <li key={n} className="pl-0.5">
          {inline(it.text, `${key}i${n}`)}
          {it.kids.map((k, c) => renderList(k, `${key}i${n}k${c}`, depth + 1))}
        </li>
      ))}
    </L>
  );
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let b = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = `b${b++}`;
    if (!line.trim()) {
      i++;
      continue;
    }
    // table: a header row, a --- rule, then rows
    if (line.includes("|") && i + 1 < lines.length && isRule(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(cells(lines[i++]));
      const right = head.map((_, c) => rows.length > 0 && rows.every((r) => !r[c] || numeric(r[c])));
      blocks.push(
        <div key={key} className="-mx-1 overflow-x-auto px-1">
          <table className="my-1 w-full min-w-max border-collapse text-sm">
            <thead>
              <tr>
                {head.map((h, c) => (
                  <th key={c} scope="col" className={`border-b border-rule-strong px-2 py-1.5 text-xs font-semibold text-ink-3 first:pl-0 ${right[c] ? "text-right" : "text-left"}`}>
                    {inline(h, `${key}h${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {head.map((_, c) => (
                    <td key={c} className={`border-b border-rule px-2 py-1.5 first:pl-0 ${right[c] ? "num text-right" : ""}`}>
                      {inline(r[c] ?? "", `${key}r${ri}c${c}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push(
        <p key={key} className="pt-1 font-semibold text-ink">
          {inline(h[2], key)}
        </p>,
      );
      i++;
      continue;
    }
    if (LI.test(line)) {
      const [list, next] = parseList(lines, i, indentOf(line));
      blocks.push(renderList(list, key));
      i = next;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      blocks.push(<hr key={key} className="border-rule" />);
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4})\s/.test(lines[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i]) && !(lines[i].includes("|") && i + 1 < lines.length && isRule(lines[i + 1]))) para.push(lines[i++]);
    if (!para.length) para.push(lines[i++]); // never stall on a line no rule claims
    blocks.push(
      <p key={key}>
        {para.map((p, n) => (
          <Fragment key={n}>
            {n > 0 && <br />}
            {inline(p, `${key}p${n}`)}
          </Fragment>
        ))}
      </p>,
    );
  }
  return <div className="space-y-3 leading-relaxed text-ink-2">{blocks}</div>;
}
