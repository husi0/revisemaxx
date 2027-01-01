"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { scan, setProgramme, start } from "@/lib/fx";
import { isProgramme, motif, PROGRAMMES, type Programme } from "@/lib/worlds";

export function saveProgramme(p: string) {
  document.cookie = `programme=${p};path=/;max-age=31536000;samesite=lax`;
}
/** The programme a page belongs to: its subject, then the one in the address, then the student's choice. */
function programmeHere(): string {
  const subject = location.pathname.match(/^\/subjects\/(pre-dp|myp|dp|sat)-/)?.[1];
  const asked = location.pathname === "/subjects" ? new URLSearchParams(location.search).get("programme") : null;
  const saved = document.cookie.match(/(?:^|; )programme=([^;]+)/)?.[1];
  return subject ?? (isProgramme(asked) ? asked : null) ?? saved ?? document.documentElement.dataset.saved ?? "pre-dp";
}

/** Sits in the template, so it runs after every page is drawn. */
export function PageFx() {
  const router = useRouter();
  useEffect(() => {
    start((p, link) => {
      saveProgramme(p);
      if (link) { link.event.preventDefault(); router.push(link.href); }
    });
    setProgramme(programmeHere());
    scan();
    // links inside drawn HTML move between pages without a reload
    const soft = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>("[data-soft] a, .map-out a");
      const to = a?.getAttribute("href");
      if (!to?.startsWith("/") || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      router.push(to);
    };
    document.addEventListener("click", soft);
    return () => document.removeEventListener("click", soft);
  }, [router]);
  return null;
}

export function Motif({ p }: { p: string }) {
  return isProgramme(p) ? <span className="motif-box" dangerouslySetInnerHTML={{ __html: motif(p) }} /> : null;
}

/** A sliding choice of one programme, as radio buttons so arrow keys and forms work. */
export function ProgrammeSeg({ name, value, withAll }: { name: string; value: string; withAll?: boolean }) {
  return (
    <fieldset className={`seg${withAll ? " big with-all" : ""}`}>
      <legend className="sr">programme</legend>
      {PROGRAMMES.map((p: Programme) => (
        <label key={p}>
          <input type="radio" name={name} value={p} defaultChecked={p === value} />
          <Motif p={p} />
          <span>{p}</span>
        </label>
      ))}
      {withAll && (
        <label>
          <input type="radio" name={name} value="all" defaultChecked={value === "all"} />
          <span>all</span>
        </label>
      )}
    </fieldset>
  );
}
