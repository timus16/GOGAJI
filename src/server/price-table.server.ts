export interface PriceEntry {
  amount: number;
  currency: string;
}

export const WALLPAPER_PRICE: PriceEntry = {
  amount: 9900,
  currency: "INR",
};

export const YANTRA_WALLPAPER_PRICE: PriceEntry = {
  amount: 19900,
  currency: "INR",
};

export const CHILD_GLASS_WALLPAPER_PRICE: PriceEntry = {
  amount: 19900,
  currency: "INR",
};

export const MIN_RAZORPAY_ORDER_AMOUNT = 100;
export const DEFAULT_UPI_MERCHANT_VPA = "BHARATPE.9G0Q0D1J2B475837@unitype";
export const DEFAULT_UPI_MERCHANT_NAME = "Nakshatra Canvas";

export type WallpaperSku = "standard" | "yantra" | "child_glass";

export type SubscriptionPlanId = "sadhaka_monthly" | "pro_monthly" | "sadhaka_yearly";

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  amount: number;
  currency: "INR";
  interval: "monthly" | "yearly";
  monthlyAiWallpapers: number;
  monthlyAiReadings: number;
  maxRegenerationsPerWallpaper: number;
  description: string;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, SubscriptionPlan> = {
  sadhaka_monthly: {
    id: "sadhaka_monthly",
    name: "Sādhaka",
    amount: 19900,
    currency: "INR",
    interval: "monthly",
    monthlyAiWallpapers: 15,
    monthlyAiReadings: 30,
    maxRegenerationsPerWallpaper: 2,
    description: "15 AI wallpapers & 30 AI readings per month with HD downloads and gallery access.",
  },
  pro_monthly: {
    id: "pro_monthly",
    name: "Jyotiṣa Pro",
    amount: 49900,
    currency: "INR",
    interval: "monthly",
    monthlyAiWallpapers: 35,
    monthlyAiReadings: 80,
    maxRegenerationsPerWallpaper: 3,
    description: "35 AI wallpapers & 80 AI readings per month, family profiles, and priority queue.",
  },
  sadhaka_yearly: {
    id: "sadhaka_yearly",
    name: "Sādhaka Annual",
    amount: 179900,
    currency: "INR",
    interval: "yearly",
    monthlyAiWallpapers: 15,
    monthlyAiReadings: 30,
    maxRegenerationsPerWallpaper: 2,
    description: "Sādhaka benefits billed annually (save 25% vs monthly).",
  },
};

export interface PriceRequest {
  amount?: unknown;
  currency?: unknown;
}

export function wallpaperPrice(_request?: PriceRequest): PriceEntry {
  return { amount: WALLPAPER_PRICE.amount, currency: WALLPAPER_PRICE.currency };
}

export function isKnownSku(value: unknown): value is WallpaperSku {
  return value === "standard" || value === "yantra" || value === "child_glass";
}

export function isKnownSubscriptionPlan(value: unknown): value is SubscriptionPlanId {
  return (
    value === "sadhaka_monthly" ||
    value === "pro_monthly" ||
    value === "sadhaka_yearly"
  );
}

export function wallpaperPriceForSku(sku: unknown): PriceEntry {
  if (sku === "yantra") {
    return { amount: YANTRA_WALLPAPER_PRICE.amount, currency: YANTRA_WALLPAPER_PRICE.currency };
  }
  if (sku === "child_glass") {
    return { amount: CHILD_GLASS_WALLPAPER_PRICE.amount, currency: CHILD_GLASS_WALLPAPER_PRICE.currency };
  }
  return { amount: WALLPAPER_PRICE.amount, currency: WALLPAPER_PRICE.currency };
}

export function formatWallpaperPrice(sku?: WallpaperSku): string {
  const price = wallpaperPriceForSku(sku);
  return `₹${Math.round(price.amount / 100)}`;
}

export function formatPlanPrice(planId: SubscriptionPlanId): string {
  const plan = SUBSCRIPTION_PLANS[planId];
  const rupees = Math.round(plan.amount / 100);
  return plan.interval === "yearly" ? `₹${rupees}/yr` : `₹${rupees}/mo`;
}

export function razorpayPlanIdEnvKey(planId: SubscriptionPlanId): string {
  switch (planId) {
    case "sadhaka_monthly":
      return "RAZORPAY_PLAN_SADHAKA_MONTHLY";
    case "pro_monthly":
      return "RAZORPAY_PLAN_PRO_MONTHLY";
    case "sadhaka_yearly":
      return "RAZORPAY_PLAN_SADHAKA_YEARLY";
  }
}
