import { createFileRoute } from "@tanstack/react-router";
import { readSessionToken, currentUserId, setSessionCookie } from "~/server/session-helpers";
import { insertUser, insertWallpaper } from "~/server/db";
import { hashPassword, randomId, signSession } from "~/server/auth";
import {
  DEFAULT_UPI_MERCHANT_NAME,
  DEFAULT_UPI_MERCHANT_VPA,
  formatWallpaperPrice,
  isKnownSku,
  wallpaperPriceForSku,
  type WallpaperSku,
} from "~/server/price-table.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { checkRateLimit } from "~/server/rate-limit.server";

const MAX_REQUEST_BODY_BYTES = 1_600_000;
const MAX_IMAGE_DATA_URL_LENGTH = 1_500_000;
const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

type ImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

interface ParsedWallpaperImage {
  dataUrl: string;
  mime: ImageMime;
  width: number;
  height: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isImageMime(value: unknown): value is ImageMime {
  return typeof value === "string" && ALLOWED_IMAGE_MIME_TYPES.some((m) => m === value);
}

function readBoundedString(value: unknown, max: number): string | null {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > max) return null;
  return value;
}

function resolveUpiMerchant(): { vpa: string; name: string } {
  const env = syncedEnv();
  const vpa = (
    getKey("UPI_MERCHANT_VPA", undefined, env) ||
    getKey("VITE_UPI_MERCHANT_VPA", undefined, env) ||
    DEFAULT_UPI_MERCHANT_VPA
  ).trim();
  const name = (
    getKey("UPI_MERCHANT_NAME", undefined, env) ||
    getKey("VITE_UPI_MERCHANT_NAME", undefined, env) ||
    DEFAULT_UPI_MERCHANT_NAME
  ).trim();
  return { vpa, name };
}

function buildUpiIntentUri(params: {
  vpa: string;
  name: string;
  amountRupees: number;
  orderRef: string;
  note: string;
}): string {
  const query = new URLSearchParams({
    pa: params.vpa,
    pn: params.name,
    am: params.amountRupees.toFixed(2),
    cu: "INR",
    tr: params.orderRef,
    tn: params.note.slice(0, 60),
  });
  return `upi://pay?${query.toString()}`;
}

function jsonError(error: string, code: string, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify({ error, code }), { status, headers });
}

export const Route = createFileRoute("/api/payment/upi/create")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        try {
          const limited = await checkRateLimit(request, {
            limit: 15,
            windowMs: 10 * 60_000,
            scope: "payment:upi:create",
            allowMissingIp: true,
            message: "Too many UPI checkout requests. Please try again in a few minutes.",
          });
          if (limited) return jsonError(limited, "RATE_LIMITED", 429, headers);

          const rawBody = await request.text();
          if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BODY_BYTES) {
            return jsonError("Request body is too large", "PAYLOAD_TOO_LARGE", 413, headers);
          }

          let raw: unknown;
          try {
            raw = JSON.parse(rawBody);
          } catch {
            return jsonError("Invalid request body", "INVALID_BODY", 400, headers);
          }
          if (!isRecord(raw) || !isRecord(raw.wallpaperData)) {
            return jsonError("Missing wallpaper data", "INVALID_WALLPAPER_DATA", 400, headers);
          }

          const wp = raw.wallpaperData;
          const prompt = readBoundedString(wp.wallpaperPrompt, 2_000);
          const chartSummary = readBoundedString(wp.chartSummary, 2_000);
          const conditions = readBoundedString(wp.conditions, 4_000);
          const reading = readBoundedString(wp.reading, 8_000);
          if (prompt === null || !prompt.trim() || chartSummary === null || conditions === null || reading === null) {
            return jsonError("Invalid wallpaper data", "INVALID_WALLPAPER_DATA", 400, headers);
          }

          let image: ParsedWallpaperImage | undefined;
          if (wp.image !== undefined) {
            if (!isRecord(wp.image)) {
              return jsonError("Invalid image payload", "INVALID_IMAGE", 400, headers);
            }
            const { dataUrl, mime, width, height } = wp.image;
            if (
              typeof dataUrl !== "string" ||
              dataUrl.length > MAX_IMAGE_DATA_URL_LENGTH ||
              !isImageMime(mime) ||
              !dataUrl.startsWith(`data:${mime};`) ||
              typeof width !== "number" || !Number.isFinite(width) || width < 64 || width > 8_000 ||
              typeof height !== "number" || !Number.isFinite(height) || height < 64 || height > 8_000
            ) {
              return jsonError("Invalid image payload", "INVALID_IMAGE", 400, headers);
            }
            image = { dataUrl, mime, width, height };
          }

          const requestedSku = raw.sku !== undefined ? raw.sku : wp.sku;
          const sku: WallpaperSku = isKnownSku(requestedSku) ? requestedSku : "standard";
          const price = wallpaperPriceForSku(sku);
          const amountRupees = Math.round(price.amount / 100);

          const token = await readSessionToken(request);
          let userId: string | null = null;
          if (token) {
            userId = await currentUserId(request, token);
            if (!userId) {
              return jsonError("Session expired. Please sign in again.", "INVALID_SESSION", 401, headers);
            }
          } else {
            const guestEmail = `guest_${randomId().slice(0, 8)}@gogaji.local`;
            const passwordHash = await hashPassword(randomId());
            const created = await insertUser({
              id: randomId(),
              email: guestEmail,
              password_hash: passwordHash,
            });
            if (!created.ok) {
              return jsonError("Could not start purchase session", "PURCHASE_SESSION_FAILED", 401, headers);
            }
            userId = created.value.id;
            const guestToken = await signSession(userId);
            const guestCookie = await setSessionCookie(guestToken, request);
            if (typeof guestCookie === "string") headers["Set-Cookie"] = guestCookie;
          }

          const wallpaperToken = randomId();
          const presetId = typeof wp.presetId === "string" ? wp.presetId.slice(0, 40).trim() : null;
          const focusAreas = Array.isArray(wp.focusAreas)
            ? wp.focusAreas.filter((v): v is string => typeof v === "string").slice(0, 8).join(",") || null
            : null;
          const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.slice(0, 128).trim() : null;

          const inserted = await insertWallpaper({
            id: wallpaperToken,
            userId,
            deviceId: deviceId || null,
            ipHash: "upi_pending",
            presetId: presetId || null,
            nakshatra: null,
            focusAreas,
            chartSummary: JSON.stringify(chartSummary),
            conditions: JSON.stringify(conditions),
            reading: JSON.stringify(reading),
            wallpaperPrompt: prompt.trim(),
            imageData: image ? JSON.stringify(image) : null,
            sku,
            status: "pending_payment",
          });
          if (!inserted.ok) {
            return jsonError("Could not prepare UPI order", "ORDER_PREP_FAILED", 500, headers);
          }

          const merchant = resolveUpiMerchant();
          const orderRef = `NC${wallpaperToken.replace(/-/g, "").slice(0, 12).toUpperCase()}`;
          const skuLabel =
            sku === "chart_hd"
              ? "Vedic Birth Chart HD"
              : sku === "child_glass"
              ? "Child Glassmorphism Wallpaper"
              : sku === "yantra"
                ? "Premium Yantra Wallpaper"
                : sku === "deity_mantra"
                  ? "Deity Bija Mantra Wallpaper"
                  : sku === "master_engine"
                    ? "Advanced Jaimini & Classical Predictive Engine Pack"
                    : sku === "regional_toggle"
                      ? "Regional Calculation Mode Unlock"
                      : sku === "regional_pack"
                        ? "Regional Vedic Calculation Pack"
                        : sku === "samudrika_report"
                          ? "Samudrika PDF & Voice Report"
                          : "HD Vedic Wallpaper";
          const upiUri = buildUpiIntentUri({
            vpa: merchant.vpa,
            name: merchant.name,
            amountRupees,
            orderRef,
            note: `${skuLabel} ${orderRef}`,
          });

          return new Response(
            JSON.stringify({
              orderRef,
              wallpaperToken,
              sku,
              amount: price.amount,
              amountRupees,
              currency: price.currency,
              price: formatWallpaperPrice(sku),
              merchantVpa: merchant.vpa,
              merchantName: merchant.name,
              upiUri,
              status: "pending_payment",
            }),
            { headers },
          );
        } catch {
          return jsonError("Could not create UPI order", "UPI_ORDER_FAILED", 500, headers);
        }
      },
    },
  },
});
