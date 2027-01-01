import crypto from "node:crypto";
import { headers } from "next/headers";
import { db } from "./db";
import { loginSecret } from "./settings";

/** The secret that signs logins. A live site refuses to run with the example one. */
export function authSecret() {
  const s = loginSecret();
  if (process.env.NODE_ENV === "production" && (s.length < 32 || s.startsWith("change-me")))
    throw new Error("Set AUTH_SECRET to a long random string. Make one with: npm run secret");
  return s || "dev-secret-change-me";
}

const MINUTE = 60_000;
/** [how many, per how long]. The per-address limits are high because a whole class can share one school address. */
export const LIMITS = {
  "login-pair": [10, 15 * MINUTE],
  "login-email": [50, 60 * MINUTE],
  "login-ip": [150, 15 * MINUTE],
  "signup-ip": [60, 60 * MINUTE],
  "reset-email": [3, 60 * MINUTE],
  "reset-ip": [40, 60 * MINUTE],
  "confirm-user": [10, 15 * MINUTE],
  "save-user": [1000, 60 * MINUTE],
  // AI comments: a few each, and a cap for the whole site so one class can't use up the free daily amount
  "ai-user": [5, 24 * 60 * MINUTE],
  "ai-site": [120, 24 * 60 * MINUTE],
  "report-ip": [30, 60 * MINUTE],
  "report-site": [500, 24 * 60 * MINUTE],
} as const satisfies Record<string, readonly [number, number]>;

/** Counts an attempt in the database, so the count holds on every server. Returns false when there were too many. */
export async function allow(kind: keyof typeof LIMITS, who: string) {
  const [limit, windowMs] = LIMITS[kind];
  const now = new Date();
  const key = limitKey(kind, who);
  await db.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
  const row = await db.rateLimit.upsert({
    where: { key },
    create: { key, expiresAt: new Date(now.getTime() + windowMs) },
    update: { count: { increment: 1 } },
  });
  return row.count <= limit;
}
/** Takes one attempt back, for when our side failed. */
export const undo = (kind: keyof typeof LIMITS, who: string) => db.rateLimit.updateMany({ where: { key: limitKey(kind, who), count: { gt: 0 } }, data: { count: { decrement: 1 } } });
export const forget = (kind: keyof typeof LIMITS, who: string) => db.rateLimit.deleteMany({ where: { key: limitKey(kind, who) } });
const limitKey = (kind: string, who: string) => crypto.createHmac("sha256", authSecret()).update(`${kind}:${who}`).digest("hex");

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

// CSRF check for JSON route handlers: the request must come from our own origin.
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
