import { createFileRoute } from "@tanstack/react-router";
import { getWallpaperForOwner } from "~/server/db";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { isKnownSku } from "~/server/price-table.server";
import { checkRateLimit } from "~/server/rate-limit.server";

export const Route = createFileRoute("/wallpaper/$token")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        try {
          const limited = checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "wallpaper:token",
            allowMissingIp: true,
            message: "Too many wallpaper requests. Please try again later.",
          });
          if (limited) {
            return new Response(
              JSON.stringify({ error: limited, code: "RATE_LIMITED" }),
              { status: 429, headers: { "Content-Type": "application/json" } }
            );
          }

          const token = params.token;
          if (!token) {
            return new Response(JSON.stringify({ error: "Missing wallpaper token" }), {
              status: 400,
              headers: { "Content-Type": "application/json" },
            });
          }

          const sessionToken = await readSessionToken(request);
          const userId = sessionToken ? await currentUserId(request, sessionToken) : null;

          if (!userId) {
            return new Response(JSON.stringify({ error: "Authentication required" }), {
              status: 401,
              headers: { "Content-Type": "application/json" },
            });
          }

          const wallpaper = await getWallpaperForOwner(token, userId);

          if (!wallpaper) {
            return new Response(JSON.stringify({ error: "Wallpaper not found" }), {
              status: 404,
              headers: { "Content-Type": "application/json" },
            });
          }

          if (wallpaper.status !== "paid") {
            return new Response(JSON.stringify({ error: "Wallpaper not purchased" }), {
              status: 403,
              headers: { "Content-Type": "application/json" },
            });
          }

          const sku = isKnownSku(wallpaper.sku) ? wallpaper.sku : "standard";
          const imageData = wallpaper.image_data ? JSON.parse(wallpaper.image_data as string) : null;

          return new Response(
            JSON.stringify({
              id: wallpaper.id,
              wallpaperPrompt: wallpaper.wallpaper_prompt,
              image: imageData,
              presetId: wallpaper.preset_id,
              focusAreas: wallpaper.focus_areas ? (wallpaper.focus_areas as string).split(",") : [],
              chartSummary: wallpaper.chart_summary ? JSON.parse(wallpaper.chart_summary as string) : null,
              conditions: wallpaper.conditions ? JSON.parse(wallpaper.conditions as string) : null,
              reading: wallpaper.reading ? JSON.parse(wallpaper.reading as string) : null,
              createdAt: wallpaper.created_at,
              sku,
            }),
            { headers: { "Content-Type": "application/json", "X-Gogaji-Sku": sku } }
          );
        } catch (err) {
          console.error("[wallpaper] Download error:", err);
          return new Response(
            JSON.stringify({ error: "Failed to retrieve wallpaper" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});
