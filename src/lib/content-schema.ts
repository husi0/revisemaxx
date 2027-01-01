import { z } from "zod";

const text = z.string().trim().min(3);
const pair = z.tuple([text, text]);

export const TopicContent = z.object({
  name: z.string(),
  summary: text,
  // where the topic sits in the official subject guide, shown in small print under the summary
  syllabus: text.optional(),
  notes: z.array(text).min(4).max(10),
  definitions: z.array(pair).length(3),
  formulas: z.array(text),
  mcq: z
    .array(
      z.object({
        q: text,
        options: z.array(z.string().trim().min(1)).length(4),
        answer: z.number().int().min(0).max(3),
        explanation: text,
      }),
    )
    .min(4)
    .max(8),
  flashcards: z.array(pair).min(4).max(8),
  free: z
    .array(
      z.object({
        q: text,
        marks: z.number().int().min(1).max(10),
        commandTerm: text,
        markScheme: z.array(z.object({ point: text, keywords: z.array(z.string().trim().min(1)).min(1) })).min(1),
        modelAnswer: text,
      }),
    )
    .min(1),
});

export const SubjectContent = z.object({
  slug: z.string(),
  name: z.string(),
  description: text,
  level: z.string(),
  officialUrl: z.string().url(),
  topics: z.array(TopicContent),
});

export type TopicContent = z.infer<typeof TopicContent>;
export type SubjectContent = z.infer<typeof SubjectContent>;

const BANNED = [/—/, /\bdelve/i, /\bseamless/i, /\belevate/i, /unlock your potential/i];

// Returns a list of problems for one topic. Empty list means the topic is complete.
export function topicProblems(t: TopicContent): string[] {
  const out: string[] = [];
  for (const [i, m] of t.mcq.entries()) {
    if (new Set(m.options.map((o) => o.trim().toLowerCase())).size !== 4) out.push(`mcq ${i + 1} has duplicate options`);
  }
  if (new Set(t.mcq.map((m) => m.answer)).size < 2) out.push("correct option is in the same position for every mcq");
  const all = JSON.stringify(t);
  for (const b of BANNED) if (b.test(all)) out.push(`banned style: ${b}`);
  // Maths goes between \( and \). A dollar sign next to LaTeX means old $...$ maths that would show as raw text.
  const strings: string[] = [];
  const walk = (x: unknown): void => {
    if (typeof x === "string") strings.push(x);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") Object.values(x).forEach(walk);
  };
  walk(t);
  if (strings.some((s) => /\$[^$\s]*[\\^_{]/.test(s))) out.push("maths written with $ instead of \\( \\)");
  return out;
}
