import { createFileRoute } from "@tanstack/react-router";
import Razorpay from "razorpay";
import crypto from "crypto";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { applySubscriptionEvent, getSubscriptionByRazorpayId } from "~/server/db";
import {
  SUBSCRIPTION_PLANS,
  isKnownSubscriptionPlan,
  type SubscriptionPlanId,
} from "~/server/price-table.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { checkRateLimit } from "~/server/rate-limit.server";

function razorpayCredentials(): { keyId: string; keySecret: string } | null {
  const env = syncedEnv();
  const keyId = getKey("RAZORPAY_KEY_ID", undefined, env);
  const keySecret = getKey("RAZORPAY_KEY_SECRET", undefined, env);
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

function json(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function verifySubscriptionSignature(
  paymentId: string,
  subscriptionId: string,
  signature: string,
  secret: string,
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest("hex");
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function unixToIso(value: unknown): string | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? new Date(value * 1000).toISOString()
    : null;
}

export const Route = createFileRoute("/api/subscription/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 20,
            windowMs: 10 * 60_000,
            scope: "subscription:verify",
            allowMissingIp: true,
            message: "Too many verification requests. Please try again later.",
          });
          if (limited) {
            return json({ success: false, error: limited, code: "RATE_LIMITED" }, 429);
          }

          const token = await readSessionToken(request);
          const userId = token ? await currentUserId(request, token) : null;
          if (!userId) {
            return json(
              { success: false, error: "Sign in to verify your subscription", code: "AUTH_REQUIRED" },
              401,
            );
          }

          const credentials = razorpayCredentials();
          if (!credentials) {
            return json(
              { success: false, error: "Subscription verification unavailable" },
              503,
            );
          }

          let raw: unknown;
          try {
            raw = await request.json();
          } catch {
            return json({ success: false, error: "Invalid verification payload" }, 400);
          }

          const body = raw && typeof raw === "object" && !Array.isArray(raw)
            ? (raw as Record<string, unknown>)
            : null;
          const paymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id.trim() : "";
          const subscriptionId = typeof body?.razorpay_subscription_id === "string" ? body.razorpay_subscription_id.trim() : "";
          const signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature.trim() : "";

          if (!paymentId || !subscriptionId || !signature) {
            return json(
              { success: false, error: "Missing required subscription verification fields" },
              400,
            );
          }

          if (!verifySubscriptionSignature(paymentId, subscriptionId, signature, credentials.keySecret)) {
            return json({ success: false, error: "Invalid subscription signature" }, 400);
          }

          const local = await getSubscriptionByRazorpayId(subscriptionId);
          if (!local.ok || !local.value || local.value.user_id !== userId) {
            return json(
              { success: false, error: "Subscription does not belong to this account" },
              400,
            );
          }

          const razorpay = new Razorpay({
            key_id: credentials.keyId,
            key_secret: credentials.keySecret,
          });
          const remote = (await razorpay.subscriptions.fetch(subscriptionId)) as unknown as {
            id?: string;
            status?: string;
            current_start?: number | null;
            current_end?: number | null;
            notes?: Record<string, unknown>;
          };

          const remoteUserId =
            remote?.notes && typeof remote.notes.user_id === "string"
              ? remote.notes.user_id.trim()
              : "";
          if (remoteUserId && remoteUserId !== userId) {
            return json(
              { success: false, error: "Subscription account mismatch" },
              400,
            );
          }

          if (remote?.status !== "authenticated" && remote?.status !== "active") {
            return json(
              { success: false, error: "Subscription is not active yet" },
              400,
            );
          }
          const status = remote.status;
          const periodStart = unixToIso(remote?.current_start) ?? new Date().toISOString();
          const planId: SubscriptionPlanId = isKnownSubscriptionPlan(local.value.plan_id)
            ? local.value.plan_id
            : "sadhaka_monthly";
          const plan = SUBSCRIPTION_PLANS[planId];
          const fallbackEndMs =
            Date.now() + (plan.interval === "yearly" ? 365 : 30) * 86_400_000;
          const periodEnd = unixToIso(remote?.current_end) ?? new Date(fallbackEndMs).toISOString();

          const applied = await applySubscriptionEvent({
            providerRef: `verify:${paymentId}:${subscriptionId}`,
            razorpaySubscriptionId: subscriptionId,
            eventType: "subscription.verified",
            status,
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            resetUsage: true,
          });

          if (!applied.ok) {
            return json({ success: false, error: "Failed to activate subscription" }, 500);
          }

          return json(
            {
              success: true,
              planId: plan.id,
              planName: plan.name,
              status,
              currentPeriodEnd: periodEnd,
              monthlyAiWallpapers: plan.monthlyAiWallpapers,
              monthlyAiReadings: plan.monthlyAiReadings,
            },
            200,
          );
        } catch {
          console.error("[subscription] Verify subscription error");
          return json({ success: false, error: "Subscription verification failed" }, 500);
        }
      },
    },
  },
});
