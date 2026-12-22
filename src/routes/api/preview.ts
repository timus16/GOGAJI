import { createFileRoute } from "@tanstack/react-router";
import { buildWallpaperResponse } from "~/server/ai";
import { parseWallpaperRequest } from "./generate";
import { syncedEnv } from "~/server/env-sync";
import { checkGenerationRateLimit } from "~/server/rate-limit.server";
import { AstroInputError, FALLBACK_LOCATION } from "~/lib/astro";

export const Route = createFileRoute("/api/preview")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const limited = await checkGenerationRateLimit(request);
          if (limited) {
            return new Response(JSON.stringify({ error: limited }), {
              status: 429,
              headers: { "Content-Type": "application/json" },
            });
          }
          const data = await request.json();
          const payload = parseWallpaperRequest(data);
          if (!payload) {
            return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 });
          }
          const response = await buildWallpaperResponse(payload, syncedEnv());
          const body = payload.latitude === undefined && payload.longitude === undefined
            ? { ...response, approximateLocation: true, approximateLocationPlace: FALLBACK_LOCATION.label }
            : response;
          return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
        } catch (err) {
          if (err instanceof AstroInputError) {
            return new Response(
              JSON.stringify({ error: err.error, code: err.code, field: err.field }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          console.error("Preview API error:", err);
          return new Response(JSON.stringify({ error: "Preview generation failed: " + (err instanceof Error ? err.message : String(err)) }), { status: 500 });
        }
      },
    },
  },
});
