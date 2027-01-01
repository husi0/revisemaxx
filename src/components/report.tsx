"use client";
import { useEffect } from "react";
import { mountReports } from "@/lib/report-ui";

/** Put once in the layout. It answers every report button on the page. */
export function Reports({ email }: { email: string }) {
  useEffect(
    () =>
      mountReports({
        async send(ref, text) {
          const res = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ page: location.pathname, ref, text }) });
          return res.ok ? "sent" : res.status === 429 ? "limit" : "failed";
        },
        instead: email && `You can also write to <a href="mailto:${email}">${email}</a>.`,
      }),
    [email],
  );
  return null;
}

export function ReportButton({ about = "" }: { about?: string }) {
  return <button type="button" className="linkbtn small report" data-report={about}>report a mistake</button>;
}
