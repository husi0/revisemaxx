import { describe, expect, it } from "vitest";
import { hasKeyword } from "./keywords";

describe("key words in written answers", () => {
  it("reads the same maths however it is typed", () => {
    for (const a of ["x = 3", "so x=3.", "X  =  3"]) expect(hasKeyword(a, "x = 3")).toBe(true);
    expect(hasKeyword("x^2 + 1", "x² + 1")).toBe(true);
    expect(hasKeyword("10^-3", "10⁻³")).toBe(true);
    expect(hasKeyword("-3", "−3")).toBe(true);
    expect(hasKeyword("2*5", "2 × 5")).toBe(true);
    expect(hasKeyword("it costs 15,000", "15 000")).toBe(true);
    expect(hasKeyword("it costs 15000 now", "15 000")).toBe(true);
    expect(hasKeyword("hopital's rule", "hopital’s")).toBe(true);
  });
  it("does not find a number inside another number", () => {
    expect(hasKeyword("100 or 210 or 0.10", "10")).toBe(false);
    expect(hasKeyword("x^24", "x²")).toBe(false);
    expect(hasKeyword("the total is 10.", "10")).toBe(true);
    expect(hasKeyword("100, and then 10", "10")).toBe(true);
    expect(hasKeyword("13.5", "3.5")).toBe(false);
    expect(hasKeyword("2.214", "2.21")).toBe(true);
    expect(hasKeyword("78.3 g", "78")).toBe(true);
    expect(hasKeyword("3s²3p⁶3d⁹", "3d⁹")).toBe(true);
  });
  it("still finds parts of words, but never joins two words", () => {
    expect(hasKeyword("photosynthesising", "photosynthes")).toBe(true);
    expect(hasKeyword("the art", "heart")).toBe(false);
  });
});
