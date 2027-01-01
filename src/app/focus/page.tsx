import type { Metadata } from "next";
import { Focus } from "@/components/tools";

export const metadata: Metadata = { title: "Focus timer" };

export default function Page() {
  return (
    <>
            <h1>focus timer</h1>
      <Focus />
    </>
  );
}
