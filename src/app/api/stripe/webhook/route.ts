import Stripe from "stripe";
import { db } from "@/lib/db";
import { paywallEnabled } from "@/lib/paywall";

// Receives Stripe events and keeps each user's subscription tier in step.
export async function POST(req: Request) {
  if (!paywallEnabled()) return new Response("disabled", { status: 404 });
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("bad signature", { status: 400 });
  }

  // an account can be deleted while its last events are still on their way
  const known = async (id: string | undefined) => (id && (await db.user.count({ where: { id } })) ? id : null);

  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    const userId = await known(s.metadata?.userId);
    if (userId) {
      const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id;
      await db.user.update({ where: { id: userId }, data: { subscriptionTier: s.metadata?.tier ?? "free" } });
      await db.subscription.upsert({ where: { userId }, update: { stripeSubId: subId, status: "active" }, create: { userId, stripeSubId: subId, status: "active" } });
    }
  }

  if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    const sub = event.data.object;
    const userId = await known(sub.metadata?.userId);
    if (userId) {
      const live = event.type === "customer.subscription.updated" && ["active", "trialing"].includes(sub.status);
      const end = sub.items.data[0]?.current_period_end;
      await db.user.update({ where: { id: userId }, data: { subscriptionTier: live ? (sub.metadata?.tier ?? "free") : "free" } });
      await db.subscription.upsert({
        where: { userId },
        update: { stripeSubId: sub.id, status: sub.status, currentPeriodEnd: end ? new Date(end * 1000) : null },
        create: { userId, stripeSubId: sub.id, status: sub.status, currentPeriodEnd: end ? new Date(end * 1000) : null },
      });
    }
  }
  return new Response("ok");
}
