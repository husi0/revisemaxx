"use client";
import { useEffect, useState } from "react";
import { useToast } from "./client-bits";
import { ringHtml } from "@/lib/worlds";

export function Calculator() {
  const [grades, setGrades] = useState([4, 4, 4, 4, 4, 4]);
  const [bonus, setBonus] = useState(0);
  const total = grades.reduce((a, b) => a + b, 0) + bonus;
  return (
    <div className="grid2" style={{ alignItems: "start", marginTop: "2rem" }}>
      <div className="card">
        {grades.map((g, i) => (
          <div key={i}>
            <label htmlFor={`s${i}`}>subject {i + 1}: {g}</label>
            <input id={`s${i}`} type="range" min={1} max={7} value={g} onChange={(e) => setGrades(grades.map((x, j) => (j === i ? Number(e.target.value) : x)))} />
          </div>
        ))}
        <label htmlFor="bonus">tok and ee bonus: {bonus}</label>
        <input id="bonus" type="range" min={0} max={3} value={bonus} onChange={(e) => setBonus(Number(e.target.value))} />
      </div>
      <div className="card strong">
        <p className="timer" style={{ fontSize: "clamp(4rem,14vw,7rem)" }} aria-live="polite">{total}<span className="mut" style={{ fontSize: ".35em" }}> / 45</span></p>
        <div className="pips" aria-hidden="true">
          {Array.from({ length: 45 }, (_, i) => <i key={i} className={i < total ? "on" : ""} style={{ "--i": i } as React.CSSProperties} />)}
        </div>
        <p className={total >= 24 ? "ok" : "error"}>{total >= 24 ? "At or above the 24-point minimum." : "Below the 24-point minimum."}</p>
        <p className="mut small">The 24 points are only part of the rules. You also need, for example, at least 12 points from higher level subjects, at least 9 from standard level, no grade 1, completed CAS and no grade E in TOK or the extended essay. Check the current rules with your DP coordinator.</p>
      </div>
    </div>
  );
}

const WORK = 25 * 60;
const BREAK = 5 * 60;
const RING = { __html: ringHtml(100) };

export function Focus() {
  const [left, setLeft] = useState(WORK);
  const [running, setRunning] = useState(false);
  const [onBreak, setOnBreak] = useState(false);
  const [toast, say] = useToast();
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (left > 0) return;
    setRunning(false);
    say(onBreak ? "break over. ready for another round?" : "time is up. take a 5-minute break");
    setOnBreak(!onBreak);
    setLeft(onBreak ? WORK : BREAK);
  }, [left, onBreak, say]);
  useEffect(() => {
    document.title = running ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} · focus` : "Focus timer · ReviseMaxx";
  }, [left, running]);
  return (
    <div className="card strong" style={{ textAlign: "center", marginTop: "2rem" }}>
      <div className={`dial ${running ? "running" : ""}`} style={{ "--left": ((left / (onBreak ? BREAK : WORK)) * 100).toFixed(2) } as React.CSSProperties}>
      <span className="motif-box" dangerouslySetInnerHTML={RING} />
      <span className="kicker">{onBreak ? "break" : "focus"}</span>
      <p className="timer" role="timer" aria-live="off">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      </div>
      <div className="row" style={{ justifyContent: "center", marginTop: "1.5rem" }}>
        <button className="btn accent" onClick={() => setRunning(!running)}>{running ? "pause" : "start"}</button>
        <button className="btn ghost" onClick={() => { setRunning(false); setLeft(onBreak ? BREAK : WORK); }}>reset</button>
        <button className="btn ghost" onClick={() => { setRunning(false); setOnBreak(!onBreak); setLeft(onBreak ? WORK : BREAK); }}>{onBreak ? "skip break" : "take a 5-minute break"}</button>
      </div>
      {toast}
    </div>
  );
}
