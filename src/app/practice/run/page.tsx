import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { asLevel, atLevel } from "@/lib/levels";
import { subjectLabel } from "@/lib/ready";
import { forClient } from "@/lib/results";
import { KINDS, LENGTHS, MOCK_LENGTHS, WHICH, ofKind, ofWhich, pickQuestions } from "@/lib/practice";
import { Paper, Quiz } from "@/components/quiz";

export const metadata: Metadata = { title: "Practice", robots: { index: false } };
export const dynamic = "force-dynamic";
type P = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function RunPage({ searchParams }: P) {
  const sp = await searchParams;
  const one = (k: string) => [sp[k] ?? ""].flat()[0];
  const subject = await db.subject.findUnique({ where: { slug: one("s") } });
  if (!subject) notFound();
  const slugs = [sp.t ?? []].flat(), level = asLevel(one("level"));
  const mock = one("mode") === "mock";
  const kind = KINDS.find(([k]) => k === one("kind"))?.[0] ?? "both";
  const which = mock ? "any" : (WHICH.find(([k]) => k === one("which"))?.[0] ?? "any");
  const marks = (mock ? MOCK_LENGTHS : LENGTHS).find((n) => String(n) === one("marks")) ?? (mock ? 40 : 20);

  const user = await getUser();
  const [questions, results] = await Promise.all([
    db.question.findMany({ where: { topic: { subjectId: subject.id, ...(slugs.length ? { slug: { in: slugs } } : {}) } }, include: { topic: { select: { name: true, slug: true } } } }),
    user ? db.questionResult.findMany({ where: { userId: user.id, question: { topic: { subjectId: subject.id } } } }) : [],
  ]);
  const stats = Object.fromEntries(results.map((r) => [r.questionId, r]));
  const pool = questions.filter((q) => atLevel(subject.slug, [q.topic], level).length && ofKind(q.type, kind) && ofWhich(stats[q.id], which)).map((q) => ({ ...q, topic: q.topicId, from: q.topic }));
  const set = pickQuestions(pool, stats, marks).map((q) => ({ ...forClient({ ...q, topic: q.from }), topicHref: `/subjects/${subject.slug}/${q.from.slug}` }));

  const setup = new URLSearchParams([["s", subject.slug], ...slugs.map((t) => ["t", t]), ...(level ? [["level", level]] : []), ...(mock ? [["mode", "mock"]] : [])]);
  const back = `/practice?${setup}`;
  const total = set.reduce((a, q) => a + q.marks, 0);
  return (
    <>
      <span className="kicker"><Link href={back}>practice</Link> · {subjectLabel(subject)}</span>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>{mock ? "mock exam" : "practice"}</h1>
      {!set.length ? (
        <p className="mut">No questions fit those choices. <Link href={back}>Change the set</Link>.</p>
      ) : mock ? (
        <>
          <p className="mut mid">{total} marks in {total} minutes. It hands itself in when time runs out. The questions were written for this site and are not from a real paper.</p>
          <Paper source={{ subjectId: subject.id, mode: "mock" }} questions={set} back={back} />
        </>
      ) : (
        <Quiz source={{ subjectId: subject.id, mode: "practice" }} questions={set} back={back} />
      )}
    </>
  );
}
