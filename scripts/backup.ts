// Saves the live database to a file on this computer, and puts a file back into an empty database.
//   npm run backup
//   npm run restore -- backups/<file>.json
import fs from "node:fs";
import path from "node:path";
import { openDatabase } from "./database";

// Parents first, so every row's parent is there when it is put back. Reset links and login counters are left out.
export const TABLES = ["user", "subject", "topic", "note", "question", "flashcard", "flashcardProgress", "quizAttempt", "userProgress", "readyResult", "questionResult", "practiceSession", "studyPlan", "subscription", "report"];
type Row = Record<string, unknown>;
type Table = { findMany(): Promise<Row[]>; count(): Promise<number>; createMany(a: { data: Row[] }): Promise<unknown> };

async function main() {
  const [mode, file] = process.argv.slice(2);
  if (mode === "restore" && !file) throw new Error("Add the backup file, for example: npm run restore -- backups/2027-01-31-0900.json");
  const db = openDatabase();
  const table = (t: string) => (db as unknown as Record<string, Table>)[t];
  try {
    if (mode === "backup") {
      // one transaction, so a student who saves something halfway through can't leave the file inconsistent
      const rows = await db.$transaction(TABLES.map((t) => table(t).findMany() as never)) as Row[][];
      const dir = path.join(__dirname, "..", "backups");
      fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, `${new Date().toISOString().slice(0, 16).replace("T", "-").replace(":", "")}.json`);
      fs.writeFileSync(out, JSON.stringify(Object.fromEntries(TABLES.map((t, i) => [t, rows[i]]))));
      console.log(`Saved ${rows[0].length} accounts and ${rows[2].length} topics to backups/${path.basename(out)}`);
      const old = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && Date.now() - fs.statSync(path.join(dir, f)).mtimeMs > 30 * 864e5);
      if (old.length) console.log(`The privacy page promises that backups go after 30 days. Delete these now: ${old.join(", ")}`);
      return;
    }
    const data = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Row[]>;
    if ((await table("user").count()) || (await table("subject").count())) throw new Error("That database already has data in it. Restore into a new, empty one.");
    const isDate = /^\d{4}-\d\d-\d\dT[\d:.]+Z$/;
    for (const t of TABLES) {
      // tables added after the file was saved are not in it
      const rows = (data[t] ?? []).map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, /(At|Date|End|Accessed)$/.test(k) && typeof v === "string" && isDate.test(v) ? new Date(v) : v])));
      for (let i = 0; i < rows.length; i += 200) await table(t).createMany({ data: rows.slice(i, i + 200) });
      if ((await table(t).count()) !== rows.length) throw new Error(`Not every row of ${t} was put back.`);
    }
    console.log(`Put back ${data.user.length} accounts and ${data.topic.length} topics.`);
  } finally {
    await db.$disconnect();
  }
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
