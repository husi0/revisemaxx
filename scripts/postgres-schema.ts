// The live site uses Postgres, your computer uses SQLite. This writes prisma/postgres/schema.prisma from
// prisma/schema.prisma so both stay the same. Run it after changing the schema: npm run db:postgres
import fs from "node:fs";
import path from "node:path";

export function toPostgres(schema: string) {
  return schema
    .replace(/^\/\/ SQLite[^\n]*\n/, "// Made by scripts/postgres-schema.ts from ../schema.prisma. Change that file, not this one.\n")
    .replace('provider = "sqlite"', 'provider = "postgresql"');
}
const dir = path.join(__dirname, "..", "prisma");
if (require.main === module) {
  fs.writeFileSync(path.join(dir, "postgres", "schema.prisma"), toPostgres(fs.readFileSync(path.join(dir, "schema.prisma"), "utf8")));
  console.log("Wrote prisma/postgres/schema.prisma");
}
