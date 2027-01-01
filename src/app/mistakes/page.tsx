import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { redirect } from "next/navigation";
import { subjectLabel } from "@/lib/ready";
import { forClient, isOpenMistake } from "@/lib/results";
import { RIGHT_TWICE } from "@/lib/practice";
import { Quiz } from "@/components/quiz";
import { Rich } from "@/components/rich";

export const metadata: Metadata = { title: "Your mistakes" };
export const dynamic = "force-dynamic";
type P = { searchParams: Promise<{ s?: string | string[] }> };
/** Questions in one go. The rest wait for the next round. */
const ROUND = 15;

export default async function MistakesPage({ searchParams }: P) {
  const user = await getUser();
  if (!user) redirect("/login?next=/mistakes");
  const s = [(await searchParams).s ?? ""].flat()[0];
  const rows = await db.questionResult.findMany({
    where: { userId: user.id, ...isOpenMistake },
    orderBy: { updatedAt: "asc" },
    include: { question: { include: { topic: { include: { subject: true } } } } },
  });
  const groups = [...Map.groupBy(rows, (r) => r.question.topic.subject.slug).values()].map((list) => ({ subject: list[0].question.topic.subject, list }));
  const run = groups.find((g) => g.subject.slug === s);

  if (run) {
    const set = run.list.slice(0, ROUND).map((r) => ({ ...forClient(r.question), topicHref: `/subjects/${run.subject.slug}/${r.question.topic.slug}` }));
    return (
      <>
        <span className="kicker"><Link href="/mistakes">your mistakes</Link> · {subjectLabel(run.subject)}</span>
        <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>try them again</h1>
        <Quiz source={{ subjectId: run.subject.id, mode: "mistakes" }} questions={set} back="/mistakes" />
      </>
    );
  }
  return (
    <>
      <h1>your mistakes</h1>
      <p className="lead mid">Every question you lose marks on lands here. It leaves the list once you get full marks on it twice in a row.</p>
      {!groups.length && (
        <>
          <p className="mut">{s ? "Nothing left in that subject." : "The list is empty."} Take a quiz or a practice set, and anything you miss shows up here.</p>
          <Link className="btn accent" href="/practice">practise</Link>
        </>
      )}
      {groups.map(({ subject, list }) => (
        <section key={subject.id} className="card" style={{ marginBottom: "1.5rem" }} aria-labelledby={`m-${subject.slug}`}>
          <div className="row between">
            <h2 id={`m-${subject.slug}`} className="h3" style={{ margin: 0 }}>{subjectLabel(subject)}: {list.length}</h2>
            <Link className="btn accent sm" href={`/mistakes?s=${subject.slug}`}>try {list.length > ROUND ? `${ROUND} of them` : list.length === 1 ? "it" : "them"} again</Link>
          </div>
          <ul className="plist">
            {list.map((r) => (
              <li key={r.id}>
                <span className="study" style={{ flex: "1 1 18rem", minWidth: 0 }}>
                  <Rich text={r.question.text} />
                  <Link className="mut small" style={{ display: "block" }} href={`/subjects/${subject.slug}/${r.question.topic.slug}`}>{r.question.topic.name}</Link>
                </span>
                <span className="tag">{r.streak ? `right once, ${RIGHT_TWICE - r.streak} to go` : `${r.got} of ${r.max}`}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
