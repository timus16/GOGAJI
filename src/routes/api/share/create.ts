import { createFileRoute } from "@tanstack/react-router";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { getWallpaperForOwner, createShareToken, type DbResult } from "~/server/db";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: unknown, status: number, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...(extra ?? {}) },
  });
}

export const Route = createFileRoute("/api/share/create")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        try {
          const limited = await checkRateLimit(request, {
            limit: 30,
            windowMs: 60_000,
            scope: "share:create",
            allowMissingIp: true,
            message: "Too many share requests. Please try again later.",
          });
          if (limited) {
            return json({ ok: false, error: limited, code: "RATE_LIMITED" }, 429);
          }

          const sessionToken = await readSessionToken(request);
          const userId = sessionToken ? await currentUserId(request, sessionToken) : null;
          if (!userId) {
            return json({ ok: false, error: "Authentication required", code: "UNAUTHENTICATED" }, 401);
          }

          let raw: unknown;
          try {
            raw = await request.json();
          } catch {
            return json({ ok: false, error: "Invalid request body", code: "INVALID_BODY" }, 400);
          }
          if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
            return json({ ok: false, error: "Invalid request body", code: "INVALID_BODY" }, 400);
          }
          const body = raw as { wallpaperId?: unknown };
          const wallpaperId = typeof body.wallpaperId === "string" ? body.wallpaperId.trim() : "";
          if (!wallpaperId) {
            return json({ ok: false, error: "wallpaperId is required", code: "INVALID_INPUT" }, 400);
          }

          const wallpaper = await getWallpaperForOwner(wallpaperId, userId);
          if (!wallpaper) {
            return json({ ok: false, error: "Wallpaper not found", code: "NOT_FOUND" }, 404);
          }

          const token = crypto.randomUUID();
          const expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;

          const result: DbResult<{ token: string }> = await createShareToken({
            token,
            wallpaperId,
            userId,
            expiresAt,
          });
          if (!result.ok) {
            return json({ ok: false, error: result.error, code: result.code }, 500);
          }

          return json(
            { ok: true, token: result.value.token, url: "/s/" + result.value.token },
            200,
            headers,
          );
        } catch {
          return json({ ok: false, error: "Share creation failed", code: "INTERNAL" }, 500);
        }
      },
    },
  },
});

