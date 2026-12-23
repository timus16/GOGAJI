import { createFileRoute } from "@tanstack/react-router";
import { currentUserId } from "~/server/session-helpers";
import { findPaidMasterEngineEntitlement, getWallpaperForOwner } from "~/server/db";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/master-engine/entitlement")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "master:engine:entitlement",
            allowMissingIp: true,
            message: "Too many entitlement checks.",
          });
          if (limited) return json({ error: limited }, 429);

          const userId = await currentUserId(request);
          if (!userId) {
            return json({ unlocked: false, sku: null, orderToken: null, authenticated: false }, 200);
          }

          const url = new URL(request.url);
          const token = (url.searchParams.get("token") ?? "").trim();
          if (token) {
            const specific = await getWallpaperForOwner(token, userId);
            if (specific && specific.status === "paid" && specific.sku === "master_engine") {
              return json(
                {
                  unlocked: true,
                  sku: "master_engine",
                  orderToken: specific.id,
                  authenticated: true,
                },
                200,
              );
            }
          }

          const entitlement = await findPaidMasterEngineEntitlement(userId);
          if (!entitlement.ok) {
            return json({ unlocked: false, sku: null, orderToken: null, authenticated: true }, 200);
          }
          if (entitlement.value) {
            return json(
              {
                unlocked: true,
                sku: "master_engine",
                orderToken: entitlement.value.id,
                authenticated: true,
              },
              200,
            );
          }

          return json({ unlocked: false, sku: null, orderToken: null, authenticated: true }, 200);
        } catch {
          return json({ unlocked: false, sku: null, orderToken: null }, 500);
        }
      },
    },
  },
});
