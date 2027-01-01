// Saves and reads how a student did on each question.
import { db } from "./db";
import { parse, type QuestionForClient } from "./data";
import type { Marked } from "./marking";
import { atLevel } from "./levels";
import { RIGHT_TWICE, tally, topicPercent, type PlanTopic } from "./practice";
import { gapDays } from "./today";

/** Gives back how many days it takes until each question comes back. */
export async function recordResults(userId: string, marked: Marked[], redo: boolean) {
  const old = await db.questionResult.findMany({ where: { userId, questionId: { in: marked.map((m) => m.questionId) } } });
  const days: Record<string, number> = {};
  await db.$transaction(
    marked.map((m) => {
      const data = { ...tally(old.find((o) => o.questionId === m.questionId), m.marksAwarded, m.marks, redo), max: m.marks };
      days[m.questionId] = gapDays(data.streak);
      return db.questionResult.upsert({
        where: { userId_questionId: { userId, questionId: m.questionId } },
        update: data,
        create: { userId, questionId: m.questionId, ...data },
      });
    }),
  );
  return days;
}

export const isOpenMistake = { missed: true, streak: { lt: RIGHT_TWICE } } as const;
export const mistakeCount = (userId: string) => db.questionResult.count({ where: { userId, ...isOpenMistake } });

export type PracticeQuestion = QuestionForClient & { topicId: string; topicName: string };
type Row = { id: string; type: string; text: string; options: string; marks: number; commandTerm: string; topicId: string; topic: { name: string } };
/** Question text and options only. Answers and mark schemes stay on the server. */
export const forClient = (q: Row): PracticeQuestion => ({
  id: q.id, type: q.type, text: q.text, options: parse(q.options, []), marks: q.marks, commandTerm: q.commandTerm, topicId: q.topicId, topicName: q.topic.name,
});

/** Every topic of the subjects with the latest percentage and the day it was last practised. */
export async function planTopics(userId: string, slugs: string[], levels: Record<string, string> = {}): Promise<(PlanTopic & { slug: string; name: string; at: string | null })[]> {
  if (!slugs.length) return [];
  const where = { topic: { subject: { slug: { in: slugs } } } };
  const [topics, results, attempts] = await Promise.all([
    db.topic.findMany({ where: { subject: { slug: { in: slugs } }, note: { isNot: null } }, orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { id: true, slug: true, name: true, subject: { select: { slug: true } } } }),
    db.questionResult.findMany({ where: { userId, question: { ...where, type: { not: "exam" } } }, select: { got: true, max: true, updatedAt: true, question: { select: { topicId: true } } } }),
    db.quizAttempt.findMany({ where: { userId, ...where }, orderBy: { createdAt: "asc" }, select: { topicId: true, score: true, maxScore: true, createdAt: true } }),
  ]);
  const sums = new Map<string, { got: number; max: number; at: Date }>();
  for (const r of results) {
    const s = sums.get(r.question.topicId) ?? { got: 0, max: 0, at: r.updatedAt };
    sums.set(r.question.topicId, { got: s.got + r.got, max: s.max + r.max, at: r.updatedAt > s.at ? r.updatedAt : s.at });
  }
  // scores from before single questions were saved
  const old = new Map(attempts.filter((a) => !sums.has(a.topicId)).map((a) => [a.topicId, { got: a.score, max: a.maxScore, at: a.createdAt }]));
  return topics.filter((t) => atLevel(t.subject.slug, [t], levels[t.subject.slug]).length).map((t) => {
    const s = sums.get(t.id) ?? old.get(t.id);
    return { key: `${t.subject.slug}/${t.slug}`, subject: t.subject.slug, slug: t.slug, name: t.name, last: s ? topicPercent(s.got, s.max) : null, at: s ? s.at.toISOString() : null };
  });
}
