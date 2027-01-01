import nodemailer from "nodemailer";
import { emailReady } from "./services";
import { SITE } from "./site";

const live = () => process.env.NODE_ENV === "production";
/** False on a live site with no email settings. Pages use it to say so instead of promising an email. */
export const canEmail = () => emailReady() || !live();

/** Sends one email. Returns false if it could not be sent. */
export async function sendEmail(to: string, subject: string, text: string) {
  try {
    if (process.env.GMAIL_APP_PASSWORD) await viaGmail(to, subject, text, process.env.GMAIL_APP_PASSWORD);
    else if (emailReady()) await viaResend(to, subject, text);
    // Only on your own computer: a reset link in a live log would let anyone who reads the log take the account.
    else if (!live()) console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
    else return false;
    return true;
  } catch (e) {
    // the reason only, never the address or the link
    console.error("email failed", (e as { code?: string }).code ?? "no answer");
    return false;
  }
}

/** From the site's own Gmail address, which needs no domain. Gmail allows about 500 emails a day. */
async function viaGmail(to: string, subject: string, text: string, password: string) {
  const user = process.env.GMAIL_USER || SITE.email;
  const mail = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass: password.replace(/\s/g, "") }, // Google shows it with spaces
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  await mail.sendMail({ from: { name: "ReviseMaxx", address: user }, to: { name: "", address: to }, subject, text });
}

async function viaResend(to: string, subject: string, text: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.EMAIL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw Object.assign(new Error("refused"), { code: res.status });
}
