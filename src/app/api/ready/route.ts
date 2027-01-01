import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { allow, sameOrigin } from "@/lib/security";
import { answerInput } from "@/lib/rules";
import { markQuestion } from "@/lib/marking";
import { touchStreak } from "@/lib/progress";
import { prereqTopics } from "@/lib/ready";

const Body = z.object({
  topicId: z.string().max(40),
  responses: z.array(z.object({ questionId: z.string().max(40), answer: answerInput })).min(1).max(20),
});

// Marks a ready check. Only questions from the topic's own earlier topics count, each once.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "bad origin" }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const { topicId, responses } = parsed.data;

  const topic = await db.topic.findUnique({ where: { id: topicId }, include: { subject: { select: { slug: true } } } });
  if (!topic) return Response.json({ error: "not found" }, { status: 404 });
  const pre = await prereqTopics(topic.subject.slug, topic.name);
  const owner = new Map<string, string>();
  for (const p of pre) for (const id of p.questionIds) owner.set(id, p.id);

  const seen = new Set<string>();
  const wanted = responses.filter((r) => owner.has(r.questionId) && !seen.has(r.questionId) && seen.add(r.questionId));
  if (!wanted.length) return Response.json({ error: "bad request" }, { status: 400 });
  const questions = await db.question.findMany({ where: { id: { in: wanted.map((r) => r.questionId) } } });

  const results = [];
  const detail: Record<string, [number, number]> = {};
  for (const r of wanted) {
    const q = questions.find((x) => x.id === r.questionId)!;
    const m = await markQuestion(q, r.answer);
    results.push(m);
    const from = owner.get(q.id)!;
    const d = (detail[from] ??= [0, 0]);
    d[0] += m.marksAwarded;
    d[1] += q.marks;
  }
  const score = results.reduce((a, r) => a + r.marksAwarded, 0);
  const maxScore = results.reduce((a, r) => a + r.marks, 0);
  const user = await getUser();
  const saved = !!user && (await allow("save-user", user.id));
  if (user && saved) {
    await db.readyResult.create({ data: { userId: user.id, topicId, score, maxScore, detail: JSON.stringify(detail) } });
    await touchStreak(user.id);
  }
  const prereqs = pre.filter((p) => detail[p.id]).map((p) => ({ id: p.id, name: p.name, href: `/subjects/${p.subject.slug}/${p.slug}`, got: detail[p.id][0], max: detail[p.id][1] }));
  return Response.json({ results, score, maxScore, prereqs, saved });
}
