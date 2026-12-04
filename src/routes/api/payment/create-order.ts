import { createFileRoute } from "@tanstack/react-router";
import Razorpay from "razorpay";
import { readSessionToken, currentUserId, setSessionCookie } from "~/server/session-helpers";
import { insertUser, insertWallpaper } from "~/server/db";
import { hashPassword, randomId, signSession } from "~/server/auth";
import { wallpaperPrice } from "~/server/price-table.server";

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim();
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim();

function getRazorpayInstance(): Razorpay | null {
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    console.warn("[payment] Razorpay credentials not configured");
    return null;
  }
  return new Razorpay({
    key_id: RAZORPAY_KEY_ID,
    key_secret: RAZORPAY_KEY_SECRET,
  });
}

interface WallpaperPayload {
  chartSummary: unknown;
  conditions: unknown;
  reading: unknown;
  wallpaperPrompt: string;
  image?: { dataUrl: string; mime: string; width: number; height: number };
  presetId?: string;
  focusAreas?: string[] | string;
}

interface CreateOrderRequest {
  wallpaperData: WallpaperPayload;
  deviceId?: string;
}

interface CreateOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  wallpaperToken: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCreateOrderRequest(raw: unknown): CreateOrderRequest | null {
  if (!isRecord(raw)) return null;
  const wallpaper = raw.wallpaperData;
  if (!isRecord(wallpaper)) return null;
  const prompt = typeof wallpaper.wallpaperPrompt === "string" ? wallpaper.wallpaperPrompt.trim() : "";
  if (!prompt) return null;
  const focusAreas =
    typeof wallpaper.focusAreas === "string" || Array.isArray(wallpaper.focusAreas)
      ? (wallpaper.focusAreas as string[] | string)
      : undefined;
  return {
    wallpaperData: {
      chartSummary: wallpaper.chartSummary,
      conditions: wallpaper.conditions,
      reading: wallpaper.reading,
      wallpaperPrompt: prompt,
      image: isRecord(wallpaper.image)
        ? (wallpaper.image as { dataUrl: string; mime: string; width: number; height: number })
        : undefined,
      presetId: typeof wallpaper.presetId === "string" ? wallpaper.presetId : undefined,
      focusAreas,
    },
    deviceId: typeof raw.deviceId === "string" ? raw.deviceId : undefined,
  };
}

export const Route = createFileRoute("/api/payment/create-order")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const razorpay = getRazorpayInstance();
          if (!razorpay) {
            return new Response(
              JSON.stringify({ error: "Payment service not configured" }),
              { status: 503, headers: { "Content-Type": "application/json" } }
            );
          }

          const headers: Record<string, string> = { "Content-Type": "application/json" };

          let raw: unknown;
          try {
            raw = await request.json();
          } catch {
            return new Response(
              JSON.stringify({ error: "Invalid wallpaper data" }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          const body = parseCreateOrderRequest(raw);
          if (!body) {
            return new Response(
              JSON.stringify({ error: "Invalid wallpaper data" }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          const token = await readSessionToken(request);
          let userId = token ? await currentUserId(request, token) : null;

          if (!userId) {
            const email = `guest_${randomId().slice(0, 8)}@gogaji.local`;
            const passwordHash = await hashPassword(randomId());
            const insertResult = await insertUser({
              id: randomId(),
              email,
              password_hash: passwordHash,
            });
            if (insertResult.ok) {
              userId = insertResult.value.id;
              try {
                const guestToken = await signSession(userId);
                const guestCookie = await setSessionCookie(guestToken, request);
                if (typeof guestCookie === "string") headers["Set-Cookie"] = guestCookie;
              } catch {
                console.error("[payment] Failed to create guest session");
              }
            }
          }

          if (!userId) {
            return new Response(
              JSON.stringify({ error: "Could not create user session" }),
              { status: 500, headers }
            );
          }

          const wallpaperToken = randomId();
          const focusAreas = Array.isArray(body.wallpaperData.focusAreas)
            ? body.wallpaperData.focusAreas.join(",")
            : body.wallpaperData.focusAreas?.trim() || null;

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
            status: "pending_payment",
          });

          if (!insertResult.ok) {
            console.error("[payment] Failed to store wallpaper");
            return new Response(
              JSON.stringify({ error: "Could not prepare the purchase" }),
              { status: 500, headers }
            );
          }

          const price = wallpaperPrice();
          const order = await razorpay.orders.create({
            amount: price.amount,
            currency: price.currency,
            receipt: `wallpaper_${wallpaperToken}`,
            notes: {
              wallpaper_token: wallpaperToken,
              user_id: userId,
            },
          });

          const response: CreateOrderResponse = {
            orderId: order.id,
            amount: order.amount as number,
            currency: order.currency,
            keyId: RAZORPAY_KEY_ID!,
            wallpaperToken,
          };

          return new Response(JSON.stringify(response), { headers });
        } catch (err) {
          console.error("[payment] Create order error");
          return new Response(
            JSON.stringify({ error: "Failed to create payment order" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});