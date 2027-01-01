// Collects what a session needs from the database. Answers never leave the server before a question is marked.
import { db } from "./db";
import { parse } from "./data";
import { asLevel, atLevel } from "./levels";
import { daysBetween } from "./practice";
import { planTopics } from "./results";
import type { SessionItem } from "./session-ui";
import { examDay, upcoming, type Exam } from "./setup";
import { buildToday, comesBack, forLevel, isDue, lessonParts, nextPart, noteFor, type Seen } from "./today";
import type { getUser } from "./session";

type User = NonNullable<Awaited<ReturnType<typeof getUser>>>;
type QuestionRow = { id: string; type: string; text: string; options: string; answer: string; explanation: string; marks: number; commandTerm: string };
type TopicRow = { slug: string; name: string; subject: { slug: string }; note: { content: string } | null };

const FREE_IN_LESSON = 2;
const day = (d: Date) => d.toISOString().slice(0, 10);
const place = (t: TopicRow) => ({ topic: t.name, href: `/subjects/${t.subject.slug}/${t.slug}` });
const notesOf = (t: TopicRow, level: string) => parse<string[]>(t.note?.content, []).filter((n) => forLevel(n, level));

/** The text that says what a question is about, with its right answer. Used on the server only. */
export function about(q: QuestionRow) {
  const right = q.type === "mcq" ? (parse<string[]>(q.options, [])[parse<number>(q.answer, -1)] ?? "") : "";
  return `${q.text} ${right} ${q.explanation}`;
}
function question(q: QuestionRow, t: TopicRow, notes: string[], step: string): SessionItem {
  const at = q.type === "matching" ? -1 : noteFor(notes, about(q));
  return { kind: "q", step, ...place(t), id: q.id, type: q.type, text: q.text, options: parse(q.options, []), marks: q.marks, command: q.commandTerm, note: notes[at] };
}

/** The student's own subjects. Without any, the ones in their study plan, then the ones they have practised. */
export async function ownSubjects(user: User): Promise<string[]> {
  const exams = parse<Exam[]>(user.exams, []);
  const sat = user.programme === "sat" || exams.some((e) => e.id === "sat") ? (await db.subject.findMany({ where: { programme: "sat" }, orderBy: { order: "asc" }, select: { slug: true } })).map((s) => s.slug) : [];
  const picked = parse<string[]>(user.subjects, []);
  const list = [...new Set([...(user.programme === "sat" ? [] : picked), ...sat])];
  if (list.length) return list;
  const plan = await db.studyPlan.findUnique({ where: { userId: user.id }, select: { subjects: true } });
  const planned = parse<string[]>(plan?.subjects, []);
  if (planned.length) return planned;
  const rows = await db.questionResult.findMany({ where: { userId: user.id }, select: { question: { select: { topic: { select: { subject: { select: { slug: true } } } } } } } });
  return [...new Set(rows.map((r) => r.question.topic.subject.slug))];
}

async function daysLeft(user: User, slugs: string[], today: string) {
  const plan = await db.studyPlan.findUnique({ where: { userId: user.id }, select: { examDate: true, subjects: true } });
  const exams = upcoming(parse<Exam[]>(user.exams, []), today);
  const planned = parse<string[]>(plan?.subjects, []);
  const until = (id: string) => { const e = exams.find((x) => x.id === id && x.date); return e ? daysBetween(today, examDay(e.date)) : null; };
  return Object.fromEntries(slugs.map((s) => {
    const own = until(s.startsWith("sat-") && user.programme !== "sat" ? "sat" : "main");
    const fromPlan = plan && planned.includes(s) ? daysBetween(today, plan.examDate) : null;
    return [s, own ?? (fromPlan !== null && fromPlan >= 0 ? fromPlan : null)];
  }));
}

export type TodaySession = { items: SessionItem[]; minutes: number; subjects: string[] };

export async function todayFor(user: User, slugs: string[]): Promise<TodaySession> {
  if (!slugs.length) return { items: [], minutes: 0, subjects: [] };
  const now = new Date(), today = day(now), levels = parse<Record<string, string>>(user.levels, {});
  const where = { topic: { subject: { slug: { in: slugs } } } };
  const [topics, rows, results, due, left] = await Promise.all([
    planTopics(user.id, slugs, levels),
    db.question.findMany({ where: { ...where, type: { not: "exam" } }, select: { id: true, type: true, marks: true, text: true, topic: { select: { slug: true, subject: { select: { slug: true } } } } } }),
    db.questionResult.findMany({ where: { userId: user.id, question: where }, select: { questionId: true, streak: true, missed: true, updatedAt: true } }),
    db.flashcardProgress.findMany({ where: { userId: user.id, nextReviewDate: { lte: now }, flashcard: where }, orderBy: { nextReviewDate: "asc" }, take: 20, select: { flashcardId: true } }),
    daysLeft(user, slugs, today),
  ]);
  const seen: Record<string, Seen> = Object.fromEntries(results.map((r) => [r.questionId, { streak: r.streak, missed: r.missed, at: r.updatedAt.getTime() }]));
  const set = buildToday({
    cards: due.map((d) => d.flashcardId),
    questions: rows.filter((q) => forLevel(q.text, asLevel(levels[q.topic.subject.slug]))).map((q) => ({ id: q.id, type: q.type, marks: q.marks, topic: `${q.topic.subject.slug}/${q.topic.slug}` })),
    seen, topics, daysLeft: left, now: now.getTime(), day: Math.floor(now.getTime() / 86_400_000),
  });

  const include = { topic: { include: { subject: { select: { slug: true } }, note: { select: { content: true } } } } };
  const [cards, questions] = await Promise.all([
    db.flashcard.findMany({ where: { id: { in: set.cards } }, include }),
    db.question.findMany({ where: { id: { in: [...set.back, ...set.weak] } }, include }),
  ]);
  const levelOf = (t: TopicRow) => asLevel(levels[t.subject.slug]);
  const items: SessionItem[] = set.cards.flatMap((id) => {
    const c = cards.find((x) => x.id === id);
    return c ? [{ kind: "card" as const, step: "flashcards", ...place(c.topic), id, front: c.front, back: c.back }] : [];
  });
  for (const [ids, step] of [[set.back, "back again"], [set.weak, "weak topics"]] as const)
    for (const id of ids) {
      const q = questions.find((x) => x.id === id);
      if (q) items.push(question(q, q.topic, notesOf(q.topic, levelOf(q.topic)), step));
    }
  if (set.fresh) {
    const [s, t] = set.fresh.split("/");
    items.push(...(await freshPart(s, t, asLevel(levels[s]), seen)));
  }
  return { items, minutes: set.minutes, subjects: slugs };
}

const lessonTopic = (subject: string, topic: string) =>
  db.topic.findFirst({ where: { slug: topic, subject: { slug: subject } }, include: { subject: { select: { slug: true } }, note: { select: { content: true } }, questions: { where: { type: { not: "exam" } }, orderBy: { order: "asc" } } } });

/** The first part of a new topic: two or three notes and up to four questions on them. */
async function freshPart(subject: string, topic: string, level: string, seen: Record<string, Seen>): Promise<SessionItem[]> {
  const t = await lessonTopic(subject, topic);
  if (!t) return [];
  const notes = notesOf(t, level), questions = t.questions.filter((q) => forLevel(q.text, level));
  const part = nextPart(lessonParts(notes, questions.map((q) => ({ id: q.id, type: q.type, text: about(q) }))).parts, seen);
  if (!part) return [];
  return [
    { kind: "read", step: "something new", ...place(t), notes: part.notes.map((i) => notes[i]) },
    ...part.questions.filter((id) => !seen[id]).slice(0, 4).map((id) => question(questions.find((q) => q.id === id)!, t, notes, "something new")),
  ];
}

/** The whole topic, a part at a time. With due it is only the questions that have come back. */
export async function lessonFor(userId: string | undefined, subject: string, topic: string, level: string, due: boolean): Promise<SessionItem[]> {
  const t = await lessonTopic(subject, topic);
  if (!t) return [];
  const notes = notesOf(t, level), questions = t.questions.filter((q) => forLevel(q.text, level));
  const get = (id: string, step: string) => question(questions.find((q) => q.id === id)!, t, notes, step);
  if (due) return (await dueIn(userId, t.id)).due.filter((id) => questions.some((q) => q.id === id)).map((id) => get(id, "back again"));
  const { parts, last } = lessonParts(notes, questions.map((q) => ({ id: q.id, type: q.type, text: about(q) })));
  const written = last.filter((id) => questions.find((q) => q.id === id)!.type === "free").slice(0, FREE_IN_LESSON);
  return [
    ...parts.flatMap((p, i): SessionItem[] => {
      const step = parts.length > 1 ? `part ${i + 1}` : "read and answer";
      return [{ kind: "read", step, ...place(t), notes: p.notes.map((n) => notes[n]) }, ...p.questions.map((id) => get(id, step))];
    }),
    ...[...last.filter((id) => !written.includes(id) && questions.find((q) => q.id === id)!.type === "matching"), ...written].map((id) => get(id, "in your own words")),
  ];
}

/** Which questions of a topic have come back, and the day the next one will. */
export async function dueIn(userId: string | undefined, topicId: string): Promise<{ due: string[]; tried: number; next: string | null }> {
  if (!userId) return { due: [], tried: 0, next: null };
  const rows = await db.questionResult.findMany({ where: { userId, question: { topicId, type: { not: "exam" } } }, select: { questionId: true, streak: true, missed: true, updatedAt: true } });
  const now = Date.now(), seen = rows.map((r) => ({ id: r.questionId, streak: r.streak, missed: r.missed, at: r.updatedAt.getTime() }));
  const later = seen.filter((s) => !isDue(s, now)).map(comesBack);
  return { due: seen.filter((s) => isDue(s, now)).sort((a, b) => comesBack(a) - comesBack(b)).map((s) => s.id), tried: rows.length, next: later.length ? day(new Date(Math.min(...later))) : null };
}

/** True once a daily set was finished today. */
export async function doneToday(userId: string) {
  const from = new Date(`${day(new Date())}T00:00:00Z`);
  return (await db.practiceSession.count({ where: { userId, mode: "daily", createdAt: { gte: from } } })) > 0;
}

/** An exam-style question from these subjects, one the student hasn't done if there is one. */
export async function suggestWritten(userId: string, slugs: string[], levels: Record<string, string>) {
  const rows = await db.question.findMany({ where: { type: "exam", topic: { subject: { slug: { in: slugs } } } }, select: { text: true, marks: true, results: { where: { userId }, select: { id: true } }, topic: { select: { slug: true, name: true, subject: { select: { slug: true } } } } } });
  const fit = rows.filter((r) => atLevel(r.topic.subject.slug, [r.topic], levels[r.topic.subject.slug]).length);
  const pool = fit.some((r) => !r.results.length) ? fit.filter((r) => !r.results.length) : fit;
  const q = pool[Math.floor(Math.random() * pool.length)];
  return q ? { title: q.text, marks: q.marks, href: `/subjects/${q.topic.subject.slug}/${q.topic.slug}/written` } : null;
}
