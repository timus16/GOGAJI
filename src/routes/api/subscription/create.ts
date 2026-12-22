import { createFileRoute } from "@tanstack/react-router";
import Razorpay from "razorpay";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { createSubscriptionRecord } from "~/server/db";
import { randomId } from "~/server/auth";
import {
  SUBSCRIPTION_PLANS,
  formatPlanPrice,
  isKnownSubscriptionPlan,
  razorpayPlanIdEnvKey,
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

async function resolveRazorpayPlanId(
  razorpay: Razorpay,
  planId: SubscriptionPlanId,
): Promise<string> {
  const env = syncedEnv();
  const envKey = razorpayPlanIdEnvKey(planId);
  const configured = getKey(envKey, undefined, env);
  if (configured) return configured;

  const plan = SUBSCRIPTION_PLANS[planId];
  const created = await razorpay.plans.create({
    period: plan.interval,
    interval: 1,
    item: {
      name: `Nakshatra Canvas - ${plan.name}`,
      amount: plan.amount,
      currency: plan.currency,
      description: plan.description,
    },
    notes: {
      plan_id: plan.id,
    },
  });
  return created.id;
}

export const Route = createFileRoute("/api/subscription/create")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 10,
            windowMs: 10 * 60_000,
            scope: "subscription:create",
            allowMissingIp: true,
            message: "Too many subscription requests. Please try again later.",
          });
          if (limited) {
            return json({ error: limited, code: "RATE_LIMITED" }, 429);
          }

          const token = await readSessionToken(request);
          const userId = token ? await currentUserId(request, token) : null;
          if (!userId) {
            return json(
              { error: "Sign in to start a subscription", code: "AUTH_REQUIRED" },
              401,
            );
          }

          const credentials = razorpayCredentials();
          if (!credentials) {
            return json(
              { error: "Subscription service not configured", code: "PAYMENT_NOT_CONFIGURED" },
              503,
            );
          }

          let raw: unknown;
          try {
            raw = await request.json();
          } catch {
            return json({ error: "Invalid request body", code: "INVALID_REQUEST" }, 400);
          }

          const planId =
            raw && typeof raw === "object" && !Array.isArray(raw)
              ? (raw as { planId?: unknown }).planId
              : undefined;
          if (!isKnownSubscriptionPlan(planId)) {
            return json({ error: "Unknown subscription plan", code: "INVALID_PLAN" }, 400);
          }

          const plan = SUBSCRIPTION_PLANS[planId];
          const razorpay = new Razorpay({
            key_id: credentials.keyId,
            key_secret: credentials.keySecret,
          });

          const razorpayPlanId = await resolveRazorpayPlanId(razorpay, plan.id);
          const totalCount = plan.interval === "yearly" ? 10 : 120;

          const subscription = await razorpay.subscriptions.create({
            plan_id: razorpayPlanId,
            total_count: totalCount,
            quantity: 1,
            customer_notify: 1,
            notes: {
              user_id: userId,
              plan_id: plan.id,
            },
          });

          const saved = await createSubscriptionRecord({
            id: randomId(),
            userId,
            planId: plan.id,
            razorpaySubscriptionId: subscription.id,
            razorpayPlanId,
            status: "created",
          });

          if (!saved.ok) {
            console.error("[subscription] Failed to persist subscription");
            return json(
              { error: "Could not save subscription", code: "SUBSCRIPTION_STORE_FAILED" },
              500,
            );
          }

          return json(
            {
              subscriptionId: subscription.id,
              keyId: credentials.keyId,
              planId: plan.id,
              planName: plan.name,
              amount: plan.amount,
              currency: plan.currency,
              price: formatPlanPrice(plan.id),
              monthlyAiWallpapers: plan.monthlyAiWallpapers,
              monthlyAiReadings: plan.monthlyAiReadings,
            },
            200,
          );
        } catch {
          console.error("[subscription] Create subscription error");
          return json(
            { error: "Failed to create subscription", code: "SUBSCRIPTION_CREATE_FAILED" },
            500,
          );
        }
      },
    },
  },
});
