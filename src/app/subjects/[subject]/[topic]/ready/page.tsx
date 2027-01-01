import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTopic } from "@/lib/data";
import { prereqTopics, readyQuestions } from "@/lib/ready";
import { ReadyCheck } from "@/components/ready-check";

type P = { params: Promise<{ subject: string; topic: string }> };
export const metadata: Metadata = { title: "Ready check" };
export const dynamic = "force-dynamic";

export default async function ReadyPage({ params }: P) {
  const p = await params;
  const { subject, topic } = await getTopic(p.subject, p.topic);
  const pre = await prereqTopics(subject.slug, topic.name);
  if (!pre.length) notFound();
  const questions = await readyQuestions(pre);
  const back = `/subjects/${subject.slug}/${topic.slug}`;
  return (
    <>
      <span className="kicker"><Link href={back}>{topic.name.toLowerCase()}</Link> · ready check</span>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>ready check</h1>
      <p className="mut mid">
        {questions.length} questions on what <span className="study">{topic.name}</span> builds on. Answer them all, then mark. Each one tells you which earlier topic it tests.
      </p>
      <ReadyCheck topicId={topic.id} questions={questions} back={back} />
    </>
  );
}
