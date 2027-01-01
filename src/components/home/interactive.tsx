"use client";
import Link from "next/link";
import { useState } from "react";
import { burst } from "@/lib/fx";
import { Rich } from "../rich";

export type Sample = {
  q: string;
  options: string[];
  answer: number;
  explanation: string;
  srcName: string;
  srcHref: string;
  targetName: string;
  targetHref: string;
  targetSubject: string;
  users: number;
};

// One real ready-check question on the home page. Its answer is public on purpose: it is a demo.
export function SampleQuestion({ s }: { s: Sample }) {
  const [pick, setPick] = useState<number | null>(null);
  const right = pick === s.answer;
  return (
    <div className="demo-in">
    <div className="card strong demo" data-tilt role="group" aria-labelledby="demo-h">
      <p className="small mut" id="demo-h" style={{ margin: "0 0 .8rem" }}>
        From the ready check for <Link href={s.targetHref} className="study">{s.targetName}</Link> in DP {s.targetSubject}. This question tests{" "}
        <span className="study">{s.srcName}</span>, a Pre-DP topic.
      </p>
      <p className="study" style={{ fontSize: "1.15rem", fontWeight: 600 }}><Rich text={s.q} /></p>
      {s.options.map((o, i) => (
        <button
          key={i}
          className={`opt study ${pick === null ? "" : i === s.answer ? "right pop" : i === pick ? "wrong shake" : ""}`}
          onClick={(e) => { setPick(i); if (i === s.answer) burst(e.currentTarget); }}
          disabled={pick !== null}
        >
          <b>{"ABCD"[i]}</b>
          <span><Rich text={o} /></span>
        </button>
      ))}
      <p className="small study" aria-live="polite" style={{ minHeight: "3.2em", margin: 0 }}>
        {pick !== null && (
          <>
            {right ? (
              <><span className="ok">Secure.</span> {s.users} DP topics build on {s.srcName}, so that part will hold.</>
            ) : (
              <><span className="error">A gap.</span> <Rich text={s.explanation} /> Worth fixing before {s.targetName}.</>
            )}{" "}
            <Link href={s.srcHref}>Open {s.srcName}</Link>.
          </>
        )}
      </p>
    </div>
    </div>
  );
}
