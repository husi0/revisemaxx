import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { atLevel, isHl, plainName } from "@/lib/levels";
import { subjectLabel } from "@/lib/ready";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Exam-style questions", description: "Long exam-style questions for DP subjects, with a mark scheme to check your answer against point by point." };
export const dynamic = "force-dynamic";

const INTRO = "Write a full answer, then go through the mark scheme point by point and see what an examiner would have looked for. We wrote every question ourselves. None are from real papers.";

/** First the subjects, then the questions of the one that was picked. All of them on one page would be hundreds of rows. */
export default async function WrittenListPage({ searchParams }: { searchParams: Promise<{ subject?: string | string[] }> }) {
  const [user, { subject: picked }] = await Promise.all([getUser(), searchParams]);
  const rows = await db.question.findMany({
    where: { type: "exam", ...(picked ? { topic: { subject: { slug: String(picked) } } } : {}) }, orderBy: { topic: { order: "asc" } },
    select: { id: true, text: true, marks: true, topic: { select: { slug: true, name: true, subject: { select: { slug: true, name: true, programme: true, order: true } } } } },
  });
  const results = user ? await db.questionResult.findMany({ where: { userId: user.id, question: { type: "exam" } }, select: { questionId: true, got: true } }) : [];
  const got = new Map(results.map((r) => [r.questionId, r.got]));
  const own = parse<string[]>(user?.subjects, []), levels = parse<Record<string, string>>(user?.levels, {});
  const groups = [...Map.groupBy(rows, (r) => r.topic.subject.slug).values()]
    .map((list) => ({ subject: list[0].topic.subject, list: list.filter((r) => atLevel(r.topic.subject.slug, [r.topic], levels[r.topic.subject.slug]).length) }))
    .filter((g) => g.list.length)
    .sort((a, b) => a.subject.order - b.subject.order);

  if (picked) {
    if (!groups.length) notFound();
    const { subject, list } = groups[0];
    return (
      <>
        <span className="kicker"><Link href="/written">exam-style questions</Link></span>
        <h1>{subjectLabel(subject)}</h1>
        <p className="lead mid">{INTRO}</p>
        <section className="year" aria-label="questions">
          {list.map((r) => (
            <Link key={r.id} href={`/subjects/${subject.slug}/${r.topic.slug}/written`} className="index-row compact">
              <span><span className="study">{r.text}</span><span className="small mut study" style={{ display: "block" }}>{plainName(r.topic.name)}{isHl(r.topic.name) && <span className="hl" title="higher level only">HL</span>}</span></span>
              <span className="small mut">{got.has(r.id) ? `${got.get(r.id)} of ${r.marks}` : `${r.marks} marks`}</span>
            </Link>
          ))}
        </section>
      </>
    );
  }
  const mine = groups.filter((g) => own.includes(g.subject.slug)), rest = groups.filter((g) => !own.includes(g.subject.slug));
  return (
    <>
      <h1>exam-style questions</h1>
      <p className="lead mid">{INTRO}</p>
      {[{ id: "w-own", title: "your subjects", list: mine }, { id: "w-rest", title: mine.length ? "other subjects" : "pick a subject", list: rest }].filter((x) => x.list.length).map((x) => (
        <section key={x.id} className="year" aria-labelledby={x.id}>
          <h2 id={x.id}>{x.title}</h2>
          {x.list.map(({ subject, list }) => {
            const done = list.filter((r) => got.has(r.id)).length;
            return (
              <Link key={subject.slug} href={`/written?subject=${subject.slug}`} className="index-row compact">
                <span>{subjectLabel(subject)}</span>
                <span className="small mut">{list.length} questions{done ? `, ${done} done` : ""}</span>
              </Link>
            );
          })}
        </section>
      ))}
    </>
  );
}
