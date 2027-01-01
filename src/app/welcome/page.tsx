import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { requireUser } from "@/lib/session";
import type { Exam, Level } from "@/lib/setup";
import { Setup } from "@/components/setup";

export const metadata: Metadata = { title: "Set up your account" };

export default async function Welcome() {
  const user = await requireUser();
  const subjects = await db.subject.findMany({ where: { programme: { not: "sat" } }, orderBy: { order: "asc" }, select: { slug: true, name: true, programme: true, group: true } });
  const exams = parse<Exam[]>(user.exams, []);
  return (
    <Setup
      name={user.name}
      today={new Date().toISOString().slice(0, 10)}
      subjects={subjects}
      saved={{
        programme: exams.length ? user.programme : "", // nothing is picked for them the first time
        grade: user.grade,
        exams,
        subjects: parse<string[]>(user.subjects, []),
        levels: parse<Record<string, Level>>(user.levels, {}),
        minutes: user.studyMinutes || 60,
        learning: parse<string[]>(user.learning, []),
      }}
    />
  );
}
