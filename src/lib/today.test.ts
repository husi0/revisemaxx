import { describe, expect, it } from "vitest";
import { buildToday, comesBack, forLevel, isDue, lessonParts, minutesFor, nextPart, noteFor, subjectOrder, type Seen, type TodayInput, type TodayQuestion } from "./today";

const DAY = 86_400_000, NOW = Date.UTC(2027, 0, 10, 8);
const topic = (key: string, last: number | null) => ({ key, subject: key.split("/")[0], last });
const qs = (key: string): TodayQuestion[] => [...[0, 1, 2, 3].map((i) => ({ id: `${key}#m${i}`, topic: key, type: "mcq", marks: 1 })), { id: `${key}#match`, topic: key, type: "matching", marks: 3 }, { id: `${key}#f0`, topic: key, type: "free", marks: 4 }];
const seen = (days: number, streak = 0, missed = streak === 0): Seen => ({ streak, missed, at: NOW - days * DAY });
const input = (x: Partial<TodayInput>): TodayInput => ({ cards: [], questions: [], seen: {}, topics: [], daysLeft: {}, now: NOW, day: 0, rnd: () => 0.4, ...x });
const all = (x: TodayInput) => { const s = buildToday(x); const q = [...s.back, ...s.weak]; return { ...s, q, spent: s.cards.length * 0.5 + q.reduce((a, id) => a + minutesFor(x.questions.find((y) => y.id === id)!), 0) }; };

describe("when a question comes back", () => {
  it("waits longer the better it went", () => {
    expect([0, 1, 2, 3, 9].map((s) => (comesBack(seen(0, s)) - NOW) / DAY)).toEqual([3, 7, 21, 60, 60]);
  });
  it("isn't due on the same day, and is due a few days later", () => {
    expect(isDue(undefined, NOW)).toBe(false);
    expect(isDue(seen(0), NOW)).toBe(false);
    expect(isDue(seen(2.6), NOW)).toBe(true);
    expect(isDue(seen(3, 1), NOW)).toBe(false);
  });
});

describe("today's revision", () => {
  const topics = [topic("a/1", 30), topic("a/2", null), topic("b/1", 70), topic("b/2", null)];
  const questions = topics.flatMap((t) => qs(t.key));
  it("never goes over the time, and never repeats a question", () => {
    const s = all(input({ topics, questions, cards: Array.from({ length: 40 }, (_, i) => `c${i}`), seen: Object.fromEntries(qs("a/1").map((q) => [q.id, seen(9)])) }));
    expect(s.cards).toHaveLength(10);
    expect(s.spent + 6).toBeLessThanOrEqual(20);
    expect(new Set(s.q).size).toBe(s.q.length);
    expect(s.fresh).toBe("a/2");
  });
  it("puts mistakes that are due before right answers that are due", () => {
    const s = buildToday(input({ topics, questions, seen: { "a/1#m0": seen(30, 1), "a/1#m1": seen(4), "b/1#m0": seen(1) } }));
    expect(s.back.slice(0, 2)).toEqual(["a/1#m1", "a/1#m0"]);
    expect(s.back).not.toContain("b/1#m0");
  });
  it("starts a new student on a new topic", () => {
    const s = buildToday(input({ topics: [topic("a/1", null), topic("b/1", null)], questions: [...qs("a/1"), ...qs("b/1")], day: 1 }));
    expect(s).toMatchObject({ cards: [], back: [], weak: [], fresh: "b/1" });
  });
  it("adds nothing new in the last two weeks when there is something to go over", () => {
    expect(buildToday(input({ topics, questions, daysLeft: { a: 5, b: 9 } })).fresh).toBeNull();
    expect(buildToday(input({ topics, questions, daysLeft: { a: 5, b: null } })).fresh).toBe("b/2");
    expect(buildToday(input({ topics: [topic("a/2", null)], questions: qs("a/2"), daysLeft: { a: 5 } })).fresh).toBe("a/2");
  });
  it("leaves out questions answered a moment ago", () => {
    const s = all(input({ topics: [topic("a/1", 30)], questions: qs("a/1"), seen: { "a/1#m0": seen(0) } }));
    expect(s.q).not.toContain("a/1#m0");
    expect(s.q.length).toBeGreaterThan(0);
  });
  it("treats a topic with only a few answers as started", () => {
    expect(all(input({ topics: [topic("a/1", null)], questions: qs("a/1"), seen: { "a/1#m0": seen(1, 1) } }))).toMatchObject({ fresh: null });
  });
  it("ignores questions from subjects the student dropped, and copes with nothing at all", () => {
    expect(buildToday(input({ topics: [topic("b/1", 70)], questions: [...qs("a/1"), ...qs("b/1")], seen: { "a/1#m0": seen(9) } })).back).toEqual([]);
    expect(buildToday(input({}))).toEqual({ cards: [], back: [], weak: [], fresh: null, minutes: 0 });
  });
  it("takes turns between subjects, and puts a close exam first", () => {
    expect(subjectOrder(["a", "b", "c"], {}, 1)).toEqual(["b", "c", "a"]);
    expect(subjectOrder(["a", "b", "c"], { a: 200, b: 200, c: 6 }, 1)).toEqual(["c", "b", "a"]);
    expect(subjectOrder([], {}, 3)).toEqual([]);
  });
});

describe("one topic a bit at a time", () => {
  const notes = ["Water molecules are polar and form hydrogen bonds.", "Cohesion pulls columns of water up the xylem.", "Enzymes lower the activation energy of a reaction.", "Heating an enzyme too far denatures its active site."];
  const mcq = (id: string, text: string) => ({ id, type: "mcq", text });
  it("finds the note a question is about", () => {
    expect(noteFor(notes, "Which bonds form between polar water molecules? Hydrogen bonds")).toBe(0);
    expect(noteFor(notes, "What happens to the active site of an enzyme when heating goes too far?")).toBe(3);
    expect(noteFor(notes, "Who was the first president?")).toBe(-1);
  });
  it("asks about notes only after they were read, and keeps every question", () => {
    const r = lessonParts(notes, [mcq("x", "heating an enzyme and its active site"), mcq("y", "nothing alike"), mcq("z", "columns of water in xylem"), { id: "f", type: "free", text: "" }]);
    expect(r).toEqual({ parts: [{ notes: [0, 1], questions: ["z"] }, { notes: [2, 3], questions: ["x", "y"] }], last: ["f"] });
  });
  it("joins notes that have no question to the next ones", () => {
    expect(lessonParts(notes, [mcq("x", "heating an enzyme and its active site")]).parts).toEqual([{ notes: [0, 1, 2, 3], questions: ["x"] }]);
    expect(lessonParts(notes, []).parts).toEqual([{ notes: [0, 1, 2, 3], questions: [] }]);
  });
  it("goes on with the next part, and hides HL lines from SL students", () => {
    const { parts } = lessonParts(notes, [mcq("x", "heating an enzyme and its active site"), mcq("z", "columns of water in xylem")]);
    expect(nextPart(parts, { z: 1 })?.questions).toEqual(["x"]);
    expect(nextPart(parts, { z: 1, x: 1 })).toBeNull();
    expect([forLevel("(HL) a", "SL"), forLevel("(HL) a", "HL"), forLevel("a", "SL")]).toEqual([false, true, true]);
  });
});
