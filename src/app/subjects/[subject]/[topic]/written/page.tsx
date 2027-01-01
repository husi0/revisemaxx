import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getTopic } from "@/lib/data";
import { getUser } from "@/lib/session";
import { toWritten } from "@/lib/written";
import { writtenMinutes } from "@/lib/written-ui";
import { Written } from "@/components/session";

type P = { params: Promise<{ subject: string; topic: string }> };
export const metadata: Metadata = { title: "Exam-style question" };

export default async function WrittenPage({ params }: P) {
  const p = await params;
  const { subject, topic } = await getTopic(p.subject, p.topic);
  const [row, user] = await Promise.all([db.question.findFirst({ where: { topicId: topic.id, type: "exam" } }), getUser()]);
  if (!row) notFound();
  const back = `/subjects/${subject.slug}/${topic.slug}`;
  const last = user ? await db.questionResult.findUnique({ where: { userId_questionId: { userId: user.id, questionId: row.id } } }) : null;
  return (
    <>
      <span className="kicker"><Link href={`/written?subject=${subject.slug}`}>exam-style questions</Link> · <Link href={back}>{topic.name.toLowerCase()}</Link></span>
      <h1 className="s-h1 study">{row.text}</h1>
      <p className="mut mid">{row.marks} marks, about {writtenMinutes(row.marks)} minutes. We wrote this question, it is not from a real paper.{last ? ` Last time you gave yourself ${last.got} of ${last.max}.` : ""}</p>
      <Written id={row.id} question={toWritten(row)} back={{ name: "back to topic", href: back }} loggedIn={!!user} login={`/login?next=${encodeURIComponent(`${back}/written`)}`} />
    </>
  );
}
