import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Download,
  Eye,
  Film,
  ImageDown,
  Lock,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import {
  computeChart,
  dms,
  validateCoordinates,
  type BirthInput,
} from "~/lib/astro";
import { computeRegionalPanchanga } from "~/lib/regional-calculations";
import { STATE_FALLBACK_COORDS } from "~/content/regional";
import { PRESETS, presetById } from "~/content/vedic-mapping";
import { buildWallpaperSvg } from "~/lib/wallpaper";
import { downloadBlob, previewFontFaceCss } from "~/lib/exporter";
import { useChart } from "~/components/ChartProvider";
import { useRegional } from "~/components/RegionalProvider";
import { useMotionPreference } from "~/components/MotionPreference";
import { PreviewShield } from "~/components/PreviewShield";
import { UpiCheckout } from "~/components/UpiCheckout";
import { DISPLAY_PRICES } from "~/lib/pricing";

type DeviceProfileId = "iphone" | "android" | "clean";

interface DeviceProfile {
  id: DeviceProfileId;
  label: string;
  ratioLabel: string;
  width: number;
  height: number;
  aspectClass: string;
}

const DEVICE_PROFILES: readonly DeviceProfile[] = [
  { id: "iphone", label: "iPhone Pro", ratioLabel: "9:19.5", width: 1290, height: 2796, aspectClass: "aspect-[1290/2796]" },
  { id: "android", label: "Android Tall", ratioLabel: "9:20", width: 1440, height: 3200, aspectClass: "aspect-[1440/3200]" },
  { id: "clean", label: "Frameless", ratioLabel: "9:19.5", width: 1440, height: 3120, aspectClass: "aspect-[1440/3120]" },
];

const DEFAULT_BIRTH: BirthInput = {
  name: "Aarav",
  date: "1996-08-14",
  time: "09:30",
  place: "Varanasi, India",
  latitude: 25.3176,
  longitude: 82.9739,
  timezone: "Asia/Kolkata",
};

function formatClock(now: Date, timeZone: string): { time: string; date: string } {
  try {
    const time = new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone,
    }).format(now);
    const date = new Intl.DateTimeFormat("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone,
    }).format(now);
    return { time, date };
  } catch {
    return {
      time: now.toTimeString().slice(0, 5),
      date: now.toDateString(),
    };
  }
}

export function LiveLockscreenStudio() {
  const { chart: activeChart, birthInput } = useChart();
  const { stateName, system: regionalSystem, tradition } = useRegional();
  const { paused: reducedMotion } = useMotionPreference();

  const initial = birthInput ?? activeChart?.input ?? DEFAULT_BIRTH;

  const [name, setName] = useState(initial.name || DEFAULT_BIRTH.name);
  const [date, setDate] = useState(initial.date || DEFAULT_BIRTH.date);
  const [time, setTime] = useState(initial.time || DEFAULT_BIRTH.time);
  const [place, setPlace] = useState(initial.place || DEFAULT_BIRTH.place);
  const [latitude, setLatitude] = useState(
    initial.latitude !== undefined ? String(initial.latitude) : "",
  );
  const [longitude, setLongitude] = useState(
    initial.longitude !== undefined ? String(initial.longitude) : "",
  );
  const [presetId, setPresetId] = useState<string>(PRESETS[0]?.id ?? "temple-gold");
  const [deviceId, setDeviceId] = useState<DeviceProfileId>("iphone");
  const [showSafeOverlay, setShowSafeOverlay] = useState(true);
  const [animateTransit, setAnimateTransit] = useState(true);
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState<"png" | "webm" | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());

  const modalCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!fullPreviewOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullPreviewOpen(false);
    };
    window.addEventListener("keydown", onKey);
    modalCloseRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [fullPreviewOpen]);

  const device = DEVICE_PROFILES.find((d) => d.id === deviceId) ?? DEVICE_PROFILES[0];
  const activePreset = presetById(presetId);

  const fallbackCoord = STATE_FALLBACK_COORDS[stateName] ?? {
    city: "Varanasi",
    latitude: DEFAULT_BIRTH.latitude!,
    longitude: DEFAULT_BIRTH.longitude!,
  };

  const payload = useMemo<BirthInput>(() => {
    try {
      const lat = latitude.trim() ? Number.parseFloat(latitude) : undefined;
      const lon = longitude.trim() ? Number.parseFloat(longitude) : undefined;
      const validated = validateCoordinates(lat, lon);
      return {
        name: name.trim() || "Seeker",
        date,
        time,
        place: place.trim() || stateName,
        latitude: validated.latitude ?? fallbackCoord.latitude,
        longitude: validated.longitude ?? fallbackCoord.longitude,
        timezone: "Asia/Kolkata",
      };
    } catch {
      return {
        ...DEFAULT_BIRTH,
        name: name.trim() || "Seeker",
        date,
        time,
        place: place.trim() || stateName,
        latitude: fallbackCoord.latitude,
        longitude: fallbackCoord.longitude,
      };
    }
  }, [date, fallbackCoord.latitude, fallbackCoord.longitude, latitude, longitude, name, place, stateName, time]);

  const regional = useMemo(
    () => computeRegionalPanchanga(payload, regionalSystem),
    [payload, regionalSystem],
  );

  // Live sky Moon transit (computed deterministically for the current minute).
  const liveMinuteKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  const liveSky = useMemo(() => {
    const [d, t] = liveMinuteKey.split("T");
    return computeChart({
      name: "Transit",
      date: d,
      time: t,
      place: stateName,
      latitude: payload.latitude,
      longitude: payload.longitude,
      timezone: "UTC",
    });
  }, [liveMinuteKey, payload.latitude, payload.longitude, stateName]);

  // Clean, watermark-free SVG artwork (watermark ONLY lives inside PreviewShield).
  const cleanSvg = useMemo(
    () =>
      buildWallpaperSvg({
        chart: regional.chart,
        presetId,
        width: device.width,
        height: device.height,
        fontFaceCss: previewFontFaceCss,
        regionalSystem,
        motion: animateTransit && !reducedMotion,
      }),
    [animateTransit, device.height, device.width, presetId, reducedMotion, regional.chart, regionalSystem],
  );

  const clock = formatClock(now, payload.timezone || "Asia/Kolkata");
  const liveTransitRashi = tradition.rashis[liveSky.moonSign];
  const liveTransitNakshatra = tradition.nakshatras[liveSky.moon.nakshatraIndex];
  const safeBaseName = (name.trim() || "nakshatra-lockscreen").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  const exportCleanSvg = () => {
    if (!unlockedUrl) return;
    downloadBlob(
      new Blob([cleanSvg], { type: "image/svg+xml;charset=utf-8" }),
      `${safeBaseName}-${device.id}.svg`,
    );
    setExportNotice("Clean vector SVG saved (no watermark, no clock chrome).");
  };

  const renderSvgToImage = (): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(new Blob([cleanSvg], { type: "image/svg+xml;charset=utf-8" }));
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Could not render wallpaper image"));
      };
      img.src = url;
    });

  const exportCleanPng = async () => {
    if (!unlockedUrl) return;
    setExportBusy("png");
    setExportNotice(null);
    try {
      const img = await renderSvgToImage();
      const canvas = document.createElement("canvas");
      canvas.width = device.width;
      canvas.height = device.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(img, 0, 0, device.width, device.height);
      await new Promise<void>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) return reject(new Error("PNG export failed"));
          downloadBlob(blob, `${safeBaseName}-${device.id}-${device.width}x${device.height}.png`);
          resolve();
        }, "image/png");
      });
      setExportNotice(`Ultra-HD ${device.width}×${device.height} PNG saved cleanly.`);
    } catch {
      setExportNotice("Could not export PNG on this browser. Try Clean SVG download.");
    } finally {
      setExportBusy(null);
    }
  };

  const exportLiveWebmLoop = async () => {
    if (!unlockedUrl) return;
    if (typeof MediaRecorder === "undefined") {
      setExportNotice("Live video export is not supported in this browser. Download Ultra-HD PNG instead.");
      return;
    }
    setExportBusy("webm");
    setExportNotice("Rendering 6-second seamless live lockscreen loop…");
    try {
      const img = await renderSvgToImage();
      const canvas = document.createElement("canvas");
      const outW = 720;
      const outH = Math.round((720 * device.height) / device.width);
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
      if (!mime) {
        setExportNotice("WebM recording is unavailable on this browser. Download Ultra-HD PNG instead.");
        setExportBusy(null);
        return;
      }

      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const done = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      const accent = activePreset.dark ? "rgba(235, 198, 108, 0.34)" : "rgba(130, 88, 22, 0.24)";
      const stars = Array.from({ length: 42 }, (_, i) => ({
        x: ((i * 197.3) % 100) / 100,
        y: ((i * 311.7) % 100) / 100,
        r: 0.9 + (i % 3) * 0.6,
        phase: i * 0.43,
      }));

      recorder.start();
      const durationMs = 6000;
      const fps = 30;
      const totalFrames = (durationMs / 1000) * fps;
      for (let f = 0; f < totalFrames; f++) {
        const p = f / totalFrames;
        const theta = p * Math.PI * 2;
        ctx.clearRect(0, 0, outW, outH);
        ctx.drawImage(img, 0, 0, outW, outH);

        // Subtle animated celestial halo around chart center.
        const cx = outW / 2;
        const cy = outH * 0.52;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(theta * 0.5);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, outW * 0.39, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Orbiting live Moon bindu
        const mx = Math.cos(theta) * outW * 0.39;
        const my = Math.sin(theta) * outW * 0.39;
        const glow = ctx.createRadialGradient(mx, my, 1, mx, my, 14);
        glow.addColorStop(0, "rgba(255, 244, 210, 0.9)");
        glow.addColorStop(1, "rgba(255, 244, 210, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, my, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Twinkling ambient nakshatra dust
        for (const s of stars) {
          const alpha = 0.14 + 0.38 * (0.5 + 0.5 * Math.sin(theta * 2 + s.phase));
          ctx.fillStyle = activePreset.dark
            ? `rgba(255, 236, 186, ${alpha.toFixed(3)})`
            : `rgba(120, 82, 24, ${(alpha * 0.7).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(s.x * outW, s.y * outH, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        await new Promise((r) => setTimeout(r, 1000 / fps));
      }
      recorder.stop();
      const videoBlob = await done;
      downloadBlob(videoBlob, `${safeBaseName}-live-lockscreen-loop.webm`);
      setExportNotice("Clean 6s animated live lockscreen WebM downloaded (no watermark, no clock overlay).");
    } catch {
      setExportNotice("Could not encode live loop on this browser. Ultra-HD PNG download is ready above.");
    } finally {
      setExportBusy(null);
    }
  };

  const renderLockscreenPreview = (large = false) => {
    const showChrome = deviceId !== "clean" && showSafeOverlay;
    return (
      <div
        className={`relative mx-auto w-full ${large ? "max-w-[380px]" : "max-w-[340px]"} ${
          deviceId === "clean"
            ? "rounded-2xl border border-gold/25"
            : "rounded-[2.8rem] border-[6px] border-white/15 bg-black p-1 shadow-2xl"
        }`}
      >
        <div
          className={`relative w-full overflow-hidden ${device.aspectClass} ${
            deviceId === "clean" ? "rounded-2xl" : "rounded-[2.3rem]"
          }`}
        >
          <PreviewShield
            protected={!unlockedUrl}
            tone={activePreset.dark ? "light" : "dark"}
            opacity={0.42}
            className="h-full w-full"
          >
            <div
              className="nc-art-surface h-full w-full [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: cleanSvg }}
            />
          </PreviewShield>

          {showChrome && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-6 py-7 text-center">
              <div className="flex flex-col items-center">
                <div className="mb-3 h-5 w-24 rounded-full bg-black/75 ring-1 ring-white/10" aria-hidden="true" />
                <p className="text-[11px] font-medium tracking-wide text-white/85 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
                  {clock.date}
                </p>
                <p className="font-mono text-5xl font-light tracking-tight text-white tabular-nums drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                  {clock.time}
                </p>
                <p className="mt-1.5 text-[10px] tracking-wider text-amber-200/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
                  Now: {liveTransitNakshatra} · {liveTransitRashi}
                </p>
              </div>
              <div className="flex w-full items-center justify-between px-2 pb-1">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white/75 backdrop-blur-sm ring-1 ring-white/15">
                  <Sparkles size={14} aria-hidden="true" />
                </span>
                <span className="h-1 w-24 rounded-full bg-white/55" aria-hidden="true" />
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white/75 backdrop-blur-sm ring-1 ring-white/15">
                  <Lock size={14} aria-hidden="true" />
                </span>
              </div>
            </div>
          )}

          {animateTransit && !reducedMotion && !unlockedUrl && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-10 animate-[spin_48s_linear_infinite] rounded-full border border-dashed border-gold/25 m-12"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      <header className="max-w-3xl border-b border-gold/15 pb-5">
        <p className="text-xs font-medium tracking-wide text-gold">
          Dedicated Lockscreen Studio · Real Clock &amp; Sky Transit Preview
        </p>
        <h1 className="display mt-1.5 text-balance text-2xl tracking-tight text-bone sm:text-4xl">
          Live Lockscreen Wallpaper
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
          Preview your exact birth-chart wallpaper behind a real ticking phone clock and live lunar
          transit line. Free to design and inspect with watermarked preview protection — unlock once
          for clean, watermark-free Ultra-HD PNG, vector SVG, and a 6-second animated WebM loop.
        </p>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        {/* Controls Column */}
        <section className="space-y-6">
          <div className="rounded-2xl border border-gold/15 bg-white/[0.02] p-5 sm:p-6">
            <h2 className="display text-xl text-bone">Birth Chart Details</h2>
            <p className="mt-1 text-xs text-mute">
              Computed locally via Lāhiri ayanāṃśa · Active region: <span className="text-gold">{tradition.state}</span> ({tradition.language})
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="ll-name" className="text-xs text-mute">Full name</label>
                <input
                  id="ll-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ll-date" className="text-xs text-mute">Birth date</label>
                <input
                  id="ll-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ll-time" className="text-xs text-mute">Birth time</label>
                <input
                  id="ll-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="ll-place" className="text-xs text-mute">Birth city</label>
                <input
                  id="ll-place"
                  type="text"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ll-lat" className="text-xs text-mute">Latitude (optional)</label>
                <input
                  id="ll-lat"
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder={String(fallbackCoord.latitude)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 font-mono text-xs tabular-nums text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="ll-lon" className="text-xs text-mute">Longitude (optional)</label>
                <input
                  id="ll-lon"
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder={String(fallbackCoord.longitude)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 font-mono text-xs tabular-nums text-bone focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-void/50 p-3 text-xs">
              <div>
                <span className="text-[11px] text-mute">Lagna</span>
                <p className="font-medium text-gold">{regional.nativeLagnaRashiName}</p>
              </div>
              <div>
                <span className="text-[11px] text-mute">Moon Rāśi</span>
                <p className="font-medium text-bone">{regional.nativeRashiName}</p>
              </div>
              <div>
                <span className="text-[11px] text-mute">Nakṣatra</span>
                <p className="font-medium text-bone">
                  {regional.nativeNakshatraName} · P{regional.chart.moonPada}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gold/15 bg-white/[0.02] p-5 sm:p-6">
            <h2 className="display text-xl text-bone">Device Frame &amp; Live Overlay</h2>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {DEVICE_PROFILES.map((d) => {
                const active = d.id === deviceId;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDeviceId(d.id)}
                    className={`flex flex-col items-center rounded-xl border px-3 py-2.5 text-center transition ${
                      active
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-white/10 bg-void/50 text-mute hover:border-gold/40 hover:text-bone"
                    }`}
                  >
                    <Smartphone size={16} aria-hidden="true" />
                    <span className="mt-1 text-xs font-medium">{d.label}</span>
                    <span className="font-mono text-[10px] opacity-80">{d.width}×{d.height}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-xs text-bone">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showSafeOverlay}
                  onChange={(e) => setShowSafeOverlay(e.target.checked)}
                  className="h-4 w-4 accent-gold"
                />
                <Clock size={14} className="text-gold" aria-hidden="true" />
                <span>Show live clock safe-zone (preview only)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={animateTransit}
                  onChange={(e) => setAnimateTransit(e.target.checked)}
                  className="h-4 w-4 accent-gold"
                />
                <Play size={14} className="text-gold" aria-hidden="true" />
                <span>Live orbital transit motion</span>
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-gold/15 bg-white/[0.02] p-5 sm:p-6">
            <h2 className="display text-xl text-bone">Aesthetic Style Preset</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PRESETS.slice(0, 9).map((p) => {
                const active = p.id === presetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetId(p.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? "border-gold bg-gold/15 text-gold font-medium"
                        : "border-white/10 bg-void/50 text-mute hover:border-gold/40 hover:text-bone"
                    }`}
                  >
                    <span className="block truncate">{p.name}</span>
                    <span className="block truncate text-[10px] opacity-75">{p.mood ?? (p.dark ? "Dark" : "Light")}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unlock & Clean Exports */}
          <div className="rounded-2xl border border-gold/35 bg-gold/[0.05] p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-gold">Clean Premium Export Pack</p>
                <h2 className="display mt-1 text-2xl text-bone">
                  {unlockedUrl ? "Clean Exports Ready" : "Unlock Live Lockscreen HD"}
                </h2>
              </div>
              <span className="font-mono text-2xl tabular-nums text-gold">
                {DISPLAY_PRICES.standard}
              </span>
            </div>
            <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-mute">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <span>
                Downloaded files are 100% clean and premium — zero watermarks, zero clock overlays,
                and zero bezels baked into your {device.width}×{device.height} PNG, vector SVG, or
                6-second animated WebM loop.
              </span>
            </p>

            {unlockedUrl ? (
              <div className="mt-4 space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={exportCleanPng}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 text-xs font-semibold text-void transition hover:from-gold-light hover:to-gold disabled:opacity-60"
                  >
                    <ImageDown size={15} aria-hidden="true" />
                    <span>{exportBusy === "png" ? "Saving…" : "Clean HD PNG"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={exportCleanSvg}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-gold/40 bg-void/80 px-4 text-xs font-medium text-gold transition hover:border-gold disabled:opacity-60"
                  >
                    <Download size={15} aria-hidden="true" />
                    <span>Clean Vector SVG</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy !== null}
                    onClick={exportLiveWebmLoop}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-gold/40 bg-void/80 px-4 text-xs font-medium text-bone transition hover:border-gold hover:text-gold disabled:opacity-60"
                  >
                    <Film size={15} aria-hidden="true" />
                    <span>{exportBusy === "webm" ? "Rendering…" : "Live Loop WebM"}</span>
                  </button>
                </div>
                {exportNotice ? (
                  <p className="text-xs text-emerald-300">{exportNotice}</p>
                ) : null}
              </div>
            ) : (
              <div className="mt-4">
                <UpiCheckout
                  purchase={{
                    chartSummary: `${payload.name} · ${regional.nativeLagnaRashiName} Lagna · ${regional.nativeNakshatraName}`,
                    conditions: `Live Lockscreen ${device.width}×${device.height} · ${activePreset.name}`,
                    reading: `Live Moon transit: ${liveTransitNakshatra} (${dms(liveSky.moon.degreeInSign)})`,
                    wallpaperPrompt: `Live Lockscreen ${activePreset.name} ${device.label} Vedic Kundli`,
                    presetId,
                    sku: "standard",
                  }}
                  name={payload.name}
                  label={`Unlock Clean HD & Live Loop — ${DISPLAY_PRICES.standard}`}
                  onUnlocked={(url) => setUnlockedUrl(url)}
                />
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-4 border-t border-white/10 pt-3 text-xs">
              <Link to="/chart" className="text-gold underline-offset-4 hover:underline">
                Create Your Chart ({DISPLAY_PRICES.chart_hd}) →
              </Link>
              <Link to="/regional" className="text-mute underline-offset-4 hover:text-bone hover:underline">
                Change Regional Script →
              </Link>
            </div>
          </div>
        </section>

        {/* Live Lockscreen Preview Column */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          {renderLockscreenPreview(false)}
          <div className="flex flex-col items-center gap-2 text-center">
            <button
              type="button"
              onClick={() => setFullPreviewOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-gold/40 bg-void/80 px-4 text-xs font-medium text-gold transition hover:border-gold hover:bg-gold/10"
            >
              <Eye size={14} aria-hidden="true" />
              <span>Full live preview (free)</span>
            </button>
            <p className="max-w-xs text-[11px] leading-relaxed text-mute">
              {unlockedUrl
                ? "Watermark lifted. Every download is clean and bezel-free."
                : "Protected heavy-watermark preview. Unlock once to export clean Ultra-HD artwork & live animated WebM."}
            </p>
          </div>
        </aside>
      </div>

      {fullPreviewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full live lockscreen preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-sm"
        >
          <div className="relative flex max-h-[94vh] w-full max-w-md flex-col items-center gap-4 overflow-y-auto rounded-2xl border border-gold/25 bg-void p-5 shadow-2xl">
            <div className="flex w-full items-center justify-between">
              <p className="text-xs font-medium text-gold">
                {device.label} · {device.width}×{device.height}
              </p>
              <button
                ref={modalCloseRef}
                type="button"
                onClick={() => setFullPreviewOpen(false)}
                aria-label="Close full preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-bone hover:border-gold hover:text-gold"
              >
                <X size={16} />
              </button>
            </div>
            {renderLockscreenPreview(true)}
            {unlockedUrl ? (
              <button
                type="button"
                onClick={exportCleanPng}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 text-xs font-semibold text-void"
              >
                <ImageDown size={15} />
                <span>Download Clean Ultra-HD PNG</span>
              </button>
            ) : (
              <p className="text-center text-xs text-mute">
                Unlock for {DISPLAY_PRICES.standard} to remove the watermark and download clean PNG, SVG &amp; animated WebM loop.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
