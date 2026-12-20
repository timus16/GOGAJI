import { createFileRoute } from "@tanstack/react-router";
import Razorpay from "razorpay";
import { readSessionToken, currentUserId, setSessionCookie } from "~/server/session-helpers";
import { insertUser, insertWallpaper } from "~/server/db";
import { hashPassword, randomId, signSession } from "~/server/auth";
import {
  formatWallpaperPrice,
  isKnownSku,
  wallpaperPriceForSku,
  MIN_RAZORPAY_ORDER_AMOUNT,
  type WallpaperSku,
} from "~/server/price-table.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { checkRateLimit } from "~/server/rate-limit.server";

const MAX_REQUEST_BODY_BYTES = 1_600_000;
const MAX_WALLPAPER_PROMPT_LENGTH = 2_000;
const MAX_CHART_SUMMARY_LENGTH = 2_000;
const MAX_CONDITIONS_LENGTH = 4_000;
const MAX_READING_LENGTH = 8_000;
const MAX_FOCUS_AREAS = 8;
const MAX_FOCUS_AREA_LENGTH = 40;
const MAX_PRESET_ID_LENGTH = 40;
const MAX_DEVICE_ID_LENGTH = 128;
const MAX_IMAGE_DATA_URL_LENGTH = 1_500_000;
const MIN_IMAGE_DIMENSION = 64;
const MAX_IMAGE_DIMENSION = 8_000;
const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
] as const;

type ImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

function razorpayCredentials(): { keyId: string; keySecret: string } | null {
  const env = syncedEnv();
  const keyId = getKey("RAZORPAY_KEY_ID", undefined, env);
  const keySecret = getKey("RAZORPAY_KEY_SECRET", undefined, env);
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function getRazorpayInstance(keyId: string, keySecret: string): Razorpay {
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

interface WallpaperImage {
  dataUrl: string;
  mime: ImageMime;
  width: number;
  height: number;
}

interface WallpaperPayload {
  chartSummary: string;
  conditions: string;
  reading: string;
  wallpaperPrompt: string;
  image?: WallpaperImage;
  presetId?: string;
  focusAreas?: string[];
}

interface CreateOrderRequest {
  wallpaperData: WallpaperPayload;
  deviceId?: string;
  sku: WallpaperSku;
}

interface CreateOrderResponse {
  order_id: string;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  wallpaperToken: string;
  sku: WallpaperSku;
  price: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isImageMime(value: unknown): value is ImageMime {
  return typeof value === "string" && ALLOWED_IMAGE_MIME_TYPES.some((mime) => mime === value);
}

function readBoundedString(value: unknown, maxLength: number): string | null {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > maxLength) return null;
  return value;
}

function parseCreateOrderRequest(raw: unknown): CreateOrderRequest | null {
  if (!isRecord(raw)) return null;
  const wallpaper = raw.wallpaperData;
  if (!isRecord(wallpaper)) return null;

  const prompt = readBoundedString(wallpaper.wallpaperPrompt, MAX_WALLPAPER_PROMPT_LENGTH);
  const chartSummary = readBoundedString(wallpaper.chartSummary, MAX_CHART_SUMMARY_LENGTH);
  const conditions = readBoundedString(wallpaper.conditions, MAX_CONDITIONS_LENGTH);
  const reading = readBoundedString(wallpaper.reading, MAX_READING_LENGTH);
  if (prompt === null || !prompt.trim()) return null;
  if (chartSummary === null || conditions === null || reading === null) return null;

  const presetIdValue = wallpaper.presetId;
  if (
    presetIdValue !== undefined &&
    (typeof presetIdValue !== "string" || presetIdValue.length > MAX_PRESET_ID_LENGTH)
  ) {
    return null;
  }

  const focusAreasValue = wallpaper.focusAreas;
  let focusAreas: string[] | undefined;
  if (focusAreasValue !== undefined) {
    if (Array.isArray(focusAreasValue)) {
      if (focusAreasValue.length > MAX_FOCUS_AREAS) return null;
      const parsedFocusAreas: string[] = [];
      for (const area of focusAreasValue) {
        if (typeof area !== "string" || area.length > MAX_FOCUS_AREA_LENGTH) return null;
        parsedFocusAreas.push(area);
      }
      focusAreas = parsedFocusAreas;
    } else if (typeof focusAreasValue === "string") {
      if (focusAreasValue.length > MAX_FOCUS_AREA_LENGTH) return null;
      focusAreas = [focusAreasValue];
    } else {
      return null;
    }
  }

  let image: WallpaperImage | undefined;
  if (wallpaper.image !== undefined) {
    const imageValue = wallpaper.image;
    if (!isRecord(imageValue)) return null;
    const { dataUrl, mime, width, height } = imageValue;
    if (typeof dataUrl !== "string" || dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH) return null;
    if (!isImageMime(mime) || !dataUrl.startsWith(`data:${mime};`)) return null;
    if (
      typeof width !== "number" ||
      !Number.isFinite(width) ||
      width < MIN_IMAGE_DIMENSION ||
      width > MAX_IMAGE_DIMENSION
    ) {
      return null;
    }
    if (
      typeof height !== "number" ||
      !Number.isFinite(height) ||
      height < MIN_IMAGE_DIMENSION ||
      height > MAX_IMAGE_DIMENSION
    ) {
      return null;
    }
    image = { dataUrl, mime, width, height };
  }

  const deviceId = raw.deviceId;
  if (
    deviceId !== undefined &&
    (typeof deviceId !== "string" || deviceId.length > MAX_DEVICE_ID_LENGTH)
  ) {
    return null;
  }

  const requestedSku = raw.sku !== undefined ? raw.sku : wallpaper.sku;
  return {
    sku: isKnownSku(requestedSku) ? requestedSku : "standard",
    wallpaperData: {
      chartSummary,
      conditions,
      reading,
      wallpaperPrompt: prompt.trim(),
      image,
      presetId: typeof presetIdValue === "string" ? presetIdValue : undefined,
      focusAreas,
    },
    deviceId: typeof deviceId === "string" ? deviceId : undefined,
  };
}

function errorResponse(
  error: string,
  code: string,
  status: number,
  headers: Record<string, string>,
): Response {
  return new Response(JSON.stringify({ error, code }), { status, headers });
}

export const Route = createFileRoute("/api/payment/create-order")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        try {
          const limited = await checkRateLimit(request, {
            limit: 10,
            windowMs: 10 * 60_000,
            scope: "payment:create-order",
            allowMissingIp: true,
            message: "Too many payment requests. Please try again later.",
          });
          if (limited) {
            return errorResponse(limited, "RATE_LIMITED", 429, headers);
          }

          const contentLength = request.headers.get("content-length");
          if (contentLength !== null) {
            const declaredLength = Number(contentLength);
            if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BODY_BYTES) {
              return errorResponse("Request body is too large", "PAYLOAD_TOO_LARGE", 413, headers);
            }
          }

          let rawBody: string;
          try {
            rawBody = await request.text();
          } catch {
            return errorResponse("Invalid wallpaper data", "INVALID_WALLPAPER_DATA", 400, headers);
          }
          if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BODY_BYTES) {
            return errorResponse("Request body is too large", "PAYLOAD_TOO_LARGE", 413, headers);
          }

          const credentials = razorpayCredentials();
          if (!credentials) {
            console.warn("[payment] Razorpay credentials not configured");
            return errorResponse(
              "Payment service not configured",
              "PAYMENT_NOT_CONFIGURED",
              503,
              headers,
            );
          }
          const razorpay = getRazorpayInstance(credentials.keyId, credentials.keySecret);

          let raw: unknown;
          try {
            raw = JSON.parse(rawBody);
          } catch {
            return errorResponse("Invalid wallpaper data", "INVALID_WALLPAPER_DATA", 400, headers);
          }

          const body = parseCreateOrderRequest(raw);
          if (!body) {
            return errorResponse("Invalid wallpaper data", "INVALID_WALLPAPER_DATA", 400, headers);
          }

          const price = wallpaperPriceForSku(body.sku);
          if (!Number.isInteger(price.amount) || price.amount < MIN_RAZORPAY_ORDER_AMOUNT) {
            return errorResponse(
              "Invalid payment amount",
              "INVALID_PAYMENT_AMOUNT",
              400,
              headers,
            );
          }

          const token = await readSessionToken(request);
          let userId: string | null = null;

          if (token) {
            userId = await currentUserId(request, token);
            if (!userId) {
              return errorResponse(
                "Session is invalid or has expired",
                "INVALID_SESSION",
                401,
                headers,
              );
            }
          } else {
            const email = `guest_${randomId().slice(0, 8)}@gogaji.local`;
            const passwordHash = await hashPassword(randomId());
            const insertResult = await insertUser({
              id: randomId(),
              email,
              password_hash: passwordHash,
            });
            if (!insertResult.ok) {
              console.error("[payment] Failed to create guest user");
              return errorResponse(
                "Could not start a purchase session",
                "PURCHASE_SESSION_FAILED",
                401,
                headers,
              );
            }
            userId = insertResult.value.id;
            try {
              const guestToken = await signSession(userId);
              const guestCookie = await setSessionCookie(guestToken, request);
              if (typeof guestCookie === "string") headers["Set-Cookie"] = guestCookie;
            } catch {
              console.error("[payment] Failed to create guest session");
              return errorResponse(
                "Could not start a purchase session",
                "PURCHASE_SESSION_FAILED",
                401,
                headers,
              );
            }
          }

          const wallpaperToken = randomId();
          const focusAreas = body.wallpaperData.focusAreas?.join(",") || null;

          const insertResult = await insertWallpaper({
            id: wallpaperToken,
            userId,
            deviceId: body.deviceId?.trim() || null,
            ipHash: "payment_pending",
            presetId: body.wallpaperData.presetId?.trim() || null,
            nakshatra: null,
            focusAreas,
            chartSummary: JSON.stringify(body.wallpaperData.chartSummary) ?? null,
            conditions: JSON.stringify(body.wallpaperData.conditions) ?? null,
            reading: JSON.stringify(body.wallpaperData.reading) ?? null,
            wallpaperPrompt: body.wallpaperData.wallpaperPrompt,
            imageData: body.wallpaperData.image ? JSON.stringify(body.wallpaperData.image) : null,
            sku: body.sku,
            status: "pending_payment",
          });

          if (!insertResult.ok) {
            console.error("[payment] Failed to store wallpaper");
            return errorResponse(
              "Could not prepare the purchase",
              "PURCHASE_PREPARATION_FAILED",
              500,
              headers,
            );
          }

          const order = await razorpay.orders.create({
            amount: price.amount,
            currency: price.currency,
            receipt: `wp_${wallpaperToken.replace(/-/g, "")}`,
            notes: {
              wallpaper_token: wallpaperToken,
              user_id: userId,
              sku: body.sku,
            },
          });

          const response: CreateOrderResponse = {
            order_id: order.id,
            orderId: order.id,
            amount: order.amount as number,
            currency: order.currency,
            keyId: credentials.keyId,
            wallpaperToken,
            sku: body.sku,
            price: formatWallpaperPrice(body.sku),
          };

          return new Response(JSON.stringify(response), { headers });
        } catch {
          console.error("[payment] Create order error");
          return errorResponse(
            "Failed to create payment order",
            "PAYMENT_ORDER_FAILED",
            500,
            { "Content-Type": "application/json" },
          );
        }
      },
    },
  },
});
