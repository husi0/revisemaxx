import type { Metadata } from "next";
import { GUIDES } from "@/lib/guides";

export const metadata: Metadata = { title: "Guides" };

export default function Guides() {
  return (
    <>
            <h1>guides</h1>
      <nav className="row" aria-label="guides" style={{ marginBottom: "2.5rem" }}>
        {GUIDES.map((g) => <a key={g.slug} href={`#${g.slug}`} className="chip">{g.title.toLowerCase()}</a>)}
      </nav>
      <div className="stack">
        {GUIDES.map((g) => (
          <section key={g.slug} id={g.slug} className="card prose" style={{ scrollMarginTop: 90 }}>
            <h2>{g.title.toLowerCase()}</h2>
            <p className="mut">{g.intro}</p>
            <div className="grid2" style={{ alignItems: "start" }}>
              {g.sections.map((s) => (
                <div key={s.heading}>
                  <h3>{s.heading.toLowerCase()}</h3>
                  <ul className="study">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
                </div>
              ))}
            </div>
            {g.link && <p className="small mut">Official page: <a href={g.link} target="_blank" rel="noopener noreferrer">{new URL(g.link).hostname}</a></p>}
          </section>
        ))}
      </div>
    </>
  );
}
