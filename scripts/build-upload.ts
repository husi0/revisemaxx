// Makes dist/vercel-upload: only the files Vercel needs, ready to drop on vercel.com/drop. Settings, databases,
// backups and old copies of the site stay out, because the list below says what goes in, not what to skip.
import fs from "node:fs";
import path from "node:path";
import { missingDetails } from "../src/lib/site";

const NEEDED = ["content", "prisma", "scripts", "src", "next.config.ts", "package.json", "package-lock.json", "site.json", "tsconfig.json", "vercel.json"];
const OPTIONAL = ["public"];
const PRIVATE = /^\.env|\.db($|-|\.)|\.db-journal$|\.pem$/;

const out = path.join("dist", "vercel-upload");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let files = 0;
for (const name of [...NEEDED, ...OPTIONAL.filter((n) => fs.existsSync(n))]) {
  fs.cpSync(name, path.join(out, name), {
    recursive: true,
    filter: (from) => {
      if (PRIVATE.test(path.basename(from))) return false;
      if (fs.statSync(from).isFile()) files++;
      return true;
    },
  });
}

console.log(`Wrote ${files} files to ${path.resolve(out)}. Drop that folder on Vercel, not the whole project.`);
const missing = missingDetails();
if (missing.length) console.log(`The live build will stop until site.json has: ${missing.join(", ")}. Fill it in and run this again.`);
