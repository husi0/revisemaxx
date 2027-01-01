"use server";
import { z } from "zod";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { MINUTES } from "@/lib/practice";
import { GRADES, LEARNING, choices, examDay, nearDay, savedFrom, validSession, type Exam } from "@/lib/setup";
import type { FormState } from "./auth";

const Answers = z.object({
  programme: z.enum(["pre-dp", "myp", "dp", "sat"]),
  grade: z.string().max(10),
  session: z.string().max(10),
  satDate: z.string().max(10),
  satMock: z.boolean(),
  alsoSat: z.boolean(),
  picked: z.record(z.string().max(80), z.string().max(2)),
  minutes: z.number(),
  learning: z.array(z.string().max(20)).max(10),
});
export type Answers = z.infer<typeof Answers>;

/** Saves the setup screens. Only the programme has to be answered. */
export async function saveSetup(input: Answers): Promise<FormState> {
  const user = await requireUser();
  const read = Answers.safeParse(input);
  if (!read.success) return { error: "Something was missing. Go back and pick your programme again." };
  const a = read.data, sat = a.programme === "sat", today = new Date().toISOString().slice(0, 10);
  if (sat && a.satDate && !nearDay(a.satDate, today)) return { error: "Pick a SAT date in the next three years." };

  const session = validSession(a.session, a.programme, today) ? a.session : "";
  const exams: Exam[] = sat ? [{ id: "main", date: a.satDate, mock: a.satMock }] : [{ id: "main", date: session }, ...(a.alsoSat ? [{ id: "sat", date: "" }] : [])];

  const all = await db.subject.findMany({ select: { slug: true, name: true, programme: true, group: true }, orderBy: { order: "asc" } });
  const list = choices(all, a.programme);
  const { subjects, levels } = savedFrom(list, a.picked);
  // subjects of this programme that the screens don't ask about, such as the arts, stay if they were picked on the profile
  const offered = new Set(list.flatMap((c) => Object.values(c.slugs)));
  const kept = parse<string[]>(user.subjects, []).filter((s) => all.some((x) => x.slug === s && x.programme === a.programme) && !offered.has(s) && !sat);
  const satSubjects = sat || a.alsoSat ? all.filter((s) => s.programme === "sat").map((s) => s.slug) : [];
  const minutes = MINUTES.includes(a.minutes) ? a.minutes : 0;

  await db.user.update({
    where: { id: user.id },
    data: {
      programme: a.programme,
      grade: GRADES.some(([g]) => g === a.grade) ? a.grade : "",
      exams: JSON.stringify(exams),
      subjects: JSON.stringify([...subjects, ...kept, ...satSubjects]),
      levels: JSON.stringify(levels),
      learning: JSON.stringify(LEARNING.map((l) => l.id).filter((l) => a.learning.includes(l))),
      studyMinutes: minutes,
    },
  });

  // a day by day plan makes sense when the exam is about these subjects, so not for MYP or Pre-DP years before the diploma
  const examDate = examDay(exams[0].date), chosen = sat ? satSubjects : subjects;
  if ((sat || a.programme === "dp") && minutes && chosen.length && nearDay(examDate, today)) {
    const plan = { examDate, minutes, subjects: JSON.stringify(chosen) };
    await db.studyPlan.upsert({ where: { userId: user.id }, update: plan, create: { userId: user.id, ...plan } });
  }
  return { ok: "saved" };
}
