// Loads every subject in src/lib/curriculum.ts and its content from content/<slug>.json.
// Safe to run again, also after a run that stopped halfway: only what changed is written, and existing rows are
// updated in place, so student progress is kept.
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient, type Prisma } from "@prisma/client";
import { CURRICULUM, RENAMED, slugify, type SubjectEntry } from "../src/lib/curriculum";
import { SubjectContent, type TopicContent } from "../src/lib/content-schema";
import { writtenRow } from "../src/lib/written";
import { loadWritten } from "../scripts/written-files";

const db = new PrismaClient();
const J = JSON.stringify;

const OFFICIAL: Record<string, string> = {
  "pre-dp": "https://www.ibo.org/programmes/diploma-programme/",
  myp: "https://www.ibo.org/programmes/middle-years-programme/",
  dp: "https://www.ibo.org/programmes/diploma-programme/curriculum/",
  sat: "https://satsuite.collegeboard.org/sat",
};

function curriculumType(s: SubjectEntry) {
  if (s.programme === "pre-dp") return "Pre-DP";
  if (s.programme === "myp") return "MYP";
  if (s.programme === "sat") return "SAT";
  return / HL$/.test(s.name) ? "DP_HL" : / SL$/.test(s.name) ? "DP_SL" : "DP";
}

function loadContent(slug: string) {
  const file = path.join(process.env.CONTENT_DIR ?? path.join(__dirname, "..", "content"), `${slug}.json`);
  if (!fs.existsSync(file)) return null;
  const parsed = SubjectContent.safeParse(JSON.parse(fs.readFileSync(file, "utf8")));
  if (!parsed.success) {
    console.warn(`skipping invalid content/${slug}.json`);
    return null;
  }
  return parsed.data;
}

function questionsFor(t: TopicContent) {
  const qs = t.mcq.map((m, i) => ({
    key: `m${i}`,
    type: "mcq",
    text: m.q,
    options: J(m.options),
    answer: J(m.answer),
    markScheme: "[]",
    marks: 1,
    difficulty: 1,
    commandTerm: "",
    explanation: m.explanation,
  }));
  // Matching: terms on the left, definitions rotated by one on the right.
  const left = t.definitions.map((d) => d[0]);
  const right = t.definitions.map((_, i, a) => a[(i + 1) % a.length][1]);
  const answer = t.definitions.map((_, i, a) => (i - 1 + a.length) % a.length);
  qs.push({
    key: "match",
    type: "matching",
    text: "Match each term to its definition.",
    options: J({ left, right }),
    answer: J(answer),
    markScheme: "[]",
    marks: left.length,
    difficulty: 2,
    commandTerm: "Define",
    explanation: t.definitions.map(([a, b]) => `${a}: ${b}`).join(" "),
  });
  for (const [i, f] of t.free.entries()) {
    qs.push({
      key: `f${i}`,
      type: "free",
      text: f.q,
      options: "[]",
      answer: J(f.modelAnswer),
      markScheme: J(f.markScheme),
      marks: f.marks,
      difficulty: f.marks >= 4 ? 3 : 2,
      commandTerm: f.commandTerm,
      explanation: f.modelAnswer,
    });
  }
  return qs;
}

const DB_BATCH = 500;
const AT_ONCE = 10;

/** Adds rows in big batches. The live database can be far from the build, so every trip there counts. */
async function addAll<T>(rows: T[], add: (data: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += DB_BATCH) await add(rows.slice(i, i + DB_BATCH));
}

async function runAll(jobs: (() => Promise<unknown>)[]) {
  for (let i = 0; i < jobs.length; i += AT_ONCE) await Promise.all(jobs.slice(i, i + AT_ONCE).map((job) => job()));
}

/** True when the stored row already has every one of these values. */
const same = (row: object, data: object) => Object.entries(data).every(([k, v]) => (row as Record<string, unknown>)[k] === v);

type StoredQuestion = { id: string; key: string; type: string };

/** Databases from before keys existed: work the key out from the type and the order. */
function withKeys<T extends StoredQuestion>(existing: T[]) {
  const seen: Record<string, number> = {};
  return existing.map((row) => {
    const n = seen[row.type] ?? 0;
    seen[row.type] = n + 1;
    return { row, key: row.key || (row.type === "mcq" ? `m${n}` : row.type === "matching" ? "match" : `f${n}`) };
  });
}

async function main() {
  let withContent = 0;
  const written = loadWritten();
  const subjects = new Map((await db.subject.findMany()).map((s) => [s.slug, s]));

  for (const [si, s] of CURRICULUM.entries()) {
    const c = loadContent(s.slug);
    const data = {
      name: s.name,
      programme: s.programme,
      curriculumType: curriculumType(s),
      level: c?.level ?? "",
      group: s.group,
      description: c?.description ?? "",
      officialUrl: c?.officialUrl ?? OFFICIAL[s.programme],
      order: si,
    };
    let subject = subjects.get(s.slug);
    if (!subject) subject = await db.subject.create({ data: { slug: s.slug, ...data } });
    else if (!same(subject, data)) subject = await db.subject.update({ where: { id: subject.id }, data });
    const subjectId = subject.id;

    // Renamed topics keep their row, so progress on them stays.
    const slugs = new Map((await db.topic.findMany({ where: { subjectId }, select: { id: true, slug: true } })).map((t) => [t.slug, t.id]));
    for (const [key, r] of Object.entries(RENAMED)) {
      const [subjectSlug, from] = key.split("/");
      const id = slugs.get(from);
      if (subjectSlug !== s.slug || !id || slugs.has(r.to)) continue;
      await db.topic.update({ where: { id }, data: { slug: r.to } });
      slugs.delete(from);
      slugs.set(r.to, id);
      if (r.newCards) await db.flashcard.deleteMany({ where: { topicId: id } });
    }

    const topics = s.topics.map((name, order) => {
      const t = c?.topics.find((x) => x.name === name);
      return { t, data: { slug: slugify(name), name, order, summary: t?.summary ?? "", syllabus: t?.syllabus ?? "" } };
    });

    // Topics that were removed from the curriculum go, with their questions and cards.
    const wanted = new Set(topics.map((t) => t.data.slug));
    if ([...slugs.keys()].some((slug) => !wanted.has(slug))) await db.topic.deleteMany({ where: { subjectId, slug: { notIn: [...wanted] } } });

    const missing = topics.filter((t) => !slugs.has(t.data.slug)).map((t) => ({ ...t.data, subjectId }));
    await addAll(missing, (rows) => db.topic.createMany({ data: rows }));

    const stored = new Map(
      (
        await db.topic.findMany({
          where: { subjectId },
          include: { note: true, questions: { orderBy: { order: "asc" } }, flashcards: { orderBy: { order: "asc" } } },
        })
      ).map((t) => [t.slug, t]),
    );

    const newNotes: Prisma.NoteCreateManyInput[] = [];
    const newQuestions: Prisma.QuestionCreateManyInput[] = [];
    const newCards: Prisma.FlashcardCreateManyInput[] = [];
    const oldQuestions: string[] = [];
    const oldCards: string[] = [];
    const updates: (() => Promise<unknown>)[] = [];

    for (const { t, data } of topics) {
      const topic = stored.get(data.slug);
      if (!topic) throw new Error(`${s.slug}/${data.slug} was not saved`);
      const topicId = topic.id;
      if (!same(topic, data)) updates.push(() => db.topic.update({ where: { id: topicId }, data }));
      if (!t) continue;
      withContent++;

      const note = { content: J(t.notes), definitions: J(t.definitions), formulas: J(t.formulas) };
      if (!topic.note) newNotes.push({ topicId, ...note });
      else if (!same(topic.note, note)) updates.push(() => db.note.update({ where: { topicId }, data: note }));

      // Questions are matched by key, so a student's results stay with their question when others are added.
      const exam = written.get(`${s.slug}/${t.name}`);
      const rows = [...questionsFor(t), ...(exam ? [writtenRow(exam)] : [])].map((q, order) => ({ ...q, order }));
      const keyed = withKeys(topic.questions);
      for (const row of rows) {
        const found = keyed.find((e) => e.key === row.key)?.row;
        if (!found) newQuestions.push({ ...row, topicId });
        else if (!same(found, row)) updates.push(() => db.question.update({ where: { id: found.id }, data: row }));
      }
      oldQuestions.push(...keyed.filter((e) => !rows.some((r) => r.key === e.key)).map((e) => e.row.id));

      const cards = t.flashcards.map(([front, back], order) => ({ front, back, order }));
      for (const card of cards) {
        const found = topic.flashcards.find((e) => e.order === card.order);
        if (!found) newCards.push({ ...card, topicId });
        else if (!same(found, card)) updates.push(() => db.flashcard.update({ where: { id: found.id }, data: card }));
      }
      oldCards.push(...topic.flashcards.filter((e) => e.order >= cards.length).map((e) => e.id));
    }

    await runAll(updates);
    if (oldQuestions.length) await db.question.deleteMany({ where: { id: { in: oldQuestions } } });
    if (oldCards.length) await db.flashcard.deleteMany({ where: { id: { in: oldCards } } });
    await addAll(newNotes, (rows) => db.note.createMany({ data: rows }));
    await addAll(newQuestions, (rows) => db.question.createMany({ data: rows }));
    await addAll(newCards, (rows) => db.flashcard.createMany({ data: rows }));
  }

  // Test accounts with passwords everyone can read, so only ever on your own computer.
  const local = process.env.DATABASE_URL?.startsWith("file:") && process.env.NODE_ENV !== "production" && !process.env.VERCEL;
  const users = !local ? [] : [
    { email: "admin@revisemax.local", name: "Admin", role: "admin", password: "AdminPass123" },
    { email: "student@revisemax.local", name: "Student", role: "student", password: "StudentPass123" },
  ];
  for (const u of users) {
    await db.user.upsert({
      where: { email: u.email },
      update: { role: u.role },
      create: { email: u.email, name: u.name, role: u.role, passwordHash: await bcrypt.hash(u.password, 12) },
    });
  }

  const total = CURRICULUM.reduce((a, s) => a + s.topics.length, 0);
  console.log(`Seeded ${CURRICULUM.length} subjects, ${total} topics (${withContent} with content).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
