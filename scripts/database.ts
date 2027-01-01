/* eslint-disable @typescript-eslint/no-require-imports -- the client to load is only known when this runs */
// Opens the database in DATABASE_URL. The normal Prisma client here only speaks SQLite, so for the live Postgres
// database this makes a second one in node_modules/.live and leaves the normal one alone.
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

const root = path.join(__dirname, "..");
export function openDatabase(): PrismaClient {
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("file:")) return new (require("@prisma/client").PrismaClient)();
  if (!/^postgres(ql)?:\/\//.test(url)) throw new Error("DATABASE_URL is missing. Put the live one in a file called .env.live (see DEPLOYMENT.md).");
  const dir = path.join(root, "node_modules", ".live");
  fs.mkdirSync(dir, { recursive: true });
  const schema = fs.readFileSync(path.join(root, "prisma", "postgres", "schema.prisma"), "utf8");
  fs.writeFileSync(path.join(dir, "schema.prisma"), schema.replace('provider = "prisma-client-js"', 'provider = "prisma-client-js"\n  output   = "./client"'));
  execSync(`npx prisma generate --schema "${path.join(dir, "schema.prisma")}"`, { cwd: root, stdio: "pipe" });
  return new (require(path.join(dir, "client")).PrismaClient)();
}
