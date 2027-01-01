// Reads content/exam, the exam-style questions. Used by the seed, the one-file build and the content check.
import fs from "node:fs";
import path from "node:path";
import { CURRICULUM } from "../src/lib/curriculum";
import { WrittenContent, type WrittenItem } from "../src/lib/written";

// A subject can have several files: dp-biology.json, dp-biology.more.json. "also" names other subjects with the same topics.

/** "subject-slug/Topic name" to its question. Stops on anything that doesn't fit, so a typo can't hide a question. */
export function loadWritten(): Map<string, WrittenItem> {
  const dir = path.join(process.env.CONTENT_DIR ?? path.join(__dirname, "..", "content"), "exam");
  const out = new Map<string, WrittenItem>();
  if (!fs.existsSync(dir)) return out;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
    const slug = file.split(".")[0], c = WrittenContent.parse(JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")));
    for (const subject of [slug, ...c.also]) {
      const topics = CURRICULUM.find((s) => s.slug === subject)?.topics;
      if (!topics) throw new Error(`content/exam/${file}: no subject called ${subject}`);
      for (const q of c.questions) {
        const key = `${subject}/${q.topic}`;
        if (!topics.includes(q.topic)) throw new Error(`content/exam/${file}: ${subject} has no topic called ${q.topic}`);
        if (out.has(key)) throw new Error(`content/exam/${file}: two questions for ${key}`);
        out.set(key, q);
      }
    }
  }
  return out;
}
