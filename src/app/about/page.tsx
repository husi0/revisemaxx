import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "About us" };

export default function About() {
  return <Legal slug="about" />;
}
