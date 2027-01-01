import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { parse } from "@/lib/data";
import { getUser } from "@/lib/session";
import { subjectLabel } from "@/lib/ready";
import { planTopics } from "@/lib/results";
import { PlanForm, PlanView } from "@/components/planner";

export const metadata: Metadata = { title: "Study planner" };
export const dynamic = "force-dynamic";

export default async function PlannerPage() {
  const user = await getUser();
  const intro = (
    <>
      <h1>study planner</h1>
      <p className="lead mid">Say when your exams are and how long you can study. You get a plan for every day that starts with your weak topics, brings each topic back for review and leaves room for mock exams.</p>
    </>
  );
  if (!user)
    return (
      <>
        {intro}
        <p className="mut mid">The plan is built from your own results, so it needs an account.</p>
        <div className="row"><Link className="btn accent" href="/signup">sign up</Link><Link className="btn ghost" href="/login?next=/planner">log in</Link></div>
      </>
    );
  const [plan, subjects] = await Promise.all([
    db.studyPlan.findUnique({ where: { userId: user.id } }),
    db.subject.findMany({ orderBy: { order: "asc" }, select: { slug: true, name: true, programme: true } }),
  ]);
  const chosen = plan ? parse<string[]>(plan.subjects, []) : parse<string[]>(user.subjects, []).filter((s) => subjects.find((x) => x.slug === s)?.programme === user.programme);
  const topics = plan ? await planTopics(user.id, chosen, parse(user.levels, {})) : [];
  const list = subjects.map((s) => ({ slug: s.slug, name: s.name.toLowerCase(), label: subjectLabel(s), programme: s.programme }));
  const saved = plan && { examDate: plan.examDate, minutes: plan.minutes, daysOff: parse<number[]>(plan.daysOff, []) };
  return (
    <>
      {intro}
      {saved && <PlanView plan={saved} topics={topics} subjects={list} />}
      <PlanForm key={JSON.stringify(plan)} plan={saved} chosen={chosen} subjects={list} programme={user.programme} />
    </>
  );
}
