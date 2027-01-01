"use client";
import { useRef, useState } from "react";
import { Rich } from "./rich";
import { useToast } from "./client-bits";

type Props = { notes: string[]; defs: [string, string][]; formulas: string[]; keyTerms: string[] };
const TABS = ["notes", "lesson", "blurt"] as const;

export function StudyTabs(props: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("notes");
  const list = useRef<HTMLDivElement>(null);
  const move = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: TABS.length - 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const to = TABS[(TABS.indexOf(tab) + step) % TABS.length];
    setTab(to);
    list.current?.querySelector<HTMLElement>(`#tab-${to}`)?.focus();
  };
  return (
    <section>
      <div className="tabs" role="tablist" aria-label="ways to study" ref={list} onKeyDown={move}>
        {TABS.map((t) => (
          <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={tab === t ? `panel-${t}` : undefined} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="study">
        {tab === "notes" && <Notes {...props} />}
        {tab === "lesson" && <Lesson {...props} />}
        {tab === "blurt" && <Blurt {...props} />}
      </div>
    </section>
  );
}

function Notes({ notes, defs, formulas }: Props) {
  return (
    <div className="grid2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3 className="lc">summary</h3>
        <ul className="notes">{notes.map((n) => <li key={n}><Rich text={n} /></li>)}</ul>
      </div>
      <div className="stack">
        <div className="card">
          <h3 className="lc">key definitions</h3>
          <dl className="defs">
            {defs.map(([t, d]) => (
              <div key={t}><dt>{t}</dt><dd><Rich text={d} /></dd></div>
            ))}
          </dl>
        </div>
        {formulas.length > 0 && (
          <div className="card">
            <h3 className="lc">formulas</h3>
            {formulas.map((f) => <div key={f} className="formula"><Rich text={f} /></div>)}
          </div>
        )}
      </div>
    </div>
  );
}

function Lesson({ notes, defs, formulas }: Props) {
  const steps = [
    ...notes.map((n) => ({ kind: "idea", text: n })),
    ...defs.map(([t, d]) => ({ kind: "key term", text: `${t}: ${d}` })),
    ...formulas.map((f) => ({ kind: "formula", text: f })),
  ];
  const [i, setI] = useState(0);
  const [toast, say] = useToast();
  const next = () => {
    if (i < steps.length - 1) setI(i + 1);
    else say("lesson finished. try the blurt tab next");
  };
  return (
    <div className="card strong" style={{ minHeight: 280, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <span className="kicker lc">step {i + 1} of {steps.length} · {steps[i].kind}</span>
      <p key={i} style={{ fontSize: "clamp(1.2rem, 3vw, 1.7rem)", lineHeight: 1.35, animation: "up .5s var(--ease) both" }}>
        <Rich text={steps[i].text} />
      </p>
      <div className="row between">
        <button className="btn ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>back</button>
        <div aria-hidden="true" className="progress" style={{ flex: 1, maxWidth: 240 }}><span style={{ width: `${((i + 1) / steps.length) * 100}%` }} /></div>
        <button className="btn accent" onClick={next}>{i === steps.length - 1 ? "finish" : "next"}</button>
      </div>
      {toast}
    </div>
  );
}

// A key term counts as recalled when its main words (4+ letters) all appear in what the student wrote.
const words = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[\p{L}\p{N}]+/gu) ?? [];
function recalled(term: string, text: string) {
  const have = new Set(words(text));
  const need = words(term).filter((w) => w.length >= 4);
  const check = need.length ? need : words(term);
  return check.every((w) => have.has(w) || [...have].some((h) => h.startsWith(w.slice(0, Math.max(4, w.length - 2)))));
}

function Blurt({ keyTerms }: Props) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  const hits = keyTerms.filter((t) => recalled(t, text));
  const pct = keyTerms.length ? Math.round((hits.length / keyTerms.length) * 100) : 0;
  return (
    <div className="card">
      <p className="mut">Close your notes. Write down everything you remember about this topic, then check which key terms you recalled.</p>
      <label htmlFor="blurt" className="sr">your blurt</label>
      <textarea id="blurt" value={text} onChange={(e) => { setText(e.target.value); setChecked(false); }} placeholder="Start writing..." style={{ minHeight: 220 }} />
      <button className="btn accent" onClick={() => setChecked(true)} disabled={!text.trim()}>check</button>
      {checked && (
        <div style={{ marginTop: "1.5rem" }} aria-live="polite">
          <p style={{ fontSize: "2rem", fontWeight: 650, margin: 0 }} className="pop">{pct}%</p>
          <p className="mut small lc">of key terms recalled ({hits.length} of {keyTerms.length})</p>
          <div className="row">
            {keyTerms.map((t) => (hits.includes(t) ? <span key={t} className="tag hit">✓ {t}</span> : <span key={t} className="tag miss">{t}</span>))}
          </div>
        </div>
      )}
    </div>
  );
}
