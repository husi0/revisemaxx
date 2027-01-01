// Server side of the ready check and the bridge plan. Answers never leave the server
// before marking: the browser only gets question text and options.
import { db } from "./db";
import { parse, type QuestionForClient } from "./data";
import { allLinks, perPrereq, prereqsFor } from "./prerequisites";

export type PrereqTopic = {
  id: string;
  slug: string;
  name: string;
  subject: { slug: string; name: string; programme: string };
  questionIds: string[]; // the multiple-choice questions a ready check may use
};

/** The earlier topics a topic builds on, in map order, with the questions that test them. */
export async function prereqTopics(subjectSlug: string, topicName: string): Promise<PrereqTopic[]> {
  const refs = prereqsFor(subjectSlug, topicName);
  if (!refs.length) return [];
  const topics = await db.topic.findMany({
    where: { OR: refs.map((r) => ({ slug: r.topic, subject: { slug: r.subject } })) },
    include: { subject: { select: { slug: true, name: true, programme: true } }, questions: { where: { type: "mcq" }, orderBy: { order: "asc" }, select: { id: true } } },
  });
  return refs.flatMap((r) => {
    const t = topics.find((x) => x.slug === r.topic && x.subject.slug === r.subject);
    if (!t) return [];
    const ids = t.questions.map((q) => q.id);
    return [{ id: t.id, slug: t.slug, name: t.name, subject: t.subject, questionIds: r.questions ? r.questions.map((i) => ids[i]).filter(Boolean) : ids }];
  });
}

export const readyCount = (pre: PrereqTopic[]) => pre.reduce((a, p) => a + Math.min(perPrereq(pre.length), p.questionIds.length), 0);

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** A fresh set of questions, about six, with the earlier topic each one comes from. */
export async function readyQuestions(pre: PrereqTopic[]) {
  const each = perPrereq(pre.length);
  const picks = pre.flatMap((p) => shuffle(p.questionIds).slice(0, each).map((id) => ({ id, from: p })));
  const rows = await db.question.findMany({ where: { id: { in: picks.map((p) => p.id) } } });
  return picks.flatMap(({ id, from }) => {
    const q = rows.find((r) => r.id === id);
    if (!q) return [];
    const client: QuestionForClient & { fromName: string } = {
      id: q.id,
      type: q.type,
      text: q.text,
      options: parse(q.options, []),
      marks: q.marks,
      commandTerm: q.commandTerm,
      fromName: from.name,
    };
    return [client];
  });
}

export type Status = { ok: boolean; at: Date } | null;

/** The latest evidence on each earlier topic: a ready check that used it, or its own quiz or paper (75% or more counts as secure). */
export async function prereqStatuses(userId: string | undefined, topicIds: string[]) {
  const out = new Map<string, Status>(topicIds.map((id) => [id, null]));
  if (!userId || !topicIds.length) return out;
  const [ready, attempts] = await Promise.all([
    db.readyResult.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { detail: true, createdAt: true } }),
    db.quizAttempt.findMany({ where: { userId, topicId: { in: topicIds } }, orderBy: { createdAt: "asc" }, select: { topicId: true, score: true, maxScore: true, createdAt: true } }),
  ]);
  const better = (id: string, s: { ok: boolean; at: Date }) => {
    const cur = out.get(id);
    if (cur === undefined) return;
    if (!cur || s.at >= cur.at) out.set(id, s);
  };
  for (const r of ready) {
    const d = parse<Record<string, [number, number]>>(r.detail, {});
    for (const [id, v] of Object.entries(d)) if (Array.isArray(v)) better(id, { ok: v[0] === v[1], at: r.createdAt });
  }
  for (const a of attempts) if (a.maxScore) better(a.topicId, { ok: a.score / a.maxScore >= 0.75, at: a.createdAt });
  return out;
}

/** The latest ready check a student took on each topic. */
export async function lastReady(userId: string | undefined, topicIds: string[]) {
  const out = new Map<string, { score: number; maxScore: number; createdAt: Date }>();
  if (!userId || !topicIds.length) return out;
  const rows = await db.readyResult.findMany({ where: { userId, topicId: { in: topicIds } }, orderBy: { createdAt: "asc" } });
  for (const r of rows) out.set(r.topicId, r);
  return out;
}

/** Topics that build on this one, grouped by subject, in curriculum order. */
export async function leadsTo(subjectSlug: string, topicSlug: string) {
  const targets = allLinks().filter((l) => l.from.subject === subjectSlug && l.from.topic === topicSlug).map((l) => l.to);
  if (!targets.length) return [];
  const wanted = new Set(targets.map((t) => `${t.subject}/${t.topic}`));
  // two plain lists, because one condition for each pair is more than some databases take
  const topics = await db.topic.findMany({
    where: { slug: { in: [...new Set(targets.map((t) => t.topic))] }, subject: { slug: { in: [...new Set(targets.map((t) => t.subject))] } } },
    include: { subject: { select: { slug: true, name: true, programme: true, order: true } } },
    orderBy: [{ subject: { order: "asc" } }, { order: "asc" }],
  });
  const groups: { subject: { slug: string; name: string; programme: string }; topics: { slug: string; name: string }[] }[] = [];
  for (const t of topics) {
    if (!wanted.has(`${t.subject.slug}/${t.slug}`)) continue;
    let g = groups.find((x) => x.subject.slug === t.subject.slug);
    if (!g) groups.push((g = { subject: t.subject, topics: [] }));
    g.topics.push({ slug: t.slug, name: t.name });
  }
  return groups;
}

export const subjectLabel = (s: { name: string; programme: string }) => {
  const n = s.name.toLowerCase();
  return n.startsWith(s.programme + " ") ? n : `${s.programme} ${n}`;
};
