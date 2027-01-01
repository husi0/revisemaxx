import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { TABLES } from "../../scripts/backup";
import { toPostgres } from "../../scripts/postgres-schema";
import { launchProblems } from "./launch";
import { EMAIL, legalPages } from "./legal";
import { canGoogle, emailReady } from "./services";
import { appUrl, directDatabase, loginSecret, onceMore, patientDatabase } from "./settings";
import { ageBand, answerInput, initial, passwordProblem, personName, safeNext } from "./rules";

const now = new Date(2026, 11, 29); // 29 December 2026

describe("age check", () => {
  it("sorts into three groups", () => {
    expect(ageBand(1, 2014, now)).toBe("under-13");
    expect(ageBand(11, 2013, now)).toBe("13-15");
    expect(ageBand(11, 2010, now)).toBe("16+");
  });
  it("takes the younger age in the birthday month", () => {
    expect(ageBand(12, 2013, now)).toBe("under-13");
    expect(ageBand(12, 2010, now)).toBe("13-15");
  });
  it("refuses dates that can't be right", () => {
    for (const [m, y] of [[0, 2010], [13, 2010], [1, 2027], [5, 1850], [NaN, 2010], [1.5, 2010]]) expect(ageBand(m, y, now)).toBeNull();
    expect(ageBand(6, 2026, new Date(2026, 2, 1))).toBeNull();
  });
});

describe("where a login may lead", () => {
  it("stays on this site", () => {
    expect(safeNext("/subjects/x?a=1")).toBe("/subjects/x?a=1");
    for (const bad of [undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "/\t/evil.com", "javascript:alert(1)"]) expect(safeNext(bad)).toBe("/dashboard");
  });
});

describe("names and passwords", () => {
  it("accepts emoji and other alphabets, not blanks", () => {
    for (const ok of ["🦊", "Aysel Məmmədova", "محمد", "👩‍🚀 Ada"]) expect(personName.safeParse(ok).success).toBe(true);
    for (const bad of ["", "   ", "\u200b\u200b", "a\u0000b", "x".repeat(81)]) expect(personName.safeParse(bad).success).toBe(false);
    expect(initial("👩‍🚀 Ada")).toBe("👩‍🚀");
  });
  it("refuses weak and overlong passwords", () => {
    for (const bad of [" ", "          ", "short1A", "alllowercase1", "A1" + "é".repeat(40)]) expect(passwordProblem(bad)).toBeTruthy();
    expect(passwordProblem("Correct1horse")).toBeNull();
  });
  it("limits answers", () => {
    expect(answerInput.safeParse("x".repeat(5001)).success).toBe(false);
    expect(answerInput.safeParse({ a: 1 }).success).toBe(false);
    expect(answerInput.safeParse([0, 1, -1]).success).toBe(true);
  });
});

describe("going live", () => {
  const good = { AUTH_SECRET: "f".repeat(64), APP_URL: "https://example.org", DATABASE_URL: "postgresql://x", EMAIL_API_KEY: "k", EMAIL_FROM: "a@b.co", CLOUDFLARE_ACCOUNT_ID: "a", CLOUDFLARE_AI_TOKEN: "t", GOOGLE_CLIENT_ID: "c", GOOGLE_CLIENT_SECRET: "s" };
  it("passes only with real settings", () => {
    expect(launchProblems(good, [])).toEqual({ stop: [], warn: [] });
    expect(launchProblems({}, ["email"]).stop).toHaveLength(3);
    expect(launchProblems({ ...good, PAYWALL_ENABLED: "true", STRIPE_SECRET_KEY: "sk_test_1", STRIPE_WEBHOOK_SECRET: "w" }, []).stop[0]).toMatch(/not a live key/);
  });
  it("knows which outside services are ready", () => {
    expect(emailReady({ GMAIL_APP_PASSWORD: "abcd" })).toBe(true);
    expect(emailReady({ EMAIL_API_KEY: "k", EMAIL_FROM: "x <no-reply@example.com>" })).toBe(false);
    expect(emailReady({})).toBe(false);
    expect(canGoogle({ GOOGLE_CLIENT_ID: "c" })).toBe(false);
    expect(launchProblems({ ...good, GOOGLE_CLIENT_SECRET: "" }, [])).toMatchObject({ stop: [], warn: [expect.stringMatching(/button is hidden/)] });
  });
  it("needs only the database address on Vercel", () => {
    const neon = "postgresql://owner:npg_abcdefgh1234@ep-cool-name-123-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require";
    const env = { DATABASE_URL: neon, VERCEL_PROJECT_PRODUCTION_URL: "revisemaxx.vercel.app" };
    expect(launchProblems(env, []).stop).toEqual([]);
    expect(appUrl(env)).toBe("https://revisemaxx.vercel.app");
    expect(directDatabase(env)).toBe(neon.replace("-pooler", ""));
    expect(loginSecret(env)).toMatch(/^[0-9a-f]{64}$/);
    expect(loginSecret({ DATABASE_URL: neon.replace("1234", "1235") })).not.toBe(loginSecret(env));
    expect(loginSecret({ ...env, AUTH_SECRET: "mine" })).toBe("mine");
    expect(loginSecret({ DATABASE_URL: "file:./dev.db" })).toBe("");
    expect(launchProblems({ ...env, DATABASE_URL: "postgresql://owner@host/db" }, []).stop[0]).toMatch(/AUTH_SECRET/);
    expect(launchProblems({ ...env, DATABASE_URL: `psql '${neon}'` }, []).stop[0]).toMatch(/only the address/);
  });
  it("waits longer for a sleeping database, but keeps what the address already says", () => {
    const neon = "postgresql://owner:npg_abc%2Fd1234@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require";
    expect(patientDatabase({ DATABASE_URL: neon })).toBe(`${neon}&connect_timeout=15&pool_timeout=35`);
    expect(patientDatabase({ DATABASE_URL: `${neon}&connect_timeout=8` })).toContain("connect_timeout=8&pool_timeout=35");
    expect(patientDatabase({ DATABASE_URL: "file:./dev.db" })).toBeUndefined();
    expect(patientDatabase({})).toBeUndefined();
  });
  it("tries once more only when the database could not be reached", async () => {
    const tries = async (message: string, fails: number) => {
      let n = 0;
      const got = await onceMore(async () => { if (n++ < fails) throw new Error(message); return "ok"; }).catch(() => "error");
      return [got, n];
    };
    const away = "Invalid `prisma.subject.count()` invocation:\n\nCan't reach database server at `x:5432`";
    expect(await tries(away, 1)).toEqual(["ok", 2]);
    expect(await tries(away, 9)).toEqual(["error", 2]);
    expect(await tries("Unique constraint failed", 1)).toEqual(["error", 1]);
  });
  it("keeps the two database schemas the same", () => {
    expect(fs.readFileSync("prisma/postgres/schema.prisma", "utf8")).toBe(toPostgres(fs.readFileSync("prisma/schema.prisma", "utf8")));
  });
  it("backs up every table, except reset links and login counters", () => {
    const models = [...fs.readFileSync("prisma/schema.prisma", "utf8").matchAll(/^model (\w+)/gm)].map((m) => m[1][0].toLowerCase() + m[1].slice(1));
    expect([...TABLES, "passwordResetToken", "rateLimit"].sort()).toEqual(models.sort());
  });
  it("gives both versions every legal page and a contact address", () => {
    for (const v of ["single", "accounts"] as const) {
      expect(legalPages(v).map((p) => p.slug)).toEqual(["about", "contact", "terms", "privacy", "cookies"]);
      expect(JSON.stringify(legalPages(v)[0])).toContain(EMAIL);
    }
  });
});
