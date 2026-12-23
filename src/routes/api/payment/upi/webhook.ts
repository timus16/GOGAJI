import { createFileRoute } from "@tanstack/react-router";
import crypto from "node:crypto";
import { settleWalletOrder, settleWallpaperPayment } from "~/server/db";
import { isKnownSku, wallpaperPriceForSku, type WallpaperSku } from "~/server/price-table.server";
import { getKey } from "~/lib/env";
import { syncedEnv } from "~/server/env-sync";
import { checkRateLimit } from "~/server/rate-limit.server";

function verifyHmacSha256(rawBody: string, signature: string, secret: string): boolean {
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const normalized = signature.replace(/^sha256=/i, "").trim().toLowerCase();
  const a = Buffer.from(normalized, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function json(payload: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Open-source self-hosted UPI gateway webhook (compatible with YouPI-PG / PayFlow / BharatPe observers).
 * Verifies HMAC-SHA256 signature from `X-Webhook-Signature` or `X-UPI-Signature` using `UPI_WEBHOOK_SECRET`.
 */
export const Route = createFileRoute("/api/payment/upi/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "payment:upi:webhook",
            allowMissingIp: true,
            message: "Rate limit exceeded",
          });
          if (limited) return json({ ok: false, error: limited }, 429);

          const secret = getKey("UPI_WEBHOOK_SECRET", undefined, syncedEnv());
          if (!secret) {
            return json(
              { ok: false, error: "UPI webhook secret not configured" },
              503,
            );
          }

          const rawBody = await request.text();
          const sig =
            request.headers.get("x-upi-signature") ??
            request.headers.get("x-webhook-signature") ??
            "";
          if (!sig || !verifyHmacSha256(rawBody, sig, secret)) {
            return json({ ok: false, error: "Invalid webhook signature" }, 401);
          }

          let payload: unknown;
          try {
            payload = JSON.parse(rawBody);
          } catch {
            return json({ ok: false, error: "Invalid JSON payload" }, 400);
          }
          if (!isRecord(payload)) {
            return json({ ok: false, error: "Invalid payload" }, 400);
          }

          const status = typeof payload.status === "string" ? payload.status.toLowerCase() : "";
          if (status !== "paid" && status !== "success" && status !== "completed" && status !== "failed") {
            return json({ ok: true, ignored: true }, 200);
          }

          const providerRef =
            (typeof payload.utr === "string" && payload.utr.trim()) ||
            (typeof payload.transactionId === "string" && payload.transactionId.trim()) ||
            (typeof payload.payment_id === "string" && payload.payment_id.trim()) ||
            "";
          const wallpaperId =
            (typeof payload.wallpaperToken === "string" && payload.wallpaperToken.trim()) ||
            (typeof payload.metadata === "object" &&
            payload.metadata !== null &&
            typeof (payload.metadata as Record<string, unknown>).wallpaperToken === "string"
              ? String((payload.metadata as Record<string, unknown>).wallpaperToken).trim()
              : "");
          const userId =
            (typeof payload.userId === "string" && payload.userId.trim()) ||
            (typeof payload.metadata === "object" &&
            payload.metadata !== null &&
            typeof (payload.metadata as Record<string, unknown>).userId === "string"
              ? String((payload.metadata as Record<string, unknown>).userId).trim()
              : "");
          const rawSku =
            payload.sku ??
            (isRecord(payload.metadata) ? payload.metadata.sku : undefined);
          const sku: WallpaperSku = isKnownSku(rawSku) ? rawSku : "standard";

          const orderRef =
            (typeof payload.orderRef === "string" && payload.orderRef.trim()) ||
            (typeof payload.tr === "string" && payload.tr.trim()) ||
            "";
          const orderType =
            typeof payload.orderType === "string" ? payload.orderType.toLowerCase() : "";
          const reportedPaise =
            typeof payload.amountPaise === "number"
              ? payload.amountPaise
              : typeof payload.amount === "number"
                ? payload.amount >= 1000
                  ? Math.round(payload.amount)
                  : Math.round(payload.amount * 100)
                : null;

          if (orderRef && (orderType === "wallet_topup" || orderRef.toUpperCase().startsWith("NCW"))) {
            const walletSettled = await settleWalletOrder({
              orderRef,
              providerRef: providerRef ? `upi_${providerRef}` : `upi_${orderRef}`,
              status: status === "failed" ? "failed" : "paid",
              reportedPaise,
            });
            if (!walletSettled.ok) {
              return json({ ok: false, error: "Could not settle wallet top-up" }, 500);
            }
            if (walletSettled.value === "amount_mismatch") {
              return json({ ok: false, error: "Amount mismatch" }, 400);
            }
            return json({ ok: true, orderType: "wallet_topup", outcome: walletSettled.value }, 200);
          }

          if (!providerRef || !wallpaperId || !userId) {
            return json({ ok: false, error: "Missing required order identifiers" }, 400);
          }

          const expected = wallpaperPriceForSku(sku);
          if (status !== "failed") {
            if (reportedPaise === null || !Number.isFinite(reportedPaise) || reportedPaise < expected.amount) {
              return json({ ok: false, error: "Amount mismatch or missing amount" }, 400);
            }
          }

          const settled = await settleWallpaperPayment({
            providerRef: `upi_${providerRef}`,
            razorpayPaymentId: providerRef,
            razorpayOrderId:
              typeof payload.orderRef === "string" ? payload.orderRef.trim() : undefined,
            wallpaperId,
            userId,
            sku,
            status: status === "failed" ? "failed" : "paid",
          });
          if (!settled.ok) {
            return json({ ok: false, error: "Could not settle order" }, 500);
          }

          return json({ ok: true, outcome: settled.value }, 200);
        } catch {
          return json({ ok: false, error: "Webhook error" }, 500);
        }
      },
    },
  },
});
