import { createFileRoute } from "@tanstack/react-router";
import crypto from "node:crypto";
import {
  applySubscriptionEvent,
  settleWallpaperPayment,
  type SubscriptionStatus,
} from "~/server/db";
import {
  isKnownSku,
  wallpaperPriceForSku,
  type WallpaperSku,
} from "~/server/price-table.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { checkRateLimit } from "~/server/rate-limit.server";

function webhookSecret(): string | undefined {
  const env = syncedEnv();
  return (
    getKey("RAZORPAY_WEBHOOK_SECRET", undefined, env) ??
    getKey("RAZORPAY_KEY_SECRET", undefined, env)
  );
}

interface WebhookPaymentEntity {
  id: string;
  order_id: string;
  amount: number | string;
  currency: string;
  status: string;
  error_description?: string;
  notes?: Record<string, unknown>;
}

interface WebhookSubscriptionEntity {
  id: string;
  status: string;
  current_start: number | null;
  current_end: number | null;
  paid_count: number;
  notes?: Record<string, unknown>;
}

interface WebhookEvent {
  event: string;
  payment?: WebhookPaymentEntity;
  subscription?: WebhookSubscriptionEntity;
}

const SUBSCRIPTION_EVENT_STATUS: Record<string, { status: SubscriptionStatus; resetUsage?: boolean }> = {
  "subscription.authenticated": { status: "authenticated" },
  "subscription.activated": { status: "active" },
  "subscription.charged": { status: "active", resetUsage: true },
  "subscription.pending": { status: "pending" },
  "subscription.halted": { status: "halted" },
  "subscription.paused": { status: "paused" },
  "subscription.cancelled": { status: "cancelled" },
  "subscription.completed": { status: "completed" },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unixToIso(value: number | null): string | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? new Date(value * 1000).toISOString()
    : null;
}

function parseWebhookEvent(raw: string): WebhookEvent | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const event = typeof parsed.event === "string" ? parsed.event : "";
  if (!event) return null;
  const payload = isRecord(parsed.payload) ? parsed.payload : {};

  let payment: WebhookPaymentEntity | undefined;
  const paymentBlock = isRecord(payload.payment) ? payload.payment : null;
  const paymentEntity = paymentBlock && isRecord(paymentBlock.entity) ? paymentBlock.entity : null;
  if (paymentEntity) {
    const amount = paymentEntity.amount;
    payment = {
      id: typeof paymentEntity.id === "string" ? paymentEntity.id : "",
      order_id: typeof paymentEntity.order_id === "string" ? paymentEntity.order_id : "",
      amount: typeof amount === "number" ? amount : Number(amount ?? 0),
      currency: typeof paymentEntity.currency === "string" ? paymentEntity.currency : "",
      status: typeof paymentEntity.status === "string" ? paymentEntity.status : "",
      error_description:
        typeof paymentEntity.error_description === "string" ? paymentEntity.error_description : undefined,
      notes: isRecord(paymentEntity.notes) ? paymentEntity.notes : undefined,
    };
  }

  let subscription: WebhookSubscriptionEntity | undefined;
  const subBlock = isRecord(payload.subscription) ? payload.subscription : null;
  const subEntity = subBlock && isRecord(subBlock.entity) ? subBlock.entity : null;
  if (subEntity) {
    subscription = {
      id: typeof subEntity.id === "string" ? subEntity.id : "",
      status: typeof subEntity.status === "string" ? subEntity.status : "",
      current_start: typeof subEntity.current_start === "number" ? subEntity.current_start : null,
      current_end: typeof subEntity.current_end === "number" ? subEntity.current_end : null,
      paid_count: typeof subEntity.paid_count === "number" ? subEntity.paid_count : 0,
      notes: isRecord(subEntity.notes) ? subEntity.notes : undefined,
    };
  }

  return { event, payment, subscription };
}

function verifyWebhookSignature(
  body: string,
  signature: string,
  secret: string
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");
  const provided = Buffer.from(signature, "utf8");
  const expected = Buffer.from(expectedSignature, "utf8");
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

function readNote(notes: Record<string, unknown> | undefined, key: string): string {
  if (!notes) return "";
  const value = notes[key];
  return typeof value === "string" ? value.trim() : "";
}

function readSku(notes: Record<string, unknown> | undefined): WallpaperSku {
  const value = readNote(notes, "sku");
  return isKnownSku(value) ? value : "standard";
}

function matchesPrice(amount: number | string, currency: string, sku: WallpaperSku): boolean {
  const price = wallpaperPriceForSku(sku);
  return (
    Number(amount) === price.amount &&
    String(currency).toUpperCase() === price.currency
  );
}

export const Route = createFileRoute("/api/payment/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "payment:webhook",
            allowMissingIp: true,
            message: "Too many payment webhook requests. Please try again later.",
          });
          if (limited) {
            return new Response(
              JSON.stringify({ error: limited, code: "RATE_LIMITED" }),
              { status: 429, headers: { "Content-Type": "application/json" } }
            );
          }

          const secret = webhookSecret();
          if (!secret) {
            console.warn("[payment] webhook rejected: no webhook secret configured");
            return new Response("Payment webhook unavailable", { status: 503 });
          }

          const signature = request.headers.get("x-razorpay-signature");
          const rawBody = await request.text();

          if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
            console.warn("[payment] webhook rejected: invalid signature");
            return new Response("Invalid signature", { status: 400 });
          }

          const event = parseWebhookEvent(rawBody);
          if (!event) {
            return new Response("Invalid payload", { status: 400 });
          }

          const subscriptionRule = SUBSCRIPTION_EVENT_STATUS[event.event];
          if (subscriptionRule && event.subscription?.id) {
            const sub = event.subscription;
            const paymentRef = event.payment?.id || `${sub.paid_count}:${sub.current_start ?? 0}`;
            const providerRef = `${event.event}:${sub.id}:${paymentRef}`;
            const applied = await applySubscriptionEvent({
              providerRef,
              razorpaySubscriptionId: sub.id,
              eventType: event.event,
              status: subscriptionRule.status,
              currentPeriodStart: unixToIso(sub.current_start),
              currentPeriodEnd: unixToIso(sub.current_end),
              resetUsage: subscriptionRule.resetUsage === true,
            });
            if (!applied.ok) {
              console.error("[payment] subscription webhook settlement failed");
              return new Response("Internal Server Error", { status: 500 });
            }
            return new Response("OK", { status: 200 });
          }

          if (event.event === "payment.captured" || event.event === "payment.failed") {
            const payment = event.payment;
            if (!payment) {
              return new Response("OK", { status: 200 });
            }

            const sku = readSku(payment.notes);

            if (event.event === "payment.captured") {
              if (payment.status !== "captured" || !matchesPrice(payment.amount, payment.currency, sku)) {
                console.warn("[payment] captured payment did not match the expected state");
                return new Response("OK", { status: 200 });
              }
            }

            const wallpaperToken = readNote(payment.notes, "wallpaper_token");
            const userId = readNote(payment.notes, "user_id");
            if (!wallpaperToken || !userId) {
              console.warn("[payment] payment event without a purchase reference ignored");
              return new Response("OK", { status: 200 });
            }

            const settlement = await settleWallpaperPayment({
              providerRef:
                event.event === "payment.failed"
                  ? "failed:" + payment.id
                  : payment.id,
              razorpayPaymentId: payment.id,
              razorpayOrderId: payment.order_id,
              wallpaperId: wallpaperToken,
              userId,
              sku,
              status: event.event === "payment.failed" ? "failed" : "paid",
              failureReason: payment.error_description,
            });

            if (!settlement.ok) {
              console.error("[payment] webhook settlement failed");
              return new Response("Internal Server Error", { status: 500 });
            }

            if (settlement.value === "credited") {
              console.log("[payment] purchase settled");
            } else if (settlement.value === "duplicate") {
              console.log("[payment] duplicate payment event ignored");
            } else {
              console.log("[payment] no matching pending purchase for this event");
            }
          } else {
            console.log(`[payment] webhook received: ${event.event}`);
          }

          return new Response("OK", { status: 200 });
        } catch {
          console.error("[payment] webhook error");
          return new Response("Internal Server Error", { status: 500 });
        }
      },
    },
  },
});
