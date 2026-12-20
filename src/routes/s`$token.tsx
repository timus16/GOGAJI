import { createFileRoute } from "@tanstack/react-router";
import { getShareToken, getWallpaperForOwner } from "~/server/db";
import { checkRateLimit } from "~/server/rate-limit.server";

function json(payload: unknown, status: number, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...(extra ?? {}) },
  });
}

export const Route = createFileRoute("/s`$token")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "share:view",
            allowMissingIp: true,
            message: "Too many requests. Please try again later.",
          });
          if (limited) {
            return json({ error: limited, code: "RATE_LIMITED" }, 429);
          }

          const token = (params as { token?: string }).token;
          if (!token) {
            return json({ error: "Missing share token", code: "MISSING_TOKEN" }, 400);
          }

          const result = await getShareToken(token);
          if (!result.ok) {
            return json({ error: "Share lookup failed", code: "INTERNAL" }, 500);
          }
          const entry = result.value;
          if (!entry) {
            return json({ error: "Share not found or expired", code: "NOT_FOUND" }, 404);
          }

          const wallpaper = await getWallpaperForOwner(entry.wallpaperId, entry.userId);
          if (!wallpaper) {
            return json({ error: "Wallpaper not found", code: "NOT_FOUND" }, 404);
          }

          if (wallpaper.status !== "paid") {
            return json({ error: "Wallpaper not purchased", code: "NOT_PAID" }, 403);
          }

          const imageData = wallpaper.image_data ? JSON.parse(wallpaper.image_data as string) : null;
          const chartSummary = wallpaper.chart_summary ? JSON.parse(wallpaper.chart_summary as string) : null;
          const conditions = wallpaper.conditions ? JSON.parse(wallpaper.conditions as string) : null;
          const reading = wallpaper.reading ? JSON.parse(wallpaper.reading as string) : null;
          const focusAreas = wallpaper.focus_areas ? (wallpaper.focus_areas as string).split(",") : [];

          return json(
            {
              id: wallpaper.id,
              wallpaperPrompt: wallpaper.wallpaper_prompt,
              image: imageData,
              presetId: wallpaper.preset_id,
              focusAreas,
              chartSummary,
              conditions,
              reading,
              createdAt: wallpaper.created_at,
              sku: wallpaper.sku,
              shareUrl: "/s/" + token,
            },
            200,
          );
        } catch {
          return json({ error: "Failed to retrieve shared wallpaper", code: "INTERNAL" }, 500);
        }
      },
    },
  },
});

