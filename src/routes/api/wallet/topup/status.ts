import { createFileRoute } from "@tanstack/react-router";
import { getCredits, getWalletOrderForOwner } from "~/server/db";
import { currentUserId } from "~/server/session-helpers";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const Route = createFileRoute("/api/wallet/topup/status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "wallet:topup:status",
            allowMissingIp: true,
            message: "Too many status checks.",
          });
          if (limited) return json({ error: limited }, 429);

          const url = new URL(request.url);
          const orderRef = (url.searchParams.get("orderRef") ?? "").trim();
          if (!orderRef) return json({ error: "Missing orderRef" }, 400);

          const userId = await currentUserId(request);
          if (!userId) return json({ error: "Authentication required" }, 401);

          const orderRes = await getWalletOrderForOwner(orderRef, userId);
          if (!orderRes.ok || !orderRes.value) return json({ error: "Order not found" }, 404);

          const balanceRes = await getCredits(userId);
          const status = orderRes.value.status;
          return json(
            {
              orderRef: orderRes.value.orderRef,
              status,
              paid: status === "paid",
              creditsGranted: status === "paid" ? orderRes.value.credits : 0,
              credits: balanceRes.ok ? balanceRes.value : 0,
            },
            200,
          );
        } catch {
          return json({ error: "Could not check wallet order status" }, 500);
        }
      },
    },
  },
});
