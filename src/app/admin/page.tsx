import Link from "next/link";
import type { Metadata } from "next";
import { Rich } from "@/components/rich";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { placeOf, REPORT_DAYS } from "@/lib/reports";
import { deleteReport, saveSubject, setReportDone, setRole } from "@/app/actions/admin";

export const metadata: Metadata = { title: "Admin" };

export default async function Admin() {
  const me = await requireRole("admin", "moderator");
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const yearAgo = new Date(Date.now() - REPORT_DAYS * 86_400_000);
  await db.report.deleteMany({ where: { createdAt: { lt: yearAgo } } });
  const [users, active, attempts, completed, subjects, people, open, fixed, waiting] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { lastStudyDate: { gte: weekAgo } } }),
    db.quizAttempt.aggregate({ _count: true, _sum: { score: true, maxScore: true } }),
    db.userProgress.count({ where: { completed: true } }),
    db.subject.findMany({ orderBy: { order: "asc" }, include: { topics: { select: { note: { select: { id: true } } } } } }),
    me.role === "admin" ? db.user.findMany({ orderBy: { createdAt: "desc" }, take: 100 }) : Promise.resolve([]),
    db.report.findMany({ where: { done: false, createdAt: { gte: yearAgo } }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.report.findMany({ where: { done: true, createdAt: { gte: yearAgo } }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.report.count({ where: { done: false, createdAt: { gte: yearAgo } } }),
  ]);
  const avg = attempts._sum.maxScore ? Math.round(((attempts._sum.score ?? 0) / attempts._sum.maxScore) * 100) : 0;
  const places = [...open, ...fixed].flatMap((x) => placeOf(x.page) ?? []);
  const topics = places.length ? await db.topic.findMany({ where: { OR: places.map((x) => ({ slug: x.topic, subject: { slug: x.subject } })) }, select: { id: true, name: true, slug: true, subject: { select: { slug: true, name: true } } } }) : [];
  const report = (x: (typeof open)[number]) => {
    const at = placeOf(x.page), topic = topics.find((t) => t.slug === at?.topic && t.subject.slug === at.subject);
    return (
      <li key={x.id} className="card">
        <p className="small mut study" style={{ margin: 0 }}>
          {topic ? `${topic.subject.name}, ${topic.name}` : x.page} · {x.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
        </p>
        <p className="said study">{x.text}</p>
        {x.about && <p className="small study said"><span className="mut">{x.ref.startsWith("c:") ? "Flashcard: " : "Question: "}</span><Rich text={x.about} /></p>}
        <div className="row" style={{ gap: ".6rem" }}>
          <Link className="btn sm ghost" href={x.page}>open the page</Link>
          {topic && <Link className="btn sm ghost" href={`/admin/topics/${topic.id}`}>edit the topic</Link>}
          <form action={setReportDone}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="done" value={x.done ? "0" : "1"} /><button className="btn sm">{x.done ? "open again" : "mark as fixed"}</button></form>
          <form action={deleteReport}><input type="hidden" name="id" value={x.id} /><button className="btn sm ghost">delete</button></form>
        </div>
      </li>
    );
  };
  return (
    <>
            <h1>admin</h1>
      <div className="stats" style={{ marginBottom: "3rem" }}>
        <div><b>{users}</b><span className="mut">accounts</span></div>
        <div><b>{active}</b><span className="mut">studied this week</span></div>
        <div><b>{attempts._count}</b><span className="mut">quizzes taken, {avg}% average</span></div>
        <div><b>{completed}</b><span className="mut">topics completed</span></div>
      </div>

      <section className="section" id="reports">
        <h2>reported mistakes{waiting > 0 && ` (${waiting})`}</h2>
        {open.length ? <ul className="report-list">{open.map(report)}</ul> : <p className="mut">Nothing to look at. Reports from students show up here.</p>}
        {waiting > open.length && <p className="small mut">These are the newest {open.length}. Older ones appear as you work through them.</p>}
        {fixed.length > 0 && <details className="w-model"><summary>fixed ({fixed.length === 30 ? "last 30" : fixed.length})</summary><ul className="report-list">{fixed.map(report)}</ul></details>}
      </section>

      <section className="section">
        <h2>subjects</h2>
        <div className="scroll"><table>
          <thead><tr><th>subject</th><th>programme</th><th>topics with content</th></tr></thead>
          <tbody>
            {subjects.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/admin/subjects/${s.slug}`}>{s.name}</Link></td>
                <td>{s.programme}</td>
                <td>{s.topics.filter((t) => t.note).length} of {s.topics.length}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <form action={saveSubject} className="card" style={{ marginTop: "1.5rem" }}>
          <h3>add a subject</h3>
          <div className="grid3">
            <div><label htmlFor="n">name</label><input id="n" name="name" required /></div>
            <div><label htmlFor="p">programme</label><select id="p" name="programme"><option>pre-dp</option><option>myp</option><option>dp</option><option>sat</option></select></div>
            <div><label htmlFor="g">group</label><input id="g" name="group" required /></div>
          </div>
          <button className="btn">add subject</button>
        </form>
      </section>

      {me.role === "admin" && (
        <section className="section">
          <h2>people and roles</h2>
          <div className="scroll"><table>
            <thead><tr><th>name</th><th>email</th><th>programme</th><th>role</th></tr></thead>
            <tbody>
              {people.map((u) => (
                <tr key={u.id}>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.programme}</td>
                  <td>
                    <form action={setRole} className="row" style={{ gap: ".4rem" }}>
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} aria-label={`role for ${u.email}`} style={{ margin: 0, width: "auto" }}>
                        <option>student</option><option>moderator</option><option>admin</option>
                      </select>
                      <button className="btn sm ghost" disabled={u.id === me.id}>save</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      )}
    </>
  );
}
