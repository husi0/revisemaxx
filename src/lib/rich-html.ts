import katex from "katex";
import type { WrittenQuestion } from "./written-ui";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The same as the Rich component, as an HTML string: maths between \( and \), code between backticks, the rest escaped. */
export const richHtml = (text: string) =>
  text.split(/(\\\([\s\S]+?\\\)|```[\s\S]+?```|`[^`\n]+`)/g).map((p) =>
    p.length > 4 && p.startsWith("\\(") && p.endsWith("\\)") ? katex.renderToString(p.slice(2, -2), { throwOnError: false })
    : p.length > 6 && p.startsWith("```") ? `<code class="codeblock">${esc(p.slice(3, -3).trim())}</code>`
    : p.length > 2 && p.startsWith("`") ? `<code>${esc(p.slice(1, -1))}</code>`
    : esc(p)).join("");

/** An exam-style question as it is stored, with its maths and code drawn. Both versions do this only when one is opened. */
export const drawnWritten = (q: WrittenQuestion): WrittenQuestion => ({
  ...q,
  context: q.context && richHtml(q.context),
  table: q.table && { head: q.table.head.map(richHtml), rows: q.table.rows.map((r) => r.map(richHtml)) },
  parts: q.parts.map((p) => ({ ...p, q: richHtml(p.q), points: p.points.map(richHtml), modelAnswer: richHtml(p.modelAnswer) })),
});
