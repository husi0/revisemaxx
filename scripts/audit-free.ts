import fs from "fs";
import { hasKeyword } from "../src/lib/keywords";
type Free = { marks: number; modelAnswer: string; markScheme: { point: string; keywords: string[] }[] };

const dir = "content";
let bad = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  for (const t of d.topics) {
    (t.free || []).forEach((q: Free, i: number) => {
      const miss = q.markScheme.filter((p) => !p.keywords.some((k) => hasKeyword(q.modelAnswer, k)));
      const score = q.markScheme.length - miss.length;
      if (miss.length || Math.min(score, q.marks) < q.marks) {
        bad++;
        console.log(`${d.slug} | ${t.name} | free ${i} | marks ${q.marks} scheme ${q.markScheme.length}`);
        for (const m of miss) console.log(`   MISS: ${m.point} :: ${JSON.stringify(m.keywords)}`);
      }
    });
  }
}
console.log(bad);
