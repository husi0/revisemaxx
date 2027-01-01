"use client";
import Link from "next/link";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { QuestionForClient } from "@/lib/data";
import { ReportButton } from "./report";
import { Rich } from "./rich";
import { IconFlag } from "./icons";
import { burst, celebrate } from "@/lib/fx";
import { ringHtml } from "@/lib/worlds";

export type Result = {
  questionId: string;
  marksAwarded: number;
  marks: number;
  correct: boolean;
  correctAnswer: unknown;
  explanation: string;
  points?: { point: string; hit: boolean }[];
};
/** One topic, or a set of questions from one subject. */
export type Source = { topicId: string; mode: "quiz" | "paper" } | { subjectId: string; mode: "practice" | "mistakes" | "mock" };
type Q = QuestionForClient & { topicName?: string; topicHref?: string };
const OFFLINE = "We couldn't mark that. Check your connection and try again. Your answers are still here.";
export type Answer = number | number[] | string | undefined;
type Matching = { left: string[]; right: string[] };

type Sent = { questionId: string; answer?: Answer; self?: number[] };
type Marked = { results: Result[]; score?: number; maxScore?: number; saved?: boolean; saveId?: string };

async function mark(source: Source, final: boolean, responses: Sent[], more: { redo?: boolean; saveId?: string } = {}) {
  const res = await fetch("/api/quiz/mark", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...source, final, responses, ...more }),
  });
  if (!res.ok) throw new Error("marking failed");
  return (await res.json()) as Marked;
}
/** Every question goes along, also the ones left blank, so they count in the total. */
const toSend = (questions: Q[], answers: Record<string, Answer>, self: Record<string, number[]>): Sent[] =>
  questions.map((q) => ({ questionId: q.id, answer: answers[q.id], self: self[q.id] }));

/** The same result with the points the student ticked. */
export function withSelf(r: Result, self: number[] | undefined): Result {
  if (!self || !r.points) return r;
  const points = r.points.map((p, i) => ({ ...p, hit: self.includes(i) }));
  const got = Math.min(r.marks, points.filter((p) => p.hit).length);
  return { ...r, points, marksAwarded: got, correct: got === r.marks };
}
const ticked = (r: Result) => (r.points ?? []).flatMap((p, i) => (p.hit ? [i] : []));

const answered = (q: QuestionForClient, a: Answer) =>
  q.type === "mcq" ? typeof a === "number" : q.type === "matching" ? Array.isArray(a) && a.length === (q.options as Matching).left.length && a.every((x) => x >= 0) : typeof a === "string" && a.trim().length > 0;

export function QuestionInput({ q, value, onChange, result, compact, onSelf }: { q: QuestionForClient; value: Answer; onChange: (a: Answer) => void; result?: Result; compact?: boolean; onSelf?: (points: number[]) => void }) {
  const locked = !!result;
  if (q.type === "mcq") {
    const opts = q.options as string[];
    return (
      <div role="radiogroup" aria-label="options">
        {opts.map((o, i) => {
          const cls = result ? (i === result.correctAnswer ? "right pop" : i === value ? "wrong shake" : "") : i === value ? "sel" : "";
          return (
            <button key={i} role="radio" aria-checked={i === value} className={`opt ${cls}`} disabled={locked} onClick={() => onChange(i)}>
              <b>{compact ? "ABCD"[i] : i + 1}</b>
              <span><Rich text={o} /></span>
            </button>
          );
        })}
      </div>
    );
  }
  if (q.type === "matching") {
    const { left, right } = q.options as Matching;
    const cur = Array.isArray(value) ? value : left.map(() => -1);
    const right_ = result?.correctAnswer as number[] | undefined;
    return (
      <div className="stack">
        {left.map((l, i) => (
          <div key={i} className={`card ${right_ ? (cur[i] === right_[i] ? "opt right" : "opt wrong") : ""}`} style={{ padding: ".9rem", display: "block" }}>
            <label htmlFor={`${q.id}-${i}`} style={{ textTransform: "none" }}>{l}</label>
            <select id={`${q.id}-${i}`} value={cur[i]} disabled={locked} onChange={(e) => { const n = [...cur]; n[i] = Number(e.target.value); onChange(n); }} style={{ textTransform: "none" }}>
              <option value={-1}>Choose a definition</option>
              {right.map((r, j) => <option key={j} value={j}>{r}</option>)}
            </select>
            {right_ && cur[i] !== right_[i] && <p className="small" style={{ margin: 0 }}>Answer: {right[right_[i]]}</p>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <>
      <label htmlFor={`a-${q.id}`} className="sr">your answer</label>
      <textarea id={`a-${q.id}`} value={(value as string) ?? ""} disabled={locked} onChange={(e) => onChange(e.target.value)} placeholder="Write your answer in full sentences." />
      {result?.points && (onSelf ? (
        <fieldset className="plain points">
          <legend className="small">Compare your answer with the model answer and tick every point you made. We ticked the ones we found by their key words.</legend>
          {result.points.map((p, i) => (
            <label key={i} className="check">
              <input type="checkbox" checked={p.hit} onChange={() => { const now = ticked(result); onSelf(p.hit ? now.filter((x) => x !== i) : [...now, i]); }} />
              <span>{p.point}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <div className="small">
          {result.points.map((p, i) => <p key={i} className={p.hit ? "ok" : "error"} style={{ margin: 0 }}>{p.hit ? "✓" : "✗"} {!p.hit && <span className="sr">missed: </span>}{p.point}</p>)}
        </div>
      ))}
    </>
  );
}

export function Feedback({ r }: { r: Result }) {
  return (
    <div className="card strong" style={{ marginTop: "1rem" }} aria-live="polite">
      <strong className={r.correct ? "ok" : "error"} style={{ fontSize: "1rem" }}>
        {r.correct ? "correct" : r.marksAwarded > 0 ? `partly right: ${r.marksAwarded} of ${r.marks}` : "not quite"}
      </strong>
      <p style={{ margin: ".4rem 0 0", whiteSpace: "pre-wrap" }}>{r.points && <span className="mut">Model answer: </span>}<Rich text={r.explanation} /></p>
      <ReportButton about={`q:${r.questionId}`} />
    </div>
  );
}

/** Drawn again only when the score changes. Redrawing it on every update would start its animation over. */
const ScoreRing = memo(function ScoreRing({ pct }: { pct: number }) {
  return <span className="motif-box" dangerouslySetInnerHTML={{ __html: ringHtml(pct) }} />;
});

export function CountUp({ to, max }: { to: number; max: number }) {
  const [n, setN] = useState(0);
  const counted = useRef(false);
  useEffect(() => {
    // counts up once. When a student corrects their marks later, the number just changes
    if (counted.current) return setN(to);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setN(Math.round((to * i) / 30));
      if (i >= 30) { clearInterval(id); counted.current = true; }
    }, 30);
    return () => clearInterval(id);
  }, [to]);
  const pct = max ? Math.round((to / max) * 100) : 0;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    celebrate(box.current, to, max);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="score" ref={box}>
      <ScoreRing pct={pct} />
      <p className="timer" style={{ fontSize: "clamp(3rem, 12vw, 6rem)", margin: 0 }}>{n}<span className="mut" style={{ fontSize: ".4em" }}> / {max}</span></p>
      <p className="mut">{pct}%</p>
    </div>
  );
}

/** Marks for each topic of a set, weakest first. */
function ByTopic({ questions, results }: { questions: Q[]; results: Record<string, Result> }) {
  const rows = new Map<string, { href: string; got: number; max: number }>();
  for (const q of questions) {
    if (!q.topicName) return null;
    const t = rows.get(q.topicName) ?? { href: q.topicHref ?? "", got: 0, max: 0 };
    rows.set(q.topicName, { ...t, got: t.got + (results[q.id]?.marksAwarded ?? 0), max: t.max + q.marks });
  }
  return (
    <div className="card strong mid" style={{ margin: "1.5rem 0" }}>
      <h2 style={{ fontSize: "1.25rem" }}>marks by topic</h2>
      <ul className="plist">
        {[...rows].sort((a, b) => a[1].got / a[1].max - b[1].got / b[1].max).map(([name, t]) => (
          <li key={name}><Link href={t.href} className="study">{name}</Link><span className="small">{t.got} / {t.max}</span></li>
        ))}
      </ul>
    </div>
  );
}

export function Breakdown({ questions, results, flags, times, answers, onSelf }: { questions: Q[]; results: Record<string, Result>; flags?: Set<string>; times?: Record<string, number>; answers?: Record<string, Answer>; onSelf?: (id: string, points: number[]) => void }) {
  return (
    <div className="stack" style={{ marginTop: "2rem" }}>
      {questions.map((q, i) => {
        const r = results[q.id];
        return (
          <div key={q.id} className="card study">
            <div className="row between small mut">
              <span>question {i + 1}{q.topicName ? ` · ${q.topicName}` : ""}{flags?.has(q.id) ? " · flagged" : ""}</span>
              <span>{r ? `${r.marksAwarded}/${r.marks}` : `0/${q.marks}`}{times?.[q.id] ? ` · ${Math.round(times[q.id] / 1000)}s` : ""}</span>
            </div>
            <p style={{ fontWeight: 600 }}><Rich text={q.text} /></p>
            {(!r || (answers && answers[q.id] === undefined)) && <p className="mut small">Not answered.</p>}
            {r && answers && <QuestionInput q={q} value={answers[q.id]} onChange={() => {}} result={r} compact onSelf={onSelf && answers[q.id] !== undefined ? (points) => onSelf(q.id, points) : undefined} />}
            {r && <Feedback r={r} />}
          </div>
        );
      })}
    </div>
  );
}

const NAMES = { quiz: "quiz", paper: "paper", practice: "practice", mistakes: "practice", mock: "mock exam" } as const;
const backLabel = (s: Source) => ("topicId" in s ? "back to topic" : s.mode === "mistakes" ? "your mistakes" : "change the set");

export function Quiz({ source, questions, back }: { source: Source; questions: Q[]; back: string }) {
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [results, setResults] = useState<Record<string, Result>>({});
  const [self, setSelf] = useState<Record<string, number[]>>({});
  const [times, setTimes] = useState<Record<string, number>>({});
  const [flags, setFlags] = useState<Set<string>>(new Set());
  const [final, setFinal] = useState<{ score: number; maxScore: number; saved: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(Date.now());
  const q = questions[i];
  const r = q ? results[q.id] : undefined;

  useEffect(() => {
    if (final) return;
    started.current = Date.now() - (times[q?.id] ?? 0);
    setElapsed(0);
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - started.current) / 1000)), 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, !!final]);

  const check = useCallback(async () => {
    if (!q || r || !answered(q, answers[q.id]) || busy) return;
    setBusy(true);
    setProblem("");
    const t = Date.now() - started.current;
    setTimes((x) => ({ ...x, [q.id]: t }));
    try {
      const { results: [res] } = await mark(source, false, [{ questionId: q.id, answer: answers[q.id] }]);
      setResults((x) => ({ ...x, [q.id]: res }));
      if (res.correct) requestAnimationFrame(() => burst(document.querySelector(".q-enter .opt.right") ?? document.querySelector(".q-enter")));
    } catch {
      setProblem(OFFLINE);
    } finally {
      setBusy(false);
    }
  }, [q, r, answers, busy, source]);

  const saving = useRef<Promise<unknown>>(Promise.resolve());
  function selfMark(id: string, points: number[]) {
    setSelf((x) => ({ ...x, [id]: points }));
    setResults((x) => ({ ...x, [id]: withSelf(x[id], points) }));
    // replaces the marks saved when the answer was checked
    saving.current = saving.current.then(() => mark(source, false, [{ questionId: id, answer: answers[id], self: points }], { redo: true })).catch(() => {});
  }

  const finish = useCallback(async () => {
    setBusy(true);
    setProblem("");
    try {
      // an answer that was picked but never checked counts as blank
      const checked = Object.fromEntries(Object.entries(answers).filter(([id]) => results[id]));
      const out = await mark(source, true, toSend(questions, checked, self));
      setResults(Object.fromEntries(out.results.map((x) => [x.questionId, x])));
      setFinal({ score: out.score!, maxScore: out.maxScore!, saved: !!out.saved });
    } catch {
      setProblem(OFFLINE);
    } finally {
      setBusy(false);
    }
  }, [source, questions, answers, results, self]);

  const next = useCallback(() => (i < questions.length - 1 ? setI(i + 1) : finish()), [i, questions.length, finish]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (final || !q) return;
      const el = e.target as HTMLElement;
      const typing = el.tagName === "TEXTAREA" || el.tagName === "SELECT";
      // a focused link or button keeps its own Enter key
      if (e.key === "Enter" && el.closest("a, button:not(.opt)")) return;
      if (!typing && (e.ctrlKey || e.metaKey || e.altKey)) return;
      if (typing && !(e.key === "Enter" && (e.ctrlKey || e.metaKey))) return;
      if (q.type === "mcq" && !r && /^[1-4]$/.test(e.key)) setAnswers((a) => ({ ...a, [q.id]: Number(e.key) - 1 }));
      else if (q.type === "mcq" && !r && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        const cur = typeof answers[q.id] === "number" ? (answers[q.id] as number) : -1;
        const n = (q.options as string[]).length;
        setAnswers((a) => ({ ...a, [q.id]: (cur + (e.key === "ArrowDown" ? 1 : n - 1)) % n }));
      } else if (e.key === "ArrowRight" && i < questions.length - 1) setI(i + 1);
      else if (e.key === "ArrowLeft" && i > 0) setI(i - 1);
      else if (e.key === "Enter") {
        e.preventDefault();
        if (r) next();
        else check();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [q, r, answers, i, questions.length, final, next, check]);

  if (questions.length === 0) return <p className="mut">No questions yet for this topic.</p>;

  if (final)
    return (
      <div>
        <span className="kicker">{NAMES[source.mode]} finished</span>
        <CountUp to={final.score} max={final.maxScore} />
        <p className="mut small">{final.saved ? "Your score is saved to your dashboard." : "Log in to save your scores."}</p>
        <div className="row">
          {"topicId" in source ? (
            <button className="btn accent" onClick={() => { setAnswers({}); setResults({}); setSelf({}); setTimes({}); setFlags(new Set()); setFinal(null); setI(0); }}>retry</button>
          ) : (
            <button className="btn accent" onClick={() => location.reload()}>new set</button>
          )}
          <Link href={back} className="btn ghost">{backLabel(source)}</Link>
        </div>
        <ByTopic questions={questions} results={results} />
        <Breakdown questions={questions} results={results} flags={flags} times={times} answers={answers} />
      </div>
    );

  return (
    <div className="mid">
      <div className="row between small mut">
        <span>question {i + 1} of {questions.length} · {q.marks} mark{q.marks > 1 ? "s" : ""}{q.commandTerm ? ` · ${q.commandTerm.toLowerCase()}` : ""}{q.topicName ? <> · <span className="study">{q.topicName}</span></> : null}</span>
        <span className="row" style={{ gap: ".5rem" }}>
          <span><span className="sr">time on this question: </span>{r ? Math.round((times[q.id] ?? 0) / 1000) : elapsed}s</span>
          <button className={`iconbtn ${flags.has(q.id) ? "flagged" : ""}`} aria-pressed={flags.has(q.id)} aria-label="flag question" onClick={() => setFlags((f) => { const n = new Set(f); if (n.has(q.id)) n.delete(q.id); else n.add(q.id); return n; })}>
            <IconFlag size={16} />
          </button>
        </span>
      </div>
      <div aria-hidden="true" className="progress quiz-bar" style={{ margin: ".6rem 0 1.5rem" }}><span style={{ width: `${((i + (r ? 1 : 0)) / questions.length) * 100}%` }} /></div>
      <div key={q.id} className="study q-enter">
        <p style={{ fontSize: "1.25rem", fontWeight: 600, whiteSpace: "pre-wrap" }}><Rich text={q.text} /></p>
        <QuestionInput q={q} value={answers[q.id]} onChange={(a) => setAnswers((x) => ({ ...x, [q.id]: a }))} result={r} onSelf={(points) => selfMark(q.id, points)} />
        {r && <Feedback r={r} />}
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
      <div className="row between" style={{ marginTop: "1.5rem" }}>
        <button className="btn ghost" onClick={() => setI(i - 1)} disabled={i === 0}>back</button>
        {r ? (
          <button className="btn accent" onClick={next} disabled={busy}>{i === questions.length - 1 ? "see score" : "next"}</button>
        ) : (
          <button className="btn accent" onClick={check} disabled={busy || !answered(q, answers[q.id])}>check</button>
        )}
      </div>
      <p className="mut small keys" style={{ marginTop: "1.5rem" }}>Keys: 1 to 4 to pick, up and down to move, enter to check or go on, left and right to switch questions. In a text box, press ctrl and enter.</p>
    </div>
  );
}

export function Paper({ source, questions, back }: { source: Source; questions: Q[]; back: string }) {
  const total = questions.reduce((a, q) => a + q.marks, 0) * 60;
  const [left, setLeft] = useState(total);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [done, setDone] = useState<{ results: Record<string, Result>; maxScore: number; saved: boolean; saveId?: string } | null>(null);
  const [self, setSelf] = useState<Record<string, number[]>>({});
  const [resave, setResave] = useState<"" | "saving" | "saved" | "failed">("");
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const timeUp = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const submit = useCallback(async () => {
    if (busy || done) return;
    setBusy(true);
    setProblem("");
    try {
      const a = answersRef.current;
      const out = await mark(source, true, toSend(questions, a, {}));
      setDone({ results: Object.fromEntries(out.results.map((x) => [x.questionId, x])), maxScore: out.maxScore!, saved: !!out.saved, saveId: out.saveId });
      scrollTo({ top: 0 });
    } catch {
      setProblem(OFFLINE);
    } finally {
      setBusy(false);
    }
  }, [busy, done, source, questions]);

  // corrected marks are saved shortly after the last tick, one save after another
  useEffect(() => {
    if (!done?.saveId || !Object.keys(self).length) return;
    setResave("saving");
    const id = setTimeout(() => {
      saving.current = saving.current
        .then(() => mark(source, true, toSend(questions, answersRef.current, self), { redo: true, saveId: done.saveId }))
        .then(() => setResave("saved"), () => setResave("failed"));
    }, 500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [self]);

  useEffect(() => {
    if (done) return;
    // counted from the clock, because browsers slow timers down in the background
    const end = Date.now() + total * 1000;
    const id = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(id);
  }, [done, total]);
  useEffect(() => {
    if (left > 0 || done || timeUp.current) return;
    timeUp.current = true; // hands in once. If that fails, the button is still there
    submit();
  }, [left, done, submit]);

  if (done) {
    const results = Object.fromEntries(Object.entries(done.results).map(([id, r]) => [id, withSelf(r, self[id])]));
    const score = Object.values(results).reduce((x, r) => x + r.marksAwarded, 0);
    return (
      <div>
        <span className="kicker">{NAMES[source.mode]} marked</span>
        <CountUp to={score} max={done.maxScore} />
        <p className="mut small" role="status">
          {resave === "saving" ? "Saving your marks." : resave === "failed" ? "We couldn't save your corrected marks. Check your connection and tick a point again." : done.saved ? "Saved to your dashboard." : "Log in to save your scores."}
        </p>
        <Link href={back} className="btn ghost">{backLabel(source)}</Link>
        <ByTopic questions={questions} results={results} />
        <Breakdown questions={questions} results={results} answers={answers} onSelf={(id, points) => setSelf((x) => ({ ...x, [id]: points }))} />
      </div>
    );
  }

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <div className="mid">
      <div className="card strong row between" style={{ position: "sticky", top: 76, zIndex: 5, marginBottom: "1.5rem" }}>
        <span className="small">{total / 60} marks · {total / 60} minutes</span>
        <span className={`timer ${left < 60 ? "error" : ""}`} style={{ fontSize: "1.8rem" }} aria-live="off">{mm}:{ss}</span>
      </div>
      {questions.map((q, i) => (
        <div key={q.id} className="card study" style={{ marginBottom: "1rem" }}>
          <p className="small mut"><span className="lc">question {i + 1} · {q.marks} mark{q.marks > 1 ? "s" : ""}{q.commandTerm ? ` · ${q.commandTerm}` : ""}</span>{q.topicName ? ` · ${q.topicName}` : ""}</p>
          <p style={{ fontWeight: 600, whiteSpace: "pre-wrap" }}><Rich text={q.text} /></p>
          <QuestionInput q={q} value={answers[q.id]} onChange={(a) => setAnswers((x) => ({ ...x, [q.id]: a }))} compact />
        </div>
      ))}
      {problem && <p className="error" role="alert">{problem}</p>}
      <button className="btn accent" onClick={submit} disabled={busy}>hand in {NAMES[source.mode]}</button>
    </div>
  );
}
