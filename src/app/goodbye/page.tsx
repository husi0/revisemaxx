import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false } };

export default function Goodbye() {
  return (
    <div className="narrow">
      <h1>your account is deleted</h1>
      <p>Your details, scores and flashcard schedule are gone. You can keep using the notes, quizzes and flashcards without an account.</p>
      <Link href="/subjects" className="btn accent">see the subjects</Link>
    </div>
  );
}
