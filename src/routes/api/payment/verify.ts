import { createFileRoute } from "@tanstack/react-router";
import Razorpay from "razorpay";
import crypto from "crypto";
import { currentUserId, setSessionCookie } from "~/server/session-helpers";
import { signSession } from "~/server/auth";
import { settleWallpaperPayment } from "~/server/db";
import { WALLPAPER_PRICE } from "~/server/price-table.server";

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim();
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim();

interface VerifyRequest {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  wallpaperToken: string;
}

interface FetchedOrder {
  id: string;
  amount: number | string;
  currency: string;
  status: string;
  notes?: Record<string, unknown>;
}

interface FetchedPayment {
  id: string;
  order_id: string;
  amount: number | string;
  currency: string;
  status: string;
}

function getRazorpayInstance(): Razorpay | null {
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) return null;
  return new Razorpay({
    key_id: RAZORPAY_KEY_ID,
    key_secret: RAZORPAY_KEY_SECRET,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseVerifyRequest(raw: unknown): VerifyRequest | null {
  if (!isRecord(raw)) return null;
  const orderId = typeof raw.razorpay_order_id === "string" ? raw.razorpay_order_id.trim() : "";
  const paymentId = typeof raw.razorpay_payment_id === "string" ? raw.razorpay_payment_id.trim() : "";
  const signature = typeof raw.razorpay_signature === "string" ? raw.razorpay_signature.trim() : "";
  const wallpaperToken = typeof raw.wallpaperToken === "string" ? raw.wallpaperToken.trim() : "";
  if (!orderId || !paymentId || !signature || !wallpaperToken) return null;
  return {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
    wallpaperToken,
  };
}

function verifySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
  const provided = Buffer.from(signature, "utf8");
  const expected = Buffer.from(expectedSignature, "utf8");
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

function jsonResponse(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function matchesPrice(amount: number | string, currency: string): boolean {
  return (
    Number(amount) === WALLPAPER_PRICE.amount &&
    String(currency).toUpperCase() === WALLPAPER_PRICE.currency
  );
}

function readNote(notes: Record<string, unknown> | undefined, key: string): string {
  if (!notes) return "";
  const value = notes[key];
  return typeof value === "string" ? value.trim() : "";
}

export const Route = createFileRoute("/api/payment/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
            return jsonResponse(
              { success: false, error: "Payment verification unavailable" },
              503
            );
          }
          const razorpay = getRazorpayInstance();
          if (!razorpay) {
            return jsonResponse(
              { success: false, error: "Payment verification unavailable" },
              503
            );
          }

          let raw: unknown;
          try {
            raw = await request.json();
          } catch {
            return jsonResponse(
              { success: false, error: "Missing required payment verification fields" },
              400
            );
          }

          const body = parseVerifyRequest(raw);
          if (!body) {
            return jsonResponse(
              { success: false, error: "Missing required payment verification fields" },
              400
            );
          }

          const isValid = verifySignature(
            body.razorpay_order_id,
            body.razorpay_payment_id,
            body.razorpay_signature,
            RAZORPAY_KEY_SECRET
          );

          if (!isValid) {
            return jsonResponse(
              { success: false, error: "Invalid payment signature" },
              400
            );
          }

          let order: FetchedOrder;
          let payment: FetchedPayment;
          try {
            order = (await razorpay.orders.fetch(
              body.razorpay_order_id
            )) as unknown as FetchedOrder;
            payment = (await razorpay.payments.fetch(
              body.razorpay_payment_id
            )) as unknown as FetchedPayment;
          } catch {
            console.error("[payment] provider verification failed");
            return jsonResponse(
              { success: false, error: "Payment verification unavailable" },
              502
            );
          }

          if (!order || !payment) {
            return jsonResponse(
              { success: false, error: "Payment verification unavailable" },
              502
            );
          }

          if (order.status !== "paid") {
            return jsonResponse({ success: false, error: "Payment not completed" }, 400);
          }

          if (!matchesPrice(order.amount, order.currency)) {
            return jsonResponse({ success: false, error: "Payment amount mismatch" }, 400);
          }

          if (payment.order_id !== order.id) {
            return jsonResponse(
              { success: false, error: "Payment does not match the order" },
              400
            );
          }

          if (!matchesPrice(payment.amount, payment.currency)) {
            return jsonResponse({ success: false, error: "Payment amount mismatch" }, 400);
          }

          if (payment.status !== "captured" && payment.status !== "authorized") {
            return jsonResponse({ success: false, error: "Payment not completed" }, 400);
          }

          if (readNote(order.notes, "wallpaper_token") !== body.wallpaperToken) {
            return jsonResponse(
              { success: false, error: "Payment does not match this purchase" },
              400
            );
          }

          const userId = await currentUserId(request);
          if (!userId) {
            return jsonResponse(
              { success: false, error: "Sign in to complete this purchase" },
              400
            );
          }

          const orderUserId = readNote(order.notes, "user_id");
          if (orderUserId && orderUserId !== userId) {
            return jsonResponse(
              { success: false, error: "Payment does not belong to this account" },
              400
            );
          }

          const settlement = await settleWallpaperPayment({
            providerRef: body.razorpay_payment_id,
            razorpayPaymentId: body.razorpay_payment_id,
            razorpayOrderId: body.razorpay_order_id,
            wallpaperId: body.wallpaperToken,
            userId,
            status: "paid",
          });

          if (!settlement.ok) {
            console.error("[payment] settlement failed");
            return jsonResponse({ success: false, error: "Payment verification failed" }, 500);
          }

          if (settlement.value === "not_found") {
            return jsonResponse(
              { success: false, error: "Payment does not match this account" },
              400
            );
          }

          const headers: Record<string, string> = { "Content-Type": "application/json" };
          try {
            const sessionToken = await signSession(userId);
            const cookieHeader = await setSessionCookie(sessionToken, request);
            if (typeof cookieHeader === "string") headers["Set-Cookie"] = cookieHeader;
          } catch {
            console.error("[payment] session refresh failed");
          }

          return new Response(
            JSON.stringify({ success: true, wallpaperUrl: `/wallpaper/${body.wallpaperToken}` }),
            { headers }
          );
        } catch {
          console.error("[payment] verify error");
          return jsonResponse({ success: false, error: "Payment verification failed" }, 500);
        }
      },
    },
  },
});