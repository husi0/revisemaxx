import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { topicProgress } from "@/lib/progress-queries";
import { slugify } from "@/lib/curriculum";
import { parse } from "@/lib/data";
import { grouped } from "@/lib/groups";
import { asLevel, atLevel, hasLevels, isHl, plainName } from "@/lib/levels";
import { IconCheck } from "@/components/icons";
import { Motif } from "@/components/fx";
import { LevelSwitch } from "@/components/level-switch";

type P = { params: Promise<{ subject: string }>; searchParams: Promise<{ level?: string | string[] }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const s = await db.subject.findUnique({ where: { slug: (await params).subject } });
  return { title: s?.name ?? "Subject" };
}

export default async function SubjectPage({ params, searchParams }: P) {
  const subject = await db.subject.findUnique({
    where: { slug: (await params).subject },
    include: { topics: { orderBy: { order: "asc" }, include: { _count: { select: { questions: { where: { type: { not: "exam" } } }, flashcards: true } } } } },
  });
  if (!subject) notFound();
  const user = await getUser();
  const level = asLevel(user ? parse<Record<string, string>>(user.levels, {})[subject.slug] : [(await searchParams).level].flat()[0]);
  const topics = atLevel(subject.slug, subject.topics, level);
  const prog = await topicProgress(user?.id, topics.map((t) => t.id));
  const done = [...prog.values()].filter((p) => p.completed).length;
  const pct = topics.length ? Math.round((done / topics.length) * 100) : 0;

  const groups = grouped(subject.slug, topics);

  return (
    <>
      <div className="s-head">
      <div className="mid">
        <span className="kicker">
          <Link href={`/subjects?programme=${subject.programme}`}>{subject.programme}</Link> · {subject.group.toLowerCase()}
        </span>
        <h1>{subject.name.toLowerCase()}</h1>
        {subject.description && <p className="lead study">{subject.description}</p>}
        {subject.programme === "pre-dp" && (
          <p className="mut small">
            {subject.group === "School units"
              ? "These units follow one school's Pre-DP plan. Your school may order or name them differently."
              : "Pre-DP is a school-adaptable bridge into the Diploma. Your school may order or name units differently."}
          </p>
        )}
      </div>
      <Motif p={subject.programme} />
      </div>
      {hasLevels(subject.slug) && <LevelSwitch subject={subject.slug} topics={subject.topics} level={level} saved={!!user} />}
      <div className="card" style={{ margin: "1.5rem 0 2.5rem" }}>
        <div className="row between small">
          <span>{user ? `${done} of ${topics.length} topics complete` : "log in to track your progress"}</span>
          <span>{pct}%</span>
        </div>
        <div className="progress" style={{ marginTop: ".5rem" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="subject progress">
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
      {groups.length > 1 && (
        <nav aria-label="parts of this subject" className="row years">
          {groups.map((g) => <a key={g.heading} className="chip" href={`#${slugify(g.heading)}`}>{g.heading.toLowerCase()}</a>)}
        </nav>
      )}
      {groups.map((g) => (
        <section key={g.heading} id={g.heading ? slugify(g.heading) : undefined} aria-label={g.heading ? undefined : "topics"} aria-labelledby={g.heading ? `${slugify(g.heading)}-h` : undefined} className={g.heading ? "year" : undefined}>
          {g.heading && <h2 id={`${slugify(g.heading)}-h`} tabIndex={-1}>{g.heading.toLowerCase()}</h2>}
          {g.topics.map(({ t, label }, i) => {
            const p = prog.get(t.id)!;
            return (
              <Link key={t.id} href={`/subjects/${subject.slug}/${t.slug}`} className={`index-row${p.completed ? " is-done" : ""}`}>
                <span className="no">{String(i + 1).padStart(2, "0")}</span>
                <span>
                  <span className="name study" style={{ textTransform: "none" }}>{plainName(label)}{isHl(label) && <span className="hl" title="higher level only">HL</span>}</span>
                  {t.summary && <span className="mut small study" style={{ display: "block" }}>{t.summary}</span>}
                </span>
                <span className="count mut small row" style={{ gap: ".4rem" }}>
                  {p.completed ? <><IconCheck size={16} /> done</> : `${t._count.questions} questions · ${t._count.flashcards} cards`}
                </span>
              </Link>
            );
          })}
        </section>
      ))}
      {subject.officialUrl && (
        <p className="mut small" style={{ marginTop: "2rem" }}>
          Official reference: <a href={subject.officialUrl} target="_blank" rel="noopener noreferrer">{new URL(subject.officialUrl).hostname}</a>
        </p>
      )}
    </>
  );
}
