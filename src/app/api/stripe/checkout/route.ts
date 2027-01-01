import Stripe from "stripe";
import { z } from "zod";
import { db } from "@/lib/db";
import { getUser } from "@/lib/session";
import { sameOrigin } from "@/lib/security";
import { paywallEnabled, PRICES } from "@/lib/paywall";
import { appUrl } from "@/lib/settings";

const RENEWAL = {
  dp_monthly: "This is a subscription. It renews every month at the price shown until you cancel. You can cancel at any time.",
  all_access_annual: "This is a subscription. It renews every year at the price shown until you cancel. You can cancel at any time.",
};

// Starts a Stripe Checkout session. Only active when PAYWALL_ENABLED=true.
export async function POST(req: Request) {
  if (!paywallEnabled()) return Response.json({ error: "Everything is free right now." }, { status: 404 });
  if (!sameOrigin(req)) return Response.json({ error: "bad origin" }, { status: 403 });
  const user = await getUser();
  if (!user) return Response.json({ error: "log in first" }, { status: 401 });
  const tier = z.enum(["dp_monthly", "all_access_annual"]).safeParse((await req.json().catch(() => ({}))).tier);
  const price = tier.success ? PRICES[tier.data] : undefined;
  if (!price) return Response.json({ error: "unknown plan" }, { status: 400 });

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  let customer = user.stripeCustomerId;
  if (!customer) {
    customer = (await stripe.customers.create({ email: user.email, metadata: { userId: user.id } })).id;
    await db.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer } });
  }
  const base = appUrl();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price, quantity: 1 }],
    metadata: { userId: user.id, tier: tier.data! },
    subscription_data: { metadata: { userId: user.id, tier: tier.data! } },
    // The renewal terms next to the pay button. Read DEPLOYMENT.md before turning payments on.
    custom_text: { submit: { message: RENEWAL[tier.data!] } },
    consent_collection: { terms_of_service: "required" },
    success_url: `${base}/dashboard?upgraded=1`,
    cancel_url: `${base}/dashboard`,
  });
  return Response.json({ url: session.url });
}
