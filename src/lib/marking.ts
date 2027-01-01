// Server-side marking. Nothing in here is sent to the browser before submission.
import { hasKeyword } from "./keywords";

export type MarkScheme = { point: string; keywords: string[] }[];

export type StoredQuestion = {
  id: string;
  type: string; // mcq | free | matching
  options: string;
  answer: string;
  markScheme: string;
  marks: number;
  explanation: string;
};

export type Marked = {
  questionId: string;
  marksAwarded: number;
  marks: number;
  correct: boolean;
  correctAnswer: unknown;
  explanation: string;
  /** Written answers only: the points of the mark scheme, and whether each one was given. */
  points?: { point: string; hit: boolean }[];
};

export function markFree(answer: string, scheme: MarkScheme, marks: number) {
  const points = scheme.map((p) => ({ point: p.point, hit: p.keywords.some((k) => hasKeyword(answer, k)) }));
  return { marksAwarded: awarded(points, marks), points };
}
const awarded = (points: { hit: boolean }[], marks: number) => Math.min(marks, points.filter((p) => p.hit).length);

// Hook for AI marking later. Return null to fall back to keyword marking.
export async function aiMark(_question: StoredQuestion, _answer: string): Promise<number | null> {
  return null;
}

/** self holds the numbers of the points a student ticked after comparing their answer with the mark scheme. It replaces the keyword guess. */
export async function markQuestion(q: StoredQuestion, given: unknown, self?: number[]): Promise<Marked> {
  const base = { questionId: q.id, marks: q.marks, explanation: q.explanation };
  if (q.type === "mcq") {
    const right = JSON.parse(q.answer) as number;
    const ok = Number(given) === right;
    return { ...base, marksAwarded: ok ? q.marks : 0, correct: ok, correctAnswer: right };
  }
  if (q.type === "matching") {
    const right = JSON.parse(q.answer) as number[];
    const arr = Array.isArray(given) ? given.map(Number) : [];
    const n = right.filter((r, i) => arr[i] === r).length;
    return { ...base, marksAwarded: n, correct: n === right.length, correctAnswer: right };
  }
  const answer = typeof given === "string" ? given.slice(0, 5000) : "";
  const scheme = JSON.parse(q.markScheme) as MarkScheme;
  const kw = markFree(answer, scheme, q.marks);
  const points = self ? scheme.map((p, i) => ({ point: p.point, hit: self.includes(i) })) : kw.points;
  const got = self ? awarded(points, q.marks) : ((await aiMark(q, answer)) ?? kw.marksAwarded);
  return { ...base, marksAwarded: got, correct: got === q.marks, correctAnswer: JSON.parse(q.answer), points };
}
