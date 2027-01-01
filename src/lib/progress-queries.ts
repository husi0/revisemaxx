import { db } from "./db";

// Per-topic progress out of 4: opened, quiz taken, flashcards reviewed, marked complete.
export async function topicProgress(userId: string | undefined, topicIds: string[]) {
  const out = new Map<string, { score: number; completed: boolean }>();
  for (const id of topicIds) out.set(id, { score: 0, completed: false });
  if (!userId || topicIds.length === 0) return out;
  const [prog, attempts, cards] = await Promise.all([
    db.userProgress.findMany({ where: { userId, topicId: { in: topicIds } } }),
    db.quizAttempt.groupBy({ by: ["topicId"], where: { userId, topicId: { in: topicIds } } }),
    db.flashcardProgress.findMany({ where: { userId, flashcard: { topicId: { in: topicIds } } }, select: { flashcard: { select: { topicId: true } } } }),
  ]);
  const quizSet = new Set(attempts.map((a) => a.topicId));
  const cardSet = new Set(cards.map((c) => c.flashcard.topicId));
  for (const id of topicIds) {
    const p = prog.find((x) => x.topicId === id);
    const score = (p ? 1 : 0) + (quizSet.has(id) ? 1 : 0) + (cardSet.has(id) ? 1 : 0) + (p?.completed ? 1 : 0);
    out.set(id, { score, completed: !!p?.completed });
  }
  return out;
}
