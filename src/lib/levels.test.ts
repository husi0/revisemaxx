import { describe, expect, it } from "vitest";
import { CURRICULUM } from "./curriculum";
import { asLevel, atLevel, hasLevels, isHl, levelNote, levelPair } from "./levels";

const names = (slug: string) => { const s = CURRICULUM.find((x) => x.slug === slug)!; return s.topics.map((name) => ({ name })); };

describe("SL and HL", () => {
  it("hides only the HL topics at SL", () => {
    const all = names("dp-physics"), sl = atLevel("dp-physics", all, "SL");
    expect(sl.length).toBeLessThan(all.length);
    expect(sl.some((t) => isHl(t.name))).toBe(false);
    expect(atLevel("dp-physics", all, "HL")).toEqual(all);
    expect(atLevel("dp-physics", all, "")).toEqual(all);
  });
  it("keeps the whole HL maths course and links it to SL", () => {
    const all = names("dp-math-aa-hl");
    expect(atLevel("dp-math-aa-hl", all, "SL")).toEqual(all);
    expect(levelPair("dp-math-ai-sl")).toEqual({ SL: "dp-math-ai-sl", HL: "dp-math-ai-hl" });
    for (const s of ["dp-math-aa-sl", "dp-math-ai-hl"]) for (const to of Object.values(levelPair(s)!)) expect(CURRICULUM.some((x) => x.slug === to)).toBe(true);
  });
  it("offers no level where there is none", () => {
    for (const s of ["dp-cas", "dp-theory-of-knowledge", "dp-extended-essay", "dp-world-religions-sl", "myp-sciences", "sat-math-algebra"]) expect(hasLevels(s)).toBe(false);
  });
  it("leaves topics for every SL subject", () => {
    for (const s of CURRICULUM.filter((x) => hasLevels(x.slug))) expect(atLevel(s.slug, names(s.slug), "SL").length).toBeGreaterThan(5);
  });
  it("knows the HL essay is for HL only", () => {
    expect(names("dp-english-a-literature").filter((t) => isHl(t.name)).length).toBe(2);
    expect(isHl("S4 Literature at HL and as a source of ideas")).toBe(false);
  });
  it("reads a level from an address and words the note", () => {
    expect([asLevel("sl"), asLevel("HL"), asLevel("x"), asLevel(undefined)]).toEqual(["SL", "HL", "", ""]);
    expect(levelNote("dp-physics", [{ name: "A" }, { name: "B (HL)" }], "SL")).toBe("1 topic for HL only is hidden.");
  });
});
