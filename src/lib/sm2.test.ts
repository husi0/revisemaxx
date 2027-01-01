import { describe, expect, it } from "vitest";
import { RATING_QUALITY, sm2 } from "./sm2";

const fresh = { easeFactor: 2.5, interval: 0, repetition: 0 };

describe("sm2", () => {
  it("maps ratings 1-4 to qualities 1,3,4,5", () => {
    expect([1, 2, 3, 4].map((r) => RATING_QUALITY[r])).toEqual([1, 3, 4, 5]);
  });
  it("uses 1, 6, then interval x ease for good answers", () => {
    const a = sm2(fresh, 5);
    expect(a.interval).toBe(1);
    const b = sm2(a, 5);
    expect(b.interval).toBe(6);
    const c = sm2(b, 5);
    expect(c.interval).toBe(Math.round(6 * b.easeFactor));
  });
  it("resets on a failed answer and lowers ease", () => {
    const s = sm2({ easeFactor: 2.5, interval: 15, repetition: 4 }, 1);
    expect(s.repetition).toBe(0);
    expect(s.interval).toBe(1);
    expect(s.easeFactor).toBeLessThan(2.5);
  });
  it("never lets ease drop below 1.3", () => {
    let s = fresh;
    for (let i = 0; i < 20; i++) s = sm2(s, 1);
    expect(s.easeFactor).toBe(1.3);
  });
  it("quality 4 keeps ease unchanged", () => {
    expect(sm2(fresh, 4).easeFactor).toBe(2.5);
  });
});
