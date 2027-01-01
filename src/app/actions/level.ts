"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { asLevel, hasLevels, levelPair } from "@/lib/levels";
import { requireUser } from "@/lib/session";

/** Saves SL or HL for one subject. The same place the setup keeps it, so the plan and practice follow. */
export async function chooseLevel(subject: string, form: FormData) {
  const user = await requireUser(), level = asLevel(form.get("level"));
  if (!level || !hasLevels(subject) || levelPair(subject)) return;
  if (!(await db.subject.findUnique({ where: { slug: subject }, select: { id: true } }))) return;
  const levels = parse<Record<string, string>>(user.levels, {});
  await db.user.update({ where: { id: user.id }, data: { levels: JSON.stringify({ ...levels, [subject]: level }) } });
  revalidatePath(`/subjects/${subject}`);
}
