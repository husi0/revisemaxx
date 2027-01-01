import type { Metadata } from "next";
import { gradersHtml } from "@/lib/graders";

export const metadata: Metadata = { title: "Coursework graders", description: "Free checklists for the extended essay, TOK and internal assessments, criterion by criterion." };

export default function Graders() {
  return <div data-soft dangerouslySetInnerHTML={{ __html: gradersHtml((p) => p) }} />;
}
