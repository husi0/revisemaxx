import { expect, test } from "vitest";
import { GRADERS, guess, totalOf } from "./graders";

test("the totals are the IB's", () => {
  expect(Object.fromEntries(GRADERS.map((g) => [g.slug, totalOf(g)]))).toEqual({
    "extended-essay": 30, "tok-essay": 10, "tok-exhibition": 10, "science-ia": 24, "math-ia": 20, "economics-ia": 14, "business-ia": 25, "ess-ia": 30, "geography-ia": 25, "english-oral": 40,
  });
});
test("a mark needs every check", () => {
  expect(guess(6, [2, 2, undefined])).toBe(null);
  expect([guess(6, [2, 2, 2]), guess(6, [0, 0]), guess(6, [1, 1, 1]), guess(8, [2, 2, 2, 2, 0])]).toEqual([6, 0, 3, 6]);
});
