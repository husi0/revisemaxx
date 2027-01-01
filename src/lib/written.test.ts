import { describe, expect, it } from "vitest";
import { loadWritten } from "../../scripts/written-files";
import { toWritten, writtenRow } from "./written";
import { writtenMarks, writtenTotal } from "./written-ui";

describe("exam-style questions", () => {
  const parts = [{ marks: 2, points: ["a", "b", "c"] }, { marks: 1, points: ["d"] }];
  it("gives a mark for each point, up to the marks of the part", () => {
    expect(writtenMarks(parts, [[0, 1, 2], [0]])).toEqual([2, 1]);
    expect(writtenMarks(parts, [[1], []])).toEqual([1, 0]);
  });
  it("ignores repeated, unknown and missing ticks", () => {
    expect(writtenMarks(parts, [[0, 0, 9, -1, 0.5]])).toEqual([1, 0]);
  });
  it("comes back from the database as it was written", () => {
    const all = [...loadWritten().values()];
    expect(all.length).toBeGreaterThan(650);
    for (const w of all) {
      const row = writtenRow(w), q = toWritten(row);
      expect(q.parts).toEqual(w.parts);
      expect([q.title, q.context, q.table]).toEqual([w.title, w.context, w.table]);
      expect(row.marks).toBe(writtenTotal(w.parts));
    }
  });
});
