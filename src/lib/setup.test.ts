import { describe, expect, test } from "vitest";
import { choices, examDay, nearDay, pickedFrom, savedFrom, sessions, showDate, timeLeft, upcoming, validSession } from "./setup";
import { CURRICULUM } from "./curriculum";

const today = "2026-12-31";
describe("exam sessions", () => {
  test("lists May and November from now on", () => {
    expect(sessions("dp", today).flatMap(([, s]) => s)).toEqual(["2027-05", "2027-11", "2028-05", "2028-11", "2029-05", "2029-11"]);
    expect(sessions("dp", "2027-06-02")[0]).toEqual(["2027", ["2027-11"]]);
    expect(validSession("2029-05", "dp", today)).toBe(true);
    for (const bad of ["2029-06", "2026-05", "2050-05", "", "x"]) expect(validSession(bad, "dp", today)).toBe(false);
  });
  test("a SAT date is a real day in the next three years", () => {
    expect(nearDay("2027-03-13", today)).toBe(true);
    for (const bad of ["2026-12-30", "2031-01-01", "2027-02-30", "2027-05", ""]) expect(nearDay(bad, today)).toBe(false);
  });
  test("months are shown as months", () => {
    expect([examDay("2029-05"), showDate("2029-05"), showDate("2028-11")]).toEqual(["2029-05-01", "May 2029", "November 2028"]);
    expect([timeLeft("2027-05", 121), timeLeft("2027-05", 40), timeLeft("2027-05-04", 124), timeLeft("x", 1), timeLeft("x", 0)]).toEqual(["4 months", "40 days", "124 days", "tomorrow", "today"]);
  });
  test("soonest first, no date last, past ones gone", () => {
    const list = upcoming([{ id: "sat", date: "" }, { id: "main", date: "2027-05" }, { id: "old", date: "2026-12-01" }], today);
    expect(list.map((e) => [e.id, e.days])).toEqual([["main", 121], ["sat", null]]);
  });
});

describe("subjects", () => {
  const rows = CURRICULUM.map((s) => ({ slug: s.slug, name: s.name, programme: s.programme, group: s.group }));
  test("every programme fills all five groups, and SAT has none", () => {
    for (const p of ["dp", "pre-dp", "myp"]) expect([...new Set(choices(rows, p).map((c) => c.group))]).toEqual([0, 1, 2, 3, 4]);
    expect(choices(rows, "sat")).toEqual([]);
  });
  const dp = choices(rows, "dp");
  test("maths is one choice for each course, and the level picks the subject", () => {
    expect(dp.filter((c) => c.group === 4).map((c) => c.name)).toEqual(["Math AA", "Math AI"]);
    expect(savedFrom(dp, { "dp-math-aa": "HL", "dp-biology": "SL", "dp-physics": "", nope: "SL" })).toEqual({
      subjects: ["dp-biology", "dp-physics", "dp-math-aa-hl"], levels: { "dp-biology": "SL", "dp-math-aa-hl": "HL" },
    });
    expect(savedFrom(dp, { "dp-math-ai": "" })).toEqual({ subjects: ["dp-math-ai-sl"], levels: {} });
  });
  test("a course with one level needs no question", () => {
    expect(savedFrom(dp, { "dp-world-religions": "HL" })).toEqual({ subjects: ["dp-world-religions-sl"], levels: { "dp-world-religions-sl": "SL" } });
  });
  test("saved answers come back the same", () => {
    const picked = { "dp-math-aa": "HL", "dp-biology": "", "dp-history": "SL" } as const, s = savedFrom(dp, picked);
    expect(pickedFrom(dp, s.subjects, s.levels)).toEqual(picked);
  });
});
