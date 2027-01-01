// The exam-style questions in content/exam. In the database each one is a single row of type "exam".
import { z } from "zod";
import { writtenTotal, type WrittenQuestion } from "./written-ui";

const text = z.string().trim().min(3);
export const WrittenContent = z.object({
  /** more subjects that share these questions, for topics with the same name */
  also: z.array(z.string()).default([]),
  questions: z.array(
    z.object({
      topic: z.string(),
      title: text,
      context: text.optional(),
      table: z.object({ head: z.array(z.string()).min(2), rows: z.array(z.array(z.string().min(1))).min(1) }).refine((t) => t.rows.every((r) => r.length === t.head.length), "every row needs as many cells as the head").optional(),
      parts: z.array(z.object({ q: text, marks: z.number().int().min(1).max(15), commandTerm: text, points: z.array(z.string().trim().min(1)), modelAnswer: text }).refine((p) => p.points.length >= p.marks, "fewer points than marks")).min(1).max(5),
    }),
  ),
});
export type WrittenItem = z.infer<typeof WrittenContent>["questions"][number];

/** The columns of the question row. */
export const writtenRow = (w: WrittenItem) => ({
  key: "exam",
  type: "exam",
  text: w.title,
  options: JSON.stringify({ context: w.context, table: w.table, parts: w.parts.map((p) => ({ q: p.q, marks: p.marks, commandTerm: p.commandTerm })) }),
  answer: JSON.stringify(w.parts.map((p) => p.modelAnswer)),
  markScheme: JSON.stringify(w.parts.map((p) => p.points)),
  marks: writtenTotal(w.parts),
  difficulty: 3,
  commandTerm: "",
  explanation: "",
});
export function toWritten(row: { text: string; options: string; answer: string; markScheme: string }): WrittenQuestion {
  const o = JSON.parse(row.options), answers = JSON.parse(row.answer) as string[], points = JSON.parse(row.markScheme) as string[][];
  return { title: row.text, context: o.context, table: o.table, parts: o.parts.map((p: { q: string; marks: number; commandTerm: string }, i: number) => ({ ...p, points: points[i], modelAnswer: answers[i] })) };
}
