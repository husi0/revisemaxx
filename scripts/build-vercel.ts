// The build Vercel runs (see vercel.json). A live build checks the settings, updates the database and loads the
// content. A preview build only builds, so it can never change the live database.
import { execSync } from "node:child_process";
import { launchProblems } from "../src/lib/launch";
import { directDatabase } from "../src/lib/settings";

const live = process.env.VERCEL_ENV === "production";
const run = (cmd: string, env = process.env) => execSync(cmd, { stdio: "inherit", env });
const SCHEMA = "--schema prisma/postgres/schema.prisma";

if (live) {
  const { stop, warn } = launchProblems(process.env);
  warn.forEach((w) => console.log(`Note: ${w}`));
  if (stop.length) {
    console.error(`Not ready to go live:\n- ${stop.join("\n- ")}`);
    process.exit(1);
  }
}
run(`npx prisma generate ${SCHEMA}`);
if (live) {
  // table changes need the direct connection, which Neon calls "unpooled"
  run(`npx prisma migrate deploy ${SCHEMA}`, { ...process.env, DATABASE_URL: directDatabase() });
  run("npx tsx prisma/seed.ts");
}
run("npx next build");
