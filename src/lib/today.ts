// Today's revision and the learning loop: which cards and questions come up, and when a question comes back.
// No database or browser in here, so both versions of the site use it and it can be tested on its own.
import { RIGHT_TWICE, shuffle, topicState } from "./practice";

const DAY = 86_400_000;
/** How a saved score is called in the list on the dashboard. */
export const MODE_NAME: Record<string, string> = { daily: "today’s set", learn: "learning", written: "full answer" };
export const TODAY_MINUTES = 20;

// ---------- when a question comes back ----------

export type Seen = { streak: number; missed: boolean; at: number };
/** Days until a question comes back: missed, right once, right twice in a row, right more often. */
export const GAPS = [3, 7, 21, 60];
export const gapDays = (streak: number) => GAPS[Math.min(Math.max(0, streak), GAPS.length - 1)];
export const comesBack = (s: Seen) => s.at + gapDays(s.streak) * DAY;
/** Half a day of slack, so an answer from late in the evening is ready again in the morning. */
export const isDue = (s: Seen | undefined, now: number) => !!s && comesBack(s) - DAY / 2 <= now;

/** The four steps on every topic page. */
export const LOOP: [string, string][] = [
  ["read a little", "two or three notes at a time"],
  ["answer from memory", "with the notes hidden"],
  ["see why", "and the line in the notes to go back to"],
  ["get it again", "in 3 days if you missed it, later if you didn’t"],
];

// ---------- which note a question belongs to ----------

const COMMON = new Set("that this with from have which when what does into than then them they their there these those will would could should because only more most less each other some such also both between about after before under over where while whose your same very many much make makes made used uses using gives give given called".split(" "));
const words = (s: string) =>
  new Set((s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\\[a-z]+/g, " ").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 4 && !COMMON.has(w)).map((w) => w.slice(0, 6)));

/** The note that shares the most telling words with a question, or -1 when none is close enough. */
export function noteFor(notes: string[], text: string): number {
  const all = notes.map(words), mine = words(text);
  let best = -1, top = 0;
  all.forEach((w, i) => {
    let score = 0, shared = 0;
    for (const x of mine) if (w.has(x)) { shared++; score += Math.log(1 + notes.length / all.filter((y) => y.has(x)).length); }
    if (shared >= 2 && score > top) { top = score; best = i; }
  });
  return best;
}

/** A line or question that only HL students need starts with "(HL)". */
export const forLevel = (text: string, level: string) => level !== "SL" || !text.startsWith("(HL)");

// ---------- one topic, a bit at a time ----------

/** note is the index of the note it belongs to, when that was worked out before. */
export type LessonQuestion = { id: string; type: string; text: string; note?: number };
export type Part = { notes: number[]; questions: string[] };
/**
 * Splits a topic into short parts: two or three notes to read, then the questions about them.
 * The written questions come last, when all the notes are behind you.
 */
export function lessonParts(notes: string[], questions: LessonQuestion[]): { parts: Part[]; last: string[] } {
  const size = notes.length > 6 ? 3 : 2;
  const parts: Part[] = [];
  notes.forEach((_, i) => (i % size === 0 ? parts.push({ notes: [i], questions: [] }) : parts.at(-1)!.notes.push(i)));
  const loose: string[] = [];
  for (const q of questions.filter((x) => x.type === "mcq")) {
    const at = q.note ?? noteFor(notes, q.text);
    if (at < 0) loose.push(q.id);
    else parts[Math.floor(at / size)].questions.push(q.id);
  }
  // a question that fits no single note waits until everything has been read
  if (parts.length) parts.at(-1)!.questions.push(...loose);
  // notes with no question of their own are read together with the next ones
  const out: Part[] = [];
  let waiting: number[] = [];
  for (const p of parts) {
    if (!p.questions.length) { waiting.push(...p.notes); continue; }
    out.push({ notes: [...waiting, ...p.notes], questions: p.questions });
    waiting = [];
  }
  if (waiting.length) {
    if (out.length) out.at(-1)!.notes.push(...waiting);
    else out.push({ notes: waiting, questions: [] });
  }
  return { parts: out, last: questions.filter((x) => x.type !== "mcq").map((x) => x.id) };
}

// ---------- today's revision ----------

export type TodayQuestion = { id: string; topic: string; type: string; marks: number };
export type TodayTopic = { key: string; subject: string; last: number | null };
export type TodayInput = {
  /** cards the student has reviewed before that are due, longest waiting first */
  cards: string[];
  questions: TodayQuestion[];
  seen: Record<string, Seen | undefined>;
  /** the topics of the student's subjects, in course order */
  topics: TodayTopic[];
  /** days until the exam of each subject, or null when it isn't known */
  daysLeft: Record<string, number | null>;
  now: number;
  /** goes up by one every day, so another subject comes first tomorrow */
  day: number;
  minutes?: number;
  rnd?: () => number;
};
export type TodaySet = { cards: string[]; back: string[]; weak: string[]; fresh: string | null; minutes: number };

const CARD = 0.5;
/** The last two weeks are for what was already learned. */
const NO_NEW = 14;
/** Room for a short note and the questions on it. */
export const FRESH_MINUTES = 6;
export const minutesFor = (q: { type: string; marks: number }) => (q.type === "mcq" ? 1 : q.type === "matching" ? 2 : q.marks);

/** Subjects take turns from day to day. One with an exam in the next two weeks goes first. */
export function subjectOrder(subjects: string[], daysLeft: Record<string, number | null>, day: number) {
  const n = subjects.length;
  const turned = subjects.map((_, i) => subjects[(i + (((day % n) + n) % n)) % n]);
  const soon = (s: string) => { const d = daysLeft[s]; return d !== null && d !== undefined && d <= NO_NEW ? d : 1e6; };
  return turned.map((s, i) => ({ s, i })).sort((a, b) => soon(a.s) - soon(b.s) || a.i - b.i).map((x) => x.s);
}

/**
 * About twenty minutes: cards that are due, questions that come back, then weak topics, and a bit of a new topic
 * when there is room. Time that one part doesn't need goes to the next.
 */
export function buildToday(input: TodayInput): TodaySet {
  const { questions, seen, now, rnd = Math.random, minutes = TODAY_MINUTES } = input;
  const order = subjectOrder([...new Set(input.topics.map((t) => t.subject))], input.daysLeft, input.day);
  // one topic from each subject in turn
  const turns = (list: TodayTopic[]) => {
    const by = order.map((s) => list.filter((t) => t.subject === s));
    const out: TodayTopic[] = [];
    for (let i = 0; by.some((l) => i < l.length); i++) for (const l of by) if (l[i]) out.push(l[i]);
    return out;
  };
  // a topic with some answers but too few to judge isn't new, it needs more questions
  const touched = new Set(questions.filter((q) => seen[q.id]).map((q) => q.topic));
  const state = (t: TodayTopic) => { const s = topicState(t.last); return s === "new" && touched.has(t.key) ? "shaky" : s; };
  const fresh = turns(input.topics.filter((t) => state(t) === "new"));
  const known = [...turns(input.topics.filter((t) => state(t) === "weak")), ...turns(input.topics.filter((t) => state(t) === "shaky"))];
  const next = fresh.find((t) => { const d = input.daysLeft[t.subject]; return d === null || d === undefined || d > NO_NEW; }) ?? (known.length ? undefined : fresh[0]);

  let left = minutes;
  const mine = new Set(input.topics.map((t) => t.key));
  const cards = input.cards.slice(0, Math.floor(minutes / 4 / CARD));
  left -= cards.length * CARD;
  const kept = next ? Math.min(FRESH_MINUTES, left) : 0;

  const used = new Set<string>();
  const take = (list: TodayQuestion[], room: number) => {
    const out: string[] = [];
    for (const q of list) {
      const m = minutesFor(q);
      if (used.has(q.id) || m > room || m > left - kept) continue;
      used.add(q.id);
      out.push(q.id);
      room -= m;
      left -= m;
    }
    return out;
  };

  const open = (q: TodayQuestion) => { const s = seen[q.id]; return !!s && s.missed && s.streak < RIGHT_TWICE; };
  const due = questions.filter((q) => mine.has(q.topic) && isDue(seen[q.id], now)).sort((a, b) => Number(open(b)) - Number(open(a)) || comesBack(seen[a.id]!) - comesBack(seen[b.id]!));
  const back = take(due, minutes * 0.4);

  // two topics at a time, so they stick, with questions the student hasn't had before the ones they have
  const weak: string[] = [];
  for (const t of known) {
    if (left - kept < 1) break;
    const list = shuffle(questions.filter((q) => q.topic === t.key), rnd).filter((q) => !seen[q.id] || now - seen[q.id]!.at > DAY / 2);
    weak.push(...take(list.sort((a, b) => Number(!!seen[a.id]) - Number(!!seen[b.id])), Math.max(4, minutes * 0.25)));
  }
  // time to spare: more of what is due
  back.push(...take(due, left));
  return { cards, back, weak, fresh: next?.key ?? null, minutes: Math.round(minutes - left + kept) };
}

/** A new topic starts with the first part that still has questions the student hasn't answered. */
export function nextPart(parts: Part[], seen: Record<string, unknown>) {
  return parts.find((p) => p.questions.some((q) => !seen[q])) ?? null;
}
