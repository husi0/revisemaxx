import { describe, expect, it } from "vitest";
import { markFree, markQuestion } from "./marking";

const q = (over: { type: string; answer: string; marks?: number }) => ({ id: "q", options: "[]", markScheme: "[]", marks: 1, explanation: "", ...over });

describe("marking", () => {
  it("marks mcq by index", async () => {
    const m = q({ type: "mcq", answer: "2" });
    expect((await markQuestion(m, 2)).marksAwarded).toBe(1);
    expect((await markQuestion(m, 1)).marksAwarded).toBe(0);
  });
  it("gives partial credit for matching", async () => {
    const m = q({ type: "matching", answer: "[2,0,1]", marks: 3 });
    expect((await markQuestion(m, [2, 1, 0])).marksAwarded).toBe(1);
  });
  it("gives keyword partial credit for free response", () => {
    const scheme = [
      { point: "light energy", keywords: ["light"] },
      { point: "chlorophyll", keywords: ["chlorophyll", "pigment"] },
      { point: "glucose", keywords: ["glucose", "sugar"] },
    ];
    const r = markFree("Plants use LIGHT and a green pigment.", scheme, 3);
    expect(r.marksAwarded).toBe(2);
    expect(r.points.filter((p) => !p.hit).map((p) => p.point)).toEqual(["glucose"]);
  });
  it("uses the points a student ticked instead of the key words", async () => {
    const f = { ...q({ type: "free", answer: '"model"', marks: 2 }), markScheme: JSON.stringify([{ point: "a", keywords: ["x"] }, { point: "b", keywords: ["y"] }, { point: "c", keywords: ["z"] }]) };
    expect((await markQuestion(f, "x")).marksAwarded).toBe(1);
    expect((await markQuestion(f, "x", [1, 1, 2])).marksAwarded).toBe(2);
    expect((await markQuestion(f, "x", [0, 1, 2])).marksAwarded).toBe(2);
    expect((await markQuestion(f, "x", [9])).marksAwarded).toBe(0);
    expect((await markQuestion(f, "x", [])).marksAwarded).toBe(0);
  });
});
