import crypto from "node:crypto";

type Env = Record<string, string | undefined>;

/** The address people use to reach the site. On Vercel it is known without setting APP_URL. */
export function appUrl(env: Env = process.env) {
  if (env.APP_URL) return env.APP_URL;
  return env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";
}

/** AUTH_SECRET if it is set. If not, one made from the live database address, which is just as secret.
 *  Changing the database password then logs everyone out. */
export function loginSecret(env: Env = process.env) {
  if (env.AUTH_SECRET) return env.AUTH_SECRET;
  let password = "";
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    if (/^postgres(ql)?:$/.test(url.protocol)) password = url.password;
  } catch {}
  return password.length >= 12 ? crypto.createHmac("sha256", env.DATABASE_URL!).update("revisemaxx logins").digest("hex") : "";
}

/** Table changes need Neon's direct address: the same one without "-pooler". */
export const directDatabase = (env: Env = process.env) => env.DATABASE_URL_UNPOOLED || env.DATABASE_URL?.replace(/-pooler(?=\.[^/]*neon\.tech)/, "");

/** The address the running site uses. Neon sleeps when nobody is on the site and can take over 5 seconds to wake, which is
 *  all Prisma waits by default. DATABASE_URL itself must stay as it is, because loginSecret is made from it. */
export function patientDatabase(env: Env = process.env) {
  try {
    const url = new URL(env.DATABASE_URL ?? "");
    if (!/^postgres(ql)?:$/.test(url.protocol)) return undefined;
    for (const [k, v] of [["connect_timeout", "15"], ["pool_timeout", "35"]]) if (!url.searchParams.has(k)) url.searchParams.set(k, v);
    return url.toString();
  } catch {
    return undefined;
  }
}

/** Tries again, once, when the database could not be reached. Nothing was sent then, so nothing can be saved twice. */
export async function onceMore<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (!(e instanceof Error) || !/Can't reach database server/.test(e.message)) throw e;
    return run();
  }
}
