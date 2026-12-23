import { createFileRoute } from "@tanstack/react-router";
import { getCredits, listCreditLedger } from "~/server/db";
import { WALLET_PACKS } from "~/server/price-table.server";
import { resolveOrCreateSession } from "~/server/session-guest";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: Record<string, unknown>, status: number, extraHeaders?: Record<string, string>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
}

export const Route = createFileRoute("/api/wallet/status")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "wallet:status",
            allowMissingIp: true,
            message: "Too many wallet requests.",
          });
          if (limited) return json({ error: limited }, 429);

          const session = await resolveOrCreateSession(request, false);
          const packs = Object.values(WALLET_PACKS).map((p) => ({
            id: p.id,
            name: p.name,
            amountRupees: p.amountRupees,
            credits: p.credits,
            description: p.description,
          }));

          if (!session) {
            return json(
              {
                authenticated: false,
                credits: 5,
                starterCreditsPending: true,
                ledger: [],
                packs,
              },
              200,
            );
          }

          const [creditsRes, ledgerRes] = await Promise.all([
            getCredits(session.userId),
            listCreditLedger(session.userId, 15),
          ]);

          return json(
            {
              authenticated: true,
              credits: creditsRes.ok ? creditsRes.value : 0,
              starterCreditsPending: false,
              ledger: ledgerRes.ok ? ledgerRes.value : [],
              packs,
            },
            200,
          );
        } catch {
          return json({ error: "Could not load wallet status" }, 500);
        }
      },
    },
  },
});
