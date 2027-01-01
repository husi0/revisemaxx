// "Sign in with Google": the OpenID Connect code flow, with state, nonce and PKCE.
// https://developers.google.com/identity/openid-connect/openid-connect
import crypto from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { appUrl } from "./settings";
import { personName } from "./rules";
import type { GoogleTrip, GoogleUser } from "./session";

const KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const code = () => crypto.randomBytes(32).toString("base64url");
export const googleCallback = () => `${appUrl()}/api/auth/google/callback`;

export function startTrip(next: string): { trip: GoogleTrip; url: string } {
  const trip = { state: code(), nonce: code(), verifier: code(), next };
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleCallback(),
    response_type: "code",
    scope: "openid email profile",
    state: trip.state,
    nonce: trip.nonce,
    code_challenge: crypto.createHash("sha256").update(trip.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account", // school computers are shared
  }).toString();
  return { trip, url: url.toString() };
}

/** Swaps the one-time code for a signed note saying who this is, and checks the note. Throws if anything is off. */
export async function finishTrip(oneTimeCode: string, trip: GoogleTrip): Promise<GoogleUser> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code: oneTimeCode,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: googleCallback(),
      grant_type: "authorization_code",
      code_verifier: trip.verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  const { id_token } = (await res.json()) as { id_token: string };
  const { payload } = await jwtVerify(id_token, KEYS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: process.env.GOOGLE_CLIENT_ID!,
    algorithms: ["RS256"],
  });
  if (payload.nonce !== trip.nonce) throw new Error("nonce");
  if (!payload.sub || typeof payload.email !== "string" || payload.email_verified !== true) throw new Error("no checked email");
  const name = personName.safeParse(payload.given_name ?? payload.name);
  return { googleId: payload.sub, email: payload.email.trim().toLowerCase(), name: name.success ? name.data : "" };
}
