// Lists every topic that is missing content. Prints 0 when everything is complete.
// Usage: npx tsx scripts/check-content.ts [subject-slug ...]
import fs from "node:fs";
import path from "node:path";
import { CURRICULUM } from "../src/lib/curriculum";
import { SubjectContent, topicProblems } from "../src/lib/content-schema";
import { loadWritten } from "./written-files";

const only = process.argv.slice(2);
const dir = path.join(__dirname, "..", "content");
let missing = 0;

for (const s of CURRICULUM) {
  if (only.length && !only.includes(s.slug)) continue;
  const file = path.join(dir, `${s.slug}.json`);
  if (!fs.existsSync(file)) {
    for (const t of s.topics) console.log(`MISSING ${s.slug} | ${t} (no file)`);
    missing += s.topics.length;
    continue;
  }
  let data;
  try {
    data = SubjectContent.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch (e) {
    console.log(`INVALID ${s.slug}: ${(e as Error).message.slice(0, 2000)}`);
    missing += s.topics.length;
    continue;
  }
  for (const name of s.topics) {
    const t = data.topics.find((x) => x.name === name);
    const problems = t ? topicProblems(t) : ["no content"];
    if (problems.length) {
      missing++;
      console.log(`MISSING ${s.slug} | ${name}: ${problems.join("; ")}`);
    }
  }
  const extra = data.topics.filter((x) => !s.topics.includes(x.name)).map((x) => x.name);
  if (extra.length) console.log(`NOTE ${s.slug} has topics not in the curriculum list: ${extra.join(", ")}`);
}

// exam-style questions: throws when a file has a mistake
const written = loadWritten();
for (const [key, w] of written) {
  const all = JSON.stringify(w);
  if (/—|\bdelve|seamless|\belevate/i.test(all)) { missing++; console.log(`STYLE exam question ${key}`); }
  if ((all.match(/\\\\\(/g) ?? []).length !== (all.match(/\\\\\)/g) ?? []).length) { missing++; console.log(`MATHS exam question ${key}`); }
}
console.log(`${written.size} topics have an exam-style question`);

console.log(missing);
process.exitCode = missing ? 1 : 0;
