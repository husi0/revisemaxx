"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { leaving } from "./page-skeleton";
import { atLevel, isHl, type Shown } from "@/lib/levels";
import { KINDS, LENGTHS, MOCK_LENGTHS, WHICH, ofKind, type Kind, type Which } from "@/lib/practice";

export type SetupTopic = { slug: string; name: string; label: string; heading: string; questions: (string | number)[][] };
const PROGRAMMES = ["pre-dp", "myp", "dp", "sat"];

/** A row of buttons where one is chosen. */
function Choice<T extends string | number>({ name, legend, options, value, onChange }: { name: string; legend: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset className="plain">
      <legend className="label">{legend}</legend>
      <div className="row" style={{ gap: ".5rem" }}>
        {options.map(([v, label]) => (
          <label key={v} className="chip check">
            <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function PracticeSetup({ subject, subjects, topics: every, picked, levels, level: first, mock, loggedIn }: {
  subject: string; subjects: { slug: string; name: string; programme: string }[]; topics: SetupTopic[]; picked: string[]; levels: boolean; level: Shown; mock: boolean; loggedIn: boolean;
}) {
  const router = useRouter();
  // a topic asked for by name stays, also when it is an HL one
  const [level, setLevel] = useState<Shown>(every.some((t) => picked.includes(t.slug) && isHl(t.name)) ? "HL" : first);
  const topics = atLevel(subject, every, level);
  const [on, setOn] = useState<string[]>(picked.filter((p) => every.some((t) => t.slug === p)));
  const [mode, setMode] = useState<"practice" | "mock">(mock ? "mock" : "practice");
  const [kind, setKind] = useState<Kind>("both");
  const [which, setWhich] = useState<Which>("any");
  const [size, setSize] = useState({ practice: 20, mock: 40 });

  const headings = [...new Set(topics.map((t) => t.heading))];
  const chosen = on.length ? topics.filter((t) => on.includes(t.slug)) : topics;
  const pool = chosen.flatMap((t) => t.questions).filter(([type, , state]) => ofKind(String(type), kind) && (mode === "mock" || which === "any" || which === state));
  const marks = pool.reduce((a, q) => a + Number(q[1]), 0);
  const toggle = (slugs: string[], add: boolean) => setOn((x) => (add ? [...new Set([...x, ...slugs])] : x.filter((s) => !slugs.includes(s))));

  return (
    <form action="/practice/run" className="setup">
      <div className="card">
        <label htmlFor="subject">subject</label>
        <select id="subject" name="s" value={subject} onChange={(e) => { const to = `/practice?s=${e.target.value}${mode === "mock" ? "&mode=mock" : ""}`; router.push(to); leaving(to); }}>
          {PROGRAMMES.map((p) => (
            <optgroup key={p} label={p}>
              {subjects.filter((s) => s.programme === p).map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            </optgroup>
          ))}
        </select>
        {levels && (
          <div className="caps-row" style={{ marginTop: "1rem" }}>
            <Choice name="level" legend="your level" options={[["SL", "SL"], ["HL", "HL"]]} value={level} onChange={(l) => { setLevel(l); if (l === "SL") setOn((x) => x.filter((s) => !every.some((t) => t.slug === s && isHl(t.name)))); }} />
          </div>
        )}
        <fieldset className="plain" style={{ marginTop: "1rem" }}>
          <legend className="label">topics</legend>
          <p className="mut small">{on.length ? `${on.length} picked.` : "Pick some, or leave them all empty to use every topic."}{" "}
            {on.length > 0 && <button type="button" className="linkbtn" onClick={() => setOn([])}>clear</button>}
          </p>
          {headings.map((h) => {
            const group = topics.filter((t) => t.heading === h);
            const all = group.every((t) => on.includes(t.slug));
            return (
              <div key={h} style={{ marginBottom: "1rem" }}>
                {h && (
                  <p className="row" style={{ gap: ".7rem", margin: "0 0 .5rem" }}>
                    <strong className="lc">{h}</strong>
                    <button type="button" className="linkbtn small" onClick={() => toggle(group.map((t) => t.slug), !all)}>{all ? "clear" : "pick"} all of {h.toLowerCase()}</button>
                  </p>
                )}
                <div className="row" style={{ gap: ".5rem" }}>
                  {group.map((t) => (
                    <label key={t.slug} className="chip check study">
                      <input type="checkbox" name="t" value={t.slug} checked={on.includes(t.slug)} onChange={(e) => toggle([t.slug], e.target.checked)} />
                      {t.label}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </fieldset>
      </div>
      <div className="card">
        <Choice name="mode" legend="how" options={[["practice", "one at a time"], ["mock", "timed mock exam"]]} value={mode} onChange={setMode} />
        <Choice name="kind" legend="kind of question" options={KINDS} value={kind} onChange={setKind} />
        {mode === "practice" && loggedIn && <Choice name="which" legend="which ones" options={WHICH} value={which} onChange={setWhich} />}
        <Choice
          name="marks"
          legend="length"
          options={(mode === "mock" ? MOCK_LENGTHS : LENGTHS).map((n) => [n, mode === "mock" ? `${n} minutes` : `${n} marks`])}
          value={size[mode]}
          onChange={(n) => setSize((x) => ({ ...x, [mode]: n }))}
        />
        <p className="mut small" role="status">
          {!pool.length ? "No questions fit these choices." : marks < size[mode] ? `Only ${marks} marks fit these choices, so the set will be shorter.` : `${pool.length} questions fit. You get a fresh mix each time.`}
        </p>
        <button className="btn accent" disabled={!pool.length}>{mode === "mock" ? "start the mock exam" : "start practising"}</button>
      </div>
    </form>
  );
}
