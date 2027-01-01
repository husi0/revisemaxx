import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { getUser } from "@/lib/session";
import { topicGroup } from "@/lib/groups";
import { asLevel, hasLevels, isHl, levelPair } from "@/lib/levels";
import { subjectLabel } from "@/lib/ready";
import { mistakeCount } from "@/lib/results";
import { PracticeSetup, type SetupTopic } from "@/components/practice-setup";

export const metadata: Metadata = { title: "Practice" };
type P = { searchParams: Promise<{ s?: string | string[]; level?: string | string[]; t?: string | string[]; mode?: string | string[] }> };
const one = (v: string | string[] | undefined) => [v ?? ""].flat()[0];

export default async function PracticePage({ searchParams }: P) {
  const sp = await searchParams;
  const user = await getUser();
  const saved = parse<string[]>(user?.subjects, []);
  const programme = (await cookies()).get("programme")?.value ?? user?.programme ?? "pre-dp";
  const subjects = await db.subject.findMany({ orderBy: { order: "asc" }, select: { id: true, slug: true, name: true, programme: true } });
  const subject =
    subjects.find((s) => s.slug === one(sp.s)) ??
    subjects.find((s) => saved.includes(s.slug)) ??
    subjects.find((s) => s.programme === programme) ??
    subjects[0];

  const [rows, results, mistakes] = await Promise.all([
    db.topic.findMany({ where: { subjectId: subject.id }, orderBy: { order: "asc" }, select: { slug: true, name: true, questions: { where: { type: { not: "exam" } }, select: { id: true, type: true, marks: true } } } }),
    user ? db.questionResult.findMany({ where: { userId: user.id, question: { topic: { subjectId: subject.id } } }, select: { questionId: true, streak: true, missed: true } }) : [],
    user ? mistakeCount(user.id) : 0,
  ]);
  const stat = new Map(results.map((r) => [r.questionId, r]));
  const topics: SetupTopic[] = rows.filter((t) => t.questions.length).map((t) => {
    return {
      slug: t.slug, name: t.name, ...topicGroup(subject.slug, t.name),
      questions: t.questions.map((q) => { const s = stat.get(q.id); return [q.type, q.marks, s ? (s.missed ? "wrong" : "done") : "new"]; }),
    };
  });

  return (
    <>
      <h1>practice</h1>
      <p className="lead mid">Mix questions from as many topics as you like. Take them one at a time with the answer after each, or sit them as a timed mock exam.</p>
      {user ? (
        <p className="small mut"><Link href="/mistakes">Your mistakes list</Link> has {mistakes} {mistakes === 1 ? "question" : "questions"} on it.</p>
      ) : (
        <p className="small mut"><Link href="/login?next=/practice">Log in</Link> to save your results and build a list of your mistakes.</p>
      )}
      <p className="small mut">Want to practise long answers? Try the <Link href="/written">exam-style questions</Link>.</p>
      <PracticeSetup
        key={subject.slug}
        subject={subject.slug}
        subjects={subjects.map((s) => ({ slug: s.slug, name: subjectLabel(s), programme: s.programme }))}
        topics={topics}
        picked={[sp.t ?? []].flat()}
        levels={hasLevels(subject.slug) && !levelPair(subject.slug) && topics.some((t) => isHl(t.name))}
        level={asLevel(one(sp.level)) || asLevel(parse<Record<string, string>>(user?.levels, {})[subject.slug]) || "HL"}
        mock={one(sp.mode) === "mock"}
        loggedIn={!!user}
      />
    </>
  );
}
