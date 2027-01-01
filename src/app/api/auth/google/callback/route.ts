import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { finishTrip } from "@/lib/google";
import { safeNext } from "@/lib/rules";
import { allow, clientIp } from "@/lib/security";
import { canGoogle } from "@/lib/services";
import { createSession, readAge, saveGoogleUser, takeGoogleTrip, type GoogleUser } from "@/lib/session";

/** Google sends people back here. */
export async function GET(req: Request) {
  const asked = new URL(req.url).searchParams;
  const trip = await takeGoogleTrip();
  if (asked.get("error")) redirect("/login?google=stopped");
  const code = asked.get("code");
  // the state shows that this browser asked for it, so nobody can log someone in with a prepared link
  if (!canGoogle() || !trip || !code || asked.get("state") !== trip.state) redirect("/login?google=failed");
  if (!(await allow("login-ip", await clientIp()))) redirect("/login?google=failed");
  let google: GoogleUser;
  try {
    google = await finishTrip(code, trip);
  } catch (e) {
    console.error("google sign in failed:", (e as Error).message);
    redirect("/login?google=failed");
  }

  const known = await db.user.findUnique({ where: { googleId: google.googleId } });
  if (known) {
    await createSession(known);
    redirect(safeNext(trip.next));
  }
  if ((await readAge()) === "under-13") redirect("/signup"); // keep nothing about them
  const sameEmail = await db.user.findUnique({ where: { email: google.email }, select: { googleId: true } });
  if (sameEmail?.googleId) redirect("/login?google=failed");
  await saveGoogleUser(google);
  // Sign-up doesn't check emails, so an account with this email may have been made by someone else.
  // Its password has to be entered once before Google can open it.
  redirect(sameEmail ? `/login?google=connect&next=${encodeURIComponent(safeNext(trip.next))}` : "/signup");
}
