"use server";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { clearAge, clearGoogleUser, createSession, destroySession, readAge, readGoogleUser, saveAge } from "@/lib/session";
import { allow, clientIp, forget } from "@/lib/security";
import { ageBand, passwordProblem, personName, safeNext } from "@/lib/rules";
import { canEmail, sendEmail } from "@/lib/email";
import { SITE } from "@/lib/site";
import { appUrl } from "@/lib/settings";

export type FormState = { error?: string; ok?: string } | undefined;

const email = z.string().trim().toLowerCase().max(200).email();
const TOO_MANY = "Too many attempts. Wait a few minutes and try again.";
// Compared against when an email has no account, so the answer takes as long either way.
const NOBODY = "$2b$12$JGiQQXjc3hrZysa3R1Ve9.amKdF4PXExRT5xMaKHD/Wf1rayx45lO";

/** "at" says which sign up screen the problem is on. */
export type SignupState = { error?: string; at?: "account" | "birth"; parent?: boolean } | undefined;

export async function signup(_: SignupState, form: FormData): Promise<SignupState> {
  const saved = await readAge();
  if (saved === "under-13") redirect("/signup");
  if (!(await allow("signup-ip", await clientIp()))) return { error: TOO_MANY };
  // the first answer counts, so changing the year afterwards doesn't get round it
  const age = saved ?? ageBand(Number(form.get("month") || NaN), Number(form.get("year") || NaN));
  if (!age) return { error: "Enter the month and year you were born.", at: "birth" };
  if (!saved) await saveAge(age);
  if (age === "under-13") {
    await clearGoogleUser();
    redirect("/signup");
  }
  // with Google there is no password, and the email is the one Google checked, never one typed into the form
  const viaGoogle = form.get("google") === "yes";
  const google = viaGoogle ? await readGoogleUser() : null;
  if (viaGoogle && !google) return { error: "Your Google sign in ran out of time. Go to the log in page and press the Google button again." };
  if (google) form.set("email", google.email);
  const parsed = z.object({ name: personName, email, password: z.string().max(500).default("") }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Check your name and email.", at: "account" };
  const { password, ...d } = parsed.data;
  const problem = google ? null : passwordProblem(password);
  if (problem) return { error: problem, at: "account" };
  if (age === "13-15" && form.get("parent") !== "yes") return { error: "Ask a parent or guardian first, then tick the box.", at: "birth", parent: true };
  let user;
  try {
    user = await db.user.create({ data: { ...d, ageBand: age, googleId: google?.googleId, passwordHash: google ? "" : await bcrypt.hash(password, 12) } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "That email already has an account. Try logging in.", at: "account" };
    throw e;
  }
  await createSession(user);
  await clearAge();
  await clearGoogleUser();
  redirect("/welcome");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1).max(500), next: z.string().max(500).optional() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Enter your email and password." };
  const d = parsed.data;
  const ip = await clientIp();
  const pair = `${ip} ${d.email}`;
  if (!(await allow("login-pair", pair)) || !(await allow("login-ip", ip)) || !(await allow("login-email", d.email))) return { error: TOO_MANY };
  const user = await db.user.findUnique({ where: { email: d.email } });
  const ok = await bcrypt.compare(d.password, user?.passwordHash || NOBODY);
  if (!user || !ok) return { error: "That email and password don't match." };
  await forget("login-pair", pair);
  if (form.get("connect") === "yes") {
    // the password proves the account is theirs, so Google can open it from now on
    const google = await readGoogleUser();
    if (google?.email === user.email && !user.googleId) await db.user.update({ where: { id: user.id }, data: { googleId: google.googleId } });
  }
  await clearGoogleUser();
  await createSession(user);
  redirect(safeNext(d.next));
}

/** "use a different email" on the sign-up page. */
export async function dropGoogle() {
  await clearGoogleUser();
  redirect("/signup");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Enter a valid email." };
  if (!canEmail()) return { error: `This site can't send emails yet. Write to ${SITE.email} and we will help you get back in.` };
  if (!(await allow("reset-ip", await clientIp()))) return { error: TOO_MANY };
  const user = (await allow("reset-email", parsed.data)) ? await db.user.findUnique({ where: { email: parsed.data } }) : null;
  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hash(token), expiresAt: new Date(Date.now() + 3600_000) } });
    const link = `${appUrl()}/reset?token=${token}`;
    const sent = await sendEmail(user.email, "Reset your ReviseMaxx password", `Use this link within an hour to choose a new password:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`);
    if (!sent) return { error: `We couldn't send the email just now. Try again later, or write to ${SITE.email}.` };
  }
  return { ok: "If that email has an account, a reset link is on its way. It can take a few minutes. Check your spam folder too." };
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!(await allow("reset-ip", await clientIp()))) return { error: TOO_MANY };
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  const passwordHash = await bcrypt.hash(password, 12);
  // Deleting the link first means it works once, even if two people press at the same moment.
  const user = await db.$transaction(async (tx) => {
    const row = await tx.passwordResetToken.findUnique({ where: { tokenHash: hash(token) } });
    if (!row || row.usedAt || row.expiresAt < new Date()) return null;
    const { count } = await tx.passwordResetToken.deleteMany({ where: { userId: row.userId } });
    if (!count) return null;
    return tx.user.update({ where: { id: row.userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
  });
  if (!user) return { error: "This link has expired. Ask for a new one." };
  await createSession(user);
  redirect("/dashboard");
}
