"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mid" style={{ padding: "4rem 0" }}>
      <span className="kicker">500</span>
      <h1>something went wrong</h1>
      <p className="mut">It's on our side, not yours. Try again in a moment.</p>
      <button className="btn accent" onClick={reset}>try again</button>
    </div>
  );
}
