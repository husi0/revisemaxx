// The page that runs a revision session: flashcards, short notes to read and questions, one after another.
// Both versions of the site use this file. They only differ in how an answer is marked and saved, see SessionHooks.
import { burst, celebrate } from "./fx";
import { dayName, localDay } from "./practice";
import { reportButton } from "./report-ui";
import { ringHtml } from "./worlds";

/** Fields marked html are ready to show. The others are plain text and are escaped here. */
type Place = { step: string; topic: string; href: string };
export type CardItem = Place & { kind: "card"; id: string; front: string; back: string }; // front, back: html
export type ReadItem = Place & { kind: "read"; notes: string[] }; // notes: html
export type QuestionItem = Place & {
  kind: "q"; id: string; type: string; text: string; marks: number; command: string; // text: html
  options: string[] | { left: string[]; right: string[] }; // html for multiple choice, plain text for matching
  note?: string; // html: the line of the notes that the question is about
};
export type SessionItem = CardItem | ReadItem | QuestionItem;
export type SessionAnswer = number | number[] | string;
export type SessionResult = {
  got: number; marks: number; correct: boolean; answer: unknown; explanation: string; // explanation: html
  points?: { point: string; hit: boolean }[];
  /** days until the question comes back, when the answer was saved */
  days?: number;
};
export type Sent = { id: string; answer: SessionAnswer; self?: number[] };
export type SessionHooks = {
  /** redo replaces the marks of the answer that was just saved. dry marks without saving. */
  mark(sent: Sent, how?: { redo?: boolean; dry?: boolean }): Promise<SessionResult>;
  /** Gives back the days until the card returns, or null when it couldn't be saved. */
  rate(id: string, rating: number): Promise<number | null>;
  finish(sent: Sent[]): Promise<boolean>;
  again(): void;
};
export type SessionOptions = { items: SessionItem[]; again: string; back: { name: string; href: string }; saves: boolean; notSaved?: string; more?: string }; // notSaved, more: html

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const RATINGS = ["again", "hard", "good", "easy"];
const RETRY = "missed today";
const OFFLINE = "We couldn't save that. Check your connection and try again. Your answer is still here.";

const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return dayName(localDay(d)); };
const answered = (q: QuestionItem, a: SessionAnswer | undefined) =>
  q.type === "mcq" ? typeof a === "number" : q.type === "matching" ? Array.isArray(a) && a.length === (q.options as { left: string[] }).left.length && a.every((x) => x >= 0) : typeof a === "string" && !!a.trim();
const withPoints = (r: SessionResult, points: { point: string; hit: boolean }[]): SessionResult => {
  const got = Math.min(r.marks, points.filter((p) => p.hit).length);
  return { ...r, points, got, correct: got === r.marks };
};

function inputHtml(q: QuestionItem, value: SessionAnswer | undefined, r?: SessionResult) {
  const off = r ? " disabled" : "";
  if (q.type === "mcq")
    return `<div role="radiogroup" aria-label="options">${(q.options as string[]).map((o, i) => {
      const cls = r ? (i === r.answer ? "right pop" : i === value ? "wrong shake" : "") : i === value ? "sel" : "";
      return `<button type="button" role="radio" aria-checked="${i === value}" class="opt ${cls}" data-opt="${i}"${off}><b>${i + 1}</b><span>${o}</span></button>`;
    }).join("")}</div>`;
  if (q.type === "matching") {
    const { left, right } = q.options as { left: string[]; right: string[] };
    const cur = Array.isArray(value) ? value : left.map(() => -1), good = r?.answer as number[] | undefined;
    return `<div class="stack">${left.map((l, i) =>
      `<div class="card ${good ? (cur[i] === good[i] ? "opt right" : "opt wrong") : ""}" style="padding:.9rem;display:block"><label for="s-m${i}" style="text-transform:none">${esc(l)}</label>` +
      `<select id="s-m${i}" data-match="${i}"${off} style="text-transform:none"><option value="-1">Choose a definition</option>${right.map((x, j) => `<option value="${j}"${cur[i] === j ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>` +
      (good && cur[i] !== good[i] ? `<p class="small" style="margin:0">Answer: ${esc(right[good[i]])}</p>` : "") + `</div>`).join("")}</div>`;
  }
  return (
    `<label for="s-free" class="sr">your answer</label><textarea id="s-free" maxlength="5000"${off} placeholder="Write your answer from memory.">${esc(typeof value === "string" ? value : "")}</textarea>` +
    (r?.points
      ? `<fieldset class="plain points"><legend class="small">Compare your answer with the model answer and tick every point you made. We ticked the ones we found by their key words.</legend>` +
        r.points.map((p, i) => `<label class="check"><input type="checkbox" data-point="${i}"${p.hit ? " checked" : ""}><span>${esc(p.point)}</span></label>`).join("") + `</fieldset>`
      : "")
  );
}

const noteHtml = (q: QuestionItem) =>
  `<div class="from-notes"><p class="small mut lc">${q.note ? "from your notes" : "go back to it"}</p>${q.note ? `<p>${q.note}</p>` : ""}<p class="small"><a href="${q.href}" target="_blank" rel="noopener">Open ${esc(q.topic)}<span class="sr"> in a new tab</span></a></p></div>`;

/** Draws the session inside root and runs it. Gives back a function that stops it. */
export function mountSession(root: HTMLElement, o: SessionOptions, hooks: SessionHooks): () => void {
  const queue: (SessionItem & { retry?: boolean })[] = [...o.items];
  let at = 0, busy = false, flipped = false, problem = "", stopped = false, over = false;
  let value: SessionAnswer | undefined, result: SessionResult | undefined;
  let cards = 0;
  const done = new Map<string, { q: QuestionItem; sent: Sent; r: SessionResult }>();
  let saving: Promise<unknown> = Promise.resolve();
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s);
  const on = (s: string, ev: string, fn: (e: Event) => void) => root.querySelectorAll(s).forEach((x) => x.addEventListener(ev, fn));

  const steps = () => [...new Set(queue.map((x) => (x.retry ? RETRY : x.step)))];
  function head() {
    const x = queue[at], now = x.retry ? RETRY : x.step, list = steps(), i = list.indexOf(now);
    return (
      `<ol class="steps small" aria-label="parts of this session">${list.map((s, j) => `<li${j === i ? ' aria-current="step"' : ""}${j < i ? ' class="past"' : ""}>${esc(s)}</li>`).join("")}</ol>` +
      `<div aria-hidden="true" class="progress" style="margin:.8rem 0 1.5rem"><span style="width:${(at / queue.length) * 100}%"></span></div>` +
      `<p class="small mut s-place"><span class="study">${esc(x.topic)}</span><span>${at + 1} of ${queue.length}</span></p>`
    );
  }

  function draw(focus?: string) {
    if (stopped) return;
    const x = queue[at];
    let body = "", buttons = "", keys = "";
    if (x.kind === "card") {
      body =
        `<div class="flip${flipped ? " on" : ""}" id="s-flip" aria-hidden="true"><div class="flip-inner"><div class="face card strong study">${x.front}</div><div class="face back card strong study">${x.back}</div></div></div>` +
        `<div class="sr study" aria-live="polite" id="s-said">${flipped ? "answer: " + x.back : "card: " + x.front}</div>` +
        `<button type="button" class="btn ghost" id="s-turn" style="width:100%;margin-top:1rem">${flipped ? "show the question" : "show the answer"}</button>` +
        `<div class="rates">${RATINGS.map((r, i) => `<button type="button" class="btn ${i === 2 ? "accent" : "ghost"}" data-rate="${i + 1}"${flipped && !busy ? "" : " disabled"}>${i + 1} ${r}</button>`).join("")}</div>`;
      keys = "Space flips the card. Keys 1 to 4 rate it once it is flipped.";
    } else if (x.kind === "read") {
      body = `<div class="card strong study q-enter"><h2 class="h3 lc" id="s-title" tabindex="-1">read this once</h2><ul class="notes">${x.notes.map((n) => `<li>${n}</li>`).join("")}</ul><p class="mut small" style="margin:0">When you go on, the notes are hidden and you answer from memory.</p></div>`;
      buttons = `<button type="button" class="btn accent" id="s-next">hide the notes and answer</button>`;
      keys = "Enter goes on.";
    } else {
      body =
        `<div class="study${result || focus ? "" : " q-enter"}"><p class="small mut lc" style="margin:0 0 .3rem">${x.retry ? "one more time" : `${many(x.marks, "mark")}${x.command ? ` · ${esc(x.command)}` : ""}`}</p>` +
        `<div id="s-title" tabindex="-1" class="s-q">${x.text}</div><div id="s-in">${inputHtml(x, value, result)}</div><div aria-live="polite">${result ? feedback(x, result) : ""}</div></div>`;
      buttons = result
        ? `<button type="button" class="btn accent" id="s-next">${at === queue.length - 1 ? "finish" : "next"}</button>`
        : `<button type="button" class="btn accent" id="s-check"${answered(x, value) && !busy ? "" : " disabled"}>check</button>` + (x.type === "mcq" ? "" : `<button type="button" class="btn ghost" id="s-skip">I don’t know</button>`);
      keys = x.type === "mcq" ? "Keys: 1 to 4 to pick, enter to check or go on." : "Press ctrl and enter to check.";
    }
    root.innerHTML = `<div class="mid session">${head()}${body}${problem ? `<p class="error" role="alert">${esc(problem)}</p>` : ""}<div class="row" style="margin-top:1.5rem">${buttons}</div><p class="mut small keys" style="margin-top:1.5rem">${keys}</p>${x.kind === "card" ? reportButton(`c:${x.id}`) : x.kind === "read" ? reportButton() : ""}</div>`;
    bind(x);
    if (focus) $(focus)?.focus({ preventScroll: true });
  }

  function feedback(q: QuestionItem, r: SessionResult) {
    const label = r.correct ? "correct" : r.got > 0 ? `partly right: ${r.got} of ${r.marks}` : "not quite";
    const days = done.get(q.id)?.r.days;
    return (
      `<div class="card strong" style="margin-top:1rem"><strong class="${r.correct ? "ok" : "error"}" style="font-size:1rem">${label}</strong><p style="margin:.4rem 0 0;white-space:pre-wrap">${r.points ? '<span class="mut">Model answer:</span> ' : ""}${r.explanation}</p>` +
      (r.correct ? "" : noteHtml(q)) + (days ? `<p class="small mut" style="margin:.8rem 0 0">This comes back on ${inDays(days)}.</p>` : "") + reportButton(`q:${q.id}`) + `</div>`
    );
  }

  function bind(x: SessionItem & { retry?: boolean }) {
    on("#s-flip, #s-turn", "click", flip);
    on("[data-rate]", "click", (e) => rate(Number((e.currentTarget as HTMLElement).dataset.rate)));
    on("#s-next", "click", next);
    on("#s-check", "click", () => check());
    on("#s-skip", "click", () => { value = x.kind === "q" && x.type === "matching" ? (x.options as { left: string[] }).left.map(() => -1) : ""; check(true); });
    on("[data-opt]", "click", (e) => pick(Number((e.currentTarget as HTMLElement).dataset.opt)));
    const ready = () => { const b = $<HTMLButtonElement>("#s-check"); if (b && x.kind === "q") b.disabled = busy || !answered(x, value); };
    on("[data-match]", "change", (e) => {
      const s = e.currentTarget as HTMLSelectElement, n = (x as QuestionItem).options as { left: string[] };
      const cur = Array.isArray(value) ? [...value] : n.left.map(() => -1);
      cur[Number(s.dataset.match)] = Number(s.value);
      value = cur;
      ready();
    });
    on("#s-free", "input", (e) => { value = (e.currentTarget as HTMLTextAreaElement).value; ready(); });
    on("[data-point]", "change", (e) => tick(x as QuestionItem, Number((e.currentTarget as HTMLElement).dataset.point), (e.currentTarget as HTMLInputElement).checked));
  }

  function flip() {
    const x = queue[at];
    if (x.kind !== "card" || busy) return;
    flipped = !flipped;
    // changed in place, so the card turns instead of being drawn again
    $("#s-flip")?.classList.toggle("on", flipped);
    $("#s-turn")!.textContent = flipped ? "show the question" : "show the answer";
    $("#s-said")!.innerHTML = flipped ? "answer: " + x.back : "card: " + x.front;
    root.querySelectorAll<HTMLButtonElement>("[data-rate]").forEach((b) => (b.disabled = !flipped));
  }
  async function rate(n: number) {
    const x = queue[at];
    if (x.kind !== "card" || !flipped || busy) return;
    busy = true;
    const days = await hooks.rate(x.id, n).catch(() => null);
    busy = false;
    if (stopped) return;
    if (days === null) { problem = OFFLINE; return draw("#s-turn"); }
    if (!x.retry) cards++;
    // a card you didn't know comes once more before the end
    if (n === 1 && !x.retry) queue.push({ ...x, retry: true });
    next();
  }

  function pick(i: number) {
    const x = queue[at];
    if (x.kind !== "q" || x.type !== "mcq" || result || busy) return;
    value = i;
    draw(`[data-opt="${i}"]`);
  }
  async function check(skipped = false) {
    const x = queue[at];
    if (x.kind !== "q" || result || busy || (!skipped && !answered(x, value))) return;
    busy = true;
    problem = "";
    const b = $<HTMLButtonElement>("#s-check"); if (b) b.disabled = true;
    try {
      const sent = { id: x.id, answer: value! };
      const r = await hooks.mark(sent, { dry: !!x.retry });
      if (stopped) return;
      result = r;
      if (!x.retry) {
        done.set(x.id, { q: x, sent, r });
        if (!r.correct && x.type === "mcq") queue.push({ ...x, retry: true });
      }
    } catch {
      problem = OFFLINE;
    }
    busy = false;
    if (stopped) return;
    draw(result ? (result.points ? "[data-point]" : "#s-next") : "#s-check");
    if (result?.correct) burst($(".opt.right") ?? $("#s-in"));
  }
  function tick(q: QuestionItem, i: number, hit: boolean) {
    if (!result?.points) return;
    result = withPoints(result, result.points.map((p, j) => (j === i ? { ...p, hit } : p)));
    const old = done.get(q.id)!;
    const sent = { ...old.sent, self: result.points!.flatMap((p, j) => (p.hit ? [j] : [])) };
    const entry = { q, sent, r: result };
    done.set(q.id, entry);
    draw(`[data-point="${i}"]`);
    // replaces the marks saved when the answer was checked, one save after another
    saving = saving.then(() => hooks.mark(sent, { redo: true })).then((r) => {
      entry.r = { ...entry.r, days: r.days };
      if (!stopped && !over && done.get(q.id) === entry && queue[at] === q) { result = entry.r; draw(`[data-point="${i}"]`); }
    }).catch(() => {});
  }

  function next() {
    const x = queue[at];
    if (busy || (x.kind === "q" && !result)) return;
    if (at === queue.length - 1) return void finish();
    at++;
    flipped = false; value = undefined; result = undefined; problem = "";
    const y = queue[at];
    draw(y.kind === "card" ? "#s-turn" : y.kind === "q" && y.type === "free" ? "#s-free" : "#s-title");
    const top = root.getBoundingClientRect().top;
    if (top < 0) scrollBy({ top: top - 90, behavior: "instant" });
  }

  async function finish() {
    busy = true;
    root.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.disabled = true));
    await saving;
    const list = [...done.values()];
    const saved = await hooks.finish(list.map((x) => x.sent)).catch(() => false);
    if (stopped) return;
    over = true;
    const got = list.reduce((a, x) => a + x.r.got, 0), max = list.reduce((a, x) => a + x.r.marks, 0);
    const missed = list.filter((x) => !x.r.correct);
    const by = new Map<number, number>();
    for (const x of list) if (x.r.days) by.set(x.r.days, (by.get(x.r.days) ?? 0) + 1);
    const back = [...by].sort((a, b) => a[0] - b[0]);
    root.innerHTML =
      `<div class="mid session"><h2 id="s-title" tabindex="-1">that’s it for this one.</h2>` +
      (max ? `<div class="score" id="s-score">${ringHtml(Math.round((got / max) * 100))}<p class="timer" style="font-size:clamp(3rem,12vw,6rem);margin:0">${got}<span class="mut" style="font-size:.4em"> / ${max}</span></p><p class="mut">${many(list.length, "question")}${cards ? ` and ${many(cards, "flashcard")}` : ""}</p></div>` : `<p class="lead">${many(cards, "flashcard")} reviewed.</p>`) +
      (o.saves && !saved && list.length ? `<p class="error" role="alert">Your answers are saved, but we couldn’t add this score to your dashboard.</p>` : "") +
      (o.saves ? "" : `<p class="small mut">${o.notSaved ?? ""}</p>`) +
      (back.length ? `<div class="card strong"><h3 class="h3">when they come back</h3><ul class="plist">${back.map(([d, n]) => `<li><span>${inDays(d)}</span><span class="small mut">${many(n, "question")}</span></li>`).join("")}</ul><p class="small mut" style="margin:0">Questions you miss come back sooner. You’ll find them in today’s revision on that day.</p></div>` : "") +
      (missed.length ? `<section class="s-missed"><h3 class="h3">look at these again</h3>${missed.map((x) => `<div class="card study"><div style="font-weight:600;white-space:pre-wrap">${x.q.text}</div><p style="margin:.5rem 0 0;white-space:pre-wrap">${x.r.explanation}</p>${noteHtml(x.q)}</div>`).join("")}</section>` : list.length ? `<p>You got full marks on every question.</p>` : "") +
      (o.more ?? "") +
      `<div class="row" style="margin-top:1.5rem"><a class="btn accent" href="${o.back.href}">${esc(o.back.name)}</a><button type="button" class="btn ghost" id="s-again">${esc(o.again)}</button></div></div>`;
    on("#s-again", "click", () => hooks.again());
    scrollTo({ top: 0, behavior: "instant" });
    $("#s-title")?.focus({ preventScroll: true });
    if (max) celebrate($("#s-score"), got, max);
  }

  const onKey = (e: KeyboardEvent) => {
    if (over || stopped || busy) return;
    const el = e.target as HTMLElement, x = queue[at];
    const typing = /^(TEXTAREA|SELECT)$/.test(el.tagName);
    if (typing ? !(e.key === "Enter" && (e.ctrlKey || e.metaKey)) : e.ctrlKey || e.metaKey || e.altKey) return;
    // a focused link, button or tick box keeps its own keys
    const own = el.closest("a, button:not(.opt), input, summary");
    if (x.kind === "card") {
      if (e.key === " " && !own) { e.preventDefault(); flip(); }
      else if (/^[1-4]$/.test(e.key)) rate(Number(e.key));
    } else if (x.kind === "q" && x.type === "mcq" && !result && /^[1-4]$/.test(e.key) && Number(e.key) <= (x.options as string[]).length) pick(Number(e.key) - 1);
    else if (e.key === "Enter" && !own) {
      e.preventDefault();
      if (x.kind === "read" || result) next(); else check();
    }
  };
  document.addEventListener("keydown", onKey);
  draw();
  return () => { stopped = true; document.removeEventListener("keydown", onKey); };
}
