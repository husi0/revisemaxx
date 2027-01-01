import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { parse } from "@/lib/data";
import { atLevel } from "@/lib/levels";
import { getUser } from "@/lib/session";
import { db } from "@/lib/db";
import { SubjectFilter } from "@/components/subject-filter";
import { isProgramme } from "@/lib/worlds";

export const metadata: Metadata = { title: "Subjects" };

type SP = Promise<{ q?: string; programme?: string; group?: string }>;

export default async function Subjects({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const asked = sp.programme ?? (await cookies()).get("programme")?.value;
  const programme = asked === "all" || isProgramme(asked) ? asked : "pre-dp";
  const all = programme === "all";
  const subjects = await db.subject.findMany({
    where: all ? {} : { programme },
    orderBy: { order: "asc" },
    include: { topics: { orderBy: { order: "asc" }, select: { name: true, slug: true, summary: true, note: { select: { content: true, definitions: true } } } } },
  });
  // MYP and DP write some group names with different capitals, so compare them in lower case
  const groups = [...new Set(subjects.map((s) => s.group.toLowerCase()))];
  const group = groups.find((g) => g === sp.group?.toLowerCase()) ?? "";
  const needle = q.toLowerCase();
  const inScope = subjects.filter((s) => !group || s.group.toLowerCase() === group);
  // Topics whose name matches come first, then summary, then notes and definitions.
  const rank = (t: (typeof subjects)[number]["topics"][number]) =>
    t.name.toLowerCase().includes(needle) ? 0
    : t.summary.toLowerCase().includes(needle) ? 1
    : `${t.note?.content ?? ""} ${t.note?.definitions ?? ""}`.toLowerCase().includes(needle) ? 2
    : 3;
  const topicHits = needle
    ? inScope.flatMap((s) => s.topics.map((t) => ({ s, t, r: rank(t) }))).filter((x) => x.r < 3).sort((a, b) => a.r - b.r)
    : [];
  const shown = inScope.filter((s) => !needle || s.name.toLowerCase().includes(needle) || topicHits.some((h) => h.s === s));

  // one block for each group, in the order of the courses
  const blocks = new Map<string, typeof shown>();
  for (const s of shown) {
    const name = `${all ? `${s.programme} · ` : ""}${s.group.toLowerCase()}`;
    blocks.set(name, [...(blocks.get(name) ?? []), s]);
  }

  const user = q ? null : await getUser();
  const slugs = parse<string[]>(user?.subjects ?? "[]", []), levels = parse<Record<string, string>>(user?.levels ?? "{}", {});
  const yours = slugs.length ? await db.subject.findMany({ where: { slug: { in: slugs } }, orderBy: { order: "asc" }, select: { slug: true, name: true, programme: true, topics: { select: { name: true } } } }) : [];

  // the SAT next to the IB is one line, not eight
  const besides = user?.programme === "sat" ? [] : yours.filter((s) => s.programme === "sat"), mine = yours.filter((s) => !besides.includes(s));

  return (
    <>
      <h1>subjects</h1>
      {yours.length > 0 && (
        <section className="block your-subjects" aria-label="your subjects">
          <div className="row between"><h2 className="h3">your subjects</h2><Link className="small" href="/welcome">change</Link></div>
          {mine.map((s) => (
            <Link key={s.slug} href={`/subjects/${s.slug}`} className="index-row no-num" data-prog={s.programme}>
              <span className="name">{s.name}{levels[s.slug] && !s.name.endsWith(levels[s.slug]) && ` ${levels[s.slug]}`}</span>
              <span className="count mut small">{atLevel(s.slug, s.topics, levels[s.slug]).length} topics</span>
            </Link>
          ))}
          {besides.length > 0 && (
            <Link href="/subjects?programme=sat" className="index-row no-num" data-prog="sat">
              <span className="name">SAT</span>
              <span className="count mut small">{besides.reduce((n, s) => n + s.topics.length, 0)} topics</span>
            </Link>
          )}
        </section>
      )}
      <SubjectFilter programme={programme} q={q} group={group} groups={groups} />

      {topicHits.length > 0 && (
        <section style={{ marginBottom: "3rem" }}>
          <h2 className="h3">matching topics</h2>
          <div className="grid">
            {topicHits.slice(0, 24).map(({ s, t }) => (
              <Link key={s.slug + t.slug} href={`/subjects/${s.slug}/${t.slug}`} className="card" data-prog={s.programme}>
                <span className="kicker">{s.name}</span>
                <strong className="study">{t.name}</strong>
              </Link>
            ))}
          </div>
          {topicHits.length > 24 && <p className="mut small" style={{ marginTop: "1rem" }}>Showing 24 of {topicHits.length} matching topics. Add another word to narrow it down.</p>}
        </section>
      )}

      {shown.length === 0 && <p className="mut">Nothing matched. Try a shorter word or another programme.</p>}
      {[...blocks].map(([name, list]) => (
        <section key={name} className="block" aria-label={name}>
          <h2 className="h3">{name}</h2>
          {list.map((s) => (
            <Link key={s.id} href={`/subjects/${s.slug}`} className="index-row no-num" data-prog={s.programme}>
              <span className="name">{s.name}</span>
              <span className="count mut small">{s.topics.length} topics</span>
            </Link>
          ))}
        </section>
      ))}
    </>
  );
}
