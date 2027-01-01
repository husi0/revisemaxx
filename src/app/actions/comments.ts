"use server";
import { GRADERS } from "@/lib/graders";
import { askAi, messages, textProblem } from "@/lib/ai";
import { allow, undo } from "@/lib/security";
import { canAi } from "@/lib/services";
import { getUser } from "@/lib/session";

const SAY = {
  "used-up": "Today's free AI comments have run out for everyone. They start again tomorrow. The checklist still works.",
  busy: "The AI is busy. Try again in a minute.",
  failed: "The AI didn't answer. Try again in a minute.",
};

export async function getComments(slug: string, criterion: number, text: string): Promise<{ text?: string; error?: string }> {
  if (!canAi()) return { error: "AI comments are switched off." };
  const user = await getUser();
  if (!user) return { error: "Log in to get AI comments." };
  const g = GRADERS.find((x) => x.slug === slug), c = g?.criteria[criterion];
  if (!g || !c || typeof text !== "string") return { error: "Pick a criterion first." };
  const problem = textProblem(text);
  if (problem) return { error: problem };
  if (!(await allow("ai-user", user.id))) return { error: "You have used your AI comments for today. Try again tomorrow." };
  if (!(await allow("ai-site", "all"))) return { error: SAY["used-up"] };
  const r = await askAi(messages(g, c, text));
  if ("text" in r) return { text: r.text };
  await undo("ai-user", user.id);
  return { error: SAY[r.problem] };
}
