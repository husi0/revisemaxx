// Paid tiers are off unless PAYWALL_ENABLED=true. While off, nothing is locked.
export const paywallEnabled = () => process.env.PAYWALL_ENABLED === "true";

const RANK: Record<string, number> = { free: 0, dp_monthly: 1, all_access_annual: 2 };

export function hasTier(userTier: string | undefined, min: keyof typeof RANK) {
  if (!paywallEnabled()) return true;
  return (RANK[userTier ?? "free"] ?? 0) >= RANK[min];
}

export const PRICES: Record<string, string | undefined> = {
  dp_monthly: process.env.STRIPE_PRICE_DP_MONTHLY,
  all_access_annual: process.env.STRIPE_PRICE_ALL_ACCESS_ANNUAL,
};
