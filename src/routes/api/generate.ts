import { createFileRoute } from "@tanstack/react-router";
import { buildWallpaperResponse, type WallpaperRequest as BaseWallpaperRequest } from "~/server/ai";
import { syncedEnv } from "~/server/env-sync";
import { checkGenerationRateLimit } from "~/server/rate-limit.server";
import { currentQuotaIdentity } from "~/server/session-helpers";
import { enforceQuota } from "~/server/quota.server";
import { REGIONAL_SYSTEMS, type RegionalSystem } from "~/lib/regional-calculations";
import { AstroInputError, FALLBACK_LOCATION, validateCoordinates } from "~/lib/astro";

export type WallpaperRequest = BaseWallpaperRequest & {
  regionalSystem?: RegionalSystem;
  subject?: "self" | "child";
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRegionalSystem(value: unknown): value is RegionalSystem {
  return typeof value === "string" && REGIONAL_SYSTEMS.some((system) => system.id === value);
}

export function parseWallpaperRequest(value: unknown): WallpaperRequest | null {
  if (!isRecord(value)) return null;

  const name = value.name;
  const date = value.date || value.birthDate;
  const time = value.time || value.birthTime;
  const place = value.place || value.birthPlace;

  if (
    typeof name !== "string" || !name.trim() ||
    typeof date !== "string" || !date ||
    typeof time !== "string" || !time ||
    typeof place !== "string" || !place.trim()
  ) {
    return null;
  }

  const { latitude: _latitude, longitude: _longitude, ...rest } = value;
  const coordinates = validateCoordinates(value.latitude, value.longitude);
  const hasCoordinates = coordinates.latitude !== undefined && coordinates.longitude !== undefined;
  const timezone = typeof value.timezone === "string" && value.timezone
    ? value.timezone
    : "Asia/Kolkata";
  const presetId = typeof value.presetId === "string" && value.presetId
    ? value.presetId
    : "temple-gold";
  const focusAreas = Array.isArray(value.focusAreas) && value.focusAreas.every((area) => typeof area === "string")
    ? value.focusAreas as string[]
    : ["all"];
  const regionalSystem = isRegionalSystem(value.regionalSystem) ? value.regionalSystem : "vedic";
  const subject = value.subject === "self" ? "self" : "child";
  const keys = isRecord(value.keys)
    ? {
        ...(typeof value.keys.gemini === "string" ? { gemini: value.keys.gemini } : {}),
        ...(typeof value.keys.nvidia === "string" ? { nvidia: value.keys.nvidia } : {}),
      }
    : undefined;
  const deviceId = typeof value.deviceId === "string" ? value.deviceId : undefined;

  return {
    ...rest,
    name,
    date,
    time,
    place,
    ...(hasCoordinates
      ? { latitude: coordinates.latitude, longitude: coordinates.longitude }
      : {}),
    timezone,
    presetId,
    focusAreas,
    regionalSystem,
    subject,
    keys,
    deviceId,
  };
}

export const Route = createFileRoute("/api/generate")({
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

          const identity = await currentQuotaIdentity(request, payload.deviceId);
          const quota = await enforceQuota(identity, "wallpaper");
          if (!quota.allowed) {
            return new Response(
              JSON.stringify({ error: quota.reason ?? "Daily limit reached" }),
              { status: 429, headers: { "Content-Type": "application/json" } }
            );
          }

          const response = await buildWallpaperResponse(payload, syncedEnv());
          const body = payload.latitude === undefined && payload.longitude === undefined
            ? { ...response, approximateLocation: true, approximateLocationPlace: FALLBACK_LOCATION.label }
            : response;

          return new Response(JSON.stringify(body), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err) {
          if (err instanceof AstroInputError) {
            return new Response(
              JSON.stringify({ error: err.error, code: err.code, field: err.field }),
              { status: 400, headers: { "Content-Type": "application/json" } },
            );
          }
          console.error("Generate API error:", err);
          return new Response(
            JSON.stringify({ error: "Generation failed: " + (err instanceof Error ? err.message : String(err)) }),
            { status: 500 }
          );
        }
      },
    },
  },
});
