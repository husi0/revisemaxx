// Small checks with no database or browser in them, so they can be tested on their own.
import { z } from "zod";

export const PASSWORD_HINT = "at least 10 characters, with an upper case letter, a lower case letter and a digit";

/** What is wrong with a new password, or null. bcrypt ignores everything after 72 bytes, so longer ones are refused. */
export function passwordProblem(p: string) {
  if (new TextEncoder().encode(p).length > 72) return "That password is too long. Use 72 characters or fewer.";
  if (p.length < 10 || !/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p)) return `Your password needs ${PASSWORD_HINT}.`;
  return null;
}

/** Where to go after logging in. Only pages of this site, so a login link can't send people somewhere else. */
export function safeNext(next: string | undefined) {
  if (!next?.startsWith("/")) return "/dashboard";
  const url = new URL(next, "http://site.invalid");
  return url.origin === "http://site.invalid" ? url.pathname + url.search : "/dashboard";
}

export type AgeBand = "under-13" | "13-15" | "16+";
/** Works from month and year only. In the birthday month it takes the younger age, because the day is unknown. */
export function ageBand(month: number, year: number, now = new Date()): AgeBand | null {
  const y = now.getFullYear();
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < y - 120 || year > y) return null;
  if (year === y && month > now.getMonth() + 1) return null;
  const age = y - year - (month >= now.getMonth() + 1 ? 1 : 0);
  return age < 13 ? "under-13" : age < 16 ? "13-15" : "16+";
}

/** A name of 1 to 80 characters. Emoji and any alphabet are fine, invisible control characters are not. */
export const personName = z.string().trim().max(80).regex(/^[^\p{Cc}]+$/u).refine((s) => /[^\s\p{Cf}]/u.test(s));

/** The first letter as a person sees it, so an emoji is not cut in half. */
export const initial = (name: string) => [...new Intl.Segmenter().segment(name)][0]?.segment.toLowerCase() ?? "";

/** An answer to one question: an option number, a list of them, or written text. */
export const answerInput = z.union([z.number().int().min(-1).max(100), z.array(z.number().int().min(-1).max(100)).max(20), z.string().max(5000)]);
