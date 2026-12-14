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

export const MIN_RAZORPAY_ORDER_AMOUNT = 100;

export type WallpaperSku = "standard" | "yantra";

export interface PriceRequest {
  amount?: unknown;
  currency?: unknown;
}

export function wallpaperPrice(_request?: PriceRequest): PriceEntry {
  return { amount: WALLPAPER_PRICE.amount, currency: WALLPAPER_PRICE.currency };
}

export function isKnownSku(value: unknown): value is WallpaperSku {
  return value === "standard" || value === "yantra";
}

export function wallpaperPriceForSku(sku: unknown): PriceEntry {
  if (sku === "yantra") {
    return { amount: YANTRA_WALLPAPER_PRICE.amount, currency: YANTRA_WALLPAPER_PRICE.currency };
  }
  return { amount: WALLPAPER_PRICE.amount, currency: WALLPAPER_PRICE.currency };
}

export function formatWallpaperPrice(sku?: WallpaperSku): string {
  const price = wallpaperPriceForSku(sku);
  return `Rs ${Math.round(price.amount / 100)}`;
}
