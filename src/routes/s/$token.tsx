import { createFileRoute } from "@tanstack/react-router";
import { getShareToken, getWallpaperForOwner } from "~/server/db";
import { checkRateLimit } from "~/server/rate-limit.server";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(payload: unknown, status: number, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders, ...(extra ?? {}) },
  });
}

export const Route = createFileRoute("/s/$token")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "share:view",
            allowMissingIp: true,
            message: "Too many share requests. Please try again later.",
          });
          if (limited) {
            return json({ error: limited, code: "RATE_LIMITED" }, 429);
          }
          const token = (params as { token?: string }).token;
          if (!token) {
            return json({ error: "Missing share token" }, 400);
          }
          const result = await getShareToken(token);
          if (!result.ok) {
            return json({ error: "Share lookup failed" }, 500);
          }
          if (!result.value) {
            return json({ error: "Share not found or expired" }, 404);
          }
          const wallpaper = await getWallpaperForOwner(result.value.wallpaperId, result.value.userId);
          if (!wallpaper) {
            return json({ error: "Wallpaper not found" }, 404);
          }
          const imageData = wallpaper.image_data ? JSON.parse(wallpaper.image_data as string) : null;
          return json(
            {
              id: wallpaper.id,
              wallpaperPrompt: wallpaper.wallpaper_prompt,
              image: imageData,
              presetId: wallpaper.preset_id,
              focusAreas: wallpaper.focus_areas ? (wallpaper.focus_areas as string).split(",") : [],
              chartSummary: wallpaper.chart_summary ? JSON.parse(wallpaper.chart_summary as string) : null,
              conditions: wallpaper.conditions ? JSON.parse(wallpaper.conditions as string) : null,
              reading: wallpaper.reading ? JSON.parse(wallpaper.reading as string) : null,
              createdAt: wallpaper.created_at,
              sku: wallpaper.sku,
            },
            200,
          );
        } catch (err) {
          console.error("[share] View error:", err);
          return json({ error: "Failed to retrieve shared wallpaper" }, 500);
        }
      },
      OPTIONS: async () => {
        return new Response(null, {
          status: 204,
          headers: corsHeaders,
        });
      },
    },
  },
});
