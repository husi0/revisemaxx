"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ReportButton } from "./report";
import { Rich } from "./rich";
import { useToast } from "./client-bits";

type Card = { id: string; front: string; back: string; interval: number; due: boolean };
const RATINGS = ["again", "hard", "good", "easy"];

// A card counts as mastered once its review gap reaches three weeks.
const MASTERED = 21;

export function Flashcards({ cards, loggedIn, back }: { cards: Card[]; loggedIn: boolean; back: string }) {
  const [deck, setDeck] = useState(() => cards.filter((c) => c.due));
  const [intervals, setIntervals] = useState(() => Object.fromEntries(cards.map((c) => [c.id, c.interval])));
  const [flipped, setFlipped] = useState(false);
  const [toast, say] = useToast();
  const card = deck[0];
  const mastered = Object.values(intervals).filter((n) => n >= MASTERED).length;

  const rate = useCallback(
    async (rating: number) => {
      if (!card || !flipped) return;
      const res = await fetch("/api/flashcards/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ flashcardId: card.id, rating }) }).catch(() => null);
      if (!res?.ok) return say("that rating wasn't saved. check your connection and try again");
      const { interval } = (await res.json()) as { interval: number };
      setIntervals((x) => ({ ...x, [card.id]: interval }));
      say(`next review in ${interval} day${interval === 1 ? "" : "s"}`);
      setFlipped(false);
      // "again" puts the card back at the end of today's deck
      setDeck((d) => (rating === 1 ? [...d.slice(1), d[0]] : d.slice(1)));
    },
    [card, flipped, say],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.key === " " && (e.target as HTMLElement).closest("a, button, input, textarea, select"))) return;
      if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f); }
      else if (/^[1-4]$/.test(e.key)) rate(Number(e.key));
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [rate]);

  return (
    <div className="mid">
      <div className="card row between small" style={{ marginBottom: "1.5rem" }}>
        <span>{deck.length} due now · {cards.length} in this topic</span>
        <span>mastered {mastered} of {cards.length}</span>
        <div aria-hidden="true" className="progress" style={{ flexBasis: "100%" }}><span style={{ width: `${cards.length ? (mastered / cards.length) * 100 : 0}%` }} /></div>
      </div>
      {!loggedIn && <p className="mut small">You can practise without an account, but your schedule is only saved when you log in.</p>}
      {card ? (
        <>
          <div key={card.id} className={`flip ${flipped ? "on" : ""}`} onClick={() => setFlipped(!flipped)} aria-hidden="true">
            <div className="flip-inner">
              <div className="face card strong study"><Rich text={card.front} /></div>
              <div className="face back card strong study"><Rich text={card.back} /></div>
            </div>
          </div>
          <p className="sr" aria-live="polite">{flipped ? `answer: ${card.back}` : `card: ${card.front}`}</p>
          <button className="btn ghost" style={{ width: "100%", marginTop: "1rem" }} onClick={() => setFlipped(!flipped)}>
            {flipped ? "show the question" : "show the answer"}
          </button>
          <div className="rates">
            {RATINGS.map((r, i) => (
              <button key={r} className={`btn ${i === 2 ? "accent" : "ghost"}`} disabled={!flipped} onClick={() => rate(i + 1)}>
                {i + 1} {r}
              </button>
            ))}
          </div>
          <p className="mut small keys" style={{ marginTop: "1rem" }}>Space flips the card. Keys 1 to 4 rate it once it is flipped.</p>
          <ReportButton about={`c:${card.id}`} />
        </>
      ) : (
        <div className="card">
          <h3>all done for now.</h3>
          <p className="mut">No cards are due. They will come back when it is time to review them.</p>
          <div className="row">
            <button className="btn ghost" onClick={() => setDeck(cards)}>practise all anyway</button>
            <Link href={back} className="btn">back to topic</Link>
          </div>
        </div>
      )}
      {toast}
    </div>
  );
}
