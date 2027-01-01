"use client";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { signup, type SignupState } from "@/app/actions/auth";
import { PASSWORD_HINT, ageBand, passwordProblem } from "@/lib/rules";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The account first, then the birthday. Nothing is sent before the birthday is known, and for a child under 13 only the birthday is. */
export function SignupForm({ google, googleButton }: { google?: { email: string; name: string }; googleButton?: React.ReactNode }) {
  const [part, setPart] = useState<"account" | "birth">("account");
  const [password, setPassword] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [problem, setProblem] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const moved = useRef(false);
  const [state, run, busy] = useActionState(async (s: SignupState, f: FormData): Promise<SignupState> => {
    try {
      return await signup(s, f);
    } catch (e) {
      unstable_rethrow(e);
      return { error: "That didn't go through. Check your connection and try again." };
    }
  }, undefined);
  const band = year.length === 4 ? ageBand(Number(month || NaN), Number(year)) : null;
  const parent = band === "13-15" || state?.parent;
  const error = problem || (!busy && state?.at !== (part === "account" ? "birth" : "account") ? state?.error : "");

  const show = (to: typeof part) => { moved.current = true; setProblem(""); setPart(to); };
  // an answer about the email or password belongs on the first screen
  useEffect(() => { if (state?.at === "account") { moved.current = true; setPart("account"); } }, [state]);
  useEffect(() => {
    if (!moved.current) return;
    scrollTo({ top: 0, behavior: "instant" });
    form.current?.querySelector<HTMLElement>("section:not([hidden]) h1")?.focus({ preventScroll: true });
  }, [part]);

  return (
    <form
      ref={form}
      className="card su-form"
      data-back={part === "account" && moved.current ? true : undefined}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        const inputs = e.currentTarget.querySelectorAll<HTMLInputElement>("section:not([hidden]) :is(input, select)");
        if (![...inputs].every((i) => i.reportValidity())) return;
        if (part === "account") {
          const wrong = google ? null : passwordProblem(password);
          return wrong ? setProblem(wrong) : show("birth");
        }
        if (!band) return setProblem("Enter the month and year you were born.");
        setProblem("");
        const data = new FormData(e.currentTarget);
        if (band === "under-13") for (const k of ["name", "email", "password"]) data.delete(k);
        startTransition(() => run(data));
      }}
    >
      <section hidden={part !== "account"}>
        <h1 tabIndex={-1}>create your account</h1>
        {googleButton}
        <label htmlFor="name">first name or nickname</label>
        <input id="name" name="name" autoComplete="nickname" required defaultValue={google?.name} maxLength={80} />
        {google ? (
          <>
            <input type="hidden" name="google" value="yes" />
            <span className="label">email, from google</span>
            <p className="study" style={{ overflowWrap: "anywhere" }}>{google.email}</p>
          </>
        ) : (
          <>
            <label htmlFor="email">email</label>
            <input id="email" name="email" type="email" autoComplete="email" required maxLength={200} />
            <label htmlFor="password">password</label>
            <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} aria-describedby="pwhint" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p id="pwhint" className="mut small" style={{ marginTop: "-.5rem" }}>Use {PASSWORD_HINT}.</p>
          </>
        )}
      </section>
      <section hidden={part !== "birth"}>
        <h1 tabIndex={-1}>when were you born?</h1>
        <p className="mut">We use this to set up the right kind of account. We don&apos;t keep the date.</p>
        <div className="two">
          <div>
            <label htmlFor="month">month</label>
            <select id="month" name="month" required value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="" disabled>Choose</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="year">year</label>
            <input id="year" name="year" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required title="Four digits" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
        </div>
        {parent && (
          <label className="check">
            <input type="checkbox" name="parent" value="yes" required />
            <span>My parent or guardian has seen the privacy policy and agrees that I can make an account.</span>
          </label>
        )}
        <p className="mut small">By making an account you agree to the <Link href="/terms">terms</Link>. The <Link href="/privacy">privacy policy</Link> says what we keep and why.</p>
      </section>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        {part === "birth" && <button type="button" className="btn ghost" onClick={() => show("account")}>back</button>}
        <button className="btn accent grow" disabled={busy}>{busy ? "one moment" : part === "account" ? "continue" : "make my account"}</button>
      </div>
    </form>
  );
}
