"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { QuestionForClient } from "@/lib/data";
import { Breakdown, CountUp, QuestionInput, type Answer, type Result } from "./quiz";
import { Rich } from "./rich";

type Q = QuestionForClient & { fromName: string };
type Marked = { results: Result[]; score: number; maxScore: number; prereqs: { id: string; name: string; href: string; got: number; max: number }[]; saved: boolean };

export function ReadyCheck({ topicId, questions, back }: { topicId: string; questions: Q[]; back: string }) {
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [marked, setMarked] = useState<Marked | null>(null);
  const top = useRef<HTMLAnchorElement>(null);
  const done = questions.filter((q) => typeof answers[q.id] === "number").length;

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/ready", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId, responses: questions.map((q) => ({ questionId: q.id, answer: answers[q.id] })) }),
      });
      if (!res.ok) throw new Error();
      setMarked((await res.json()) as Marked);
      window.scrollTo(0, 0);
      setTimeout(() => top.current?.focus({ preventScroll: true }), 50);
    } catch {
      setError("Marking failed. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (marked) {
    const results = Object.fromEntries(marked.results.map((r) => [r.questionId, r]));
    const gaps = marked.prereqs.filter((p) => p.got < p.max);
    return (
      <div>
        <span className="kicker">ready check marked</span>
        <CountUp to={marked.score} max={marked.maxScore} />
        <p className="sr" role="status">You scored {marked.score} out of {marked.maxScore}.</p>
        <div className="card strong mid" style={{ margin: "1.5rem 0" }}>
          <h2 style={{ fontSize: "1.25rem" }}>{gaps.length ? "fix these first" : "you are ready for this topic"}</h2>
          <ul className="plist">
            {marked.prereqs.map((p) => (
              <li key={p.id}>
                <Link href={p.href}><span className="study">{p.name}</span> <span className="mut small">{p.got} of {p.max} right</span></Link>
                {p.got === p.max ? <span className="tag hit">secure</span> : <span className="tag miss">needs work</span>}
              </li>
            ))}
          </ul>
          <p className="small mut" style={{ margin: "1rem 0 0" }}>
            {gaps.length
              ? `Read the notes for ${gaps.length === 1 ? "that topic" : "those topics"}, take its quiz, then come back and check again.`
              : "Nothing earlier is holding you back. Go straight to the notes."}
            {marked.saved ? "" : " Log in to keep this result on your bridge plan."}
          </p>
        </div>
        <div className="row">
          <Link href={back} className="btn" ref={top}>back to topic</Link>
          <Link href="/bridge" className="btn ghost">your bridge plan</Link>
        </div>
        <Breakdown questions={questions} results={results} answers={answers} />
      </div>
    );
  }

  return (
    <div className="mid">
      {questions.map((q, i) => (
        <div key={q.id} className="card study" style={{ marginBottom: "1rem" }}>
          <p className="small mut lc">question {i + 1} of {questions.length} · from {q.fromName.toLowerCase()}</p>
          <p style={{ fontWeight: 600, whiteSpace: "pre-wrap" }}><Rich text={q.text} /></p>
          <QuestionInput q={q} value={answers[q.id]} onChange={(a) => setAnswers((x) => ({ ...x, [q.id]: a }))} compact />
        </div>
      ))}
      <div className="row">
        <button className="btn accent" disabled={busy || done < questions.length} onClick={submit}>{busy ? "marking..." : "mark my answers"}</button>
        <span className="small mut" aria-live="polite">{done} of {questions.length} answered</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
