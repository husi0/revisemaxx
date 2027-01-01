import { db } from "@/lib/db";
import { ReportBody, REPORT_DAYS } from "@/lib/reports";
import { allow, clientIp, sameOrigin } from "@/lib/security";

// Anyone can report a mistake. Nothing about the person is saved with it.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "bad origin" }, { status: 403 });
  const parsed = ReportBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "bad request" }, { status: 400 });
  if (!(await allow("report-ip", await clientIp())) || !(await allow("report-site", "all"))) return Response.json({ error: "too many" }, { status: 429 });
  const { page, ref, text } = parsed.data;
  // the words of the question are copied from the database, never taken from the sender
  const [kind, id] = ref.split(":");
  const topic = { select: { slug: true, subject: { select: { slug: true } } } } as const;
  const found =
    kind === "q" ? await db.question.findUnique({ where: { id }, select: { text: true, topic } })
    : kind === "c" ? await db.flashcard.findUnique({ where: { id }, select: { front: true, topic } })
    : null;
  const about = found ? ("text" in found ? found.text : found.front).slice(0, 500) : "";
  // a mixed set has its own page, so the topic comes from the question
  const place = found ? `/subjects/${found.topic.subject.slug}/${found.topic.slug}` : page;
  await db.report.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - REPORT_DAYS * 86_400_000) } } });
  await db.report.create({ data: { page: page.startsWith(place) ? page : place, ref: found ? ref : "", about, text } });
  return Response.json({ ok: true });
}
