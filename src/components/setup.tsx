"use client";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { saveSetup } from "@/app/actions/setup";
import { celebrate, setProgramme } from "@/lib/fx";
import { PLAN_LIMIT_DAYS } from "@/lib/practice";
import { COURSES, GRADES, GROUPS, HOURS, LEARNING, LEVELS, choices, examName, firstLevel, nearDay, pickedFrom, sessionName, sessions, showDate, type Choice, type Exam, type Level } from "@/lib/setup";
import type { Programme } from "@/lib/worlds";
import { Motif, saveProgramme } from "./fx";
import { Solo } from "./solo";

type Row = { slug: string; name: string; programme: string; group: string };
type Saved = { programme: string; grade: string; exams: Exam[]; subjects: string[]; levels: Record<string, Level>; minutes: number; learning: string[] };
type Step = "course" | "session" | "satdate" | "alsosat" | "subjects" | "hours" | "learn";
const nth = (i: number) => ({ "--i": i }) as CSSProperties;
const later = (day: string, n: number) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);

/** One question on the screen at a time, then a circle that fills up with the answers. */
export function Setup({ name, today, subjects, saved }: { name: string; today: string; subjects: Row[]; saved: Saved }) {
  const main = saved.exams.find((e) => e.id === "main");
  const [course, setCourse] = useState(saved.programme);
  const [grade, setGrade] = useState(saved.grade);
  const [session, setSession] = useState(saved.programme === "sat" ? "" : main?.date ?? "");
  const [satDate, setSatDate] = useState(saved.programme === "sat" ? main?.date ?? "" : "");
  const [satMock, setSatMock] = useState(!!main?.mock);
  const [alsoSat, setAlsoSat] = useState(saved.exams.some((e) => e.id === "sat"));
  const [picked, setPicked] = useState<Record<string, Level>>(() => pickedFrom(choices(subjects, saved.programme), saved.subjects, saved.levels));
  const [minutes, setMinutes] = useState(saved.minutes);
  const [learning, setLearning] = useState(saved.learning);

  const [at, setAt] = useState(0);
  const [back, setBack] = useState(false);
  const [problem, setProblem] = useState("");
  const [phase, setPhase] = useState<"ask" | "saving" | "saved">("ask");
  const box = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const sat = course === "sat";
  const steps: Step[] = sat ? ["course", "satdate", "hours", "learn"] : ["course", "session", "alsosat", "subjects", "hours", "learn"];
  const step = steps[at];
  const list = choices(subjects, course);

  useEffect(() => {
    if (!moved.current) return;
    scrollTo({ top: 0, behavior: "instant" });
    box.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, [at, phase === "ask"]); // eslint-disable-line react-hooks/exhaustive-deps
  // the back button of the browser or phone goes to the question before
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const to = Number(e.state?.setup ?? 0);
      moved.current = true;
      setProblem("");
      setAt((now) => { setBack(to < now); return to; });
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);

  const go = (to: number) => {
    moved.current = true;
    setProblem("");
    setBack(false);
    history.pushState({ setup: to }, "");
    setAt(to);
  };
  const save = async () => {
    moved.current = true;
    setPhase("saving");
    setProblem("");
    let wrong: string | undefined;
    try {
      wrong = (await saveSetup({ programme: course as Programme, grade, session, satDate, satMock, alsoSat, picked, minutes, learning }))?.error;
    } catch (e) {
      unstable_rethrow(e);
      wrong = "That didn't go through. Check your connection and try again.";
    }
    if (wrong) setProblem(wrong);
    setPhase(wrong ? "ask" : "saved");
  };
  const next = () => {
    if (step === "course" && !course) return setProblem("Pick one to carry on.");
    if (step === "satdate" && satDate && !nearDay(satDate, today)) return setProblem("Pick a date in the next three years, or leave it empty.");
    if (at < steps.length - 1) go(at + 1);
    else save();
  };
  const pickCourse = (p: Programme) => {
    if (p !== course) { setPicked({}); setSession(""); }
    setCourse(p);
    saveProgramme(p); // the whole page takes the colour of the programme
    setProgramme(p);
  };
  const flip = (c: Choice) => setPicked(({ [c.key]: old, ...rest }) => (old === undefined ? { ...rest, [c.key]: firstLevel(c) } : rest));

  if (phase !== "ask") {
    const exams: Exam[] = sat ? [{ id: "main", date: satDate, mock: satMock }] : [{ id: "main", date: session }, ...(alsoSat ? [{ id: "sat", date: "" }] : [])];
    const facts: [string, string[]][] = [
      ["you", [COURSES.find((c) => c.id === course)!.name, GRADES.find(([g]) => g === grade && g !== "other")?.[1] ?? ""]],
      ["exams", exams.map((e) => examName(e, course) + (e.date ? `, ${showDate(e.date)}` : ""))],
      ["subjects", sat ? ["reading and writing", "math"] : list.filter((c) => c.key in picked).map((c) => c.name + (picked[c.key] ? ` ${picked[c.key]}` : ""))],
      ["time", [HOURS.find(([m]) => m === minutes)?.[2] ?? ""]],
      ["you learn best by", learning.map((l) => LEARNING.find((x) => x.id === l)!.name)],
    ];
    return <Solo><Loading name={name} facts={facts.map(([k, v]): [string, string[]] => [k, v.filter(Boolean)]).filter(([, v]) => v.length)} saved={phase === "saved"} /></Solo>;
  }

  const screens: Record<Step, () => { title: string; text?: string; body: ReactNode; own?: boolean }> = {
    course: () => ({
      title: `hi ${name}, what are you studying?`,
      text: "A few quick questions and your subjects are ready.",
      body: (
        <>
          {[true, false].map((ib) => (
            <div key={String(ib)} className="su-group" role="group" aria-label={ib ? "IB" : "no IB"}>
              <h2 className="label caps">{ib ? "IB" : "Not in the IB"}</h2>
              <div className="su-courses">
                {COURSES.filter((c) => c.ib === ib).map((c, i) => (
                  <label key={c.id} data-prog={c.id} style={nth(ib ? i : 3)}>
                    <input type="radio" name="course" value={c.id} checked={course === c.id} onChange={() => pickCourse(c.id)} />
                    <Motif p={c.id} /><b className="caps">{c.name}</b><span className="small">{c.line}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          {course && (
            <div className="su-group su-extra" role="group" aria-label="grade">
              <h2 className="label">what grade are you in?</h2>
              <div className="row su-picks">
                {GRADES.map(([g, label], i) => <label key={g} className="chip check" style={nth(i)}><input type="radio" name="grade" value={g} checked={grade === g} onChange={() => setGrade(g)} />{label}</label>)}
              </div>
            </div>
          )}
        </>
      ),
    }),
    session: () => ({
      title: "when are your final IB exams?",
      text: course === "dp" ? "Your predicted exam session is fine." : "This is the session at the end of your diploma. A guess is fine.",
      body: (
        <div className="su-years" role="group" aria-label="exam session">
          {sessions(course, today).map(([y, ss], i) => (
            <div key={y} style={nth(i)}>
              {ss.map((s) => <label key={s} className="chip check caps"><input type="radio" name="session" value={s} checked={session === s} onChange={() => setSession(s)} />{sessionName(s)}</label>)}
            </div>
          ))}
          <div style={nth(8)}><label className="chip check caps"><input type="radio" name="session" value="" checked={!session} onChange={() => setSession("")} />I&apos;m not sure yet</label></div>
        </div>
      ),
    }),
    satdate: () => ({
      title: "when is your next SAT?",
      text: "Leave the date empty if you don't know it yet.",
      body: (
        <>
          <div className="row su-picks" role="group" aria-label="kind of test">
            {[false, true].map((m, i) => <label key={String(m)} className="chip check" style={nth(i)}><input type="radio" name="mock" checked={satMock === m} onChange={() => setSatMock(m)} />{m ? "a mock" : "the real one"}</label>)}
          </div>
          <div className="su-date">
            <div>
              <label htmlFor="satDate">date</label>
              <input id="satDate" type="date" value={satDate} min={later(today, 1)} max={later(today, PLAN_LIMIT_DAYS)} onChange={(e) => setSatDate(e.target.value)} />
            </div>
          </div>
        </>
      ),
    }),
    alsosat: () => ({
      title: "are you preparing for the SAT too?",
      text: "Next to your IB exams.",
      own: true,
      body: (
        <div className="su-yesno">
          {[true, false].map((y, i) => (
            <button key={String(y)} type="button" style={nth(i)} aria-pressed={alsoSat === y} onClick={() => { setAlsoSat(y); go(at + 1); }}>{y ? "yes" : "no"}</button>
          ))}
        </div>
      ),
    }),
    subjects: () => ({
      title: course === "dp" ? "which IB subjects do you take?" : "which subjects do you take?",
      text: course === "dp" ? "Pick a subject, then its level." : "Pick as many as you like.",
      body: GROUPS.map((g, k) => (
        <div key={g} className="su-group su-subjects" role="group" aria-label={g} style={nth(k)}>
          <h2 className="label caps">{k + 1}. {g}</h2>
          {list.filter((c) => c.group === k).map((c, i) => {
            const on = c.key in picked, many = c.levels.length > 1;
            return (
              <div key={c.key} className="su-subject" data-on={on || undefined} style={nth(k + i)}>
                <label className="chip check caps">
                  <input type="checkbox" checked={on} onChange={() => flip(c)} />{c.name}{c.levels.length === 1 && ` ${c.levels[0]}`}
                </label>
                {many && (
                  <div className="su-levels" inert={!on}>
                    <div role="group" aria-label={`level for ${c.name}`}>
                      {LEVELS.map(([l, label]) => (
                        <label key={l} className="chip check caps"><input type="radio" name={`level-${c.key}`} checked={on && picked[c.key] === l} onChange={() => setPicked({ ...picked, [c.key]: l })} />{label}</label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )),
    }),
    hours: () => ({
      title: "how many hours a week will you study?",
      text: "Pick what you can keep up in a busy week.",
      body: (
        <div className="su-time" role="group" aria-label="hours a week">
          {HOURS.map(([m, label, long], i) => (
            <label key={m} style={{ ...nth(i), "--h": m / 180 } as CSSProperties}>
              <input type="radio" name="minutes" aria-label={long} checked={m === minutes} onChange={() => setMinutes(m)} />
              <i aria-hidden="true" /><span aria-hidden="true">{label}<br />hours</span>
            </label>
          ))}
        </div>
      ),
    }),
    learn: () => {
      const all = learning.length === LEARNING.length;
      return {
        title: "how do you learn best?",
        text: "Pick everything that works for you.",
        body: (
          <>
            <div className="su-learn" role="group" aria-label="how you learn">
              {LEARNING.map((l, i) => (
                <label key={l.id} className="chip check" style={nth(i)}>
                  <input type="checkbox" checked={learning.includes(l.id)} onChange={(e) => setLearning(e.target.checked ? [...learning, l.id] : learning.filter((x) => x !== l.id))} />{l.name}
                </label>
              ))}
            </div>
            <button type="button" className="linkbtn" style={{ marginTop: "1rem" }} onClick={() => setLearning(all ? [] : LEARNING.map((l) => l.id))}>{all ? "clear all" : "select all"}</button>
          </>
        ),
      };
    },
  };
  const s = screens[step]();
  return (
    <Solo right={<Link className="small" href="/subjects">skip for now</Link>}>
      <div className="setup-page" ref={box} data-back={back || undefined}>
        <div className="su-bar" aria-hidden="true" style={{ "--at": at / (steps.length - 1) } as CSSProperties}>
          {steps.map((x, i) => <i key={i} className={i <= at ? "on" : ""} />)}
        </div>
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (!s.own) next(); }}>
          <section key={step}>
            <p className="mut small su-count">{course ? `step ${at + 1} of ${steps.length}` : "step 1"}</p>
            <h1 tabIndex={-1} className="caps">{s.title}</h1>
            {s.text && <p className="mut">{s.text}</p>}
            {s.body}
          </section>
          {problem && <p className="error" role="alert">{problem}</p>}
          <div className="row su-nav">
            {at > 0 && <button type="button" className="btn ghost" onClick={() => history.back()}>back</button>}
            {!s.own && <button className="btn accent">{at < steps.length - 1 ? "continue" : "finish"}</button>}
          </div>
        </form>
      </div>
    </Solo>
  );
}

const FILL = 4200;
/** Fills up while the answers are saved. It waits just before the end until they are. */
function Loading({ name, facts, saved }: { name: string; facts: [string, string[]][]; saved: boolean }) {
  const [pct, setPct] = useState(0);
  const ok = useRef(saved);
  const ring = useRef<SVGSVGElement>(null);
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ok.current = saved; }, [saved]);
  useEffect(() => {
    h1.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
    const quick = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = 0, last = performance.now(), id = 0;
    const tick = (now: number) => {
      shown = Math.min(ok.current ? 100 : 92, shown + (quick ? 100 : ((now - last) / FILL) * 100));
      last = now;
      setPct(Math.floor(shown));
      if (shown < 100) id = requestAnimationFrame(tick);
      else celebrate(ring.current, 1, 1);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
  const full = pct === 100;
  return (
    <div className="setup-page su-load">
      <div className="su-ring" role="progressbar" aria-label="getting your subjects ready" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <svg ref={ring} viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" /><circle className="on" cx="60" cy="60" r="54" pathLength={100} style={{ strokeDasharray: `${pct} 100`, opacity: pct ? 1 : 0 }} /></svg>
        <b aria-hidden="true">{pct}%</b>
      </div>
      <h1 tabIndex={-1} ref={h1} className="caps">{full ? `you're all set, ${name}` : "getting your subjects ready"}</h1>
      <dl>
        {facts.map(([k, v], i) => (
          <div key={k} data-on={pct >= ((i + 0.6) / facts.length) * 92 || undefined}>
            <dt>{k}</dt><dd>{v.map((x) => <span key={x} className="tag caps">{x}</span>)}</dd>
          </div>
        ))}
      </dl>
      {full ? <Link className="btn accent" href="/subjects">continue</Link> : <button className="btn accent" disabled>continue</button>}
    </div>
  );
}
