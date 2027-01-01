import { z } from "zod";
import { db } from "@/lib/db";
import { touchStreak } from "@/lib/progress";
import { allow, sameOrigin } from "@/lib/security";
import { getUser } from "@/lib/session";
import { toWritten } from "@/lib/written";
import { writtenMarks } from "@/lib/written-ui";

// Only the ticks come here. The student's own answer never leaves their browser.
const Body = z.object({ questionId: z.string().max(40), ticks: z.array(z.array(z.number().int().min(0).max(30)).max(30)).max(5), saveId: z.string().max(40).optional() });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "bad origin" }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const { questionId, ticks, saveId } = parsed.data;
  const q = await db.question.findFirst({ where: { id: questionId, type: "exam" }, include: { topic: { select: { subjectId: true } } } });
  if (!q) return Response.json({ error: "not found" }, { status: 404 });
  const user = await getUser();
  if (!user || !(await allow("save-user", user.id))) return Response.json({ saved: false });

  const got = writtenMarks(toWritten(q).parts, ticks).reduce((a, b) => a + b, 0);
  // long answers rarely get every mark, so they stay off the mistakes list
  const data = { got, max: q.marks, missed: false, streak: got === q.marks ? 1 : 0 };
  // saveId: the marks of the same answer were changed, so nothing new is counted
  const again = saveId ? (await db.practiceSession.updateMany({ where: { id: saveId, userId: user.id, mode: "written", subjectId: q.topic.subjectId }, data: { score: got } })).count > 0 : false;
  await db.questionResult.upsert({ where: { userId_questionId: { userId: user.id, questionId } }, update: { ...data, ...(again ? {} : { tries: { increment: 1 } }) }, create: { userId: user.id, questionId, ...data } });
  const id = again ? saveId : (await db.practiceSession.create({ data: { userId: user.id, subjectId: q.topic.subjectId, mode: "written", score: got, maxScore: q.marks } })).id;
  await touchStreak(user.id);
  return Response.json({ saved: true, got, saveId: id });
}
