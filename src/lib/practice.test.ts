import { describe, expect, it } from "vitest";
import { buildPlan, daysBetween, isMistake, pickQuestions, tally, topicPercent, validDate, type PlanTopic } from "./practice";

const pool = (n: number, topics = 3) => Array.from({ length: n }, (_, i) => ({ id: `q${i}`, topic: `t${i % topics}`, type: i % 4 === 3 ? "free" : "mcq", marks: i % 4 === 3 ? 4 : 1 }));
const sum = (l: { marks: number }[]) => l.reduce((a, q) => a + q.marks, 0);

describe("pickQuestions", () => {
  it("never goes over the marks and never repeats a question", () => {
    for (let k = 0; k < 200; k++) {
      const out = pickQuestions(pool(40), {}, 20);
      expect(sum(out)).toBe(20);
      expect(new Set(out.map((q) => q.id)).size).toBe(out.length);
    }
  });
  it("covers every topic", () => expect(new Set(pickQuestions(pool(40, 5), {}, 20).map((q) => q.topic)).size).toBe(5));
  it("uses untried questions first", () => {
    const p = pool(12, 1).map((q) => ({ ...q, type: "mcq", marks: 1 }));
    const stats = Object.fromEntries(p.slice(0, 6).map((q) => [q.id, { tries: 1, streak: 1 }]));
    expect(pickQuestions(p, stats, 6).every((q) => !stats[q.id])).toBe(true);
  });
  it("gives one question when all are bigger than the target", () => expect(pickQuestions([{ id: "a", topic: "t", type: "free", marks: 9 }], {}, 5)).toHaveLength(1));
  it("handles an empty pool", () => expect(pickQuestions([], {}, 10)).toEqual([]));
  it("puts written questions last", () => {
    const types = pickQuestions(pool(40), {}, 30).map((q) => q.type);
    expect(types.lastIndexOf("mcq")).toBeLessThan(types.indexOf("free"));
  });
});

describe("isMistake", () => {
  it("clears after two right in a row", () => {
    expect(isMistake({ streak: 0, missed: true })).toBe(true);
    expect(isMistake({ streak: 1, missed: true })).toBe(true);
    expect(isMistake({ streak: 2, missed: true })).toBe(false);
    expect(isMistake({ streak: 0, missed: false })).toBe(false);
    expect(isMistake(undefined)).toBe(false);
  });
});

const topics = (n: number, last: number | null = null, s = 2): PlanTopic[] => Array.from({ length: n }, (_, i) => ({ key: `s${i % s}/t${i}`, subject: `s${i % s}`, last }));

describe("buildPlan", () => {
  it("covers every new topic when there is time", () => {
    const p = buildPlan(topics(20), "2027-01-04", "2027-03-01", 60);
    expect(p.left).toBe(0);
    expect(p.counts.learn).toBe(20);
    expect(p.counts.mock).toBeGreaterThan(0);
  });
  it("keeps to the time each day and never repeats a topic in a day", () => {
    for (const m of [30, 60, 90, 120, 180]) {
      for (const d of buildPlan([...topics(30), ...topics(9, 40, 3).map((t) => ({ ...t, key: "w" + t.key }))], "2027-01-04", "2027-02-20", m).days) {
        expect(d.tasks.reduce((a, t) => a + t.minutes, 0)).toBeLessThanOrEqual(m);
        const k = d.tasks.filter((t) => t.topic).map((t) => t.topic);
        expect(new Set(k).size).toBe(k.length);
      }
    }
  });
  it("starts with weak topics", () => {
    const p = buildPlan([...topics(5), { key: "s0/weak", subject: "s0", last: 30 }], "2027-01-04", "2027-02-01", 30);
    expect(p.days[0].tasks[0]).toMatchObject({ kind: "fix", topic: "s0/weak" });
  });
  it("skips days off", () => expect(buildPlan(topics(5), "2027-01-04", "2027-01-18", 60, [0, 6]).days.map((d) => new Date(d.date).getUTCDay())).not.toContain(0));
  it("says when it does not fit", () => {
    const p = buildPlan(topics(60), "2027-01-04", "2027-01-14", 30);
    expect(p.left).toBeGreaterThan(0);
    expect(p.needed).toBeGreaterThan(30);
  });
  it("leaves out topics done today, only today", () => {
    const p = buildPlan(topics(2, 30, 1).map((t) => ({ ...t, today: true })), "2027-01-04", "2027-01-08", 60);
    expect(p.days[0].tasks).toEqual([]);
    expect(p.days[1].tasks).toHaveLength(2);
  });
  it("copes with no topics, no days and an exam in the past", () => {
    expect(buildPlan([], "2027-01-04", "2027-02-01", 60).days[0].tasks).toEqual([]);
    expect(buildPlan(topics(3), "2027-01-04", "2027-01-04", 60).days).toEqual([]);
    expect(buildPlan(topics(3), "2027-01-04", "2026-01-04", 60).days).toEqual([]);
  });
});

describe("dates", () => {
  it("accepts only real dates", () => {
    expect(validDate("2027-02-28")).toBe(true);
    expect(validDate("2027-02-30")).toBe(false);
    expect(validDate("x")).toBe(false);
  });
  it("counts days across a clock change", () => expect(daysBetween("2027-03-01", "2027-05-01")).toBe(61));
});

describe("tally", () => {
  it("puts a miss on the list and takes it off after two right answers", () => {
    const a = tally(null, 1, 2);
    expect(a).toMatchObject({ tries: 1, streak: 0, missed: true });
    const b = tally(a, 2, 2);
    expect(isMistake(b)).toBe(true);
    const c = tally(b, 2, 2);
    expect(isMistake(c)).toBe(false);
    expect(isMistake(tally(c, 0, 2))).toBe(true);
    expect(isMistake(tally(tally(c, 0, 2), 2, 2))).toBe(true);
  });
  it("never lists a question that was always right", () => expect(isMistake(tally(null, 1, 1))).toBe(false));
  it("counts a corrected answer once", () => {
    const first = tally(null, 0, 2);
    const fixed = tally(first, 2, 2, true);
    expect(fixed).toMatchObject({ tries: 1, streak: 1, missed: false });
    expect(tally(fixed, 0, 2, true)).toMatchObject({ tries: 1, streak: 0, missed: true });
  });
});

describe("topicPercent", () => {
  it("needs a few marks before a topic counts as known", () => {
    expect(topicPercent(0, 0)).toBeNull();
    expect(topicPercent(1, 1)).toBeNull();
    expect(topicPercent(0, 1)).toBe(0);
    expect(topicPercent(4, 5)).toBe(80);
  });
});
