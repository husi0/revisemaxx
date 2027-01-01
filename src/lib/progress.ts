import { db } from "./db";

const dayKey = (d: Date) => d.toISOString().slice(0, 10);

// Call whenever a student studies. Keeps the streak of consecutive study days.
export async function touchStreak(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId } });
  if (!u) return;
  const today = new Date();
  const last = u.lastStudyDate ? dayKey(u.lastStudyDate) : null;
  if (last === dayKey(today)) return;
  const yesterday = dayKey(new Date(today.getTime() - 86_400_000));
  await db.user.update({
    where: { id: userId },
    data: { streak: last === yesterday ? u.streak + 1 : 1, lastStudyDate: today },
  });
}

export async function getBadges(userId: string) {
  const [quizzes, mastered, user] = await Promise.all([
    db.quizAttempt.count({ where: { userId } }),
    db.userProgress.count({ where: { userId, completed: true } }),
    db.user.findUnique({ where: { id: userId } }),
  ]);
  return [
    { id: "quiz10", label: "completed 10 quizzes", earned: quizzes >= 10, progress: `${Math.min(quizzes, 10)}/10` },
    { id: "streak7", label: "7-day streak", earned: (user?.streak ?? 0) >= 7, progress: `${Math.min(user?.streak ?? 0, 7)}/7` },
    { id: "mastered5", label: "5 topics mastered", earned: mastered >= 5, progress: `${Math.min(mastered, 5)}/5` },
  ];
}
