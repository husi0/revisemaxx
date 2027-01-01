import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { getUser } from "@/lib/session";
import { prereqsFor } from "@/lib/prerequisites";
import { grouped } from "@/lib/groups";
import { lastReady, prereqStatuses, subjectLabel, type Status } from "@/lib/ready";

export const metadata: Metadata = { title: "Bridge to DP" };
export const dynamic = "force-dynamic";

type P = { searchParams: Promise<{ s?: string | string[]; pick?: string }> };

const statusTag = (s: Status | undefined) =>
  !s ? <span className="tag">not checked</span> : s.ok ? <span className="tag hit">secure</span> : <span className="tag miss">needs work</span>;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

export default async function BridgePage({ searchParams }: P) {
  const sp = await searchParams;
  const user = await getUser();
  const dpSubjects = await db.subject.findMany({ where: { programme: "dp" }, orderBy: { order: "asc" }, include: { topics: { orderBy: { order: "asc" } } } });
  const dpSlugs = new Set(dpSubjects.map((s) => s.slug));

  // The choice comes from the form when it was sent, otherwise from the student's saved subjects.
  let chosenSlugs: string[];
  if (sp.pick !== undefined) {
    chosenSlugs = [...new Set([sp.s ?? []].flat())].filter((s) => dpSlugs.has(s));
    if (user) {
      const others = parse<string[]>(user.subjects, []).filter((s) => !dpSlugs.has(s));
      await db.user.update({ where: { id: user.id }, data: { subjects: JSON.stringify([...others, ...chosenSlugs]) } });
    }
  } else {
    chosenSlugs = user ? parse<string[]>(user.subjects, []).filter((s) => dpSlugs.has(s)) : [];
  }
  const chosen = dpSubjects.filter((s) => chosenSlugs.includes(s.slug));

  // Earlier topics outside the DP that the chosen subjects build on, with the DP topics that use them.
  const uses = new Map<string, { subject: string; topic: string; by: string[] }>();
  for (const s of chosen) {
    for (const t of s.topics) {
      for (const p of prereqsFor(s.slug, t.name)) {
        if (p.subject.startsWith("dp-")) continue;
        const k = `${p.subject}/${p.topic}`;
        const row = uses.get(k) ?? { subject: p.subject, topic: p.topic, by: [] };
        if (!row.by.includes(t.name)) row.by.push(t.name);
        uses.set(k, row);
      }
    }
  }
  const earlier = uses.size
    ? (await db.topic.findMany({
        // two plain lists, because one condition for each pair is more than some databases take
        where: { slug: { in: [...new Set([...uses.values()].map((u) => u.topic))] }, subject: { slug: { in: [...new Set([...uses.values()].map((u) => u.subject))] } } },
        include: { subject: { select: { slug: true, name: true, programme: true } } },
      })).filter((t) => uses.has(`${t.subject.slug}/${t.slug}`))
    : [];
  const statuses = await prereqStatuses(user?.id, earlier.map((t) => t.id));
  const rows = earlier
    .map((t) => {
      const st = statuses.get(t.id) ?? null;
      return { t, st, by: uses.get(`${t.subject.slug}/${t.slug}`)!.by, rank: !st ? 1 : st.ok ? 2 : 0 };
    })
    .sort((a, b) => a.rank - b.rank || b.by.length - a.by.length || a.t.name.localeCompare(b.t.name));
  const gaps = rows.filter((r) => r.rank === 0).length;
  const secure = rows.filter((r) => r.rank === 2).length;
  const checks = await lastReady(user?.id, chosen.flatMap((s) => s.topics.map((t) => t.id)));

  return (
    <>
      <h1>bridge to dp</h1>
      <p className="lead mid">
        Pick the DP subjects you are taking. This page lists the Pre-DP and MYP topics those courses take for granted, shows which ones you have proved you know, and puts the gaps at the top.
      </p>
      {!user && <p className="mut small"><Link href="/login?next=/bridge">Log in</Link> to save your subjects and see your own results here.</p>}

      <form className="card" style={{ margin: "1.5rem 0 2.5rem" }} method="get">
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><h2 style={{ fontSize: "1.25rem" }}>your dp subjects</h2></legend>
          <input type="hidden" name="pick" value="1" />
          {[...new Set(dpSubjects.map((s) => s.group))].map((g) => (
            <div key={g} className="pickgroup" role="group" aria-label={g}>
              <span className="mut small">{g.toLowerCase()}</span>
              <div className="row">
                {dpSubjects.filter((s) => s.group === g).map((s) => (
                  <label key={s.slug} className="chip check">
                    <input type="checkbox" name="s" value={s.slug} defaultChecked={chosenSlugs.includes(s.slug)} />
                    {s.name.toLowerCase()}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        <button className="btn accent" style={{ marginTop: "1rem" }}>show my plan</button>
      </form>

      {!chosen.length ? (
        <p className="mut">Pick at least one subject to see your plan.</p>
      ) : (
        <>
          <div className="stats" style={{ marginBottom: "2.5rem" }}>
            <div><b>{rows.length}</b><span className="mut">earlier topics</span></div>
            <div><b>{gaps}</b><span className="mut">need work</span></div>
            <div><b>{rows.length - gaps - secure}</b><span className="mut">not checked yet</span></div>
            <div><b>{secure}</b><span className="mut">secure</span></div>
          </div>
          <section className="section" aria-labelledby="plan-h">
            <h2 id="plan-h">your plan, in order</h2>
            <p className="mut small mid">
              Gaps first, then what you have not checked, starting with the topics the most DP topics depend on. A topic counts as secure when its last quiz or paper was 75% or more, or when you got every question on it right in a ready check.
            </p>
            {rows.length ? (
              rows.map((r, i) => (
                <div key={r.t.id} className="index-row bridge-row">
                  <span className="no">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <Link className="name study" style={{ textTransform: "none" }} href={`/subjects/${r.t.subject.slug}/${r.t.slug}`}>{r.t.name}</Link>
                    <span className="mut small" style={{ display: "block" }}>
                      {subjectLabel(r.t.subject)} · used by {plural(r.by.length, "dp topic")}: {r.by.slice(0, 3).join(", ")}
                      {r.by.length > 3 ? ` and ${r.by.length - 3} more` : ""}
                    </span>
                  </span>
                  <span className="row" style={{ gap: ".5rem", justifyContent: "flex-end" }}>
                    {statusTag(r.st)}
                    <Link className="btn sm ghost" href={`/subjects/${r.t.subject.slug}/${r.t.slug}/quiz`}>quiz</Link>
                  </span>
                </div>
              ))
            ) : (
              <p className="mut">These subjects build only on topics inside the DP course itself. Use the ready check on each topic below.</p>
            )}
          </section>
          <section className="section" aria-labelledby="checks-h">
            <h2 id="checks-h">ready checks by topic</h2>
            {chosen.map((s) => (
              <div key={s.slug} className="card" style={{ marginBottom: "1rem" }}>
                <h3><Link href={`/subjects/${s.slug}`}>{s.name.toLowerCase()}</Link></h3>
                {(() => {
                  const groups = grouped(s.slug, s.topics);
                  const list = (topics: typeof s.topics) => (
                    <ul className="plist">
                      {topics.map((t) => {
                        const has = prereqsFor(s.slug, t.name).length > 0;
                        const r = checks.get(t.id);
                        return (
                          <li key={t.id}>
                            <Link href={`/subjects/${s.slug}/${t.slug}`} className="study">{t.name}</Link>
                            <span className="row" style={{ gap: ".5rem" }}>
                              {!has ? (
                                <span className="small mut">starting point</span>
                              ) : (
                                <>
                                  {r ? (
                                    <>
                                      <span className="small mut">{r.score}/{r.maxScore}</span>
                                      {statusTag({ ok: r.score === r.maxScore, at: r.createdAt })}
                                    </>
                                  ) : (
                                    <span className="tag">not taken</span>
                                  )}
                                  <Link className="btn sm ghost" href={`/subjects/${s.slug}/${t.slug}/ready`}>{r ? "again" : "check"}</Link>
                                </>
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  );
                  if (groups.length < 2) return list(s.topics);
                  return (
                    <div className="faq units">
                      {groups.map((g) => (
                        <details key={g.heading}>
                          <summary>
                            <span>{g.heading.toLowerCase()} <span className="small mut">{g.topics.filter(({ t }) => checks.has(t.id)).length} of {g.topics.length} taken</span></span>
                          </summary>
                          {list(g.topics.map(({ t }) => t))}
                        </details>
                      ))}
                    </div>
                  );
                })()}
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
