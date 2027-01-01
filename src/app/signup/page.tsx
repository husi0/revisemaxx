import Link from "next/link";
import type { Metadata } from "next";
import { dropGoogle } from "@/app/actions/auth";
import { GoogleButton } from "@/components/google-button";
import { SignupForm } from "@/components/signup";
import { Solo } from "@/components/solo";
import { readAge, readGoogleUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign up" };

export default async function Signup() {
  const [age, google] = await Promise.all([readAge(), readGoogleUser()]);
  if (age === "under-13")
    return (
      <Solo>
        <div className="narrow">
          <h1>you can start right away</h1>
          <p>We can&apos;t make an account for you, but you don&apos;t need one. All the notes, quizzes and flashcards are open.</p>
          <Link href="/subjects" className="btn accent">pick a subject</Link>
        </div>
      </Solo>
    );
  return (
    <Solo right={<Link href="/login" className="btn ghost sm">log in</Link>}>
      <div className="narrow signup">
        <SignupForm key={google ? "google" : "email"} google={google ? { email: google.email, name: google.name } : undefined} googleButton={!google && <GoogleButton label="Sign up with Google" />} />
        {google && <form action={dropGoogle} style={{ marginTop: "1rem" }}><button className="btn ghost sm">use a different email</button></form>}
      </div>
    </Solo>
  );
}
