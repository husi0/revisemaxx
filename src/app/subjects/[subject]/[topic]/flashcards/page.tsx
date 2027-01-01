import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getTopic } from "@/lib/data";
import { getUser } from "@/lib/session";
import { Flashcards } from "@/components/flashcards";

type P = { params: Promise<{ subject: string; topic: string }> };
export const metadata: Metadata = { title: "Flashcards" };

export default async function CardsPage({ params }: P) {
  const p = await params;
  const { subject, topic } = await getTopic(p.subject, p.topic);
  const user = await getUser();
  const cards = await db.flashcard.findMany({
    where: { topicId: topic.id },
    orderBy: { order: "asc" },
    include: user ? { progress: { where: { userId: user.id } } } : undefined,
  });
  const now = new Date();
  const rows = cards.map((c) => {
    const pr = (c as typeof c & { progress?: { interval: number; nextReviewDate: Date }[] }).progress?.[0];
    return { id: c.id, front: c.front, back: c.back, interval: pr?.interval ?? 0, due: !pr || pr.nextReviewDate <= now };
  });
  const back = `/subjects/${subject.slug}/${topic.slug}`;
  return (
    <>
      <span className="kicker"><Link href={back}>{topic.name.toLowerCase()}</Link> · flashcards</span>
      <h1 style={{ fontSize: "clamp(2rem,5vw,3rem)" }}>flashcards</h1>
      <Flashcards cards={rows} loggedIn={!!user} back={back} />
    </>
  );
}
