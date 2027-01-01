import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { subjectLabel } from "@/lib/ready";
import { requireUser } from "@/lib/session";
import { ownSubjects, suggestWritten, todayFor } from "@/lib/today-data";
import { Session } from "@/components/session";

export const metadata: Metadata = { title: "Today’s revision", robots: { index: false } };
export const dynamic = "force-dynamic";
type P = { searchParams: Promise<{ s?: string | string[] }> };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export default async function TodayPage({ searchParams }: P) {
  const user = await requireUser();
  const asked = [(await searchParams).s ?? ""].flat()[0];
  const one = asked ? await db.subject.findUnique({ where: { slug: asked }, select: { slug: true } }) : null;
  const slugs = one ? [one.slug] : await ownSubjects(user);

  if (!slugs.length) {
    const list = await db.subject.findMany({ where: { programme: user.programme }, orderBy: { order: "asc" }, select: { slug: true, name: true, programme: true } });
    return (
      <>
        <h1>today’s revision</h1>
        <p className="lead mid">Tell us your subjects and you get a mix from all of them. Or start with one now.</p>
        <Link className="btn accent" href="/welcome">add my subjects</Link>
        <div style={{ marginTop: "2rem" }}>
          {list.map((s) => <Link key={s.slug} href={`/today?s=${s.slug}`} className="index-row compact"><span>{subjectLabel(s)}</span><span className="small mut">start</span></Link>)}
        </div>
      </>
    );
  }

  const [today, idea] = await Promise.all([todayFor(user, slugs), suggestWritten(user.id, slugs, parse<Record<string, string>>(user.levels, {}))]);
  const more = idea ? `<div class="card" style="margin-top:1.5rem"><h3 class="h3">got more time?</h3><p>Write one full answer: <a class="study" href="${idea.href}">${esc(idea.title)}</a>, ${idea.marks} marks.</p></div>` : "";
  return (
    <>
      <h1 className="s-h1">today’s revision</h1>
      {today.items.length ? (
        <>
          <p className="mut">About {today.minutes} minutes, picked for you. Every answer is saved as you go, so you can stop at any time.</p>
          <Session items={today.items} source={{ mode: "daily" }} again="another set" back={{ name: "to my dashboard", href: "/dashboard" }} loggedIn more={more} />
        </>
      ) : (
        <>
          <p className="lead mid">Nothing is due today, and you have been through the questions on every topic. Try a mock exam or write a full answer.</p>
          <div className="row"><Link className="btn accent" href="/practice?mode=mock">mock exam</Link><Link className="btn ghost" href="/written">exam-style questions</Link></div>
        </>
      )}
    </>
  );
}
