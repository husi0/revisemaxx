import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { getBadges } from "@/lib/progress";
import { mistakeCount } from "@/lib/results";
import { parse } from "@/lib/data";
import { atLevel } from "@/lib/levels";
import { dayName } from "@/lib/practice";
import { MODE_NAME } from "@/lib/today";
import { doneToday } from "@/lib/today-data";
import { examName, showDate, timeLeft, upcoming, type Exam } from "@/lib/setup";
import { IconCheck } from "@/components/icons";

export const metadata: Metadata = { title: "Dashboard" };

function ScoreChart({ points }: { points: number[] }) {
  if (points.length < 2) return <p className="mut small">Take two or more quizzes to see your scores over time.</p>;
  const w = 600, h = 180, pad = 10;
  const xy = points.map((p, i) => [pad + (i * (w - 2 * pad)) / (points.length - 1), h - pad - (p / 100) * (h - 2 * pad)]);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`quiz scores over time, latest ${points.at(-1)}%`} style={{ width: "100%", height: "auto" }}>
      {[0, 50, 100].map((g) => <line key={g} x1={pad} x2={w - pad} y1={h - pad - (g / 100) * (h - 2 * pad)} y2={h - pad - (g / 100) * (h - 2 * pad)} stroke="var(--track)" />)}
      <polyline className="chart-line" pathLength={1} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" points={xy.map((p) => p.join(",")).join(" ")} />
      {xy.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="var(--ink)" />)}
    </svg>
  );
}

export default async function Dashboard() {
  const user = await requireUser();
  const [done, attempts, recent, due, badges, sessions, mistakes, plan] = await Promise.all([
    db.userProgress.count({ where: { userId: user.id, completed: true } }),
    db.quizAttempt.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include: { topic: { include: { subject: true } } } }),
    db.userProgress.findFirst({ where: { userId: user.id }, orderBy: { lastAccessed: "desc" }, include: { topic: { include: { subject: true } } } }),
    db.flashcardProgress.findMany({ where: { userId: user.id, nextReviewDate: { lte: new Date() } }, include: { flashcard: { include: { topic: { include: { subject: true } } } } } }),
    getBadges(user.id),
    db.practiceSession.findMany({ where: { userId: user.id }, include: { subject: true } }),
    mistakeCount(user.id),
    db.studyPlan.findUnique({ where: { userId: user.id } }),
  ]);
  const finished = await doneToday(user.id);
  // quizzes on one topic and practice sets in one subject, in one list
  const scores = [
    ...attempts.map((a) => ({ ...a, name: a.topic.name, href: `/subjects/${a.topic.subject.slug}/${a.topic.slug}` })),
    ...sessions.map((s) => ({ ...s, name: s.subject.name, href: `/practice?s=${s.subject.slug}` })),
  ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const pcts = scores.map((a) => (a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0));
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;

  // a quiz opened from a link never opens the topic page, so the newest quiz counts too
  const lastQuiz = attempts.at(-1);
  const leftOff = lastQuiz && (!recent || lastQuiz.createdAt > recent.lastAccessed) ? lastQuiz.topic : recent?.topic;

  // Recommended: topics in your programme that have content and that you haven't completed, weakest quiz scores first.
  const completed = new Set((await db.userProgress.findMany({ where: { userId: user.id, completed: true }, select: { topicId: true } })).map((p) => p.topicId));
  const weak = attempts.filter((a) => a.maxScore && a.score / a.maxScore < 0.6 && !completed.has(a.topicId)).map((a) => a.topic);
  const own = parse<string[]>(user.subjects, []), levels = parse<Record<string, string>>(user.levels, {});
  const yours = own.length ? await db.subject.count({ where: { slug: { in: own }, programme: user.programme } }) : 0;
  const atSl = own.filter((s) => atLevel(s, [{ name: "x (HL)" }], levels[s]).length === 0);
  const fresh = await db.topic.findMany({
    where: { subject: { programme: user.programme, ...(yours ? { slug: { in: own } } : {}) }, NOT: { name: { endsWith: "(HL)" }, subject: { slug: { in: atSl } } }, note: { isNot: null }, id: { notIn: [...completed] } },
    include: { subject: true },
    orderBy: [{ subject: { order: "asc" } }, { order: "asc" }],
    // the first open topic of each of your subjects, not four from the same one
    distinct: yours ? ["subjectId"] : undefined,
    take: yours ? undefined : 6,
  });
  const recommended = [...new Map([...weak, ...fresh].map((t) => [t.id, t])).values()].slice(0, yours > 4 ? 6 : 4);
  const dueByTopic = [...new Map(due.map((d) => [d.flashcard.topic.id, { t: d.flashcard.topic, n: due.filter((x) => x.flashcard.topic.id === d.flashcard.topic.id).length }])).values()];

  const saved = parse<Exam[]>(user.exams, []);
  const exams = upcoming(saved.length || !plan ? saved : [{ id: "main", date: plan.examDate }], new Date().toISOString().slice(0, 10));
  const learns = parse<string[]>(user.learning, []);
  const mine = own[0];
  const ways = [
    { id: "questions", name: "practice questions", more: "by subject and topic", href: "/practice" },
    { id: "notes", name: "notes", more: "start with your first subject", href: mine ? `/subjects/${mine}` : "/subjects" },
    { id: "flashcards", name: "flashcards", more: due.length ? `${due.length} due` : "on every topic", href: dueByTopic[0] ? `/subjects/${dueByTopic[0].t.subject.slug}/${dueByTopic[0].t.slug}/flashcards` : mine ? `/subjects/${mine}` : "/subjects" },
  ].filter((w) => learns.includes(w.id));

  return (
    <>
      <h1>{user.name.toLowerCase()}’s dashboard</h1>
      <section className="card strong today-card" aria-labelledby="today-h">
        <div>
          <h2 id="today-h">{finished ? "today’s set is done" : "today’s revision"}</h2>
          <p className="mut" style={{ margin: 0 }}>{finished ? "Come back tomorrow, or do another set now." : "20 minutes, picked for you: flashcards that are due, questions you missed, weak topics and a little something new."}</p>
        </div>
        <Link className={`btn ${finished ? "ghost" : "accent big"}`} href="/today">{finished ? "do another set" : "start today’s revision"}</Link>
      </section>
      <div className="stats" style={{ marginBottom: "3rem" }}>
        <div><b>{done}</b><span className="mut">topics done</span></div>
        <div><b>{scores.length}</b><span className="mut">quizzes and papers</span></div>
        <div><b>{avg}%</b><span className="mut">average score</span></div>
        <div><b>{user.streak}</b><span className="mut">day streak</span></div>
      </div>
      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="stack">
          <div className="card">
            <h2 className="h3">continue where you left off</h2>
            {leftOff ? (
              <Link className="btn accent" href={`/subjects/${leftOff.subject.slug}/${leftOff.slug}`}>
                <span className="study">{leftOff.name}</span> · {leftOff.subject.name.toLowerCase()}
              </Link>
            ) : (
              <Link className="btn accent" href="/subjects">pick your first topic</Link>
            )}
          </div>
          {ways.length > 0 && (
            <div className="card">
              <h2 className="h3">how you learn best</h2>
              {ways.map((w) => <Link key={w.id} href={w.href} className="index-row compact"><span>{w.name}</span><span className="small mut">{w.more}</span></Link>)}
            </div>
          )}
          <div className="card">
            <h2 className="h3">practice</h2>
            <Link href="/planner" className="index-row compact"><span>{plan ? "today’s plan" : "make a study plan"}</span><span className="small mut">{plan ? `first exam ${dayName(plan.examDate)}` : "a plan for every day until your exams"}</span></Link>
            <Link href="/mistakes" className="index-row compact"><span>your mistakes</span><span className="small mut">{mistakes ? `${mistakes} to try again` : "nothing on the list"}</span></Link>
            <Link href="/written" className="index-row compact"><span>exam-style questions</span><span className="small mut">write it, then mark it</span></Link>
            <Link href="/practice?mode=mock" className="index-row compact"><span>timed mock exam</span><span className="small mut">20 to 90 minutes</span></Link>
          </div>
          <div className="card">
            <h2 className="h3">scores over time</h2>
            <ScoreChart points={pcts.slice(-20)} />
          </div>
          <div className="card">
            <h2 className="h3">recent quizzes</h2>
            {scores.length === 0 ? <p className="mut small">No quizzes yet.</p> : (
              <div style={{ overflowX: "auto" }}><table>
                <thead><tr><th>topic or subject</th><th>mode</th><th>score</th><th>date</th></tr></thead>
                <tbody>
                  {scores.slice(-8).reverse().map((a) => (
                    <tr key={a.id}>
                      <td className="study"><Link href={a.href}>{a.name}</Link></td>
                      <td>{MODE_NAME[a.mode] ?? a.mode}</td>
                      <td>{a.score}/{a.maxScore}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{a.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toLowerCase()}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h2 className="h3">your exams</h2>
            {exams.map((e) => (
              <div key={e.id} className="row between" style={{ padding: ".4rem 0" }}>
                <span>{examName(e, user.programme)}{e.days !== null && <span className="small mut" style={{ display: "block" }}>{showDate(e.date)}</span>}</span>
                {e.days === null ? <span className="small mut">no date yet</span> : <b className="exam-left">{timeLeft(e.date, e.days)}</b>}
              </div>
            ))}
            {!exams.length && <p className="mut small">Add your grade, subjects and exam dates, and get a plan for every day.</p>}
            <Link className={exams.length ? "small" : "btn accent"} href="/welcome">{exams.length ? "change" : "set up my exams"}</Link>
          </div>
          <div className="card">
            <h2 className="h3">flashcards due: {due.length}</h2>
            {dueByTopic.length === 0 ? <p className="mut small">Nothing due. Cards you review will come back here on time.</p> : dueByTopic.map(({ t, n }) => (
              <Link key={t.id} href={`/subjects/${t.subject.slug}/${t.slug}/flashcards`} className="index-row compact" data-prog={t.subject.programme}>
                <span className="study">{t.name}</span><span className="small mut">{n} due</span>
              </Link>
            ))}
          </div>
          <div className="card">
            <h2 className="h3">recommended</h2>
            {recommended.length === 0 ? <p className="mut small">You have completed everything with content in your programme.</p> : recommended.map((t) => (
              <Link key={t.id} href={`/subjects/${t.subject.slug}/${t.slug}`} className="index-row compact" data-prog={t.subject.programme}>
                <span className="study">{t.name}</span><span className="small mut">{t.subject.name.toLowerCase()}</span>
              </Link>
            ))}
          </div>
          <div className="card">
            <h2 className="h3">badges</h2>
            {badges.map((b) => (
              <div key={b.id} className="row between" style={{ padding: ".4rem 0" }}>
                <span className={b.earned ? "row" : "row mut"} style={{ gap: ".4rem" }}>{b.earned && <IconCheck size={16} />}{b.label}</span>
                <span className="small mut">{b.progress}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
