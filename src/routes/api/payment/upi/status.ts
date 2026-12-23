import { createFileRoute } from "@tanstack/react-router";
import { currentUserId } from "~/server/session-helpers";
import { getWallpaperForOwner } from "~/server/db";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/payment/upi/status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "payment:upi:status",
            allowMissingIp: true,
            message: "Too many status checks.",
          });
          if (limited) return json({ error: limited }, 429);

          const url = new URL(request.url);
          const token = (url.searchParams.get("token") ?? "").trim();
          if (!token) return json({ error: "Missing order token" }, 400);

          const userId = await currentUserId(request);
          if (!userId) return json({ error: "Authentication required" }, 401);

          const wallpaper = await getWallpaperForOwner(token, userId);
          if (!wallpaper) return json({ error: "Order not found" }, 404);

          const status = String(wallpaper.status ?? "pending_payment");
          const sku = String(wallpaper.sku ?? "standard");
          return json(
            {
              status,
              sku,
              paid: status === "paid",
              wallpaperUrl: status === "paid" ? `/wallpaper/${token}` : null,
            },
            200,
          );
        } catch {
          return json({ error: "Could not check payment status" }, 500);
        }
      },
    },
  },
});
