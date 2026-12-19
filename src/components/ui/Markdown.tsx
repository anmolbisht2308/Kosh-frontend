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
    if (/^\s*([-*•])\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length && (ordered ? /^\s*\d+[.)]\s+/ : /^\s*([-*•])\s+/).test(lines[i])) {
        let item = lines[i++].replace(ordered ? /^\s*\d+[.)]\s+/ : /^\s*([-*•])\s+/, "");
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) item += " " + lines[i++].trim();
        items.push(item);
      }
      const L = ordered ? "ol" : "ul";
      blocks.push(
        <L key={key} className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-ink-3`}>
          {items.map((it, n) => (
            <li key={n} className="pl-0.5">
              {inline(it, `${key}i${n}`)}
            </li>
          ))}
        </L>,
      );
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
