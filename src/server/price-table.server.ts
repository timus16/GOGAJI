export interface PriceEntry {
  amount: number;
  currency: string;
}

export const WALLPAPER_PRICE: PriceEntry = {
  amount: 9900,
  currency: "INR",
};

export const CHART_HD_WALLPAPER_PRICE: PriceEntry = {
  amount: 4900,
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

export const DEITY_MANTRA_WALLPAPER_PRICE: PriceEntry = {
  amount: 19900,
  currency: "INR",
};

export const REGIONAL_TOGGLE_PRICE: PriceEntry = {
  amount: 9900,
  currency: "INR",
};

export const MASTER_ENGINE_PRICE: PriceEntry = {
  amount: 99900,
  currency: "INR",
};

export const REGIONAL_PACK_PRICE: PriceEntry = {
  amount: 29900,
  currency: "INR",
};

export const SAMUDRIKA_REPORT_PRICE: PriceEntry = {
  amount: 9900,
  currency: "INR",
};

export const MIN_RAZORPAY_ORDER_AMOUNT = 100;
export const DEFAULT_UPI_MERCHANT_VPA = "BHARATPE.9G0Q0D1J2B475837@unitype";
export const DEFAULT_UPI_MERCHANT_NAME = "Nakshatra Canvas";

export type WallpaperSku =
  | "standard"
  | "chart_hd"
  | "yantra"
  | "child_glass"
  | "deity_mantra"
  | "regional_toggle"
  | "regional_pack"
  | "master_engine"
  | "samudrika_report";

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
  return (
    value === "standard" ||
    value === "chart_hd" ||
    value === "yantra" ||
    value === "child_glass" ||
    value === "deity_mantra" ||
    value === "regional_toggle" ||
    value === "regional_pack" ||
    value === "master_engine" ||
    value === "samudrika_report"
  );
}

export function isKnownSubscriptionPlan(value: unknown): value is SubscriptionPlanId {
  return (
    value === "sadhaka_monthly" ||
    value === "pro_monthly" ||
    value === "sadhaka_yearly"
  );
}

export function wallpaperPriceForSku(sku: unknown): PriceEntry {
  if (sku === "chart_hd") {
    return { amount: CHART_HD_WALLPAPER_PRICE.amount, currency: CHART_HD_WALLPAPER_PRICE.currency };
  }
  if (sku === "yantra") {
    return { amount: YANTRA_WALLPAPER_PRICE.amount, currency: YANTRA_WALLPAPER_PRICE.currency };
  }
  if (sku === "child_glass") {
    return { amount: CHILD_GLASS_WALLPAPER_PRICE.amount, currency: CHILD_GLASS_WALLPAPER_PRICE.currency };
  }
  if (sku === "deity_mantra") {
    return { amount: DEITY_MANTRA_WALLPAPER_PRICE.amount, currency: DEITY_MANTRA_WALLPAPER_PRICE.currency };
  }
  if (sku === "regional_toggle") {
    return { amount: REGIONAL_TOGGLE_PRICE.amount, currency: REGIONAL_TOGGLE_PRICE.currency };
  }
  if (sku === "master_engine") {
    return { amount: MASTER_ENGINE_PRICE.amount, currency: MASTER_ENGINE_PRICE.currency };
  }
  if (sku === "regional_pack") {
    return { amount: REGIONAL_PACK_PRICE.amount, currency: REGIONAL_PACK_PRICE.currency };
  }
  if (sku === "samudrika_report") {
    return { amount: SAMUDRIKA_REPORT_PRICE.amount, currency: SAMUDRIKA_REPORT_PRICE.currency };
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

export type WalletPackId = "starter_29" | "sadhaka_49" | "deep_99";

export interface WalletPack {
  id: WalletPackId;
  name: string;
  amount: number;
  amountRupees: number;
  currency: "INR";
  credits: number;
  description: string;
}

export const WALLET_PACKS: Record<WalletPackId, WalletPack> = {
  starter_29: {
    id: "starter_29",
    name: "Quick Ask",
    amount: 2900,
    amountRupees: 29,
    currency: "INR",
    credits: 5,
    description: "5 AI Jyotiṣa chat credits with persistent chart memory.",
  },
  sadhaka_49: {
    id: "sadhaka_49",
    name: "Chart Clarity",
    amount: 4900,
    amountRupees: 49,
    currency: "INR",
    credits: 12,
    description: "12 AI Jyotiṣa chat credits with chart memory & Hinglish support.",
  },
  deep_99: {
    id: "deep_99",
    name: "Deep Jyotiṣa",
    amount: 9900,
    amountRupees: 99,
    currency: "INR",
    credits: 30,
    description: "30 AI Jyotiṣa chat credits for families and ongoing timing questions.",
  },
};

export function isKnownWalletPack(value: unknown): value is WalletPackId {
  return value === "starter_29" || value === "sadhaka_49" || value === "deep_99";
}

export function walletPackForId(packId: unknown): WalletPack | null {
  return isKnownWalletPack(packId) ? WALLET_PACKS[packId] : null;
}

