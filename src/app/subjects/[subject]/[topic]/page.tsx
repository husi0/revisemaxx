import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getTopic, parse } from "@/lib/data";
import { getUser } from "@/lib/session";
import { topicProgress } from "@/lib/progress-queries";
import { toggleComplete } from "@/app/actions/progress";
import { ReportButton } from "@/components/report";
import { StudyTabs } from "@/components/study-tabs";
import { IconCards, IconClock, IconQuiz } from "@/components/icons";
import { dayName } from "@/lib/practice";
import { LOOP } from "@/lib/today";
import { dueIn } from "@/lib/today-data";
import { lastReady, leadsTo, prereqStatuses, prereqTopics, readyCount, subjectLabel, type Status } from "@/lib/ready";

const statusTag = (s: Status | undefined) =>
  !s ? <span className="tag">not checked</span> : s.ok ? <span className="tag hit">secure</span> : <span className="tag miss">needs work</span>;

type P = { params: Promise<{ subject: string; topic: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await params;
  const { topic, subject } = await getTopic(p.subject, p.topic);
  return { title: `${topic.name} · ${subject.name}` };
}

export default async function TopicPage({ params }: P) {
  const p = await params;
  const { subject, topic } = await getTopic(p.subject, p.topic);
  const user = await getUser();
  if (user) {
    await db.userProgress.upsert({
      where: { userId_topicId: { userId: user.id, topicId: topic.id } },
      update: { lastAccessed: new Date() },
      create: { userId: user.id, topicId: topic.id },
    });
  }
  const prog = (await topicProgress(user?.id, [topic.id])).get(topic.id)!;
  const [qCount, marks, cards] = await Promise.all([
    db.question.count({ where: { topicId: topic.id, type: { not: "exam" } } }),
    db.question.aggregate({ where: { topicId: topic.id, type: { not: "exam" } }, _sum: { marks: true } }),
    db.flashcard.findMany({ where: { topicId: topic.id }, orderBy: { order: "asc" }, select: { front: true } }),
  ]);
  const [back, exam] = await Promise.all([dueIn(user?.id, topic.id), db.question.findFirst({ where: { topicId: topic.id, type: "exam" }, select: { text: true, marks: true } })]);
  const base = `/subjects/${subject.slug}/${topic.slug}`;
  const note = topic.note;
  const notes = parse<string[]>(note?.content, []);
  const defs = parse<[string, string][]>(note?.definitions, []);
  const formulas = parse<string[]>(note?.formulas, []);
  const keyTerms = [...new Set([...defs.map((d) => d[0]), ...cards.map((c) => c.front)])].filter((t) => t.length <= 40 && !t.trim().endsWith("?") && !/\\\(|`/.test(t));
  const pct = prog.score * 25;
  const pre = await prereqTopics(subject.slug, topic.name);
  const [statuses, last, leads] = await Promise.all([
    prereqStatuses(user?.id, pre.map((x) => x.id)),
    lastReady(user?.id, [topic.id]),
    leadsTo(subject.slug, topic.slug),
  ]);
  const lastCheck = last.get(topic.id);
  const complete = toggleComplete.bind(null, topic.id, base);

  return (
    <>
      <div className="mid">
        <span className="kicker">
          <Link href={`/subjects/${subject.slug}`}>{subject.name.toLowerCase()}</Link>
        </span>
        <h1 className="study" style={{ textTransform: "none" }}>{topic.name}</h1>
        {topic.summary && <p className="lead study">{topic.summary}</p>}
        {topic.syllabus && <p className="small mut study syllabus">{topic.syllabus}</p>}
      </div>

      <div className="card" style={{ margin: pre.length ? "1rem 0" : "1rem 0 2rem" }}>
        <div className="row between small">
          <span>{user ? "your progress on this topic" : "log in to save progress"}</span>
          <span>{pct}%</span>
        </div>
        <div className="progress" style={{ margin: ".5rem 0 1rem" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="topic progress">
          <span style={{ width: `${pct}%` }} />
        </div>
        {user ? (
          <form action={complete}>
            <button className={`btn sm ${prog.completed ? "ghost" : ""}`}>{prog.completed ? "completed, undo" : "mark as complete"}</button>
          </form>
        ) : (
          <Link className="btn sm ghost" href={`/login?next=${base}`}>log in</Link>
        )}
      </div>

      {pre.length > 0 && (
        <section className="card ready" aria-labelledby="ready-h" style={{ marginBottom: "2rem" }}>
          <div className="row between">
            <h2 id="ready-h" style={{ margin: "0 0 .5rem", fontSize: "1.25rem" }}>ready check</h2>
            {lastCheck && <span className="small mut">last time {lastCheck.score}/{lastCheck.maxScore} · {lastCheck.createdAt.toISOString().slice(0, 10)}</span>}
          </div>
          <p className="mut small">
            This topic assumes you already know the topics below. {readyCount(pre)} questions on them show whether anything needs fixing before you start.
            {!user && " Log in to keep your results."}
          </p>
          <ul className="plist">
            {pre.map((x) => (
              <li key={x.id}>
                <Link href={`/subjects/${x.subject.slug}/${x.slug}`}><span className="study">{x.name}</span> <span className="mut small">{subjectLabel(x.subject)}</span></Link>
                {statusTag(statuses.get(x.id))}
              </li>
            ))}
          </ul>
          <Link className="btn accent sm" href={`${base}/ready`}>{lastCheck ? "check again" : "take the ready check"}</Link>
        </section>
      )}

      {!note ? (
        <p className="mut">Content for this topic is being written.</p>
      ) : (
        <>
          <section className="card strong learn" aria-labelledby="learn-h">
            <div>
              <h2 id="learn-h">learn it so it stays</h2>
              <ol className="loop">{LOOP.map(([name, more]) => <li key={name}><b>{name}</b><span className="mut small">{more}</span></li>)}</ol>
              {back.next && !back.due.length && <p className="small mut" style={{ margin: "1rem 0 0" }}>Next questions come back on {dayName(back.next)}.</p>}
            </div>
            <div className="row">
              {back.due.length > 0 && <Link className="btn accent" href={`${base}/learn?due=1`}>answer the {back.due.length === 1 ? "one that is" : `${back.due.length} that are`} back</Link>}
              <Link className={`btn ${back.due.length ? "ghost" : "accent"}`} href={`${base}/learn`}>{back.tried ? "go through it again" : "start learning"}</Link>
            </div>
          </section>
          <div className="grid3">
            <Link href={`${base}/flashcards`} className="card mode">
              <IconCards />
              <h2 style={{ margin: 0, fontSize: "1.25rem" }}>flashcards</h2>
              <p className="mut small" style={{ margin: 0 }}>{cards.length} cards with spaced repetition.</p>
            </Link>
            <Link href={`${base}/quiz`} className="card mode">
              <IconQuiz />
              <h2 style={{ margin: 0, fontSize: "1.25rem" }}>quiz</h2>
              <p className="mut small" style={{ margin: 0 }}>{qCount} questions, one at a time, instant feedback.</p>
            </Link>
            <Link href={`${base}/paper`} className="card mode">
              <IconClock />
              <h2 style={{ margin: 0, fontSize: "1.25rem" }}>timed paper</h2>
              <p className="mut small" style={{ margin: 0 }}>{marks._sum.marks ?? 0} marks in {marks._sum.marks ?? 0} minutes, marked at the end.</p>
            </Link>
          </div>
          {exam && (
            <Link href={`${base}/written`} className="card row between w-link">
              <span><b className="lc" style={{ display: "block" }}>exam-style question</b><span className="study">{exam.text}</span></span>
              <span className="small mut">{exam.marks} marks, with a mark scheme</span>
            </Link>
          )}
          <StudyTabs notes={notes} defs={defs} formulas={formulas} keyTerms={keyTerms} />
          <p className="small mut" style={{ marginTop: "1.5rem" }}>Something wrong in these notes? <ReportButton /></p>
        </>
      )}
      {leads.length > 0 && (
        <section className="card" aria-labelledby="leads-h" style={{ marginTop: "2rem" }}>
          <h2 id="leads-h" style={{ fontSize: "1.25rem" }}>where this leads</h2>
          <p className="mut small">{subject.programme === "dp" ? "Later topics in this course build on this one." : "These DP topics build on this one, so a gap here shows up there."}</p>
          {leads.map((g) => (
            <div key={g.subject.slug}>
              <p className="small" style={{ margin: ".8rem 0 .3rem" }}><Link href={`/subjects/${g.subject.slug}`}>{subjectLabel(g.subject)}</Link></p>
              <div className="row" style={{ gap: ".4rem" }}>
                {g.topics.map((t) => (
                  <Link key={t.slug} className="tag study" style={{ textTransform: "none" }} href={`/subjects/${g.subject.slug}/${t.slug}`}>{t.name}</Link>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
