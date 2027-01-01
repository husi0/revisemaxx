import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { sameOrigin } from "@/lib/security";
import { addDays, RATING_QUALITY, sm2 } from "@/lib/sm2";
import { touchStreak } from "@/lib/progress";

const Body = z.object({ flashcardId: z.string().max(40), rating: z.number().int().min(1).max(4) });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "bad origin" }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  const { flashcardId, rating } = parsed.data;
  if (!(await db.flashcard.count({ where: { id: flashcardId } }))) return Response.json({ error: "not found" }, { status: 404 });
  const user = await getUser();
  const prev = user ? await db.flashcardProgress.findUnique({ where: { userId_flashcardId: { userId: user.id, flashcardId } } }) : null;
  const next = sm2(prev ?? { easeFactor: 2.5, interval: 0, repetition: 0 }, RATING_QUALITY[rating]);
  if (user) {
    const data = { ...next, nextReviewDate: addDays(new Date(), next.interval) };
    await db.flashcardProgress.upsert({
      where: { userId_flashcardId: { userId: user.id, flashcardId } },
      update: data,
      create: { userId: user.id, flashcardId, ...data },
    });
    await touchStreak(user.id);
  }
  return Response.json({ ...next, saved: !!user });
}
