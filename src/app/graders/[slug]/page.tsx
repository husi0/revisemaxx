import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AiComments } from "@/components/ai-comments";
import { GRADERS, graderHtml, totalOf } from "@/lib/graders";
import { LIMITS } from "@/lib/security";
import { canAi } from "@/lib/services";
import { getUser } from "@/lib/session";

type Params = Promise<{ slug: string }>;
async function find(params: Params) {
  const { slug } = await params;
  return GRADERS.find((g) => g.slug === slug);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const g = await find(params);
  return g ? { title: `${g.name} grader`, description: `Check your ${g.name} against ${g.criteria.length} criteria, out of ${totalOf(g)}.` } : {};
}

export default async function Page({ params }: { params: Params }) {
  const g = await find(params);
  if (!g) notFound();
  return (
    <>
      <div data-soft dangerouslySetInnerHTML={{ __html: graderHtml(g, (p) => p) }} />
      {canAi() && <AiComments slug={g.slug} criteria={g.criteria.map((c) => c.name)} loggedIn={!!(await getUser())} perDay={LIMITS["ai-user"][0]} />}
    </>
  );
}
