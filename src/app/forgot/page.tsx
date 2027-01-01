import Link from "next/link";
import type { Metadata } from "next";
import { requestReset } from "@/app/actions/auth";
import { ActionForm } from "@/components/form";
import { Solo } from "@/components/solo";
import { canEmail } from "@/lib/email";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Reset password" };

export default function Forgot() {
  return (
    <Solo><div className="narrow">
      <h1>forgot your password?</h1>
      {!canEmail() ? (
        <p>This site can&apos;t send emails yet. Write to <a href={`mailto:${SITE.email}`}>{SITE.email}</a> from the email you signed up with, and we will help you get back in.</p>
      ) : (<>
      <p className="mut">Enter your email and we'll send you a link to choose a new one.</p>
      <ActionForm action={requestReset} submit="send reset link">
        <label htmlFor="email">email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </ActionForm>
      </>)}
      <p className="mut small" style={{ marginTop: "1rem" }}>Remembered it? <Link href="/login">Log in</Link></p>
    </div></Solo>
  );
}
