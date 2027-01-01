import { db } from "@/lib/db";
import { getUser } from "@/lib/session";

const topic = { select: { name: true, subject: { select: { name: true } } } } as const;
const place = (t: { name: string; subject: { name: string } }) => ({ subject: t.subject.name, topic: t.name });

// Everything we keep about the logged-in student, as one file. Only ever their own.
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "log in first" }, { status: 401 });
  const where = { userId: user.id };
  const [progress, attempts, cards, ready, results, sessions, plan] = await Promise.all([
    db.userProgress.findMany({ where, include: { topic } }),
    db.quizAttempt.findMany({ where, include: { topic }, orderBy: { createdAt: "asc" } }),
    db.flashcardProgress.findMany({ where, include: { flashcard: { select: { front: true, topic } } } }),
    db.readyResult.findMany({ where, include: { topic } }),
    db.questionResult.findMany({ where, include: { question: { select: { text: true, topic } } } }),
    db.practiceSession.findMany({ where, include: { subject: { select: { name: true } } }, orderBy: { createdAt: "asc" } }),
    db.studyPlan.findUnique({ where }),
  ]);
  const data = {
    account: {
      name: user.name, email: user.email, googleAccountNumber: user.googleId, ageGroup: user.ageBand, programme: user.programme, subjects: JSON.parse(user.subjects),
      grade: user.grade, exams: JSON.parse(user.exams), levels: JSON.parse(user.levels), learnsBestBy: JSON.parse(user.learning), studyMinutesPerDay: user.studyMinutes,
      role: user.role, plan: user.subscriptionTier, streak: user.streak, lastStudyDate: user.lastStudyDate, createdAt: user.createdAt,
    },
    topics: progress.map((p) => ({ ...place(p.topic), completed: p.completed, lastOpened: p.lastAccessed })),
    quizzes: attempts.map((a) => ({ ...place(a.topic), mode: a.mode, score: a.score, maxScore: a.maxScore, date: a.createdAt })),
    readyChecks: ready.map((r) => ({ ...place(r.topic), score: r.score, maxScore: r.maxScore, date: r.createdAt })),
    questions: results.map((r) => ({ ...place(r.question.topic), question: r.question.text, lastMarks: r.got, maxMarks: r.max, tries: r.tries, rightInARow: r.streak, onMistakesList: r.missed, date: r.updatedAt })),
    practice: sessions.map((s) => ({ subject: s.subject.name, mode: s.mode, score: s.score, maxScore: s.maxScore, date: s.createdAt })),
    studyPlan: plan && { examDate: plan.examDate, minutesPerDay: plan.minutes, daysOff: JSON.parse(plan.daysOff), subjects: JSON.parse(plan.subjects) },
    flashcards: cards.map((c) => ({ ...place(c.flashcard.topic), card: c.flashcard.front, reviewGapInDays: c.interval, nextReview: c.nextReviewDate })),
  };
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="revisemaxx-my-data.json"', "Cache-Control": "no-store" },
  });
}
