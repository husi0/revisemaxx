// SL and HL. No database or browser in here, so both versions of the site use it and it can be tested on its own.
export type Shown = "SL" | "HL";
/** These have one course for everyone, so there is no level to pick. */
const ONE_LEVEL = ["dp-cas", "dp-theory-of-knowledge", "dp-extended-essay", "dp-world-religions-sl"];

export const hasLevels = (subject: string) => subject.startsWith("dp-") && !ONE_LEVEL.includes(subject);
/** A topic that is only taught at higher level. Topics for both levels carry no mark. */
export const isHl = (topic: string) => / \(HL\)$|^HL |^(?:H1 )?Higher level essay$/.test(topic);
export const plainName = (topic: string) => topic.replace(/ \(HL\)$/, "");
/** Maths has a separate course for each level, so its two buttons lead to two subjects. */
export function levelPair(subject: string): Record<Shown, string> | null {
  const m = /^(dp-math-(?:aa|ai))-(?:sl|hl)$/.exec(subject);
  return m && { SL: `${m[1]}-sl`, HL: `${m[1]}-hl` };
}
export const asLevel = (v: unknown): Shown | "" => { const x = String(v ?? "").toUpperCase(); return x === "SL" || x === "HL" ? x : ""; };

/** The topics to show. SL leaves out the HL ones; HL and "not sure yet" show everything. */
export const atLevel = <T extends { name: string }>(subject: string, topics: T[], level: unknown): T[] =>
  asLevel(level) === "SL" && hasLevels(subject) && !levelPair(subject) ? topics.filter((t) => !isHl(t.name)) : topics;

/** The line under the two buttons. */
export function levelNote(subject: string, topics: { name: string }[], level: Shown | "") {
  const n = topics.filter((t) => isHl(t.name)).length, them = n === 1 ? "1 topic" : `${n} topics`;
  if (levelPair(subject)) return "SL and HL maths have their own topic lists.";
  if (!n) return "No topic here is only for HL. The notes say where HL asks for more.";
  if (level === "SL") return `${them} for HL only ${n === 1 ? "is" : "are"} hidden.`;
  return `${them} ${n === 1 ? "is" : "are"} for HL only, marked HL.${level ? "" : " Pick SL to hide them."}`;
}
