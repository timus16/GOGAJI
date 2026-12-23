import { useMemo, useState } from "react";
import { computeChart, dms, validateCoordinates, type BirthInput, type Chart } from "~/lib/astro";
import {
  GLASS_THEMES,
  buildChildGlassWallpaperSvg,
  type GlassThemeId,
} from "~/lib/child-glass-wallpaper";
import {
  downloadBlob,
  embeddedFontFaceCss,
  fontDataUris,
  previewFontFaceCss,
  svgToPngBlob,
} from "~/lib/exporter";
import {
  GRAHAS,
  NAKSHATRAS,
  RASHIS,
  getProblemAreaMantra,
  type ProblemArea,
} from "~/content/vedic-mapping";
import { LIFE_AREAS } from "~/content/problems";
import { DISPLAY_PRICES } from "~/lib/pricing";
import { UpiCheckout } from "~/components/UpiCheckout";
import { PreviewShield } from "~/components/PreviewShield";
import { Maximize2, X } from "lucide-react";

const FORMATS = [
  { id: "phone", label: "Phone (iPhone Pro)", width: 1290, height: 2796 },
  { id: "android", label: "Android QHD+", width: 1440, height: 3200 },
  { id: "square", label: "Square Post (2.4K)", width: 2400, height: 2400 },
  { id: "desktop", label: "Desktop (4K UHD)", width: 3840, height: 2160 },
] as const;

const THEME_OPTIONS = Object.values(GLASS_THEMES);
const CHILD_AREA_IDS = ["education", "health", "family", "spiritual", "protection"] as const;
const CHILD_AREAS = LIFE_AREAS.filter((area) => (CHILD_AREA_IDS as readonly string[]).includes(area));
const PAD = (value: number) => String(value).padStart(2, "0");
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function ChildWallpaper() {
  const [displayName, setDisplayName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [year, setYear] = useState(2020);
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [meridiem, setMeridiem] = useState<"AM" | "PM">("AM");
  const [place, setPlace] = useState("Varanasi, India");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [area, setArea] = useState("");
  const [formatId, setFormatId] = useState<string>("phone");
  const [themeId, setThemeId] = useState<GlassThemeId>("aurora");
  const [busy, setBusy] = useState(false);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const format = FORMATS.find((item) => item.id === formatId) ?? FORMATS[0];

  const coordinates = useMemo(() => {
    const latRaw = latitude.trim();
    const lonRaw = longitude.trim();
    if (!latRaw && !lonRaw) return { latitude: undefined, longitude: undefined, error: null };
    const parsedLat = latRaw ? Number.parseFloat(latRaw) : undefined;
    const parsedLon = lonRaw ? Number.parseFloat(lonRaw) : undefined;
    if (
      (parsedLat !== undefined && Number.isNaN(parsedLat)) ||
      (parsedLon !== undefined && Number.isNaN(parsedLon))
    ) {
      return {
        latitude: undefined,
        longitude: undefined,
        error: "Latitude and longitude must be valid numbers.",
      };
    }
    try {
      const validated = validateCoordinates(parsedLat, parsedLon);
      return { latitude: validated.latitude, longitude: validated.longitude, error: null };
    } catch (coordErr) {
      return {
        latitude: undefined,
        longitude: undefined,
        error: coordErr instanceof Error ? coordErr.message : "Invalid coordinates",
      };
    }
  }, [latitude, longitude]);

  const dateTimeError = useMemo<string | null>(() => {
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return "Year must be between 1900 and 2100.";
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      return "Month must be between 1 and 12.";
    }
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth) {
      return `Day must be between 1 and ${daysInMonth}.`;
    }
    if (!Number.isInteger(hour) || hour < 1 || hour > 12) {
      return "Hour must be between 1 and 12.";
    }
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
      return "Minute must be between 0 and 59.";
    }
    return null;
  }, [year, month, day, hour, minute]);

  const isSample = useMemo(
    () =>
      displayName.trim() === "" &&
      year === 2020 &&
      month === 1 &&
      day === 1 &&
      place.trim() === "Varanasi, India" &&
      hour === 9 &&
      minute === 0,
    [displayName, year, month, day, place, hour, minute],
  );

  const input = useMemo<BirthInput>(() => {
    const hour24 = (hour % 12) + (meridiem === "PM" ? 12 : 0);
    return {
      name: displayName.trim() || "Balaka",
      date: `${year}-${PAD(month)}-${PAD(day)}`,
      time: `${PAD(hour24)}:${PAD(minute)}`,
      place: place.trim() || "Varanasi, India",
      timezone: "Asia/Kolkata",
      ...(coordinates.latitude !== undefined && coordinates.longitude !== undefined
        ? { latitude: coordinates.latitude, longitude: coordinates.longitude }
        : {}),
    };
  }, [displayName, month, day, year, hour, minute, meridiem, place, coordinates.latitude, coordinates.longitude]);

  const computed = useMemo<{ chart: Chart | null; error: string | null }>(() => {
    if (coordinates.error) return { chart: null, error: coordinates.error };
    if (dateTimeError) return { chart: null, error: dateTimeError };
    try {
      return { chart: computeChart(input), error: null };
    } catch (chartErr) {
      return {
        chart: null,
        error: chartErr instanceof Error ? chartErr.message : "Could not compute birth chart.",
      };
    }
  }, [input, coordinates.error, dateTimeError]);

  const chart = computed.chart;
  const childName = displayName.trim() || "Balaka";

  // Dedicated Glassmorphism Child Wallpaper SVG — never calls the general mandala buildWallpaperSvg
  const art = useMemo(() => {
    if (!chart) return "";
    return buildChildGlassWallpaperSvg({
      chart,
      childName,
      width: format.width,
      height: format.height,
      themeId,
      fontFaceCss: previewFontFaceCss,
      focusArea: area || undefined,
      sample: isSample,
      subtitle: subtitle.trim() || undefined,
    });
  }, [chart, childName, format.width, format.height, themeId, area, isSample, subtitle]);

  const previewDataUrl = useMemo(() => {
    if (!art) return "";
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(art)}`;
  }, [art]);

  const moon = chart ? chart.GRAHAS.find((p) => p.key === "moon") : undefined;
  const sun = chart ? chart.GRAHAS.find((p) => p.key === "sun") : undefined;
  const moonNakshatra = chart ? NAKSHATRAS[moon?.nakshatraIndex ?? 0] ?? chart.moonNakshatra : null;
  const moonLord = moonNakshatra ? GRAHAS[moonNakshatra.lord] : null;
  const mantra = area ? getProblemAreaMantra(area as ProblemArea) : null;

  const downloadPng = async (width: number, height: number, filename: string) => {
    if (!chart) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const uris = await fontDataUris();
      const svg = buildChildGlassWallpaperSvg({
        chart,
        childName,
        width,
        height,
        themeId,
        fontFaceCss: embeddedFontFaceCss(uris),
        focusArea: area || undefined,
        sample: isSample,
        subtitle: subtitle.trim() || undefined,
      });
      const blob = await svgToPngBlob(svg, width, height);
      downloadBlob(blob, filename);
      setNotice("Glassmorphism wallpaper downloaded.");
    } catch (downloadErr) {
      setError(downloadErr instanceof Error ? downloadErr.message : "Could not export PNG.");
    } finally {
      setBusy(false);
    }
  };

  const safeSlug = childName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "child";

  return (
    <section className="space-y-8">
      <header className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-medium tracking-wide text-gold">
          Dedicated Glassmorphism Edition · {DISPLAY_PRICES.child_glass}
        </p>
        <h1 className="display mt-2 text-balance text-3xl text-bone sm:text-4xl">
          Child&apos;s Glassmorphism Kundli Wallpaper
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
          A separate frosted-glass generator built exclusively for children — featuring their exact
          Vedic Nāmakaraṇa syllable, Janma Nakṣatra, Pada, Lagna, Moon Rāśi, and sidereal
          Navagraha ring.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
        <div className="space-y-5">
          <div className="rounded-3xl border border-white/15 bg-white/[0.03] p-4 shadow-2xl backdrop-blur-md sm:p-6">
            <PreviewShield
              protected={!unlockedUrl}
              tone={themeId === "pearl" ? "dark" : "light"}
              opacity={0.25}
              className="mx-auto w-full rounded-2xl border border-white/20 shadow-2xl"
            >
              <div
                style={{
                  maxWidth: format.width > format.height ? "100%" : "24rem",
                  aspectRatio: `${format.width} / ${format.height}`,
                }}
                className="relative mx-auto w-full"
              >
                {previewDataUrl ? (
                  <img
                    src={previewDataUrl}
                    alt={`${childName} frosted glassmorphism Vedic child wallpaper`}
                    className="block h-full w-full object-contain"
                    draggable={false}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-6 text-center text-sm text-mute">
                    Enter birth details to generate your glassmorphism preview.
                  </div>
                )}
              </div>
            </PreviewShield>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {previewDataUrl ? (
                <button
                  type="button"
                  onClick={() => setPreviewModalOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-4 py-2 text-xs font-medium text-gold transition hover:bg-gold/20"
                >
                  <Maximize2 size={14} aria-hidden="true" />
                  <span>Full preview (free)</span>
                </button>
              ) : null}
              <span className="text-[11px] text-mute">
                {unlockedUrl ? "Clean HD unlocked" : "Protected preview · Download unlocks after ₹199 UPI"}
              </span>
            </div>

            {isSample ? (
              <p className="mt-2.5 text-center text-xs text-mute">
                Sample preview shown — enter your child&apos;s exact birth details to personalize.
              </p>
            ) : null}
          </div>

          {unlockedUrl ? (
            <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-5 text-center backdrop-blur-md">
              <p className="text-xs font-medium text-emerald-200">
                Payment verified — clean Ultra-HD Glassmorphism edition unlocked!
              </p>
              <button
                type="button"
                onClick={() =>
                  void downloadPng(format.width, format.height, `nakshatra-glass-${safeSlug}-${format.id}.png`)
                }
                disabled={busy || !chart}
                className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? "Rendering Ultra-HD PNG…" : `Download Clean HD PNG (${format.width}×${format.height})`}
              </button>
            </div>
          ) : chart ? (
            <div className="mx-auto max-w-md rounded-2xl border border-gold/30 bg-white/[0.04] p-5 backdrop-blur-md">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-bone">
                  Unlock Clean Ultra-HD Glassmorphism Edition
                </p>
                <span className="font-mono text-base tabular-nums text-gold">
                  {DISPLAY_PRICES.child_glass}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-mute">
                Removes the watermark and unlocks crisp {format.width}×{format.height} PNG export via
                Direct UPI QR (PhonePe, GPay, Paytm, BharatPe · 0% fee).
              </p>
              <div className="mt-3">
                <UpiCheckout
                  purchase={{
                    chartSummary: `${childName} · ${moonNakshatra?.name ?? ""} Pada ${chart.moonPada} (${RASHIS[chart.moonSign]?.name ?? ""} Moon)`,
                    conditions: `Theme: ${themeId}; Format: ${format.id}`,
                    reading: moonNakshatra
                      ? `Nāmakaraṇa syllable ${chart.syllable.devanagari} (${chart.syllable.roman}), lord ${moonLord?.name ?? ""}, deity ${moonNakshatra.deityRoman}.`
                      : "",
                    wallpaperPrompt: `Child Glassmorphism ${themeId} ${childName} ${moonNakshatra?.name ?? ""}`,
                    presetId: `glass-${themeId}`,
                    focusAreas: area ? [area] : undefined,
                    sku: "child_glass",
                  }}
                  name={childName}
                  label={`Unlock HD Edition — ${DISPLAY_PRICES.child_glass}`}
                  onUnlocked={(url) => setUnlockedUrl(url)}
                />
              </div>
            </div>
          ) : null}

          {notice ? <p className="text-center text-xs text-emerald-300">{notice}</p> : null}
          {computed.error || error ? (
            <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-center text-xs text-amber-100">
              {computed.error ?? error}
            </p>
          ) : null}
        </div>

        <aside className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-white/15 bg-white/[0.03] p-5 backdrop-blur-md">
            <h2 className="text-xs font-medium uppercase tracking-widest text-gold">
              Child&apos;s birth details
            </h2>
            <div>
              <label className="mb-1 block text-xs text-mute" htmlFor="child-name">
                Child&apos;s name (or leave blank for Balaka)
              </label>
              <input
                id="child-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Aarav"
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-3 text-sm text-bone focus:border-gold focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-mute" htmlFor="child-subtitle">
                Blessing line (optional)
              </label>
              <input
                id="child-subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Born under Rohiṇī star"
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-3 text-sm text-bone focus:border-gold focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-month">
                  Month
                </label>
                <select
                  id="child-month"
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-2 text-sm text-bone focus:border-gold focus:outline-none"
                >
                  {MONTHS.map((label, idx) => (
                    <option key={label} value={idx + 1}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-day">
                  Day
                </label>
                <input
                  id="child-day"
                  type="number"
                  min={1}
                  max={31}
                  value={day}
                  onChange={(e) => setDay(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-year">
                  Year
                </label>
                <input
                  id="child-year"
                  type="number"
                  min={1900}
                  max={2100}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-hour">
                  Hour
                </label>
                <input
                  id="child-hour"
                  type="number"
                  min={1}
                  max={12}
                  value={hour}
                  onChange={(e) => setHour(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-minute">
                  Minute
                </label>
                <input
                  id="child-minute"
                  type="number"
                  min={0}
                  max={59}
                  value={minute}
                  onChange={(e) => setMinute(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-2.5 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <span className="mb-1 block text-xs text-mute">AM / PM</span>
                <div className="flex gap-1">
                  {(["AM", "PM"] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={meridiem === val}
                      onClick={() => setMeridiem(val)}
                      className={`min-h-[42px] flex-1 rounded-xl border text-xs font-medium transition ${
                        meridiem === val
                          ? "border-gold/60 bg-gold/15 text-gold"
                          : "border-white/15 bg-void/80 text-mute hover:text-bone"
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-mute" htmlFor="child-place">
                Birth city
              </label>
              <input
                id="child-place"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-3 text-sm text-bone focus:border-gold focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-lat">
                  Latitude (optional)
                </label>
                <input
                  id="child-lat"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="25.3176"
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-3 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-mute" htmlFor="child-lon">
                  Longitude (optional)
                </label>
                <input
                  id="child-lon"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="82.9739"
                  className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-3 text-sm text-bone focus:border-gold focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-white/15 bg-white/[0.03] p-5 backdrop-blur-md">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-widest text-gold">
                Glass surface theme
              </h2>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={themeId === t.id}
                    onClick={() => setThemeId(t.id)}
                    className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                      themeId === t.id
                        ? "border-gold/60 bg-gold/15 text-gold"
                        : "border-white/15 bg-void/60 text-mute hover:text-bone"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xs font-medium uppercase tracking-widest text-gold">
                Screen format
              </h2>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {FORMATS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={formatId === item.id}
                    onClick={() => setFormatId(item.id)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs transition ${
                      formatId === item.id
                        ? "border-gold/60 bg-gold/15 text-gold"
                        : "border-white/15 bg-void/60 text-mute hover:text-bone"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-mute" htmlFor="child-area">
                Vedic blessing mantra (optional)
              </label>
              <select
                id="child-area"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-void/80 px-3 text-sm text-bone focus:border-gold focus:outline-none"
              >
                <option value="">None</option>
                {CHILD_AREAS.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
              {mantra ? (
                <p className="mt-2 text-xs text-mute">
                  <span className="font-devanagari text-bone">{mantra.devanagari}</span> —{" "}
                  {mantra.roman}
                </p>
              ) : null}
            </div>
          </div>

          {chart && moonNakshatra && moonLord ? (
            <div className="space-y-2 rounded-2xl border border-gold/20 bg-gold/[0.04] p-5 backdrop-blur-md">
              <h2 className="text-xs font-medium uppercase tracking-widest text-gold">
                Verified Vedic Birth Facts
              </h2>
              <p className="text-sm text-bone">
                Nāmakaraṇa:{" "}
                <span className="font-devanagari text-lg text-gold">
                  {chart.syllable.devanagari}
                </span>{" "}
                <span className="text-mute">(“{chart.syllable.roman}”)</span>
              </p>
              <p className="text-xs text-mute">
                Nakṣatra: <span className="text-bone">{moonNakshatra.name}</span> ({moonNakshatra.devanagari}) · Pada{" "}
                {chart.moonPada} · Lord {moonLord.name}
              </p>
              <p className="text-xs text-mute">
                Lagna:{" "}
                <span className="text-bone">
                  {RASHIS[chart.lagna.signIndex]?.name} {dms(chart.lagna.degreeInSign)}
                </span>{" "}
                · Moon Rāśi: <span className="text-bone">{RASHIS[chart.moonSign]?.name}</span> · Sun:{" "}
                <span className="text-bone">{RASHIS[sun?.signIndex ?? chart.sunSign]?.name}</span>
              </p>
              <p className="text-xs text-mute">
                Deity: {moonNakshatra.deityRoman} · Gaṇa: {moonNakshatra.gana} · Lāhiri ayanāṃśa:{" "}
                {chart.ayanamsa.toFixed(2)}°
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-gold/15 pt-2.5 text-[11px] text-mute">
                {chart.GRAHAS.map((p) => (
                  <li key={p.key} className="truncate">
                    <span className="text-bone">{GRAHAS[p.key].symbol}</span>:{" "}
                    {RASHIS[p.signIndex]?.name} {dms(p.degreeInSign)}
                    {p.retrograde ? " ℞" : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </aside>
      </div>

      {previewModalOpen && previewDataUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Child Glassmorphism Full Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-void/95 p-4 backdrop-blur-md"
          onClick={() => setPreviewModalOpen(false)}
        >
          <div
            className="relative flex max-h-[92dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-3xl border border-gold/25 bg-[#0a0c12] p-4 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-gold">Live Glassmorphism Preview</p>
                <p className="text-[11px] text-mute">
                  {childName} · {format.width}×{format.height} · Free to preview, {DISPLAY_PRICES.child_glass} to download HD
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                aria-label="Close full preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-mute transition hover:border-gold/50 hover:text-bone"
              >
                <X size={16} />
              </button>
            </div>

            <PreviewShield
              protected={!unlockedUrl}
              tone={themeId === "pearl" ? "dark" : "light"}
              opacity={0.28}
              className="mx-auto w-full max-w-[340px] rounded-2xl border border-white/20"
            >
              <img
                src={previewDataUrl}
                alt={`${childName} full glassmorphism preview`}
                className="block w-full object-contain"
                draggable={false}
              />
            </PreviewShield>

            {unlockedUrl ? (
              <button
                type="button"
                onClick={() =>
                  void downloadPng(format.width, format.height, `nakshatra-glass-${safeSlug}-${format.id}.png`)
                }
                disabled={busy || !chart}
                className="min-h-[46px] w-full rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold disabled:opacity-50"
              >
                {busy ? "Rendering Ultra-HD PNG…" : `Download Clean HD PNG (${format.width}×${format.height})`}
              </button>
            ) : (
              <p className="text-center text-xs text-mute">
                Close this preview and tap <strong className="text-gold">Unlock HD Edition — {DISPLAY_PRICES.child_glass}</strong> to remove the watermark and download.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}