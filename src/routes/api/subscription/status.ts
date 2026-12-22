import { createFileRoute } from "@tanstack/react-router";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { getActiveSubscriptionForUser } from "~/server/db";
import {
  SUBSCRIPTION_PLANS,
  isKnownSubscriptionPlan,
} from "~/server/price-table.server";

function json(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/subscription/status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const token = await readSessionToken(request);
          const userId = token ? await currentUserId(request, token) : null;
          if (!userId) {
            return json({ active: false, authenticated: false, subscription: null }, 200);
          }

          const result = await getActiveSubscriptionForUser(userId);
          if (!result.ok) {
            return json({ active: false, authenticated: true, error: "Unable to load subscription" }, 500);
          }

          const sub = result.value;
          if (!sub || !isKnownSubscriptionPlan(sub.plan_id)) {
            return json({ active: false, authenticated: true, subscription: null }, 200);
          }

          const plan = SUBSCRIPTION_PLANS[sub.plan_id];
          return json(
            {
              active: true,
              authenticated: true,
              subscription: {
                planId: plan.id,
                planName: plan.name,
                interval: plan.interval,
                status: sub.status,
                currentPeriodStart: sub.current_period_start,
                currentPeriodEnd: sub.current_period_end,
                wallpapersUsed: sub.ai_wallpapers_used,
                wallpapersLimit: plan.monthlyAiWallpapers,
                wallpapersRemaining: Math.max(0, plan.monthlyAiWallpapers - sub.ai_wallpapers_used),
                readingsUsed: sub.ai_readings_used,
                readingsLimit: plan.monthlyAiReadings,
                readingsRemaining: Math.max(0, plan.monthlyAiReadings - sub.ai_readings_used),
              },
            },
            200,
          );
        } catch {
          return json({ active: false, error: "Unable to load subscription" }, 500);
        }
      },
    },
  },
});
