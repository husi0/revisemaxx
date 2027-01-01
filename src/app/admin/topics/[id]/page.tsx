import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { requireRole } from "@/lib/session";
import { deleteCard, deleteQuestion, saveCard, saveQuestion, saveTopic } from "@/app/actions/admin";
import type { MarkScheme } from "@/lib/marking";

function QuestionForm({ topicId, q }: { topicId: string; q?: { id: string; type: string; text: string; options: string; answer: string; markScheme: string; commandTerm: string; explanation: string } }) {
  const k = q?.id ?? "new";
  return (
    <form action={saveQuestion} className="card" style={{ marginBottom: "1rem" }}>
      <input type="hidden" name="id" value={q?.id ?? ""} />
      <input type="hidden" name="topicId" value={topicId} />
      <div className="grid3">
        <div><label htmlFor={`type-${k}`}>type</label><select id={`type-${k}`} name="type" defaultValue={q?.type === "free" ? "free" : "mcq"}><option value="mcq">multiple choice</option><option value="free">free response</option></select></div>
        <div><label htmlFor={`ct-${k}`}>command term</label><input id={`ct-${k}`} name="commandTerm" defaultValue={q?.commandTerm} /></div>
        <div><label htmlFor={`ans-${k}`}>answer (option number from 0, or model answer)</label><input id={`ans-${k}`} name="answer" defaultValue={q ? (q.type === "mcq" ? q.answer : parse<string>(q.answer, "")) : ""} /></div>
      </div>
      <label htmlFor={`text-${k}`}>question</label><textarea id={`text-${k}`} name="text" defaultValue={q?.text} required style={{ minHeight: 70 }} />
      <label htmlFor={`opt-${k}`}>options, one per line (multiple choice)</label><textarea id={`opt-${k}`} name="options" defaultValue={parse<string[]>(q?.options, []).join("\n")} style={{ minHeight: 90 }} />
      <label htmlFor={`ms-${k}`}>mark scheme, one point per line as: point | keyword, keyword (free response)</label>
      <textarea id={`ms-${k}`} name="markScheme" defaultValue={parse<MarkScheme>(q?.markScheme, []).map((p) => `${p.point} | ${p.keywords.join(", ")}`).join("\n")} style={{ minHeight: 70 }} />
      <label htmlFor={`ex-${k}`}>explanation</label><textarea id={`ex-${k}`} name="explanation" defaultValue={q?.explanation} style={{ minHeight: 60 }} />
      <button className="btn sm">{q ? "save question" : "add question"}</button>
    </form>
  );
}

export default async function AdminTopic({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "moderator");
  const t = await db.topic.findUnique({
    where: { id: (await params).id },
    include: { subject: true, note: true, questions: { where: { type: { not: "exam" } }, orderBy: { order: "asc" } }, flashcards: { orderBy: { order: "asc" } } },
  });
  if (!t) notFound();
  const defs = parse<[string, string][]>(t.note?.definitions, []);
  return (
    <>
      <span className="kicker"><Link href="/admin">admin</Link> · <Link href={`/admin/subjects/${t.subject.slug}`}>{t.subject.name.toLowerCase()}</Link></span>
      <h1 className="study" style={{ textTransform: "none" }}>{t.name}</h1>
      <p className="mut small">Changes here are overwritten if someone runs the seed again for a topic that has a content file. To keep a change, edit the JSON file in the content folder too.</p>

      <form action={saveTopic} className="card">
        <input type="hidden" name="id" value={t.id} />
        <label htmlFor="name">name</label><input id="name" name="name" defaultValue={t.name} />
        <label htmlFor="summary">summary</label><input id="summary" name="summary" defaultValue={t.summary} />
        <label htmlFor="notes">notes, one per line</label><textarea id="notes" name="notes" defaultValue={parse<string[]>(t.note?.content, []).join("\n")} />
        <label htmlFor="defs">definitions, one per line as Term: definition</label><textarea id="defs" name="definitions" defaultValue={defs.map(([a, b]) => `${a}: ${b}`).join("\n")} />
        <label htmlFor="formulas">formulas, one per line</label><textarea id="formulas" name="formulas" defaultValue={parse<string[]>(t.note?.formulas, []).join("\n")} style={{ minHeight: 70 }} />
        <button className="btn">save notes</button>
      </form>

      <h2 style={{ marginTop: "3rem" }}>questions</h2>
      {t.questions.map((q) =>
        q.type === "matching" ? (
          <p key={q.id} className="mut small">One matching question is built from the definitions when the seed runs.</p>
        ) : (
          <div key={q.id}>
            <QuestionForm topicId={t.id} q={q} />
            <form action={deleteQuestion} style={{ margin: "-.5rem 0 1.5rem" }}><input type="hidden" name="id" value={q.id} /><button className="btn sm danger">delete question</button></form>
          </div>
        ),
      )}
      <h3>add a question</h3>
      <QuestionForm topicId={t.id} />

      <h2 style={{ marginTop: "3rem" }}>flashcards</h2>
      {[...t.flashcards, null].map((c, i) => (
        <form key={c?.id ?? "new"} action={saveCard} className="card row" style={{ marginBottom: ".8rem", alignItems: "end" }}>
          <input type="hidden" name="id" value={c?.id ?? ""} />
          <input type="hidden" name="topicId" value={t.id} />
          <div style={{ flex: 1, minWidth: 200 }}><label htmlFor={`f${i}`}>front</label><input id={`f${i}`} name="front" defaultValue={c?.front} /></div>
          <div style={{ flex: 2, minWidth: 200 }}><label htmlFor={`b${i}`}>back</label><input id={`b${i}`} name="back" defaultValue={c?.back} /></div>
          <button className="btn sm" style={{ marginBottom: ".9rem" }}>{c ? "save" : "add card"}</button>
          {c && <button className="btn sm danger" style={{ marginBottom: ".9rem" }} formAction={deleteCard}>delete</button>}
        </form>
      ))}
    </>
  );
}
