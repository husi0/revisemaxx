import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mid" style={{ padding: "4rem 0" }}>
      <span className="kicker">404</span>
      <h1>this page isn’t here</h1>
      <p className="mut">The link may be old or mistyped.</p>
      <Link href="/subjects" className="btn accent">browse subjects</Link>
    </div>
  );
}
