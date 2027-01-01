"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/session";
import { slugify } from "@/lib/curriculum";

// Moderators and admins edit content. Only admins manage roles and delete subjects.
const staff = () => requireRole("admin", "moderator");
const str = (f: FormData, k: string, max = 5000) => String(f.get(k) ?? "").trim().slice(0, max);
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);

export async function setRole(form: FormData) {
  await requireRole("admin");
  const role = z.enum(["student", "moderator", "admin"]).parse(form.get("role"));
  await db.user.update({ where: { id: str(form, "id", 40) }, data: { role } });
  revalidatePath("/admin");
}

export async function saveSubject(form: FormData) {
  await staff();
  const id = str(form, "id", 40);
  const data = {
    name: str(form, "name", 120),
    programme: z.enum(["pre-dp", "myp", "dp", "sat"]).parse(form.get("programme")),
    group: str(form, "group", 120),
    description: str(form, "description", 1000),
    officialUrl: str(form, "officialUrl", 500),
  };
  if (data.officialUrl && !/^https:\/\/[^\s]+$/.test(data.officialUrl)) throw new Error("The official link must start with https://.");
  if (!data.name || !data.group) throw new Error("Name and group are required.");
  const s = id
    ? await db.subject.update({ where: { id }, data })
    : await db.subject.create({ data: { ...data, slug: slugify(`${data.programme} ${data.name}`), curriculumType: data.programme.toUpperCase(), order: 999 } });
  revalidatePath("/admin");
  redirect(`/admin/subjects/${s.slug}`);
}

export async function deleteSubject(form: FormData) {
  await requireRole("admin");
  await db.subject.delete({ where: { id: str(form, "id", 40) } });
  redirect("/admin");
}

export async function addTopic(form: FormData) {
  await staff();
  const subjectId = str(form, "subjectId", 40);
  const name = str(form, "name", 200);
  if (!name) return;
  const count = await db.topic.count({ where: { subjectId } });
  const t = await db.topic.create({ data: { subjectId, name, slug: slugify(name), order: count } });
  redirect(`/admin/topics/${t.id}`);
}

export async function deleteTopic(form: FormData) {
  await staff();
  const t = await db.topic.delete({ where: { id: str(form, "id", 40) }, include: { subject: true } });
  redirect(`/admin/subjects/${t.subject.slug}`);
}

export async function saveTopic(form: FormData) {
  await staff();
  const id = str(form, "id", 40);
  await db.topic.update({ where: { id }, data: { name: str(form, "name", 200), summary: str(form, "summary", 1000) } });
  const defs = lines(str(form, "definitions", 20000)).map((l) => {
    const i = l.indexOf(":");
    return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : [l, ""];
  });
  const note = { content: JSON.stringify(lines(str(form, "notes", 20000))), definitions: JSON.stringify(defs), formulas: JSON.stringify(lines(str(form, "formulas", 20000))) };
  await db.note.upsert({ where: { topicId: id }, update: note, create: { topicId: id, ...note } });
  revalidatePath(`/admin/topics/${id}`);
}

export async function saveQuestion(form: FormData) {
  await staff();
  const id = str(form, "id", 40);
  const topicId = str(form, "topicId", 40);
  const type = z.enum(["mcq", "free"]).parse(form.get("type"));
  const options = lines(str(form, "options", 5000));
  const answerRaw = str(form, "answer", 5000);
  if (type === "mcq" && (options.length < 2 || !/^\d$/.test(answerRaw) || Number(answerRaw) >= options.length)) {
    throw new Error("A multiple-choice question needs at least two options and the number of the correct one, counting from 0.");
  }
  const scheme = lines(str(form, "markScheme", 5000)).map((l) => {
    const [point, kw = ""] = l.split("|");
    return { point: point.trim(), keywords: kw.split(",").map((k) => k.trim()).filter(Boolean) };
  });
  const data = {
    type,
    text: str(form, "text"),
    options: JSON.stringify(type === "mcq" ? options : []),
    answer: type === "mcq" ? answerRaw : JSON.stringify(answerRaw),
    markScheme: JSON.stringify(type === "free" ? scheme : []),
    marks: type === "mcq" ? 1 : Math.max(1, scheme.length),
    commandTerm: str(form, "commandTerm", 40),
    explanation: str(form, "explanation"),
  };
  if (id) await db.question.update({ where: { id }, data });
  else await db.question.create({ data: { ...data, topicId, order: await db.question.count({ where: { topicId } }) } });
  revalidatePath(`/admin/topics/${topicId}`);
}

export async function deleteQuestion(form: FormData) {
  await staff();
  const q = await db.question.delete({ where: { id: str(form, "id", 40) } });
  revalidatePath(`/admin/topics/${q.topicId}`);
}

export async function saveCard(form: FormData) {
  await staff();
  const id = str(form, "id", 40);
  const topicId = str(form, "topicId", 40);
  const data = { front: str(form, "front", 1000), back: str(form, "back", 2000) };
  if (!data.front || !data.back) return;
  if (id) await db.flashcard.update({ where: { id }, data });
  else await db.flashcard.create({ data: { ...data, topicId, order: await db.flashcard.count({ where: { topicId } }) } });
  revalidatePath(`/admin/topics/${topicId}`);
}

export async function deleteCard(form: FormData) {
  await staff();
  const c = await db.flashcard.delete({ where: { id: str(form, "id", 40) } });
  revalidatePath(`/admin/topics/${c.topicId}`);
}

export async function setReportDone(form: FormData) {
  await staff();
  await db.report.updateMany({ where: { id: str(form, "id", 40) }, data: { done: form.get("done") === "1" } });
  revalidatePath("/admin");
}

export async function deleteReport(form: FormData) {
  await staff();
  await db.report.deleteMany({ where: { id: str(form, "id", 40) } });
  revalidatePath("/admin");
}
