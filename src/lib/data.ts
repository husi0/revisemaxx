import { notFound } from "next/navigation";
import { db } from "./db";

export const parse = <T,>(s: string | null | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

export async function siteStats() {
  const [subjects, topics, questions, flashcards] = await Promise.all([
    db.subject.count(),
    db.topic.count({ where: { note: { isNot: null } } }),
    db.question.count(),
    db.flashcard.count(),
  ]);
  return { subjects, topics, questions, flashcards };
}

export async function getTopic(subjectSlug: string, topicSlug: string) {
  const subject = await db.subject.findUnique({ where: { slug: subjectSlug } });
  if (!subject) notFound();
  const topic = await db.topic.findUnique({
    where: { subjectId_slug: { subjectId: subject.id, slug: topicSlug } },
    include: { note: true },
  });
  if (!topic) notFound();
  return { subject, topic };
}

export type QuestionForClient = {
  id: string;
  type: string;
  text: string;
  options: unknown;
  marks: number;
  commandTerm: string;
};

// Strips answers, mark schemes and explanations before anything goes to the browser.
export async function questionsForClient(topicId: string): Promise<QuestionForClient[]> {
  const qs = await db.question.findMany({ where: { topicId, type: { not: "exam" } }, orderBy: { order: "asc" } });
  return qs.map((q) => ({ id: q.id, type: q.type, text: q.text, options: parse(q.options, []), marks: q.marks, commandTerm: q.commandTerm }));
}

export const PROGRAMME_LABEL: Record<string, string> = { "pre-dp": "pre-dp", myp: "myp", dp: "dp", sat: "sat" };
