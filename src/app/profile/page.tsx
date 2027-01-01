import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { requireUser } from "@/lib/session";
import { getBadges } from "@/lib/progress";
import { initial } from "@/lib/rules";
import { deleteAccount, updateProfile } from "@/app/actions/profile";
import { ActionForm } from "@/components/form";
import { ProgrammeSeg } from "@/components/fx";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile() {
  const user = await requireUser();
  const [subjects, badges] = await Promise.all([
    db.subject.findMany({ orderBy: { order: "asc" }, select: { slug: true, name: true, programme: true } }),
    getBadges(user.id),
  ]);
  const mine = new Set(parse<string[]>(user.subjects, []));
  // your own subjects on top, then the rest of your programme
  const rank = (s: { slug: string; programme: string }) => (mine.has(s.slug) ? 0 : s.programme === user.programme ? 1 : 2);
  subjects.sort((a, b) => rank(a) - rank(b));
  return (
    <>
      <div className="row" style={{ flexWrap: "nowrap", marginBottom: "2rem" }}>
        <span className="avatar" aria-hidden="true">{initial(user.name)}</span>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: "2.2rem", margin: 0 }}>{user.name.toLowerCase()}</h1>
          <p className="mut small" style={{ margin: 0, overflowWrap: "anywhere" }}>{user.email}{user.googleId && " · signs in with Google"}</p>
        </div>
      </div>
      <div className="grid2" style={{ alignItems: "start" }}>
        <ActionForm action={updateProfile} submit="save profile">
          <label htmlFor="name">first name or nickname</label>
          <input id="name" name="name" autoComplete="nickname" defaultValue={user.name} required maxLength={80} />
          <span className="label" aria-hidden="true">programme</span>
          <ProgrammeSeg name="programme" value={user.programme} />
          <fieldset className="plain">
            <legend className="label">my subjects</legend>
            <div className="picklist" tabIndex={0} role="group" aria-label="list of subjects">
              {subjects.map((s) => (
                <label key={s.slug} className="check">
                  <input type="checkbox" name="subjects" value={s.slug} defaultChecked={mine.has(s.slug)} />
                  <span>{s.name} <span className="mut small">{s.programme}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        </ActionForm>
        <div className="stack">
          <div className="card">
            <h2 className="h3">badges</h2>
            {badges.map((b) => (
              <div key={b.id} className={`row between${b.earned ? "" : " mut"}`}>
                <span>{b.label}</span><span className="small mut">{b.earned ? "earned" : b.progress}</span>
              </div>
            ))}
          </div>
          <div className="card">
            <h2 className="h3">your setup</h2>
            <p className="mut">Change your programme, exams, subjects and levels, study hours or how you learn best.</p>
            <Link className="btn ghost" href="/welcome">change it</Link>
          </div>
          <div className="card">
            <h2 className="h3">your data</h2>
            <p className="mut">Download everything we keep about you as one file.</p>
            <a className="btn ghost" href="/api/account/export" download>download my data</a>
          </div>
          <details className="card">
            <summary>delete my account</summary>
            <p style={{ marginTop: "1rem" }}>This deletes your account, your scores, your study plan and your flashcard schedule straight away. It can&apos;t be undone.</p>
            <ActionForm action={deleteAccount} submit="delete my account" className="stack" danger>
              {user.passwordHash ? (
                <>
                  <label htmlFor="confirm">your password, to confirm</label>
                  <input id="confirm" name="password" type="password" autoComplete="current-password" required />
                </>
              ) : (
                <>
                  <label htmlFor="confirm">type the word delete, to confirm</label>
                  <input id="confirm" name="confirm" autoComplete="off" autoCapitalize="none" required />
                </>
              )}
            </ActionForm>
          </details>
        </div>
      </div>
    </>
  );
}
