import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { api } from "~/lib/api-client";
import { toast, useToast } from "~/components/ui/Toast";
import EmptyState from "~/components/EmptyState";
import Skeleton from "~/components/Skeleton";
import { readSessionToken, currentUserId } from "~/server/session-helpers";
import { listWallpapersForUser } from "~/server/db";

interface WallpaperListItem {
  id: string;
  wallpaper_prompt: string | null;
  image_data: string | null;
  status: string;
  preset_id: string | null;
  focus_areas: string | null;
  chart_summary: string | null;
  created_at: string | number | null;
  sku: string | null;
}

export const Route = createFileRoute("/gallery")({
  component: GalleryPage,
  server: {
    handlers: {
      GET: async ({ request, next }) => {
        const accept = request.headers.get("accept") || "";
        if (!accept.includes("application/json")) {
          return next();
        }
        const sessionToken = await readSessionToken(request);
        const userId = sessionToken ? await currentUserId(request, sessionToken) : null;
        if (!userId) {
          return new Response(JSON.stringify({ error: "Authentication required" }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        const result = await listWallpapersForUser(userId);
        if (!result.ok) {
          return new Response(JSON.stringify({ error: result.error }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ wallpapers: result.value }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});

function GalleryPage() {
  const { } = useToast();
  const [wallpapers, setWallpapers] = useState<WallpaperListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [shareLoading, setShareLoading] = useState<Set<string>>(new Set());
  const [shareUrls, setShareUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    loadWallpapers();
  }, []);

  async function loadWallpapers() {
    setLoading(true);
    setAuthRequired(false);
    try {
      const sessionRes = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({}),
      });
      if (sessionRes.ok) {
        const sessionData = (await sessionRes.json()) as { loggedIn?: boolean };
        if (!sessionData.loggedIn) {
          setAuthRequired(true);
          return;
        }
      }
      const res = await fetch("/gallery", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (res.status === 401) {
        setAuthRequired(true);
        return;
      }
      if (!res.ok) {
        toast.error("Failed to load gallery");
        return;
      }
      const data = (await res.json()) as { wallpapers: WallpaperListItem[] };
      setWallpapers(data.wallpapers ?? []);
    } catch {
      toast.error("Failed to load gallery");
    } finally {
      setLoading(false);
    }
  }

  async function createShare(wallpaperId: string) {
    setShareLoading((prev) => new Set([...prev, wallpaperId]));
    try {
      const res = await api.post("/api/share/create", { wallpaperId });
      if (!res.ok) {
        const err = (await res.json() as { error?: string }).error;
        toast.error("Share failed", err ?? "Unknown error");
        return;
      }
      const data = (await res.json()) as { ok: boolean; token?: string; url?: string };
      if (data.ok && data.token && data.url) {
        setShareUrls((prev) => ({ ...prev, [wallpaperId]: data.url } as Record<string, string>));
        toast.success("Share created", "Link: " + data.url);
      }
    } catch {
      toast.error("Share failed", "Unexpected error");
    } finally {
      setShareLoading((prev) => { const next = new Set(prev); next.delete(wallpaperId); return next; });
    }
  }

  function copyUrl(url: string) {
    navigator.clipboard.writeText(url).then(() => {
      toast.success("Copied", "Share link copied to clipboard");
    });
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] text-neutral-100 flex items-center justify-center px-4 py-12">
        <div className="flex flex-col items-center gap-3 text-neutral-300">
          <Skeleton variant="circle" className="w-16 h-16" />
          <p className="text-sm">Loading your wallpapers</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[60vh] text-neutral-100 px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <Link to="/" className="inline-block mb-6 text-amber-400 hover:text-amber-300 text-sm font-medium transition-colors">
          ← Back to generator
        </Link>
        <h1 className="display text-2xl md:text-3xl font-semibold text-bone mb-8">
          Your Wallpapers
        </h1>

        {authRequired ? (
          <EmptyState
            title="Sign in to view your gallery"
            description="Your saved and purchased wallpapers are linked to your account."
            icon={
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto">
                <rect x="5" y="11" width="14" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            }
            action={
              <Link to="/account" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void hover:from-gold-light hover:to-gold">
                Sign in
              </Link>
            }
          />
        ) : wallpapers.length === 0 ? (
          <EmptyState
            title="No wallpapers yet"
            description="Generate and purchase a wallpaper to see it here."
            icon={
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            }
            action={
              <Link to="/" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void hover:from-gold-light hover:to-gold">
                Create Wallpaper
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {wallpapers.map((wp) => {
              const shareUrl = shareUrls[wp.id];
              const isSharing = shareLoading.has(wp.id);
              const imageData = wp.image_data ? (() => { try { return JSON.parse(wp.image_data); } catch { return null; } })() : null;
              return (
                <article key={wp.id} className="panel p-4 relative group">
                  <div className="mb-3">
                    {imageData ? (
                      <div className="aspect-[9/16] rounded-lg overflow-hidden border border-gold/20 bg-void">
                        <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: typeof imageData === "string" ? imageData : "" }} />
                      </div>
                    ) : (
                      <div className="aspect-[9/16] rounded-lg border border-gold/20 bg-void/40 flex items-center justify-center text-mute text-xs">
                        No preview
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="display text-lg font-semibold text-bone truncate">{wp.wallpaper_prompt ?? "Untitled"}</h3>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        wp.status === "paid" ? "bg-jade/10 text-jade border border-jade/20" : "bg-neutral-800 text-neutral-400 border border-neutral-700"
                      }`}>
                        {wp.status === "paid" ? "Purchased" : "Pending"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm text-mute">
                      <span>Preset: {wp.preset_id ?? ""}</span>
                      <span>{new Date(String(wp.created_at)).toLocaleDateString()}</span>
                    </div>
                    {wp.focus_areas && (
                      <p className="text-xs text-mute/60 mt-1">{wp.focus_areas}</p>
                    )}
                  </div>
                  <div className="mt-4 flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={() => createShare(wp.id)}
                      disabled={isSharing || !!shareUrl}
                      className="flex-1 rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSharing ? "Sharing" : shareUrl ? "Shared" : "Share"}
                    </button>
                    {shareUrl && (
                      <div className="flex-1 flex gap-2">
                        <input
                          readOnly
                          value={shareUrl}
                          className="flex-1 rounded-xl border border-gold/20 bg-void/60 px-3 py-2 text-xs text-mute font-mono"
                        />
                        <button
                          onClick={() => copyUrl(shareUrl)}
                          className="rounded-xl border border-gold/30 bg-void/60 px-3 py-2 text-xs text-bone hover:border-gold hover:bg-gold/10"
                          title="Copy link"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

