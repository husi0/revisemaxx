import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Terms and conditions" };

export default function Terms() {
  return <Legal slug="terms" />;
}
