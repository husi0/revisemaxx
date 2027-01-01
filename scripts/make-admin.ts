// Gives an account on the live site the admin role: npm run make-admin -- you@example.com
import { openDatabase } from "./database";

const email = process.argv[2]?.trim().toLowerCase();
const db = openDatabase();
async function main() {
  if (!email) throw new Error("Add the email of the account, for example: npm run make-admin -- you@example.com");
  const { count } = await db.user.updateMany({ where: { email }, data: { role: "admin" } });
  if (!count) throw new Error("No account has that email. Sign up on the site first.");
  console.log("Done. That account is an admin now.");
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.$disconnect());
