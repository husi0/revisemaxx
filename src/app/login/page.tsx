import Link from "next/link";
import type { Metadata } from "next";
import { login } from "@/app/actions/auth";
import { ActionForm } from "@/components/form";
import { Solo } from "@/components/solo";
import { GoogleButton } from "@/components/google-button";
import { readGoogleUser } from "@/lib/session";

export const metadata: Metadata = { title: "Log in" };

const NOTES: Record<string, string> = {
  stopped: "You left Google before finishing. Try again, or use your email and password.",
  failed: "Signing in with Google didn't work this time. Try again, or use your email and password.",
  off: "Signing in with Google isn't ready yet. Use your email and password.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; google?: string }> }) {
  const { next, google } = await searchParams;
  const connect = google === "connect" ? await readGoogleUser() : null;
  return (
    <Solo><div className="narrow">
      <h1>{connect ? "connect google" : "log in"}</h1>
      {connect && <p>You already have an account with <strong className="study">{connect.email}</strong>. Enter its password once. After that, the Google button logs you in.</p>}
      {google && Object.hasOwn(NOTES, google) && <p className="error" role="alert">{NOTES[google]}</p>}
      {!connect && <GoogleButton next={next} />}
      <ActionForm action={login} submit={connect ? "connect and log in" : "log in"}>
        <input type="hidden" name="next" value={next ?? ""} />
        {connect && <input type="hidden" name="connect" value="yes" />}
        <label htmlFor="email">email</label>
        <input id="email" name="email" type="email" autoComplete="email" defaultValue={connect?.email} readOnly={!!connect} required />
        <div className="row between label-row">
          <label htmlFor="password">password</label>
          <Link href="/forgot" className="small">Forgot password?</Link>
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </ActionForm>
      <p className="mut small" style={{ marginTop: "1rem" }}>
        New here? <Link href="/signup">Make an account</Link>
      </p>
    </div></Solo>
  );
}
