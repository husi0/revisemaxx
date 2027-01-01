import type { Metadata } from "next";
import { Legal } from "@/components/legal";

export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  return (
    <>
      <Legal slug="contact" />
      <button type="button" className="btn accent" data-report="" style={{ marginTop: "1.5rem" }}>report a mistake</button>
    </>
  );
}
