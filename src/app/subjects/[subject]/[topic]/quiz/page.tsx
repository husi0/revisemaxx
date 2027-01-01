import Link from "next/link";
import type { Metadata } from "next";
import { getTopic, questionsForClient } from "@/lib/data";
import { Quiz } from "@/components/quiz";

type P = { params: Promise<{ subject: string; topic: string }> };
export const metadata: Metadata = { title: "Quiz" };

export default async function QuizPage({ params }: P) {
  const p = await params;
  const { subject, topic } = await getTopic(p.subject, p.topic);
  const back = `/subjects/${subject.slug}/${topic.slug}`;
  return (
    <>
      <span className="kicker"><Link href={back}>{topic.name.toLowerCase()}</Link> · quiz</span>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>quiz</h1>
      <Quiz source={{ topicId: topic.id, mode: "quiz" }} questions={await questionsForClient(topic.id)} back={back} />
    </>
  );
}
