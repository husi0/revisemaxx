import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { allow, sameOrigin } from "@/lib/security";
import { answerInput } from "@/lib/rules";
import { markQuestion } from "@/lib/marking";
import { recordResults } from "@/lib/results";
import { touchStreak } from "@/lib/progress";

const id = z.string().max(40);
const Body = z
  .object({
    // a quiz or paper on one topic, learning a topic, a set from one subject, or today's revision from any subject
    topicId: id.optional(),
    subjectId: id.optional(),
    mode: z.enum(["quiz", "paper", "practice", "mistakes", "mock", "learn", "daily"]),
    final: z.boolean(),
    // the student corrected the marks of an answer they already sent
    redo: z.boolean().optional(),
    // a second try at the end of a session: marked, but not saved
    dry: z.boolean().optional(),
    // the saved score to replace when that happens after the end
    saveId: id.optional(),
    responses: z
      .array(z.object({ questionId: id, answer: answerInput.optional(), self: z.array(z.number().int().min(0).max(30)).max(30).optional() }))
      .max(150),
  })
  .refine((b) => b.mode === "daily" || (["quiz", "paper", "learn"].includes(b.mode) ? !!b.topicId : !!b.subjectId));

// Marks answers on the server. For a logged-in student it also saves the result of each question,
// and with final=true the score of the whole set.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "bad origin" }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const { topicId, subjectId, mode, final, redo, dry, saveId, responses } = parsed.data;
  const whole = mode === "quiz" || mode === "paper";
  const timed = mode === "paper" || mode === "mock";

  // each question counts once, however often it was sent
  const sent = new Map(responses.map((x) => [x.questionId, x]));
  const questions = await db.question.findMany({ where: { type: { not: "exam" }, ...(whole ? { topicId } : { id: { in: [...sent.keys()] }, ...(mode === "learn" ? { topicId } : mode === "daily" ? {} : { topic: { subjectId } }) }) }, include: { topic: { select: { subjectId: true } } } });
  if (!questions.length) return Response.json({ error: "not found" }, { status: 404 });
  const results = [];
  const blanks = [];
  for (const q of questions) {
    const r = sent.get(q.id);
    if (r?.answer !== undefined) results.push(await markQuestion(q, r.answer, r.self));
    else if (timed) blanks.push(await markQuestion(q, undefined, []));
  }

  const user = await getUser();
  const saved = !!user && !dry && results.length > 0 && (await allow("save-user", user.id));
  // One at a time, each answer is saved when it is checked. A timed paper is saved when it is handed in,
  // and a question left blank there goes on the mistakes list.
  const days = user && saved && timed === final ? await recordResults(user.id, [...results, ...blanks], !!redo) : undefined;
  if (!final) return Response.json({ results, saved, days });

  const score = results.reduce((a, r) => a + r.marksAwarded, 0);
  const maxScore = questions.reduce((a, q) => a + q.marks, 0);
  let savedAs: string | undefined;
  if (user && saved) {
    const data = { score, maxScore };
    // updateMany, so an id that belongs to someone else changes nothing
    const again = saveId ? { where: { id: saveId, userId: user.id }, data } : null;
    if (mode === "daily") {
      // one score for each subject, so they show up next to the other sets of that subject
      const by = new Map<string, { score: number; maxScore: number }>();
      for (const q of questions) {
        const s = by.get(q.topic.subjectId) ?? { score: 0, maxScore: 0 };
        by.set(q.topic.subjectId, { score: s.score + (results.find((r) => r.questionId === q.id)?.marksAwarded ?? 0), maxScore: s.maxScore + q.marks });
      }
      await db.practiceSession.createMany({ data: [...by].map(([subject, x]) => ({ ...x, userId: user.id, subjectId: subject, mode })) });
    } else if (whole || mode === "learn") {
      if (again && (await db.quizAttempt.updateMany(again)).count) savedAs = saveId;
      else savedAs = (await db.quizAttempt.create({ data: { ...data, userId: user.id, topicId: topicId!, mode } })).id;
    } else if (again && (await db.practiceSession.updateMany(again)).count) savedAs = saveId;
    else savedAs = (await db.practiceSession.create({ data: { ...data, userId: user.id, subjectId: subjectId!, mode } })).id;
    await touchStreak(user.id);
  }
  // blanks go back too, so the student sees the right answer to them
  return Response.json({ results: [...results, ...blanks], score, maxScore, saved, saveId: savedAs });
}
