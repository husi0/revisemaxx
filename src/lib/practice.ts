// Choosing practice questions and building the study plan. No database or browser in here, so both
// versions of the site use it and it can be tested on its own.

export type PoolQuestion = { id: string; topic: string; type: string; marks: number };
/** How a student has done on one question. streak counts full marks in a row. */
export type QuestionStat = { tries: number; streak: number };
export type Which = "any" | "new" | "wrong";
export type Kind = "both" | "mcq" | "written";

/** A question stays on the mistakes list until it is answered fully right twice in a row. */
export const RIGHT_TWICE = 2;
export const isMistake = (s: { streak: number; missed: boolean } | undefined) => !!s && s.missed && s.streak < RIGHT_TWICE;

export function shuffle<T>(list: T[], rnd: () => number = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Takes turns between the topics until the marks are reached, untried questions first. Multiple choice comes before written answers. */
export function pickQuestions<Q extends PoolQuestion>(pool: Q[], stats: Record<string, QuestionStat | undefined>, marks: number, rnd: () => number = Math.random): Q[] {
  const byTopic = new Map<string, Q[]>();
  const tried = (q: Q) => stats[q.id]?.tries ?? 0;
  for (const q of shuffle(pool, rnd).sort((a, b) => tried(a) - tried(b))) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q]);
  const queues = shuffle([...byTopic.values()], rnd);
  const out: Q[] = [];
  let total = 0;
  while (queues.some((x) => x.length)) {
    for (const queue of queues) {
      // the first question that still fits, so a 10 mark set never turns into 16 marks
      const at = queue.findIndex((q) => total + q.marks <= marks);
      if (at < 0) { queue.length = 0; continue; }
      const [q] = queue.splice(at, 1);
      out.push(q);
      total += q.marks;
    }
  }
  // the smallest question is worth more than the target: give one anyway
  if (!out.length && pool.length) out.push([...pool].sort((a, b) => a.marks - b.marks)[0]);
  const rank = (q: Q) => (q.type === "mcq" ? 0 : q.type === "matching" ? 1 : 2);
  return out.map((q, i) => ({ q, i })).sort((a, b) => rank(a.q) - rank(b.q) || a.i - b.i).map((x) => x.q);
}

// ---------- study plan ----------

export type PlanTopic = {
  key: string;
  subject: string;
  /** percent on the latest quiz, paper or practice, or null when there is none */
  last: number | null;
  /** already practised today, so it is not planned again today */
  today?: boolean;
};
export type TaskKind = "learn" | "fix" | "review" | "mock";
export type Task = { kind: TaskKind; subject: string; topic?: string; minutes: number };
export type PlanDay = { date: string; tasks: Task[] };
export type Plan = { days: PlanDay[]; studyDays: number; counts: Record<TaskKind, number>; left: number; needed: number };

export const SESSION = 30;
export const WEAK = 60;
export const SECURE = 80;
export const topicState = (last: number | null) => (last === null ? "new" : last < WEAK ? "weak" : last < SECURE ? "shaky" : "secure");

const DAY = 86_400_000;
const utc = (key: string) => Date.parse(`${key}T00:00:00Z`);
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const validDate = (key: string) => /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(utc(key)) && keyOf(utc(key)) === key;
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);

/** One topic from each subject in turn, so no subject waits until the end. */
function interleave(topics: PlanTopic[]) {
  const by = new Map<string, PlanTopic[]>();
  for (const t of topics) by.set(t.subject, [...(by.get(t.subject) ?? []), t]);
  const out: PlanTopic[] = [];
  for (let i = 0; [...by.values()].some((l) => i < l.length); i++) for (const l of by.values()) if (l[i]) out.push(l[i]);
  return out;
}

/**
 * Plans every study day from today until the day before the exam. Weak topics come first, then new ones.
 * Each topic comes back about a week later, and the last fifth of the days makes room for mock exams.
 * It is worked out again from the latest results each time, so a missed day never leaves a backlog.
 */
export function buildPlan(topics: PlanTopic[], today: string, exam: string, minutes: number, daysOff: number[] = []): Plan {
  const dates: string[] = [];
  for (let ms = utc(today); ms < utc(exam); ms += DAY) if (!daysOff.includes(new Date(ms).getUTCDay())) dates.push(keyOf(ms));
  const slots = Math.max(1, Math.floor(minutes / SESSION));
  const state = (s: string) => topics.filter((t) => topicState(t.last) === s);
  const queue: { t: PlanTopic; kind: TaskKind }[] = [
    ...interleave(state("weak")).map((t) => ({ t, kind: "fix" as const })),
    ...interleave(state("new")).map((t) => ({ t, kind: "learn" as const })),
  ];
  const subjects = [...new Set(topics.map((t) => t.subject))];
  const mockDays = dates.length >= 5 && subjects.length ? Math.min(21, Math.ceil(dates.length / 5)) : 0;
  const mockSlots = Math.min(2, slots);
  const main = queue.length;

  const rotation = interleave([...state("shaky"), ...state("secure")]);
  const reviews: { t: PlanTopic; from: number }[] = rotation.map((t, i) => ({ t, from: topicState(t.last) === "shaky" ? Math.floor(i / slots) : 7 + Math.floor(i / slots) }));
  const counts: Record<TaskKind, number> = { learn: 0, fix: 0, review: 0, mock: 0 };
  let mocks = 0;

  const days = dates.map((date, d) => {
    const tasks: Task[] = [];
    let free = slots;
    const used = new Set<string>();
    const push = (kind: TaskKind, t: PlanTopic) => {
      tasks.push({ kind, subject: t.subject, topic: t.key, minutes: SESSION });
      used.add(t.key);
      counts[kind]++;
      free--;
      reviews.push({ t, from: d + (kind === "review" ? 14 : 7) });
    };
    const blocked = (t: PlanTopic) => used.has(t.key) || (date === today && !!t.today);
    if (d >= dates.length - mockDays && (slots > 1 || (dates.length - d) % 2 === 1)) {
      tasks.push({ kind: "mock", subject: subjects[mocks++ % subjects.length], minutes: mockSlots * SESSION });
      counts.mock++;
      free -= mockSlots;
    }
    // with work still waiting, reviews get at most half the day, or every third day when a day is one session
    const cap = !queue.length ? free : slots > 1 ? Math.floor(slots / 2) : d % 3 === 2 ? 1 : 0;
    for (let n = 0; n < cap && free > 0; n++) {
      const at = reviews.findIndex((r) => r.from <= d && !blocked(r.t));
      if (at < 0) break;
      push("review", reviews.splice(at, 1)[0].t);
    }
    while (free > 0) {
      const at = queue.findIndex((x) => !blocked(x.t));
      if (at < 0) break;
      const [x] = queue.splice(at, 1);
      push(x.kind, x.t);
    }
    // nothing new left: bring the oldest reviews forward
    while (free > 0) {
      reviews.sort((a, b) => a.from - b.from);
      const at = reviews.findIndex((r) => !blocked(r.t));
      if (at < 0) break;
      push("review", reviews.splice(at, 1)[0].t);
    }
    return { date, tasks };
  });

  // sessions a day that would fit every new and weak topic, with a third kept for reviews and mock exams
  const needed = dates.length ? Math.ceil((main * 1.5) / dates.length) * SESSION : 0;
  return { days, studyDays: dates.length, counts, left: queue.length, needed: Math.max(SESSION, needed) };
}

/** How well a topic is known, from the latest result on each of its questions. A few right answers are too little to call it known. */
export function topicPercent(got: number, max: number): number | null {
  if (!max) return null;
  const pct = Math.round((got / max) * 100);
  return max < 4 && pct >= WEAK ? null : pct;
}

/** The new state of a question after an answer. redo replaces the answer that was just counted, when a student corrects their marks. */
export type Tally = { got: number; tries: number; streak: number; missed: boolean; prevStreak: number; prevMissed: boolean };
export function tally(old: Tally | null | undefined, got: number, max: number, redo = false): Tally {
  const again = redo && !!old;
  const streak = again ? old.prevStreak : (old?.streak ?? 0);
  const missed = again ? old.prevMissed : (old?.missed ?? false);
  const right = got >= max;
  return {
    got,
    tries: again ? old.tries : (old?.tries ?? 0) + 1,
    streak: right ? streak + 1 : 0,
    // off the list for good once it was right twice in a row
    missed: !right || (missed && streak + 1 < RIGHT_TWICE),
    prevStreak: streak,
    prevMissed: missed,
  };
}

// ---------- the choices on the practice page ----------

export const LENGTHS = [10, 20, 40];
export const MOCK_LENGTHS = [20, 40, 60, 90];
export const KINDS: [Kind, string][] = [["both", "everything"], ["mcq", "multiple choice"], ["written", "written answers"]];
export const WHICH: [Which, string][] = [["any", "all"], ["new", "not tried yet"], ["wrong", "my mistakes"]];
export const ofKind = (type: string, kind: Kind) => kind === "both" ? type !== "exam" : (kind === "mcq" ? type === "mcq" : type === "free");
export const ofWhich = (s: { streak: number; missed: boolean } | undefined, which: Which) => which === "any" || (which === "new" ? !s : isMistake(s));

// ---------- the planner page ----------

export const MINUTES = [30, 60, 90, 120, 180];
export const PLAN_LIMIT_DAYS = 1095;
export const TASK_LABEL: Record<TaskKind, string> = { fix: "fix", learn: "learn", review: "review", mock: "mock exam" };
export const WEEKDAYS: [number, string][] = [[1, "monday"], [2, "tuesday"], [3, "wednesday"], [4, "thursday"], [5, "friday"], [6, "saturday"], [0, "sunday"]];
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** "monday 4 january" */
export const dayName = (key: string) => {
  const d = new Date(utc(key));
  return `${WEEKDAYS.find(([n]) => n === d.getUTCDay())![1]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};
/** The day it is where the student is. */
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const many = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** The two sentences above a plan. */
export function planSummary(p: Plan, exam: string, today: string): string[] {
  const left = daysBetween(today, exam);
  const first = `${many(left, "day")} until ${dayName(exam)}, and you study on ${p.studyDays} of them.`;
  const parts = ([["fix", "weak topic"], ["learn", "new topic"], ["review", "review"], ["mock", "mock exam"]] as [TaskKind, string][]).filter(([k]) => p.counts[k]).map(([k, w]) => many(p.counts[k], w));
  const second = parts.length ? `The plan holds ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]}.` : "";
  const third = p.left ? `${many(p.left, "topic")} ${p.left === 1 ? "doesn't" : "don't"} fit. About ${p.needed} minutes a day would cover everything.` : "";
  return [first, second, third].filter(Boolean);
}
