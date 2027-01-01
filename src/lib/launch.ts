// What must be right before the accounts site goes live. Used by scripts/check-launch.ts and the Vercel build.
import { canAi, canGoogle, emailReady } from "./services";
import { appUrl, loginSecret } from "./settings";
import { missingDetails } from "./site";

type Env = Record<string, string | undefined>;
export function launchProblems(env: Env, missing = missingDetails()) {
  const stop: string[] = missing.map((m) => `Fill in ${m} in site.json.`);
  const warn: string[] = [];
  const secret = loginSecret(env);
  const database = /^postgres(ql)?:\/\//.test(env.DATABASE_URL ?? "");
  if (!database) stop.push("Set DATABASE_URL to the live Postgres database. It is the Neon address that starts with postgresql:// (only the address, no quotes and no psql in front).");
  if ((database || env.AUTH_SECRET) && (secret.length < 32 || secret.startsWith("change-me"))) stop.push("Set AUTH_SECRET to a long random string. Make one with: npm run secret");
  if (!/^https:\/\/[^/]+$/.test(appUrl(env)) || /localhost/.test(appUrl(env))) stop.push("Set APP_URL to the live address, starting with https:// and with no / at the end.");
  if (env.PAYWALL_ENABLED === "true") {
    if (!env.STRIPE_SECRET_KEY?.startsWith("sk_live_")) stop.push("Payments are on, but STRIPE_SECRET_KEY is not a live key.");
    if (!env.STRIPE_WEBHOOK_SECRET) stop.push("Payments are on, but STRIPE_WEBHOOK_SECRET is empty.");
    warn.push('Payments are on. The terms page still says everything is free, so rewrite "price and refunds" in src/lib/legal.ts first.');
  }
  if (!canGoogle(env)) warn.push("Google sign in is not set up, so its button is hidden. It needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.");
  if (!canAi(env)) warn.push("AI comments are not set up, so they are hidden. They need CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN.");
  if (!emailReady(env)) warn.push("Email is not set up. People who forget their password will be asked to write to you.");
  return { stop, warn };
}
