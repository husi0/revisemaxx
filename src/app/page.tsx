import Link from "next/link";
import { db } from "@/lib/db";
import { parse, siteStats } from "@/lib/data";
import { canAi } from "@/lib/services";
import { getUser } from "@/lib/session";
import { cookies } from "next/headers";
import { CURRICULUM, slugify } from "@/lib/curriculum";
import { allLinks } from "@/lib/prerequisites";
import { HERO, homeHtml } from "@/lib/home";
import { PROGRAMMES, buildMap, isProgramme, kinetic, type Programme, type WorldSubject } from "@/lib/worlds";
import { SampleQuestion, type Sample } from "@/components/home/interactive";

// A real ready-check question: Pre-DP chemistry, which DP Stoichiometry builds on.
const SAMPLE = { subject: "pre-dp-science-foundations", topic: "chemistry-basics", mcq: 2, forSubject: "dp-chemistry", forTopic: "stoichiometry" };

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

// Every link from an earlier topic to a DP subject, in curriculum order.
function threads() {
  const at = new Map(CURRICULUM.map((s, i) => [s.slug, { ...s, i }]));
  const links = allLinks()
    .filter((l) => at.get(l.to.subject)?.programme === "dp")
    .sort((a, b) => at.get(a.to.subject)!.i - at.get(b.to.subject)!.i)
    .map((l) => {
      const f = at.get(l.from.subject)!;
      return {
        from: { subject: f.slug, subjectName: f.name, programme: f.programme, group: f.group, topic: l.from.topic, topicName: f.topics.find((t) => slugify(t) === l.from.topic)! },
        to: { subject: l.to.subject, subjectName: at.get(l.to.subject)!.name },
      };
    });
  return buildMap(links, (k) => `/subjects/${k}`);
}

export default async function Home() {
  const [stats, user] = await Promise.all([siteStats(), getUser()]);

  const src = await db.topic.findFirst({
    where: { slug: SAMPLE.topic, subject: { slug: SAMPLE.subject } },
    include: { questions: { where: { type: "mcq" }, orderBy: { order: "asc" } } },
  });
  const target = await db.topic.findFirst({ where: { slug: SAMPLE.forTopic, subject: { slug: SAMPLE.forSubject } }, include: { subject: true } });
  const q = src?.questions[SAMPLE.mcq];
  const users = new Set(allLinks().filter((l) => l.from.subject === SAMPLE.subject && l.from.topic === SAMPLE.topic && l.to.subject.startsWith("dp-")).map((l) => `${l.to.subject}/${l.to.topic}`)).size;
  const sample: Sample | null =
    src && target && q
      ? {
          q: q.text,
          options: parse<string[]>(q.options, []),
          answer: parse<number>(q.answer, 0),
          explanation: q.explanation,
          srcName: src.name,
          srcHref: `/subjects/${SAMPLE.subject}/${src.slug}`,
          targetName: target.name,
          targetHref: `/subjects/${target.subject.slug}/${target.slug}`,
          targetSubject: target.subject.name,
          users,
        }
      : null;

  const saved = (await cookies()).get("programme")?.value ?? user?.programme;
  const programme = isProgramme(saved) ? saved : "pre-dp";
  const due = user ? await db.flashcardProgress.count({ where: { userId: user.id, nextReviewDate: { lte: new Date() } } }) : 0;
  const worlds = Object.fromEntries(
    PROGRAMMES.map((p) => {
      const subs = CURRICULUM.filter((s) => s.programme === p);
      return [p, { subjects: subs.map((s) => ({ name: s.name, href: `/subjects/${s.slug}` })), topics: subs.reduce((a, s) => a + s.topics.length, 0) }];
    }),
  ) as Record<Programme, { subjects: WorldSubject[]; topics: number }>;

  return (
    <>
      <section className="hero">
        <div>
          <h1 dangerouslySetInnerHTML={{ __html: kinetic(HERO.words) }} />
          <p className="lead">{HERO.lead}</p>
          <div className="row">
            {user ? <Link href="/today" className="btn accent">start today’s revision</Link> : <Link href="/signup" className="btn accent">get started for free</Link>}
            <Link href="/subjects" className="btn ghost">browse subjects</Link>
          </div>
          {user && (
            <p className="small mut" style={{ marginTop: "1.2rem" }}>
              Welcome back. {due ? `${plural(due, "flashcard")} ${due === 1 ? "is" : "are"} due` : "No flashcards are due"}
              {user.streak ? ` and your streak is ${plural(user.streak, "day")}` : ""}. <Link href="/dashboard">Open your dashboard</Link>.
            </p>
          )}
        </div>
        {sample && <SampleQuestion s={sample} />}
      </section>

      <div
        data-soft
        dangerouslySetInnerHTML={{
          __html: homeHtml({ ai: canAi(), accounts: true, loggedIn: !!user, programme, worlds, stats, map: threads(), ready: `/subjects/${SAMPLE.forSubject}/${SAMPLE.forTopic}/ready`, link: (p) => p }),
        }}
      />
    </>
  );
}
