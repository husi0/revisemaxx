"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { getComments } from "@/app/actions/comments";
import { MAX_CHARS, textProblem, words } from "@/lib/ai";

const HEADINGS = ["What works", "What to fix first", "A question to think about"];

export function AiComments({ slug, criteria, loggedIn, perDay }: { slug: string; criteria: string[]; loggedIn: boolean; perDay: number }) {
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [out, setOut] = useState<{ text?: string; error?: string }>({});
  const [busy, start] = useTransition();
  const ask = () => {
    const error = textProblem(text);
    if (error) return setOut({ error });
    setOut({});
    start(async () => setOut(await getComments(slug, at, text).catch(() => ({ error: "That didn't work. Check your connection and try again." }))));
  };
  return (
    <section className="ai" aria-labelledby="ai-h">
      <h2 id="ai-h">get AI comments</h2>
      <p className="mut">Paste part of your draft and an AI will say what works and what to fix. It gives no mark and won&apos;t write for you. You get {perDay} a day.</p>
      {loggedIn ? (
        <form onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <label htmlFor="ai-c">criterion</label>
          <select id="ai-c" value={at} onChange={(e) => setAt(Number(e.target.value))}>
            {criteria.map((c, i) => <option key={c} value={i}>{c}</option>)}
          </select>
          <label htmlFor="ai-t">part of your draft</label>
          <textarea id="ai-t" rows={9} value={text} maxLength={MAX_CHARS} onChange={(e) => setText(e.target.value)} aria-describedby="ai-n" />
          <p id="ai-n" className="small mut">{words(text)} words. Leave out names, schools and anything private. Your text goes to Cloudflare, which runs the AI. We don&apos;t save it. <Link href="/privacy">Privacy policy</Link>.</p>
          <button className="btn accent" disabled={busy}>{busy ? "reading your draft..." : "get comments"}</button>
        </form>
      ) : (
        <p><Link className="btn accent" href={`/login?next=${encodeURIComponent(`/graders/${slug}`)}`}>log in to use it</Link></p>
      )}
      <div aria-live="polite">
        {out.error && <p className="error">{out.error}</p>}
        {out.text && (
          <div className="ai-out card">
            {out.text.split(/\n+/).map((line, i) => {
              const bare = line.replace(/[*#:]/g, "").trim();
              return HEADINGS.some((h) => h.toLowerCase() === bare.toLowerCase()) ? <h3 key={i} className="h3">{bare.toLowerCase()}</h3> : <p key={i}>{line.replace(/\*\*/g, "")}</p>;
            })}
          </div>
        )}
      </div>
      <p className="small mut">AI can be wrong, so check what it says with your teacher. Your school may have rules about using AI for coursework. Ask before you use this.</p>
    </section>
  );
}
