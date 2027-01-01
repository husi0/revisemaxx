import { redirect } from "next/navigation";
import { startTrip } from "@/lib/google";
import { safeNext } from "@/lib/rules";
import { canGoogle } from "@/lib/services";
import { saveGoogleTrip } from "@/lib/session";

/** The "sign in with Google" button leads here, and this leads to Google. */
export async function GET(req: Request) {
  if (!canGoogle()) redirect("/login?google=off");
  const { trip, url } = startTrip(safeNext(new URL(req.url).searchParams.get("next") ?? undefined));
  await saveGoogleTrip(trip);
  redirect(url);
}
