"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { MINUTES, PLAN_LIMIT_DAYS, daysBetween, validDate } from "@/lib/practice";
import { parse } from "@/lib/data";
import { examDay, type Exam } from "@/lib/setup";
import type { FormState } from "./auth";

const today = () => new Date().toISOString().slice(0, 10);

export async function savePlan(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const examDate = String(form.get("examDate") ?? "");
  // a day of slack, because the student's calendar can be a day ahead of the server or behind it
  const ahead = validDate(examDate) ? daysBetween(today(), examDate) : -1;
  if (ahead < 0 || ahead > PLAN_LIMIT_DAYS + 1) return { error: "Pick an exam date in the next three years." };
  const minutes = Number(form.get("minutes"));
  if (!MINUTES.includes(minutes)) return { error: "Pick how long you want to study each day." };
  const daysOff = z.array(z.coerce.number().int().min(0).max(6)).max(7).catch([]).parse(form.getAll("off"));
  if (new Set(daysOff).size === 7) return { error: "Keep at least one day a week for studying." };
  const valid = await db.subject.findMany({ where: { slug: { in: form.getAll("subjects").map(String).slice(0, 80) } }, select: { slug: true } });
  if (!valid.length) return { error: "Pick at least one subject." };
  const data = { examDate, minutes, daysOff: JSON.stringify([...new Set(daysOff)]), subjects: JSON.stringify(valid.map((v) => v.slug)) };
  await db.studyPlan.upsert({ where: { userId: user.id }, update: data, create: { userId: user.id, ...data } });
  // the countdown on the dashboard follows the plan when both are about the same exam
  const exams = parse<Exam[]>(user.exams, []), main = exams.find((e) => e.id === "main");
  if (main && ["dp", "sat"].includes(user.programme) && examDay(main.date) !== examDate) {
    main.date = examDate;
    await db.user.update({ where: { id: user.id }, data: { exams: JSON.stringify(exams) } });
  }
  revalidatePath("/planner");
  return {};
}

export async function deletePlan() {
  const user = await requireUser();
  await db.studyPlan.deleteMany({ where: { userId: user.id } });
  revalidatePath("/planner");
}
