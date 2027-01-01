import Link from "next/link";
import type { Metadata } from "next";
import { getTopic, questionsForClient } from "@/lib/data";
import { Paper } from "@/components/quiz";

type P = { params: Promise<{ subject: string; topic: string }> };
export const metadata: Metadata = { title: "Timed paper" };

export default async function PaperPage({ params }: P) {
  const p = await params;
  const { subject, topic } = await getTopic(p.subject, p.topic);
  const back = `/subjects/${subject.slug}/${topic.slug}`;
  return (
    <>
      <span className="kicker"><Link href={back}>{topic.name.toLowerCase()}</Link> · timed paper</span>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>timed paper</h1>
      <p className="mut mid">One minute per mark. The paper hands itself in when time runs out. The questions are written in exam style.</p>
      <Paper source={{ topicId: topic.id, mode: "paper" }} questions={await questionsForClient(topic.id)} back={back} />
    </>
  );
}
