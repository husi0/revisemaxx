"use client";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { setProgramme } from "@/lib/fx";
import { ProgrammeSeg, saveProgramme } from "./fx";

/** Programme, search and group. The list below follows each change; without JavaScript the form still submits. */
export function SubjectFilter({ programme, q, group, groups }: { programme: string; q: string; group: string; groups: string[] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef(0);
  const apply = (keepGroup: boolean) => {
    const f = new FormData(form.current!), to = new URLSearchParams({ programme: String(f.get("programme")) });
    const text = String(f.get("q") ?? "").trim(), g = String(f.get("group") ?? "");
    if (text) to.set("q", text);
    if (g && keepGroup) to.set("group", g);
    router.replace(`/subjects?${to}`, { scroll: false });
  };
  return (
    <form
      ref={form}
      role="search"
      style={{ marginBottom: "2.5rem" }}
      onSubmit={(e) => { e.preventDefault(); clearTimeout(timer.current); apply(true); }}
      onChange={(e) => {
        const t = e.target as unknown as HTMLInputElement;
        clearTimeout(timer.current);
        if (t.name === "q") { timer.current = window.setTimeout(() => apply(true), 250); return; }
        if (t.name === "programme" && t.value !== "all") { saveProgramme(t.value); setProgramme(t.value); }
        apply(t.name === "group");
      }}
    >
      <ProgrammeSeg name="programme" value={programme} withAll />
      <div>
        <label htmlFor="q">search subjects and topics</label>
        <input id="q" name="q" defaultValue={q} maxLength={100} placeholder="for example: osmosis, quadratics, tok" autoComplete="off" />
      </div>
      {groups.length > 1 && (
        <fieldset className="groups" key={programme}>
          <legend className="sr">subject group</legend>
          {["", ...groups].map((g) => (
            <label key={g} className="chip check">
              <input type="radio" name="group" value={g} defaultChecked={g === group} />
              {g || "all groups"}
            </label>
          ))}
        </fieldset>
      )}
    </form>
  );
}
