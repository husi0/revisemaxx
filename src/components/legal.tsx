import { EMAIL, LEGAL_UPDATED, legalPage } from "@/lib/legal";
import { canAi } from "@/lib/services";
import { SITE } from "@/lib/site";

const withEmail = (s: string) =>
  s.split(EMAIL).flatMap((part, i) => (i ? [SITE.email ? <a key={i} href={`mailto:${SITE.email}`}>{SITE.email}</a> : "[contact email goes here]", part] : [part]));

export function Legal({ slug }: { slug: string }) {
  const page = legalPage("accounts", slug, canAi());
  return (
    <article className="mid prose">
      <span className="kicker">last updated {LEGAL_UPDATED}</span>
      <h1>{page.title.toLowerCase()}</h1>
      <div className="study">
        {page.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="lc">{s.heading}</h2>
            {s.body.map((b, i) => (typeof b === "string" ? <p key={i}>{withEmail(b)}</p> : <ul key={i}>{b.map((x) => <li key={x}>{withEmail(x)}</li>)}</ul>))}
          </section>
        ))}
      </div>
    </article>
  );
}
