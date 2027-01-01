import Link from "next/link";
import { chooseLevel } from "@/app/actions/level";
import { levelNote, levelPair, type Shown } from "@/lib/levels";

const NAMES: [Shown, string][] = [["SL", "standard level"], ["HL", "higher level"]];

/** SL or HL for one DP subject. It is saved for an account; without one it stays in the address. */
export function LevelSwitch({ subject, topics, level, saved }: { subject: string; topics: { name: string }[]; level: Shown | ""; saved: boolean }) {
  const pair = levelPair(subject);
  const on = pair ? (pair.SL === subject ? "SL" : "HL") : level;
  const face = ([l, long]: [Shown, string]) => <><b>{l}</b><span>{long}</span></>;
  return (
    <div className="levels">
      <form action={chooseLevel.bind(null, subject)}><div className="lv" role="group" aria-label="your level" data-on={on || undefined}>
        {NAMES.map((n) =>
          pair ? <Link key={n[0]} href={`/subjects/${pair[n[0]]}`} aria-current={on === n[0] ? "page" : undefined}>{face(n)}</Link>
          : saved ? <button key={n[0]} name="level" value={n[0]} aria-pressed={on === n[0]}>{face(n)}</button>
          : <Link key={n[0]} href={`/subjects/${subject}?level=${n[0].toLowerCase()}`} replace scroll={false} aria-current={on === n[0] ? "true" : undefined}>{face(n)}</Link>)}
      </div></form>
      <p className="mut small" role="status">{levelNote(subject, topics, on)}</p>
    </div>
  );
}
