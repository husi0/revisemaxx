// The questions after sign up. No database or browser in here, so it can be tested on its own.
import { PLAN_LIMIT_DAYS, dayName, daysBetween, validDate } from "./practice";
import type { Programme } from "./worlds";

export const COURSES: { id: Programme; name: string; line: string; ib: boolean }[] = [
  { id: "dp", name: "DP", line: "the two diploma years", ib: true },
  { id: "pre-dp", name: "Pre-DP", line: "the year before the diploma", ib: true },
  { id: "myp", name: "MYP", line: "middle years, 1 to 5", ib: true },
  { id: "sat", name: "SAT", line: "the digital SAT, without the IB", ib: false },
];
export const GRADES: [string, string][] = [["6", "grade 6"], ["7", "grade 7"], ["8", "grade 8"], ["9", "grade 9"], ["10", "grade 10"], ["11", "grade 11"], ["12", "grade 12"], ["other", "something else"]];
export const LEARNING: { id: string; name: string; does: string }[] = [
  { id: "questions", name: "doing practice questions", does: "practice questions" },
  { id: "notes", name: "reading notes", does: "reading notes" },
  { id: "videos", name: "watching videos", does: "videos" },
  { id: "flashcards", name: "testing myself with flashcards", does: "flashcards" },
  { id: "tutor", name: "working with a tutor", does: "a tutor" },
];
/** Minutes a day, which is what the planner counts in, and how that sounds as hours a week. */
export const HOURS: [number, string, string][] = [[30, "3 to 4", "3 to 4 hours a week"], [60, "7", "about 7 hours a week"], [90, "10", "about 10 hours a week"], [120, "14", "about 14 hours a week"], [180, "20+", "20 hours a week or more"]];
export type Level = "SL" | "HL" | "";
export const LEVELS: [Level, string][] = [["SL", "standard level (SL)"], ["HL", "higher level (HL)"], ["", "I'm not sure yet"]];

// ---------- exams ----------

/** "main" is the exam of the student's own programme. The date is a day, only a month ("2029-05"), or empty until they know. */
export type Exam = { id: string; date: string; mock?: boolean };
const MAIN: Record<string, string> = { "pre-dp": "final IB exams", myp: "final IB exams", dp: "final IB exams", sat: "SAT" };
export const examName = (e: Exam, programme: string) => (e.id === "main" ? MAIN[programme] ?? "exam" : "SAT") + (e.mock ? " mock" : "");
const isMonth = (d: string) => /^\d{4}-(05|11)$/.test(d);
/** The first day of the month when only the month is known. */
export const examDay = (d: string) => (isMonth(d) ? `${d}-01` : d);
export const sessionName = (d: string) => `${d.endsWith("05") ? "May" : "November"} ${d.slice(0, 4)}`;
export const showDate = (d: string) => (isMonth(d) ? sessionName(d) : dayName(d));

const YEARS: Record<string, number> = { dp: 4, "pre-dp": 5, myp: 8 };
/** The IB has exams in May and November. Lists the ones still to come, one row for each year. */
export function sessions(programme: string, today: string): [string, string[]][] {
  const from = Number(today.slice(0, 4));
  return Array.from({ length: YEARS[programme] ?? 4 }, (_, i) => String(from + i))
    .map((y): [string, string[]] => [y, [`${y}-05`, `${y}-11`].filter((s) => examDay(s) > today)])
    .filter(([, list]) => list.length);
}
export const validSession = (d: string, programme: string, today: string) => sessions(programme, today).some(([, list]) => list.includes(d));
export function nearDay(date: string, today: string) {
  const n = validDate(date) ? daysBetween(today, date) : -1;
  return n >= 0 && n <= PLAN_LIMIT_DAYS + 1;
}

/** Exams that are still to come, soonest first, then the ones with no date yet. */
export function upcoming(exams: Exam[], today: string) {
  return exams
    .map((e) => ({ ...e, days: e.date ? daysBetween(today, examDay(e.date)) : null }))
    .filter((e) => e.days === null || e.days >= 0)
    .sort((a, b) => (a.days ?? 1e9) - (b.days ?? 1e9));
}
/** Months for an exam that is far away and has no exact day, days for the rest. */
export function timeLeft(date: string, days: number) {
  if (isMonth(date) && days > 60) return `${Math.round(days / 30.44)} months`;
  return days === 0 ? "today" : days === 1 ? "tomorrow" : `${days} days`;
}

// ---------- subjects ----------

export const GROUPS = ["language A", "language B", "humanities", "sciences", "mathematics"];
const BY_NAME: Record<string, number> = { "language and literature": 0, "language acquisition": 1, "individuals and societies": 2, sciences: 3, mathematics: 4 };
const PRE_DP: Record<string, number> = {
  "pre-dp-azerbaijani-language-and-literature": 0, "pre-dp-english-language-acquisition": 1, "pre-dp-spanish-language-acquisition": 1, "pre-dp-business-management": 2,
  "pre-dp-economics": 2, "pre-dp-global-politics": 2, "pre-dp-science-foundations": 3, "pre-dp-computer-science": 3, "pre-dp-design": 3, "pre-dp-math-foundations": 4,
};
type Row = { slug: string; name: string; programme: string; group: string };
/** One line on the subjects screen. Maths has a separate course for each level, so its level decides the subject. */
export type Choice = { key: string; name: string; group: number; slugs: Partial<Record<Level, string>>; levels: Level[] };

export function choices(subjects: Row[], programme: string): Choice[] {
  const out = new Map<string, Choice>();
  for (const s of subjects) {
    if (s.programme !== programme || programme === "sat") continue;
    const group = programme === "pre-dp" ? PRE_DP[s.slug] : BY_NAME[s.group.toLowerCase()];
    if (group === undefined) continue;
    const own = s.slug.match(/^(.*)-(sl|hl)$/);
    const key = own ? own[1] : s.slug;
    const c = out.get(key) ?? { key, name: s.name.replace(/ (SL|HL)$/, "").replace(/^MYP /, ""), group, slugs: {}, levels: [] };
    if (own) {
      const level = own[2].toUpperCase() as Level;
      c.slugs[level] = s.slug;
      c.slugs[""] ??= s.slug;
      c.levels = c.slugs.SL && c.slugs.HL ? ["SL", "HL", ""] : [level];
    } else {
      c.slugs = { SL: s.slug, HL: s.slug, "": s.slug };
      c.levels = programme === "dp" ? ["SL", "HL", ""] : [];
    }
    out.set(key, c);
  }
  return [...out.values()].sort((a, b) => a.group - b.group);
}
export const firstLevel = (c: Choice): Level => (c.levels.length === 1 ? c.levels[0] : "");

/** What was picked, by choice, from the saved subjects and levels. */
export function pickedFrom(list: Choice[], subjects: string[], levels: Record<string, Level>) {
  const out: Record<string, Level> = {};
  for (const c of list) {
    const slug = [...new Set(Object.values(c.slugs))].find((s) => subjects.includes(s));
    if (slug) out[c.key] = levels[slug] ?? firstLevel(c);
  }
  return out;
}
/** The subjects and levels to save. Anything unknown is left out. */
export function savedFrom(list: Choice[], picked: Record<string, string>) {
  const subjects: string[] = [], levels: Record<string, Level> = {};
  for (const c of list) {
    if (!Object.hasOwn(picked, c.key)) continue;
    const level = c.levels.includes(picked[c.key] as Level) ? (picked[c.key] as Level) : firstLevel(c);
    const slug = c.slugs[level]!;
    subjects.push(slug);
    if (level) levels[slug] = level;
  }
  return { subjects, levels };
}
