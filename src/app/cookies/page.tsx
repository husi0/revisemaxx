import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Cookies" };

export default function Cookies() {
  return <Legal slug="cookies" />;
}
