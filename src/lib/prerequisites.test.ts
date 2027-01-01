import { describe, expect, it } from "vitest";
import { CURRICULUM, RENAMED, slugify } from "./curriculum";
import { PREREQS, allLinks, perPrereq, prereqsFor } from "./prerequisites";

const exists = (subject: string, topic: string) => CURRICULUM.some((s) => s.slug === subject && s.topics.some((t) => slugify(t) === topic));

describe("ready check map", () => {
  it("only names topics that are in the curriculum", () => {
    for (const [subject, map] of Object.entries(PREREQS)) {
      for (const name of Object.keys(map)) expect(exists(subject, slugify(name)), `${subject} ${name}`).toBe(true);
    }
    for (const l of allLinks()) expect(exists(l.from.subject, l.from.topic), `${l.from.subject}/${l.from.topic}`).toBe(true);
  });
  it("fills in the same subject for DP links", () => {
    expect(prereqsFor("dp-chemistry", "Redox")).toContainEqual({ subject: "dp-chemistry", topic: "stoichiometry", questions: null });
  });
  it("moves renamed topics to topics that exist, and never from one that still exists", () => {
    for (const [key, r] of Object.entries(RENAMED)) {
      const [subject, from] = key.split("/");
      expect(exists(subject, r.to), r.to).toBe(true);
      expect(exists(subject, from), from).toBe(false);
    }
  });
  it("asks about six questions", () => {
    expect([1, 2, 3, 4].map(perPrereq)).toEqual([4, 3, 2, 2]);
  });
  it("has no ready check where nothing earlier is covered", () => {
    expect(prereqsFor("dp-french-b", "Identités")).toEqual([]);
  });
});
