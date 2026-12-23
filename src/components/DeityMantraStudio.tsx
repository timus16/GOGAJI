import { useMemo, useState } from "react";
import { Download, Sparkles } from "lucide-react";
import { PreviewShield } from "~/components/PreviewShield";
import { useChart } from "~/components/ChartProvider";
import { useLanguage } from "~/components/LanguageProvider";
import { useRegional } from "~/components/RegionalProvider";
import { UpiCheckout } from "~/components/UpiCheckout";
import { computeChartSync, validateCoordinates, type BirthInput } from "~/lib/astro";
import {
  DEITY_PROFILES,
  PROBLEM_INTENT_OPTIONS,
  recommendDeityMantra,
  type DeityId,
  type ProblemIntent,
} from "~/lib/deity-mantra-engine";
import { buildDeityMantraWallpaperSvg } from "~/lib/deity-mantra-wallpaper";
import { downloadBlob, svgToPngBlob } from "~/lib/exporter";
import { DISPLAY_PRICES } from "~/lib/pricing";

const DEFAULT_BIRTH: BirthInput = {
  name: "",
  date: "1996-08-14",
  time: "09:30",
  place: "Varanasi, India",
  latitude: 25.3176,
  longitude: 82.9739,
  timezone: "Asia/Kolkata",
};

const QUICK_DEITY_CHIPS: DeityId[] = [
  "varuna",
  "shukra",
  "budha",
  "surya",
  "mahamrityunjaya",
  "mangala",
  "rahu",
  "ketu",
  "vishnu",
];

async function fetchImageAsDataUri(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

export function DeityMantraStudio() {
  const { chart: activeChart, birthInput } = useChart();
  const { stateName, tradition } = useRegional();
  const { t } = useLanguage();

  const initial = birthInput ?? activeChart?.input ?? DEFAULT_BIRTH;

  const [devoteeName, setDevoteeName] = useState(initial.name || "");
  const [date, setDate] = useState(initial.date || DEFAULT_BIRTH.date);
  const [time, setTime] = useState(initial.time || DEFAULT_BIRTH.time);
  const [place, setPlace] = useState(initial.place || DEFAULT_BIRTH.place);
  const [latitude, setLatitude] = useState(
    initial.latitude !== undefined ? String(initial.latitude) : "",
  );
  const [longitude, setLongitude] = useState(
    initial.longitude !== undefined ? String(initial.longitude) : "",
  );
  const [intent, setIntent] = useState<ProblemIntent>("peace");
  const [problemText, setProblemText] = useState("");
  const [overrideDeityId, setOverrideDeityId] = useState<DeityId | undefined>(undefined);
  const [generated, setGenerated] = useState(true);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const computedChart = useMemo(() => {
    try {
      const lat = latitude.trim() ? Number.parseFloat(latitude) : undefined;
      const lon = longitude.trim() ? Number.parseFloat(longitude) : undefined;
      const validated = validateCoordinates(lat, lon);
      return computeChartSync({
        name: devoteeName.trim() || "Devotee",
        date,
        time,
        place: place.trim() || "Varanasi, India",
        ...(validated.latitude !== undefined ? { latitude: validated.latitude } : {}),
        ...(validated.longitude !== undefined ? { longitude: validated.longitude } : {}),
        timezone: "Asia/Kolkata",
      });
    } catch {
      return activeChart ?? computeChartSync(DEFAULT_BIRTH);
    }
  }, [activeChart, date, devoteeName, latitude, longitude, place, time]);

  const recommendation = useMemo(
    () =>
      recommendDeityMantra(computedChart, {
        intent,
        problemText,
        overrideDeityId,
      }),
    [computedChart, intent, overrideDeityId, problemText],
  );

  const previewSvg = useMemo(
    () =>
      buildDeityMantraWallpaperSvg({
        width: 1080,
        height: 1440,
        rec: recommendation,
        devoteeName,
        regionalLabel: stateName ? `${tradition.language} Tradition` : undefined,
        watermarked: !unlockedUrl,
      }),
    [devoteeName, recommendation, stateName, tradition.language, unlockedUrl],
  );

  const handleGenerate = () => {
    setError(null);
    setOverrideDeityId(undefined);
    setGenerated(true);
  };

  const handleDownloadHd = async () => {
    if (!unlockedUrl) return;
    setDownloading(true);
    setError(null);
    try {
      const artDataUri = recommendation.deity.artImagePath
        ? await fetchImageAsDataUri(recommendation.deity.artImagePath)
        : undefined;
      const hdSvg = buildDeityMantraWallpaperSvg({
        width: 1800,
        height: 2400,
        rec: recommendation,
        devoteeName,
        regionalLabel: stateName ? `${tradition.language} Tradition` : undefined,
        watermarked: false,
        artDataUri,
      });
      const blob = await svgToPngBlob(hdSvg, 1800, 2400);
      downloadBlob(
        blob,
        `nakshatra-${recommendation.deity.id}-mantra-hd.png`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export HD PNG. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const checkoutPurchase = useMemo(
    () => ({
      sku: "deity_mantra" as const,
      chartSummary: `${recommendation.chartSnapshot.lagnaName} Lagna · ${recommendation.chartSnapshot.moonNakshatra} · ${recommendation.deity.titleEn}`,
      conditions: recommendation.chartSnapshot.detectedConditions.join(", ") || "Harmonious chart",
      reading: `${recommendation.deity.mantraDevanagari} (${recommendation.deity.mantraRoman}) — ${recommendation.reasons.join(" ")}`,
      wallpaperPrompt: `${recommendation.deity.titleEn} gilded temple-frame devotional Bija Mantra wallpaper for ${recommendation.intentOption.label}`,
      presetId: `deity-${recommendation.deity.id}`,
      focusAreas: [recommendation.intent],
    }),
    [recommendation],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <header className="max-w-3xl border-b border-gold/15 pb-5">
        <p className="text-xs font-medium tracking-wide text-gold">
          {t("deity.eyebrow")} {DISPLAY_PRICES.deity_mantra}
        </p>
        <h1 className="display mt-1.5 text-balance text-2xl tracking-tight text-bone sm:text-4xl">
          {t("deity.title")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
          Enter your birth details and the challenge you want clarity on. Our Lāhiri sidereal
          engine pairs your exact chart, active daśā, and life concern with the presiding Vedic
          deity, Devanagari Bīja Mantra, and carved gold temple-frame art. Generate and preview
          free — pay {DISPLAY_PRICES.deity_mantra} only when downloading the clean HD edition.
        </p>
      </header>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        {/* Left: Form & Deterministic Selection Controls */}
        <section
          aria-label="Birth details and problem selection"
          className="space-y-6 rounded-2xl border border-gold/15 bg-white/[0.02] p-5 sm:p-6"
        >
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-bone">1. Your birth details</h2>
            <div>
              <label htmlFor="dm-name" className="text-xs text-mute">
                Name (optional — printed softly on frame)
              </label>
              <input
                id="dm-name"
                type="text"
                value={devoteeName}
                onChange={(e) => setDevoteeName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone placeholder:text-mute/60 focus:border-gold/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="dm-date" className="text-xs text-mute">
                  Birth date
                </label>
                <input
                  id="dm-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2.5 text-sm text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="dm-time" className="text-xs text-mute">
                  Birth time
                </label>
                <input
                  id="dm-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2.5 text-sm text-bone focus:border-gold/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="dm-place" className="text-xs text-mute">
                Birth city
              </label>
              <input
                id="dm-place"
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="e.g. Jaipur, Mumbai, Chennai"
                className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone placeholder:text-mute/60 focus:border-gold/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="dm-lat" className="text-xs text-mute">
                  Latitude (optional)
                </label>
                <input
                  id="dm-lat"
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="Auto"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 font-mono text-xs tabular-nums text-bone placeholder:text-mute/60 focus:border-gold/60 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="dm-lon" className="text-xs text-mute">
                  Longitude (optional)
                </label>
                <input
                  id="dm-lon"
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="Auto"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 font-mono text-xs tabular-nums text-bone placeholder:text-mute/60 focus:border-gold/60 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-white/10 pt-5">
            <h2 className="text-sm font-medium text-bone">2. Problem or prayer focus</h2>
            <div>
              <label htmlFor="dm-intent" className="sr-only">
                Choose life concern
              </label>
              <select
                id="dm-intent"
                value={intent}
                onChange={(e) => {
                  setIntent(e.target.value as ProblemIntent);
                  setOverrideDeityId(undefined);
                }}
                className="w-full rounded-xl border border-white/15 bg-void/90 px-3.5 py-2.5 text-sm text-bone focus:border-gold/60 focus:outline-none"
              >
                {PROBLEM_INTENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} ({opt.hindiLabel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="dm-problem" className="text-xs text-mute">
                Describe your problem (optional — sharpens deity &amp; mantra match)
              </label>
              <textarea
                id="dm-problem"
                rows={3}
                maxLength={240}
                value={problemText}
                onChange={(e) => {
                  setProblemText(e.target.value);
                  setOverrideDeityId(undefined);
                }}
                placeholder="e.g. Facing anxiety & restless sleep, need mental peace (Varuṇa Dev), or delay in marriage / career growth…"
                className="mt-1 w-full resize-none rounded-xl border border-white/15 bg-void/80 px-3.5 py-2.5 text-sm text-bone placeholder:text-mute/60 focus:border-gold/60 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold"
            >
              <Sparkles size={16} aria-hidden="true" />
              <span>{t("deity.generateFree")}</span>
            </button>
          </div>

          <div className="space-y-2.5 border-t border-white/10 pt-5">
            <h2 className="text-xs font-medium text-mute">
              Or choose a presiding deity frame directly
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_DEITY_CHIPS.map((id) => {
                const profile = DEITY_PROFILES[id];
                const active = recommendation.deity.id === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setOverrideDeityId(id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      active
                        ? "border border-gold/60 bg-gold/15 text-gold font-medium"
                        : "border border-white/10 bg-void/60 text-mute hover:border-gold/35 hover:text-bone"
                    }`}
                  >
                    {profile.titleDevanagari}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right: Live Framed Temple Preview + Chart Grounding + ₹199 Download Unlock */}
        <section aria-label="Deity mantra wallpaper preview" className="space-y-6">
          <div className="grid items-start gap-6 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
            <PreviewShield
              protected={!unlockedUrl}
              showWatermark={false}
              className="mx-auto w-full max-w-[420px] rounded-2xl border border-gold/25 bg-[#0a0a0f] shadow-2xl"
            >
              {generated ? (
                <div
                  className="w-full [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: previewSvg }}
                />
              ) : null}
            </PreviewShield>

            <div className="space-y-5">
              <div className="rounded-2xl border border-gold/20 bg-white/[0.02] p-5">
                <p className="text-xs font-medium text-gold">
                  {recommendation.deity.mantraLabelDevanagari}
                </p>
                <h2 className="display mt-1 text-2xl text-bone">
                  {recommendation.deity.titleEn}
                </h2>
                <p className="mt-2 font-mono text-sm text-gold/90">
                  {recommendation.deity.mantraDevanagari}
                </p>
                <p className="mt-0.5 text-xs tracking-wider text-mute">
                  {recommendation.deity.mantraRoman}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-mute">
                  {recommendation.deity.summary}
                </p>

                <dl className="mt-4 space-y-2 border-t border-white/10 pt-4 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Lagna / Moon</dt>
                    <dd className="text-right text-bone">
                      {recommendation.chartSnapshot.lagnaName} ·{" "}
                      {recommendation.chartSnapshot.moonRashi}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Nakṣatra</dt>
                    <dd className="text-right text-bone">
                      {recommendation.chartSnapshot.moonNakshatra} (Pada{" "}
                      {recommendation.chartSnapshot.moonPada})
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Active Daśā</dt>
                    <dd className="text-right text-bone">
                      {recommendation.chartSnapshot.activeMahadasha} /{" "}
                      {recommendation.chartSnapshot.activeAntardasha}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-mute">Best day &amp; Japa</dt>
                    <dd className="text-right text-bone">
                      {recommendation.deity.bestDay} · {recommendation.deity.idealJapa}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
                <h3 className="text-sm font-medium text-bone">
                  Why this deity fits your chart
                </h3>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-mute">
                  {recommendation.reasons.map((reason) => (
                    <li key={reason} className="flex gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-gold/30 bg-gold/[0.05] p-5">
                {unlockedUrl ? (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-emerald-300">
                      Payment verified — clean HD edition unlocked!
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleDownloadHd()}
                      disabled={downloading}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold disabled:opacity-60"
                    >
                      <Download size={16} aria-hidden="true" />
                      <span>{downloading ? "Preparing Ultra-HD PNG…" : "Download Clean Ultra-HD PNG (1800×2400)"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium text-bone">{t("deity.unlockHd")}</p>
                      <span className="font-mono text-2xl tabular-nums text-gold">
                        {DISPLAY_PRICES.deity_mantra}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-mute">
                      Removes the preview watermark and downloads a crisp 1800×2400 print-grade
                      Tanjore-style temple wallpaper with your exact Devanagari &amp; Roman Bīja
                      Mantra. Zero UTR typing — Direct UPI QR auto-confirms.
                    </p>
                    <UpiCheckout
                      purchase={checkoutPurchase}
                      label={`Download HD Artwork — ${DISPLAY_PRICES.deity_mantra}`}
                      onUnlocked={(url) => setUnlockedUrl(url)}
                    />
                  </div>
                )}

                {error ? (
                  <p role="alert" className="mt-3 text-xs text-amber-200">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
