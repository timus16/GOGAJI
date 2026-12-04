export interface PriceEntry {
  amount: number;
  currency: string;
}

export const WALLPAPER_PRICE: PriceEntry = {
  amount: 9900,
  currency: "INR",
};

export interface PriceRequest {
  amount?: unknown;
  currency?: unknown;
}

export function wallpaperPrice(_request?: PriceRequest): PriceEntry {
  return { amount: WALLPAPER_PRICE.amount, currency: WALLPAPER_PRICE.currency };
}