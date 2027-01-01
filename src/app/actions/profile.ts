"use server";
import bcrypt from "bcryptjs";
import Stripe from "stripe";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { destroySession, requireUser } from "@/lib/session";
import { allow } from "@/lib/security";
import { personName } from "@/lib/rules";
import type { FormState } from "./auth";

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = z
    .object({ name: personName, programme: z.enum(["pre-dp", "myp", "dp", "sat"]) })
    .safeParse({ name: form.get("name"), programme: form.get("programme") });
  if (!parsed.success) return { error: "Check your name and programme." };
  const slugs = form.getAll("subjects").map(String).slice(0, 80);
  const valid = await db.subject.findMany({ where: { slug: { in: slugs } }, select: { slug: true } });
  await db.user.update({
    where: { id: user.id },
    data: { ...parsed.data, subjects: JSON.stringify(valid.map((v) => v.slug)) },
  });
  revalidatePath("/profile");
  return { ok: "Saved." };
}

/** Removes the account and everything tied to it. The database deletes the linked rows with the user. */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await allow("confirm-user", user.id))) return { error: "Too many attempts. Wait a few minutes and try again." };
  // an account that only uses Google has no password to ask for
  if (!user.passwordHash) {
    if (String(form.get("confirm") ?? "").trim().toLowerCase() !== "delete") return { error: "Type the word delete to confirm." };
  } else if (!(await bcrypt.compare(String(form.get("password") ?? "").slice(0, 500), user.passwordHash))) return { error: "That password isn't right." };
  if (user.stripeCustomerId) {
    // Also ends any subscription, so nobody pays for an account that is gone.
    try {
      await new Stripe(process.env.STRIPE_SECRET_KEY ?? "").customers.del(user.stripeCustomerId);
    } catch {
      return { error: "We couldn't end your subscription, so nothing was deleted. Try again later or write to us." };
    }
  }
  await db.user.delete({ where: { id: user.id } });
  await destroySession();
  redirect("/goodbye");
}
