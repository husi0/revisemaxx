// Exam-style questions: write a full answer, then go through the mark scheme point by point.
// Both versions of the site use this file. What a student writes stays in their browser.
import { celebrate } from "./fx";
import { reportButton } from "./report-ui";
import { ringHtml } from "./worlds";

export type WrittenPart = { q: string; marks: number; commandTerm: string; points: string[]; modelAnswer: string };
export type WrittenQuestion = { title: string; context?: string; table?: { head: string[]; rows: string[][] }; parts: WrittenPart[] };
/** context, table cells, q, points and modelAnswer are html here. The title is plain text. */
export type WrittenOptions = { key: string; question: WrittenQuestion; back: { name: string; href: string }; saves: boolean; notSaved?: string };
export type WrittenHooks = { 
  /** redo replaces the mark that was just saved for the same answer. */
  save(ticks: number[][], redo: boolean): Promise<boolean>;
};

const STORE = "revisemax:written";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export const writtenTotal = (parts: { marks: number }[]) => parts.reduce((a, p) => a + p.marks, 0);
/** Each point is worth a mark, up to the marks of its part. Repeated and unknown points count for nothing. */
export const writtenMarks = (parts: { marks: number; points: unknown[] }[], ticks: number[][]) =>
  parts.map((p, i) => Math.min(p.marks, new Set((ticks[i] ?? []).filter((n) => Number.isInteger(n) && n >= 0 && n < p.points.length)).size));
/** Real papers give a little over a minute a mark. */
export const writtenMinutes = (marks: number) => Math.ceil((marks * 1.5) / 5) * 5;

function drafts(): Record<string, string[]> {
  try { const x = JSON.parse(localStorage.getItem(STORE) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? x : {}; } catch { return {}; }
}
function keep(key: string, texts: string[] | null) {
  try {
    const all = drafts();
    if (texts?.some((t) => t.trim())) all[key] = texts; else delete all[key];
    if (Object.keys(all).length) localStorage.setItem(STORE, JSON.stringify(all)); else localStorage.removeItem(STORE);
  } catch { /* storage is off or full, the text is still on the page */ }
}

export function mountWritten(root: HTMLElement, o: WrittenOptions, hooks: WrittenHooks): () => void {
  const { parts } = o.question, total = writtenTotal(parts), name = (i: number) => (parts.length > 1 ? `(${"abcdef"[i]}) ` : "");
  const old = drafts()[o.key];
  const texts = parts.map((_, i) => (typeof old?.[i] === "string" ? old[i] : ""));
  let ticks: number[][] = parts.map(() => []);
  let kept = false; // this answer already has a saved mark
  let marking = false, stopped = false, save: "" | "saving" | "saved" | "failed" = "";
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s);
  const on = (s: string, ev: string, fn: (e: Event) => void) => root.querySelectorAll(s).forEach((x) => x.addEventListener(ev, fn));

  const table = o.question.table;
  const setting =
    (o.question.context ? `<div class="study w-context">${o.question.context}</div>` : "") +
    (table ? `<div class="w-table" tabindex="0" role="region" aria-label="data for this question"><table><thead><tr>${table.head.map((h) => `<th scope="col" class="study">${h}</th>`).join("")}</tr></thead><tbody>${table.rows.map((r) => `<tr>${r.map((c) => `<td class="study">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "");
  const ask = (p: WrittenPart, i: number) => `<div class="w-ask study"><div>${name(i)}${p.q}</div><span class="small mut">${many(p.marks, "mark")}</span></div>`;

  function write() {
    marking = false; save = ""; ticks = parts.map(() => []);
    root.innerHTML =
      `<div class="mid">${setting ? `<div class="card strong">${setting}</div>` : ""}` +
      parts.map((p, i) => `<div class="w-part">${ask(p, i)}<label for="w-${i}" class="sr">your answer${parts.length > 1 ? ` to part ${"abcdef"[i]}` : ""}</label><textarea id="w-${i}" data-w="${i}" rows="${Math.min(14, 3 + p.marks)}" placeholder="Write the answer you would hand in.">${esc(texts[i])}</textarea></div>`).join("") +
      `<p class="small mut">What you write stays in this browser. It is kept here if you leave the page.</p>` +
      `<button type="button" class="btn accent" id="w-check">check it against the mark scheme</button></div>`;
    const ready = () => { $<HTMLButtonElement>("#w-check")!.disabled = !texts.some((t) => t.trim()); };
    on("[data-w]", "input", (e) => { const t = e.currentTarget as HTMLTextAreaElement; texts[Number(t.dataset.w)] = t.value; keep(o.key, texts); ready(); });
    on("#w-check", "click", () => { check(); });
    ready();
  }

  function check() {
    marking = true;
    root.innerHTML =
      `<div class="mid"><div class="card strong w-sum" role="status" id="w-sum"></div><p class="mut">Read your answer again, then tick a point only if an examiner would find it in your words.</p>` +
      parts.map((p, i) =>
        `<section class="card w-mark"><div>${ask(p, i)}</div><p class="small mut lc" style="margin:0 0 .2rem">your answer</p><p class="study w-yours">${texts[i].trim() ? esc(texts[i]) : '<span class="mut">You left this part empty.</span>'}</p>` +
        `<fieldset class="plain points"><legend class="small">${p.points.length > p.marks ? `One mark for each of these, up to ${p.marks}.` : "One mark for each of these."}</legend>` +
        p.points.map((x, j) => `<label class="check"><input type="checkbox" data-t="${i},${j}"><span class="study"><span class="sr">point ${j + 1}: </span>${x}</span></label>`).join("") + `</fieldset>` +
        `<details class="w-model"><summary>show a full answer</summary><p class="study" style="white-space:pre-wrap">${p.modelAnswer}</p></details></section>`).join("") +
      `<div class="row" style="margin-top:1.5rem"><button type="button" class="btn accent" id="w-save">${o.saves ? "save my mark" : "see my result"}</button><button type="button" class="btn ghost" id="w-back">back to my answer</button></div><div id="w-out" aria-live="polite"></div>${reportButton(`q:${o.key}`)}</div>`;
    on("[data-t]", "change", (e) => {
      const b = e.currentTarget as HTMLInputElement, [i, j] = b.dataset.t!.split(",").map(Number);
      ticks[i] = b.checked ? [...ticks[i], j] : ticks[i].filter((x) => x !== j);
      if (save) { save = ""; $("#w-out")!.innerHTML = ""; $<HTMLButtonElement>("#w-save")!.disabled = false; }
      sum();
    });
    on("#w-save", "click", done);
    on("#w-back", "click", () => { write(); $("#w-0")?.focus(); });
    sum();
    scrollTo({ top: Math.max(0, root.getBoundingClientRect().top + scrollY - 90), behavior: "instant" });
    $("[data-t]")?.focus({ preventScroll: true });
  }
  function sum() {
    const got = writtenMarks(parts, ticks);
    $("#w-sum")!.innerHTML = `<b>${got.reduce((a, b) => a + b, 0)} of ${total}</b>${parts.length > 1 ? `<span class="small mut">${got.map((g, i) => `(${"abcdef"[i]}) ${g}/${parts[i].marks}`).join(" &nbsp; ")}</span>` : ""}`;
  }

  async function done() {
    if (save === "saving" || save === "saved") return;
    const b = $<HTMLButtonElement>("#w-save")!;
    b.disabled = true;
    save = "saving";
    const ok = !o.saves || (await hooks.save(ticks, kept).catch(() => false));
    if (stopped || !marking || save !== "saving") return;
    if (!ok) { save = "failed"; b.disabled = false; $("#w-out")!.innerHTML = `<p class="error">We couldn’t save your mark. Check your connection and try again.</p>`; return; }
    save = "saved"; kept = true;
    const each = writtenMarks(parts, ticks), got = each.reduce((a, x) => a + x, 0);
    const gaps = parts.flatMap((p, i) => (each[i] < p.marks ? p.points.filter((_, j) => !ticks[i].includes(j)) : []));
    $("#w-out")!.innerHTML =
      `<div class="score" id="w-score">${ringHtml(Math.round((got / total) * 100))}<p class="timer" style="font-size:clamp(2.6rem,10vw,5rem);margin:0">${got}<span class="mut" style="font-size:.4em"> / ${total}</span></p></div>` +
      `<p class="small mut">${o.saves ? "Your mark is saved. What you wrote was not sent." : (o.notSaved ?? "")}</p>` +
      (gaps.length ? `<div class="card strong study"><h2 class="h3 lc">add these next time</h2><ul class="notes">${gaps.map((x) => `<li>${x}</li>`).join("")}</ul></div>` : `<p>Every mark is there.</p>`) +
      `<div class="row" style="margin-top:1.5rem"><button type="button" class="btn ghost" id="w-new">start again with an empty page</button><a class="btn" href="${o.back.href}">${esc(o.back.name)}</a></div>`;
    on("#w-new", "click", () => { texts.fill(""); kept = false; keep(o.key, null); write(); $("#w-0")?.focus(); });
    $("#w-score")?.scrollIntoView({ block: "center", behavior: "instant" });
    celebrate($("#w-score"), got, total);
  }

  write();
  return () => { stopped = true; };
}
