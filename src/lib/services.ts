// Which outside services have their settings filled in. Pages hide or explain what isn't ready.
type Env = Record<string, string | undefined>;

export const canGoogle = (env: Env = process.env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

/** AI comments in the graders, from Cloudflare Workers AI. */
export const canAi = (env: Env = process.env) => !!(env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_AI_TOKEN);

/** A Gmail app password, or a Resend key with an address on your own domain. */
export const emailReady = (env: Env = process.env) => !!env.GMAIL_APP_PASSWORD || !!(env.EMAIL_API_KEY && env.EMAIL_FROM && !/example\.com/.test(env.EMAIL_FROM));
