"use client";
import { useEffect, useRef } from "react";
import { drawnWritten, richHtml } from "@/lib/rich-html";
import { mountSession, type SessionHooks, type SessionItem, type SessionResult, type Sent } from "@/lib/session-ui";
import { mountWritten, type WrittenQuestion } from "@/lib/written-ui";

type Marked = { questionId: string; marksAwarded: number; marks: number; correct: boolean; correctAnswer: unknown; explanation: string; points?: { point: string; hit: boolean }[] };
type Props = {
  items: SessionItem[];
  /** learning one topic, or today's revision from all of them */
  source: { mode: "learn"; topicId: string } | { mode: "daily" };
  again: string;
  back: { name: string; href: string };
  loggedIn: boolean;
  login?: string;
  more?: string;
};

async function post<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error("not saved");
  return (await res.json()) as T;
}

/** Text from the database has maths and code marks in it, the session wants finished HTML. */
const drawn = (x: SessionItem): SessionItem =>
  x.kind === "card" ? { ...x, front: richHtml(x.front), back: richHtml(x.back) }
  : x.kind === "read" ? { ...x, notes: x.notes.map(richHtml) }
  : { ...x, text: richHtml(x.text), options: Array.isArray(x.options) ? x.options.map(richHtml) : x.options, note: x.note && richHtml(x.note) };

export function Session({ items, source, again, back, loggedIn, login, more }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const send = (sent: Sent[], more: object) =>
      post<{ results: Marked[]; saved: boolean; days?: Record<string, number> }>("/api/quiz/mark", { ...source, responses: sent.map((s) => ({ questionId: s.id, answer: s.answer, self: s.self })), ...more });
    const hooks: SessionHooks = {
      async mark(sent, how) {
        const { results: [r], days } = await send([sent], { final: false, ...how });
        return { got: r.marksAwarded, marks: r.marks, correct: r.correct, answer: r.correctAnswer, explanation: richHtml(r.explanation), points: r.points, days: days?.[r.questionId] } satisfies SessionResult;
      },
      rate: async (id, rating) => (await post<{ interval: number }>("/api/flashcards/review", { flashcardId: id, rating })).interval,
      finish: async (sent) => sent.length > 0 && (await send(sent, { final: true })).saved,
      again: () => location.reload(),
    };
    return mountSession(box.current!, { items: items.map(drawn), again, back, more, saves: loggedIn, notSaved: `<a href="${login ?? "/login"}">Log in</a> to save your results and have questions come back on the right day.` }, hooks);
    // the set is made once, when the page opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={box} data-soft className="session-box" />;
}

export function Written({ id, question, back, loggedIn, login }: { id: string; question: WrittenQuestion; back: { name: string; href: string }; loggedIn: boolean; login: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let saveId: string | undefined;
    return mountWritten(box.current!, { key: id, question: drawnWritten(question), back, saves: loggedIn, notSaved: `<a href="${login}">Log in</a> to save your marks.` }, {
      async save(ticks, redo) {
        const r = await post<{ saved: boolean; saveId?: string }>("/api/written", { questionId: id, ticks, saveId: redo ? saveId : undefined });
        saveId = r.saveId;
        return r.saved;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={box} data-soft className="session-box" />;
}
