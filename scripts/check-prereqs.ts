// Checks the ready-check map: every earlier topic exists, every question number exists,
// no topic lists itself, and the links never loop back. Prints the number of problems.
import fs from "node:fs";
import path from "node:path";
import { PREREQS, prereqsFor, allLinks } from "../src/lib/prerequisites";
import { slugify } from "../src/lib/curriculum";

type T = { name: string; mcq: unknown[] };
const dir = path.join(__dirname, "..", "content");
const topics = new Map<string, T>();
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as { slug: string; topics: T[] };
  for (const t of d.topics) topics.set(`${d.slug}/${slugify(t.name)}`, t);
}
const problems: string[] = [];
for (const [subject, map] of Object.entries(PREREQS)) {
  for (const name of Object.keys(map)) {
    const key = `${subject}/${slugify(name)}`;
    if (!topics.has(key)) problems.push(`MISSING TOPIC ${key}`);
    for (const p of prereqsFor(subject, name)) {
      const pk = `${p.subject}/${p.topic}`;
      const t = topics.get(pk);
      if (!t) { problems.push(`MISSING PREREQ ${pk} (for ${key})`); continue; }
      if (pk === key) problems.push(`SELF ${key}`);
      if (p.subject.startsWith("dp-") && p.subject !== subject) problems.push(`OTHER DP SUBJECT ${pk} (for ${key})`);
      for (const i of p.questions ?? []) if (!(i >= 0 && i < t.mcq.length)) problems.push(`BAD QUESTION ${pk}#${i} (for ${key})`);
    }
  }
}
// loops: follow DP-to-DP links
const next = new Map<string, string[]>();
for (const l of allLinks()) {
  const a = `${l.to.subject}/${l.to.topic}`, b = `${l.from.subject}/${l.from.topic}`;
  next.set(a, [...(next.get(a) ?? []), b]);
}
const seen = new Set<string>(), stack = new Set<string>();
const walk = (k: string): void => {
  if (stack.has(k)) { problems.push(`LOOP at ${k}`); return; }
  if (seen.has(k)) return;
  seen.add(k); stack.add(k);
  for (const n of next.get(k) ?? []) walk(n);
  stack.delete(k);
};
for (const k of next.keys()) walk(k);
// every DP topic has a ready check, except French B, which has no earlier French topics to build on
const noCheck = [...topics.keys()].filter((k) => k.startsWith("dp-") && !next.has(k));
for (const k of noCheck) if (!k.startsWith("dp-french-b/")) problems.push(`NO READY CHECK ${k}`);
problems.forEach((p) => console.log(p));
console.log(problems.length);
