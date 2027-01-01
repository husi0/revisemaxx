import Link from "next/link";
import type { Metadata } from "next";
import { getTopic, parse } from "@/lib/data";
import { asLevel } from "@/lib/levels";
import { getUser } from "@/lib/session";
import { lessonFor } from "@/lib/today-data";
import { Session } from "@/components/session";

type P = { params: Promise<{ subject: string; topic: string }>; searchParams: Promise<{ due?: string }> };
export const metadata: Metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

export default async function LearnPage({ params, searchParams }: P) {
  const p = await params, due = !!(await searchParams).due;
  const [{ subject, topic }, user] = await Promise.all([getTopic(p.subject, p.topic), getUser()]);
  const back = `/subjects/${subject.slug}/${topic.slug}`;
  const items = await lessonFor(user?.id, subject.slug, topic.slug, asLevel(parse<Record<string, string>>(user?.levels, {})[subject.slug]), due);
  return (
    <>
      <span className="kicker"><Link href={back}>{topic.name.toLowerCase()}</Link></span>
      <h1 className="s-h1">{due ? "back again" : "learn it"}</h1>
      {items.length ? (
        <Session items={items} source={{ mode: "learn", topicId: topic.id }} again={due ? "check for more" : "go through it again"} back={{ name: "back to topic", href: back }} loggedIn={!!user} login={`/login?next=${encodeURIComponent(back)}`} />
      ) : (
        <p className="mut">{due ? "Nothing on this topic is due right now." : "Content for this topic is being written."} <Link href={back}>Back to the topic</Link>.</p>
      )}
    </>
  );
}
