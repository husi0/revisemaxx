"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { touchStreak } from "@/lib/progress";

export async function toggleComplete(topicId: string, path: string) {
  const user = await requireUser();
  if (typeof topicId !== "string" || typeof path !== "string") return;
  if (!(await db.topic.count({ where: { id: topicId } }))) return;
  const cur = await db.userProgress.findUnique({ where: { userId_topicId: { userId: user.id, topicId } } });
  await db.userProgress.upsert({
    where: { userId_topicId: { userId: user.id, topicId } },
    update: { completed: !cur?.completed, lastAccessed: new Date() },
    create: { userId: user.id, topicId, completed: true },
  });
  await touchStreak(user.id);
  if (path.startsWith("/subjects/")) revalidatePath(path);
}
