// The front page under the first screen. One copy for both versions, so they can't drift apart.
import { GRADERS } from "./graders";
import { mapHtml, toolsHtml, worldsHtml, type MapData, type Programme, type WorldSubject } from "./worlds";
import { SITE } from "./site";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const num = (n: number) => `<span data-count="${n}">${n.toLocaleString("en-GB")}</span>`;

export const HERO = {
  words: ["learn", "it,", "practise", "it,", "*walk", "*in", "*ready."],
  lead: "Notes, questions, flashcards, mock exams and coursework checklists for Pre-DP, MYP, DP and the SAT. All of it is free.",
};

const FAQ = (accounts: boolean, ai: boolean): [string, string][] => [
  ["Is it free?", "Yes. Every subject, quiz, mock exam, flashcard and grader is free. There is no trial, and we never ask for a card."],
  ...(accounts
    ? ([["Do I need an account?", "No. You can read notes, take quizzes and use the graders without one. An account saves your scores, streak, flashcards and study plan, and puts your own subjects first."]] as [string, string][])
    : ([["Where is my progress saved?", "In this browser. There are no accounts, and nothing is sent to us. You can download a copy on the profile page."]] as [string, string][])),
  ["Are these real past papers?", "No. Past papers belong to the IB and the College Board. Our questions were written for this site, with the help of AI tools, in the style of the exams. Examiners haven't checked them, so ask your teacher if something looks wrong."],
  ["Do the graders use AI?", ai
    ? "The score doesn't. You mark your own draft against a checklist, and the site adds it up. If you have an account, you can also paste part of your draft and ask an AI for comments. It gives no mark, and it can be wrong."
    : "No. You mark your own draft against a checklist for each criterion. The site adds it up and shows what to fix first. Your essay is never uploaded."],
  ["What is Pre-DP?", "The year before the IB Diploma. The IB doesn't publish one Pre-DP syllabus, so ours is a bridge that schools can adapt. It covers what DP courses expect you to know on day one."],
  ["How does the ready check choose its questions?", "Each DP topic is linked to the earlier topics it relies on. The links are our own, based on the subject guides. The check asks about six questions from those topics and tells you which ones to fix."],
  ["How do the flashcards work?", "They use spaced repetition. Rate how well you knew a card. The better you know it, the longer it stays away before the next review."],
  ["Is this made by the IB?", "No. ReviseMaxx is independent and not affiliated with the IB or the College Board. Each subject page links to the official guide."],
];

export type HomeData = {
  ai?: boolean; // AI comments are switched on
  accounts: boolean;
  loggedIn: boolean;
  programme: Programme;
  worlds: Record<Programme, { subjects: WorldSubject[]; topics: number }>;
  stats: { topics: number; questions: number; flashcards: number };
  map: MapData;
  /** the DP topic whose ready check the page offers */
  ready: string;
  link: (path: string) => string;
};

/** A picture made of the site's own shapes. Always marked as an example. */
const art = (label: string, body: string) => `<div class="f-art card strong" data-tilt aria-hidden="true"><p class="small mut f-tag">${label}</p>${body}</div>`;

const MOCK = art("example result",
  `<p class="f-score"><b>41</b><span class="mut"> of 50</span></p>` +
  [["multiple choice", 0.9], ["short answers", 0.8], ["long answers", 0.62]].map(([n, w], i) => `<p class="f-line small"><span>${n}</span><i class="f-bar" style="--w:${w};--i:${i}"></i></p>`).join("") +
  `<p class="small f-note">4 questions went on your mistakes list</p>`);
const COURSE = art("example checklist",
  [["Research design", 5, 6], ["Data analysis", 4, 6], ["Conclusion", 5, 6], ["Evaluation", 2, 6]].map(([n, g, m], i) => `<p class="f-line small"><span class="f-name">${n}</span><i class="f-bar" style="--w:${Number(g) / Number(m)};--i:${i}"></i><b>${g}/${m}</b></p>`).join("") +
  `<p class="small f-note">fix first: say how much each weakness changed the result</p>`);
const WEEK = art("example week",
  `<div class="f-week">${[["mon", 0.6], ["tue", 0.6], ["wed", 1], ["thu", 0.6], ["fri", 0], ["sat", 1], ["sun", 0.8]].map(([d, h], i) => `<span><i style="--h:${h};--i:${i}"></i>${d}</span>`).join("")}</div>` +
  `<p class="small f-note">friday off, 124 days to go</p>`);

const feature = (title: string, text: string, list: [string, string, string][], picture: string, flip = false) =>
  `<section class="section feature${flip ? " f-flip" : ""}"><div><h2>${title}</h2><p class="mut">${text}</p><ul class="f-links">` +
  list.map(([name, more, to]) => `<li><a href="${to}"><b>${name}</b><span class="mut small">${more}</span></a></li>`).join("") + `</ul></div>${picture}</section>`;

export function homeHtml(d: HomeData) {
  const L = d.link, ee = GRADERS.filter((g) => g.group === "core").length;
  return (
    `<section class="section"><h2>pick your programme</h2>` + worldsHtml(d.programme, d.worlds, (p) => L(`/subjects?programme=${p}`)) +
    `<p class="mut small" style="margin-top:1.2rem">In all: ${num(d.stats.topics)} topics, ${num(d.stats.questions)} practice questions and ${num(d.stats.flashcards)} flashcards, all written for this site.</p></section>` +

    `<section class="section"><h2>learn every topic your way</h2><p class="mut mid">Each topic has the same six tools. Read it, go through it slowly, or test yourself straight away.</p>` + toolsHtml() + `</section>` +

    feature("practise like it’s exam day", "Every answer gets marked, and the ones you miss come back until you get them right twice.", [
      ["practice questions", "choose the topics, the type and how many", L("/practice")],
      ["mock exams", "20 to 90 minutes against the clock", L("/practice?mode=mock")],
      ["exam-style questions", "write a full answer and check it point by point", L("/written")],
      ["your mistakes", "try again what you got wrong", L("/mistakes")],
    ], MOCK) +

    feature("check your coursework before your teacher does", "Go through your draft criterion by criterion and see what to fix first. You do the marking, and your answers stay in your browser.", [
      ["extended essay", "five criteria, out of 30", L("/graders/extended-essay")],
      ["TOK essay and exhibition", "each out of 10", L("/graders/tok-essay")],
      ["internal assessments", `${GRADERS.length - ee} checklists, from science to the English oral`, L("/graders")],
      ["guides", "deadlines, word limits and common mistakes", L("/guides")],
    ], COURSE, true) +

    `<section class="section"><h2>find the gaps under each dp subject</h2><p class="mut mid">Every DP topic takes some earlier topics for granted. Those are on the left, DP subjects on the right. Pick any name to see what it is tied to, or take a ready check to find what you are missing.</p>` +
    mapHtml(d.map, "Physics") +
    `<div class="row"><a class="btn accent" href="${L("/bridge")}">build my bridge plan</a><a class="btn ghost" href="${L(d.ready)}">try a ready check</a></div></section>` +

    feature("know what to do today", "Tell the planner when your exam is and how long you have. It spreads your subjects over the days that are left.", [
      ["today’s revision", "20 minutes, picked from what you need most", L("/today")],
      ["study planner", "a plan for every day until your exam", L("/planner")],
      ["focus timer", "work and break rounds, with nothing else on the screen", L("/focus")],
      ["dashboard", "scores, streak and cards due", L("/dashboard")],
      ["grade calculator", "what your marks add up to", L("/calculator")],
    ], WEEK) +

    `<section class="section about"><div><h2>about us</h2></div><div class="study"><p>ReviseMaxx is a free, independent revision site${SITE.operator ? ` run by ${esc(SITE.operator)}` : ""}. It has no ads and nothing to buy.</p>` +
    `<p>It started from one idea: a hard topic is often hard because of an older one that never quite made sense. So the site links topics together and helps you go back and fix the right thing.</p>` +
    `<p><a href="${L("/about")}">More about the site and how it is made</a></p></div></section>` +

    `<section class="section"><h2>questions</h2><div class="faq mid">` +
    FAQ(d.accounts, !!d.ai).map(([q, a]) => `<details><summary class="study">${esc(q)}</summary><p class="mut">${esc(a)}</p></details>`).join("") + `</div></section>` +

    `<section class="last-call"><h2>${d.loggedIn ? "ready for the next topic?" : "start with one topic"}</h2><div class="row">` +
    (d.accounts && !d.loggedIn ? `<a class="btn" href="${L("/signup")}">get started for free</a>` : "") +
    `<a class="btn${d.accounts && !d.loggedIn ? " plain" : ""}" href="${L("/subjects")}">browse subjects</a></div></section>`
  );
}
