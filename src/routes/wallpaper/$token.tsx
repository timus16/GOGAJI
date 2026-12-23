import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { api } from "~/lib/api-client";
import { toast } from "~/components/ui/Toast";
import { getWallpaperForOwner } from "~/server/db";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { isKnownSku } from "~/server/price-table.server";
import { checkRateLimit } from "~/server/rate-limit.server";
import { DESKTOP, PHONE, downloadBlob, svgToPngBlob } from "~/lib/exporter";

interface WallpaperData {
  id: string;
  wallpaperPrompt: string | null;
  image: unknown;
  presetId: string | null;
  focusAreas: string[];
  chartSummary: unknown;
  conditions: unknown;
  reading: unknown;
  createdAt: string | number | null;
  sku: string | null;
}

function json(payload: unknown, status: number, extra?: Record<string, string>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...(extra ?? {}) },
  });
}

export const Route = createFileRoute("/wallpaper/$token")({
  component: WallpaperPage,
  server: {
    handlers: {
      GET: async ({ request, params, next }) => {
        const accept = request.headers.get("accept") || "";
        if (!accept.includes("application/json")) {
          return next();
        }
        try {
          const limited = await checkRateLimit(request, {
            limit: 60,
            windowMs: 60_000,
            scope: "wallpaper:token",
            allowMissingIp: true,
            message: "Too many wallpaper requests. Please try again later.",
          });
          if (limited) {
            return json({ error: limited, code: "RATE_LIMITED" }, 429);
          }
          const token = (params as { token?: string }).token;
          if (!token) {
            return json({ error: "Missing wallpaper token" }, 400);
          }
          const sessionToken = await readSessionToken(request);
          const userId = sessionToken ? await currentUserId(request, sessionToken) : null;
          if (!userId) {
            return json({ error: "Authentication required" }, 401);
          }
          const wallpaper = await getWallpaperForOwner(token, userId);
          if (!wallpaper) {
            return json({ error: "Wallpaper not found" }, 404);
          }
          if (wallpaper.status !== "paid") {
            return json({ error: "Wallpaper not purchased" }, 403);
          }
          const sku = isKnownSku(wallpaper.sku) ? wallpaper.sku : "standard";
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
              sku,
            },
            200,
          );
        } catch (err) {
          console.error("[wallpaper] Download error:", err);
          return json({ error: "Failed to retrieve wallpaper" }, 500);
        }
      },
    },
  },
});

function WallpaperPage() {
  const token = (typeof location !== "undefined" && location) ? location.pathname.split("/").pop() : null;
  const [data, setData] = useState<WallpaperData | null>(null);
  const [loading, setLoading] = useState(true);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!token) return;
    loadWallpaper();
  }, [token]);

  async function loadWallpaper() {
    setLoading(true);
    try {
      const res = await fetch("/wallpaper/" + token, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        toast.error("Failed to load wallpaper");
        return;
      }
      const d = (await res.json()) as WallpaperData;
      setData(d);
    } catch {
      toast.error("Failed to load wallpaper");
    } finally {
      setLoading(false);
    }
  }

  async function createShare() {
    if (!token) return;
    setShareLoading(true);
    try {
      const res = await api.post("/api/share/create", { wallpaperId: token });
      if (!res.ok) {
        const err = (await res.json() as { error?: string }).error;
        toast.error("Share failed", err ?? "Unknown error");
        return;
      }
      const result = (await res.json()) as { ok: boolean; token?: string; url?: string };
      if (result.ok && result.url) {
        setShareUrl(result.url);
        toast.success("Share created", result.url);
      }
    } catch {
      toast.error("Share failed", "Unexpected error");
    } finally {
      setShareLoading(false);
    }
  }

  function copyUrl(url: string) {
    navigator.clipboard.writeText(url).then(() => {
      toast.success("Copied", "Share link copied");
    });
  }

  const imageData = data?.image;
  const svgHtml = typeof imageData === "string" ? imageData : "";

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="animate-pulse text-amber-400">Loading wallpaper...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="display text-2xl text-bone">Wallpaper unavailable</h1>
        <p className="text-sm text-mute">Sign in to access your purchased wallpaper or create a new one.</p>
        <Link to="/" className="text-amber-400 hover:text-amber-300 text-sm">← Back to generator</Link>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] text-neutral-100 px-4 py-12">
      <Link to="/" className="inline-block mb-6 text-amber-400 hover:text-amber-300 text-sm font-medium transition-colors">
        ← Back to generator
      </Link>

      <div className="mx-auto max-w-3xl">
        <div className="panel p-6 mb-6">
          <h1 className="display text-2xl font-semibold text-bone mb-2">{data.wallpaperPrompt ?? "Wallpaper"}</h1>
          <p className="text-mute text-sm">
            Preset: {data.presetId ?? "-"} &middot; {new Date(String(data.createdAt)).toLocaleDateString()}
          </p>
        </div>

        <div className="aspect-[9/16] rounded-xl overflow-hidden border border-gold/20 bg-void mb-6">
          <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: svgHtml }} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={async () => {
              if (!data) return;
              setDownloading(true);
              try {
                if (typeof data.image === "string" && data.image.trim().startsWith("<svg")) {
                  const blob = await svgToPngBlob(data.image, PHONE.width, PHONE.height);
                  downloadBlob(blob, `nakshatra-canvas-${data.id.slice(0, 8)}-${PHONE.width}x${PHONE.height}.png`);
                } else if (data.image && typeof data.image === "object" && "dataUrl" in (data.image as Record<string, unknown>)) {
                  const url = String((data.image as { dataUrl: string }).dataUrl);
                  if (url.startsWith("data:image/svg+xml")) {
                    const decoded = decodeURIComponent(url.split(",")[1] ?? "");
                    const blob = await svgToPngBlob(decoded, PHONE.width, PHONE.height);
                    downloadBlob(blob, `nakshatra-canvas-${data.id.slice(0, 8)}-${PHONE.width}x${PHONE.height}.png`);
                  } else {
                    const blob = await (await fetch(url)).blob();
                    downloadBlob(blob, `nakshatra-canvas-${data.id.slice(0, 8)}-${DESKTOP.width}x${DESKTOP.height}.png`);
                  }
                } else {
                  toast.info("Open the studio to re-export this edition.");
                }
              } catch {
                toast.error("Could not prepare Ultra-HD download");
              } finally {
                setDownloading(false);
              }
            }}
            disabled={downloading}
            className="rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-3 font-serif text-base font-semibold tracking-wide text-void transition hover:from-gold-light hover:to-gold disabled:opacity-50"
          >
            {downloading ? "Preparing HD…" : "Download Ultra-HD PNG"}
          </button>
          <button
            onClick={createShare}
            disabled={shareLoading || !!shareUrl}
            className="rounded-xl border border-gold/30 bg-void/60 px-4 py-3 font-serif text-base tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10 disabled:opacity-50 disabled:cursor-not-allowed">
            {shareLoading ? "Sharing..." : shareUrl ? "Shared" : "Share Wallpaper"}
          </button>
          <a
            href="/gallery"
            className="rounded-xl border border-gold/30 bg-void/60 px-4 py-3 font-serif text-base tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10 text-center">
            View Gallery
          </a>
        </div>

        {shareUrl && (
          <div className="mt-6 panel p-4">
            <p className="text-sm text-mute mb-2">Share link</p>
            <div className="flex gap-2">
              <input
                readOnly
                value={shareUrl}
                className="flex-1 rounded-xl border border-gold/20 bg-void/60 px-3 py-2 text-xs text-mute font-mono" />
              <button
                onClick={() => copyUrl(shareUrl)}
                className="rounded-xl border border-gold/30 bg-void/60 px-3 py-2 text-xs text-bone hover:border-gold hover:bg-gold/10"
                title="Copy link">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
              </button>
            </div>
            <p className="text-xs text-mute/60 mt-2">
              Expires in 7 days. No personal info is exposed in the shared link.
            </p>
          </div>
        )}

      </div>
    </div>
  );
}

