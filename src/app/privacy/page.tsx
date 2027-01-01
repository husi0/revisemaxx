import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return <Legal slug="privacy" />;
}
