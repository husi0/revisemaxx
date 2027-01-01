import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { authSecret } from "./security";
import type { AgeBand } from "./rules";

const COOKIE = "rm_session";
const AGE = "rm_age";
const key = () => new TextEncoder().encode(authSecret());

async function setSigned(name: string, payload: Record<string, unknown>, seconds: number) {
  const token = await new SignJWT({ ...payload, use: name })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(key());
  (await cookies()).set(name, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: seconds });
}
async function readSigned(name: string) {
  const token = (await cookies()).get(name)?.value;
  if (!token) return null;
  const secret = key();
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return payload.use === name ? payload : null;
  } catch {
    return null;
  }
}

export const createSession = (user: { id: string; sessionVersion: number }) => setSigned(COOKIE, { sub: user.id, v: user.sessionVersion }, 60 * 60 * 24 * 30);

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getUser() {
  const payload = await readSigned(COOKIE);
  if (!payload?.sub) return null;
  const user = await db.user.findUnique({ where: { id: payload.sub } });
  return user && user.sessionVersion === payload.v ? user : null;
}

/** Remembers the result of the age check, never the date. Under 13 it lasts a day, so going back doesn't give another try. */
export const saveAge = (band: AgeBand) => setSigned(AGE, { band }, band === "under-13" ? 60 * 60 * 24 : 60 * 60);
export const readAge = async () => ((await readSigned(AGE))?.band as AgeBand | undefined) ?? null;
export async function clearAge() {
  (await cookies()).delete(AGE);
}

export type GoogleTrip = { state: string; nonce: string; verifier: string; next: string };
export type GoogleUser = { googleId: string; email: string; name: string };
const TRIP = "rm_google";
const GOOGLE = "rm_google_user";
/** Kept while someone is on Google's page, to check that the answer belongs to this browser. */
export const saveGoogleTrip = (t: GoogleTrip) => setSigned(TRIP, t, 60 * 10);
export async function takeGoogleTrip() {
  const trip = await readSigned(TRIP);
  (await cookies()).delete(TRIP);
  return trip as GoogleTrip | null;
}
/** Who Google says this is, kept until they finish making or connecting an account. Nothing is in the database yet. */
export const saveGoogleUser = (u: GoogleUser) => setSigned(GOOGLE, u, 60 * 60);
export const readGoogleUser = async () => (await readSigned(GOOGLE)) as GoogleUser | null;
export async function clearGoogleUser() {
  (await cookies()).delete(GOOGLE);
}

export async function requireUser() {
  const user = await getUser();
  // back to this page after logging in
  if (!user) redirect(`/login?next=${encodeURIComponent((await headers()).get("x-page") ?? "/dashboard")}`);
  return user;
}

export async function requireRole(...roles: string[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/");
  return user;
}
