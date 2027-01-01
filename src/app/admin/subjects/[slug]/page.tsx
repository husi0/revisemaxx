import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { addTopic, deleteSubject, deleteTopic, saveSubject } from "@/app/actions/admin";

export default async function AdminSubject({ params }: { params: Promise<{ slug: string }> }) {
  const me = await requireRole("admin", "moderator");
  const s = await db.subject.findUnique({ where: { slug: (await params).slug }, include: { topics: { orderBy: { order: "asc" } } } });
  if (!s) notFound();
  return (
    <>
      <span className="kicker"><Link href="/admin">admin</Link></span>
      <h1>{s.name.toLowerCase()}</h1>
      <form action={saveSubject} className="card">
        <input type="hidden" name="id" value={s.id} />
        <div className="grid3">
          <div><label htmlFor="n">name</label><input id="n" name="name" defaultValue={s.name} required /></div>
          <div><label htmlFor="p">programme</label><select id="p" name="programme" defaultValue={s.programme}><option>pre-dp</option><option>myp</option><option>dp</option><option>sat</option></select></div>
          <div><label htmlFor="g">group</label><input id="g" name="group" defaultValue={s.group} required /></div>
        </div>
        <label htmlFor="d">description</label><textarea id="d" name="description" defaultValue={s.description} style={{ minHeight: 80 }} />
        <label htmlFor="u">official link</label><input id="u" name="officialUrl" type="url" defaultValue={s.officialUrl} />
        <button className="btn">save subject</button>
      </form>

      <h2 style={{ marginTop: "3rem" }}>topics</h2>
      <div className="scroll"><table>
        <tbody>
          {s.topics.map((t) => (
            <tr key={t.id}>
              <td><Link href={`/admin/topics/${t.id}`}>{t.name}</Link></td>
              <td style={{ width: 1 }}>
                <form action={deleteTopic}><input type="hidden" name="id" value={t.id} /><button className="btn sm danger">delete</button></form>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <form action={addTopic} className="row" style={{ marginTop: "1rem" }}>
        <input type="hidden" name="subjectId" value={s.id} />
        <label htmlFor="nt" className="sr">new topic name</label>
        <input id="nt" name="name" placeholder="new topic name" style={{ flex: 1, margin: 0 }} required />
        <button className="btn">add topic</button>
      </form>
      {me.role === "admin" && (
        <form action={deleteSubject} style={{ marginTop: "3rem" }}>
          <input type="hidden" name="id" value={s.id} />
          <button className="btn danger">delete this subject and all its topics</button>
        </form>
      )}
    </>
  );
}
