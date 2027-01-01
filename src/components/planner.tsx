"use client";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useMemo, useState } from "react";
import { deletePlan, savePlan } from "@/app/actions/planner";
import { MINUTES, PLAN_LIMIT_DAYS, TASK_LABEL, WEEKDAYS, buildPlan, dayName, localDay, planSummary, type PlanDay, type PlanTopic, type Task } from "@/lib/practice";

type Saved = { examDate: string; minutes: number; daysOff: number[] };
type Subject = { slug: string; name: string; label: string; programme: string };
type Topic = PlanTopic & { slug: string; name: string; at: string | null };
const PROGRAMMES = ["pre-dp", "myp", "dp", "sat"];

export function PlanView({ plan, topics, subjects }: { plan: Saved; topics: Topic[]; subjects: Subject[] }) {
  // the day comes from the student's own clock, so the plan is drawn after the page has loaded
  const [today, setToday] = useState("");
  useEffect(() => setToday(localDay()), []);
  const marked = useMemo(() => topics.map((t) => ({ ...t, today: !!t.at && localDay(new Date(t.at)) === today })), [topics, today]);
  const p = useMemo(() => (today ? buildPlan(marked, today, plan.examDate, plan.minutes, plan.daysOff) : null), [marked, today, plan]);
  if (!p) return <p className="mut">Working out your plan.</p>;

  const topic = (key: string) => topics.find((t) => t.key === key)!;
  const subject = (slug: string) => subjects.find((s) => s.slug === slug)?.label ?? slug;
  const href = (t: Task) => {
    if (t.kind === "mock") return `/practice/run?s=${t.subject}&mode=mock&marks=${t.minutes >= 60 ? 60 : 20}`;
    const { slug } = topic(t.topic!);
    return t.kind === "learn" ? `/subjects/${t.subject}/${slug}` : `/practice/run?s=${t.subject}&t=${slug}&marks=20`;
  };
  const row = (t: Task, i: number) => (
    <li key={i}>
      <Link href={href(t)} prefetch={false}>
        <span className="study">{t.topic ? topic(t.topic).name : `${t.minutes >= 60 ? 60 : 20} minute paper`}</span>
        <span className="mut small" style={{ display: "block" }}>{subject(t.subject)}</span>
      </Link>
      <span className="tag">{TASK_LABEL[t.kind]} · {t.minutes} min</span>
    </li>
  );
  const dayCard = (d: PlanDay) => (
    <section key={d.date} className="card" aria-labelledby={`d-${d.date}`}>
      <h3 id={`d-${d.date}`}>{dayName(d.date)}</h3>
      {d.tasks.length ? <ul className="plist">{d.tasks.map(row)}</ul> : <p className="mut small">Nothing planned.</p>}
    </section>
  );
  const first = p.days[0]?.date === today ? p.days[0] : null;
  const next = p.days.slice(first ? 1 : 0);
  const done = marked.filter((t) => t.today);

  return (
    <>
      {today < plan.examDate && <div className="mid">{planSummary(p, plan.examDate, today).map((s) => <p key={s} className="mut" style={{ margin: "0 0 .3rem" }}>{s}</p>)}</div>}
      {today >= plan.examDate ? (
        <p>Your exam date has come. Good luck. Pick a new date below to plan again.</p>
      ) : (
        <>
          <section className="card strong" style={{ margin: "1.5rem 0" }} aria-labelledby="today-h">
            <h2 id="today-h">today</h2>
            {first?.tasks.length ? <ul className="plist">{first.tasks.map(row)}</ul> : <p className="mut">{first ? "Nothing left for today." : "A day off."}</p>}
            {done.length > 0 && <p className="mut small">Practised today: {done.slice(0, 5).map((t) => t.name).join(", ")}{done.length > 5 ? ` and ${done.length - 5} more` : ""}.</p>}
          </section>
          {next.length > 0 && <h2>next days</h2>}
          <div className="grid2" style={{ alignItems: "start" }}>{next.slice(0, 6).map(dayCard)}</div>
          {next.length > 6 && (
            <details style={{ margin: "1.5rem 0" }}>
              <summary>the rest of the plan, {next.length - 6} more {next.length === 7 ? "day" : "days"}</summary>
              <div className="grid2" style={{ alignItems: "start", marginTop: "1rem" }}>{next.slice(6).map(dayCard)}</div>
            </details>
          )}
          <p className="mut small mid">The plan is worked out again from your latest results every time you open this page, so a missed day never piles up. A topic is weak below 60% and secure from 80%.</p>
        </>
      )}
    </>
  );
}

export function PlanForm({ plan, chosen, subjects, programme }: { plan: Saved | null; chosen: string[]; subjects: Subject[]; programme: string }) {
  const [state, action, busy] = useActionState(savePlan, undefined);
  const [range, setRange] = useState<{ min?: string; max?: string }>({});
  useEffect(() => {
    const now = new Date();
    const at = (n: number) => localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
    setRange({ min: at(1), max: at(PLAN_LIMIT_DAYS) });
  }, []);
  return (
    <section className="card" style={{ marginTop: "2rem" }} aria-labelledby="plan-form-h">
      <h2 id="plan-form-h">{plan ? "change your plan" : "make your plan"}</h2>
      {/* sent by hand, because React empties a form after its action and an error would lose every choice */}
      <form onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
        <div className="two">
          <div>
            <label htmlFor="examDate">first exam</label>
            <input id="examDate" name="examDate" type="date" required defaultValue={plan?.examDate} {...range} />
          </div>
          <div>
            <label htmlFor="minutes">time each day</label>
            <select id="minutes" name="minutes" defaultValue={plan?.minutes ?? 60}>
              {MINUTES.map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </div>
        </div>
        <fieldset className="plain">
          <legend className="label">days off</legend>
          <div className="row" style={{ gap: ".5rem" }}>
            {WEEKDAYS.map(([n, name]) => <label key={n} className="chip check"><input type="checkbox" name="off" value={n} defaultChecked={plan?.daysOff.includes(n)} />{name}</label>)}
          </div>
        </fieldset>
        <fieldset className="plain">
          <legend className="label">subjects</legend>
          {PROGRAMMES.map((p) => {
            const list = subjects.filter((s) => s.programme === p);
            return (
              <details key={p} open={p === programme || list.some((s) => chosen.includes(s.slug))} style={{ marginBottom: ".6rem" }}>
                <summary>{p}</summary>
                <div className="row" style={{ gap: ".5rem", marginTop: ".5rem" }}>
                  {list.map((s) => <label key={s.slug} className="chip check"><input type="checkbox" name="subjects" value={s.slug} defaultChecked={chosen.includes(s.slug)} />{s.name}</label>)}
                </div>
              </details>
            );
          })}
        </fieldset>
        {state?.error && <p className="error" role="alert">{state.error}</p>}
        <button className="btn accent" disabled={busy}>{plan ? "update the plan" : "make the plan"}</button>
      </form>
      {plan && <form action={deletePlan} style={{ marginTop: ".8rem" }}><button className="linkbtn small">delete the plan</button></form>}
    </section>
  );
}
