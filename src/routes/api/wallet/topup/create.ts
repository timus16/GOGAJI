import { createFileRoute } from "@tanstack/react-router";
import { randomId } from "~/server/auth";
import { createWalletOrder } from "~/server/db";
import {
  DEFAULT_UPI_MERCHANT_NAME,
  DEFAULT_UPI_MERCHANT_VPA,
  walletPackForId,
} from "~/server/price-table.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { checkRateLimit } from "~/server/rate-limit.server";
import { resolveOrCreateSession } from "~/server/session-guest";

function json(payload: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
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

export const Route = createFileRoute("/api/wallet/topup/create")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 15,
            windowMs: 10 * 60_000,
            scope: "wallet:topup:create",
            allowMissingIp: true,
            message: "Too many wallet top-up requests. Please wait a few minutes.",
          });
          if (limited) return json({ error: limited }, 429);

          let body: Record<string, unknown> = {};
          try {
            const parsed = await request.json();
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
              body = parsed as Record<string, unknown>;
            }
          } catch {
            return json({ error: "Invalid request body" }, 400);
          }

          const pack = walletPackForId(body.packId);
          if (!pack) {
            return json({ error: "Unknown wallet pack selected" }, 400);
          }

          const session = await resolveOrCreateSession(request, true);
          if (!session) {
            return json({ error: "Could not initialize wallet session" }, 401);
          }

          const id = randomId();
          const orderRef = `NCW${id.replace(/-/g, "").slice(0, 12).toUpperCase()}`;
          const created = await createWalletOrder({
            id,
            userId: session.userId,
            packId: pack.id,
            credits: pack.credits,
            amountPaise: pack.amount,
            currency: pack.currency,
            orderRef,
          });
          if (!created.ok) {
            return json({ error: "Could not create wallet order" }, 500);
          }

          const merchant = resolveUpiMerchant();
          const query = new URLSearchParams({
            pa: merchant.vpa,
            pn: merchant.name,
            am: pack.amountRupees.toFixed(2),
            cu: "INR",
            tr: orderRef,
            tn: `${pack.credits} Jyotisha Credits ${orderRef}`.slice(0, 60),
          });
          const upiUri = `upi://pay?${query.toString()}`;

          const extraHeaders = session.setCookie ? { "Set-Cookie": session.setCookie } : undefined;
          return json(
            {
              orderRef,
              packId: pack.id,
              packName: pack.name,
              credits: pack.credits,
              amountPaise: pack.amount,
              amountRupees: pack.amountRupees,
              price: `₹${pack.amountRupees}`,
              merchantVpa: merchant.vpa,
              merchantName: merchant.name,
              upiUri,
              status: "pending_payment",
            },
            200,
            extraHeaders,
          );
        } catch {
          return json({ error: "Could not start UPI wallet top-up" }, 500);
        }
      },
    },
  },
});
