import { useMemo, useState } from "react";
import { Check, Download, Globe2, MapPin } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useChart } from "~/components/ChartProvider";
import { useLanguage } from "~/components/LanguageProvider";
import { useRegional } from "~/components/RegionalProvider";
import { UpiCheckout } from "~/components/UpiCheckout";
import { INDIAN_STATES, REGIONAL_SYSTEM_BY_STATE, type RegionalSystemId } from "~/content/regional";
import { GRAHAS, type PlanetKey } from "~/content/vedic-mapping";
import { computeRegionalPanchanga, REGIONAL_SYSTEMS } from "~/lib/regional-calculations";
import { validateCoordinates, type BirthInput, type Chart } from "~/lib/astro";
import { downloadBlob } from "~/lib/exporter";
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

const POPULAR_STATES = [
  "Mahārāṣṭra",
  "Tamiḻnāḍu",
  "West Bengal",
  "Kerala",
  "Gujarāt",
  "Karṇāṭaka",
  "Āndhra Pradesh",
  "Uttar Pradesh",
  "Pañjāb",
  "Oḍiśā",
  "Rājasthān",
  "Assam",
];

function shortPlanetLabel(key: PlanetKey): string {
  const map: Record<PlanetKey, string> = {
    sun: "Su",
    moon: "Mo",
    mars: "Ma",
    mercury: "Me",
    jupiter: "Ju",
    venus: "Ve",
    saturn: "Sa",
    rahu: "Ra",
    ketu: "Ke",
  };
  return map[key];
}

function chartStyleForSystem(system: RegionalSystemId): "north" | "south" | "east" {
  if (system === "tamil" || system === "malayalam" || system === "south-indian") return "south";
  if (system === "bengali") return "east";
  return "north";
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildRegionalChartSvg(params: {
  chart: Chart;
  system: RegionalSystemId;
  rashis: string[];
  title: string;
  subtitle: string;
}): string {
  const { chart, system, rashis, title, subtitle } = params;
  const style = chartStyleForSystem(system);
  const W = 640;
  const H = 640;
  const pad = 42;
  const S = W - pad * 2;

  const planetsInSign = (signIdx: number): string =>
    chart.planets
      .filter((p) => p.signIndex === signIdx)
      .map((p) => shortPlanetLabel(p.key))
      .join(" ");

  const houseSign = (houseNum: number): number =>
    (chart.lagna.signIndex + (houseNum - 1)) % 12;

  let grid = "";
  if (style === "south") {
    // South Indian fixed-Meṣa 4x4 outer ring
    const cell = S / 4;
    const southCoords: [number, number][] = [
      [1, 0], // 0 Aries/Mesha
      [2, 0], // 1 Taurus
      [3, 0], // 2 Gemini
      [3, 1], // 3 Cancer
      [3, 2], // 4 Leo
      [3, 3], // 5 Virgo
      [2, 3], // 6 Libra
      [1, 3], // 7 Scorpio
      [0, 3], // 8 Sagittarius
      [0, 2], // 9 Capricorn
      [0, 1], // 10 Aquarius
      [0, 0], // 11 Pisces
    ];
    grid = southCoords
      .map(([col, row], signIdx) => {
        const x = pad + col * cell;
        const y = pad + row * cell;
        const isLagna = signIdx === chart.lagna.signIndex;
        const planets = planetsInSign(signIdx);
        return `
          <rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${isLagna ? "#251c0c" : "#0b0e17"}" stroke="#c99a2e" stroke-width="1.6"/>
          <text x="${x + 10}" y="${y + 22}" font-size="13" fill="${isLagna ? "#f3cf72" : "#9aa0b0"}" font-family="sans-serif">${esc(rashis[signIdx])}</text>
          ${isLagna ? `<text x="${x + cell - 10}" y="${y + 22}" text-anchor="end" font-size="11" fill="#f3cf72" font-weight="700">LG</text>` : ""}
          <text x="${x + cell / 2}" y="${y + cell * 0.62}" text-anchor="middle" font-size="16" font-weight="600" fill="#f5efe2" font-family="monospace">${esc(planets)}</text>`;
      })
      .join("");
    grid += `
      <rect x="${pad + cell}" y="${pad + cell}" width="${cell * 2}" height="${cell * 2}" fill="#07090f" stroke="#c99a2e" stroke-width="1.6"/>
      <text x="${W / 2}" y="${H / 2 - 8}" text-anchor="middle" font-size="18" fill="#f3cf72" font-family="Georgia, serif">${esc(title)}</text>
      <text x="${W / 2}" y="${H / 2 + 18}" text-anchor="middle" font-size="12" fill="#9aa0b0" font-family="sans-serif">${esc(subtitle)}</text>`;
  } else if (style === "east") {
    // East Indian / Bengali-Odia 3x3 solar style with corner triangles
    const cell = S / 3;
    grid = `
      <rect x="${pad}" y="${pad}" width="${S}" height="${S}" fill="#0b0e17" stroke="#c99a2e" stroke-width="2"/>
      <line x1="${pad + cell}" y1="${pad}" x2="${pad + cell}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.4"/>
      <line x1="${pad + cell * 2}" y1="${pad}" x2="${pad + cell * 2}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.4"/>
      <line x1="${pad}" y1="${pad + cell}" x2="${pad + S}" y2="${pad + cell}" stroke="#c99a2e" stroke-width="1.4"/>
      <line x1="${pad}" y1="${pad + cell * 2}" x2="${pad + S}" y2="${pad + cell * 2}" stroke="#c99a2e" stroke-width="1.4"/>
      <line x1="${pad}" y1="${pad}" x2="${pad + cell}" y2="${pad + cell}" stroke="#c99a2e" stroke-width="1.2"/>
      <line x1="${pad + S}" y1="${pad}" x2="${pad + cell * 2}" y2="${pad + cell}" stroke="#c99a2e" stroke-width="1.2"/>
      <line x1="${pad}" y1="${pad + S}" x2="${pad + cell}" y2="${pad + cell * 2}" stroke="#c99a2e" stroke-width="1.2"/>
      <line x1="${pad + S}" y1="${pad + S}" x2="${pad + cell * 2}" y2="${pad + cell * 2}" stroke="#c99a2e" stroke-width="1.2"/>
      <text x="${W / 2}" y="${H / 2 - 8}" text-anchor="middle" font-size="18" fill="#f3cf72" font-family="Georgia, serif">${esc(title)}</text>
      <text x="${W / 2}" y="${H / 2 + 18}" text-anchor="middle" font-size="12" fill="#9aa0b0" font-family="sans-serif">${esc(subtitle)}</text>`;
    const eastPoints: [number, number][] = [
      [pad + cell * 1.5, pad + cell * 0.5], // 0 Aries top-center
      [pad + cell * 0.65, pad + cell * 0.28], // 1
      [pad + cell * 0.28, pad + cell * 0.65], // 2
      [pad + cell * 0.5, pad + cell * 1.5], // 3
      [pad + cell * 0.28, pad + cell * 2.35], // 4
      [pad + cell * 0.65, pad + cell * 2.72], // 5
      [pad + cell * 1.5, pad + cell * 2.5], // 6
      [pad + cell * 2.35, pad + cell * 2.72], // 7
      [pad + cell * 2.72, pad + cell * 2.35], // 8
      [pad + cell * 2.5, pad + cell * 1.5], // 9
      [pad + cell * 2.72, pad + cell * 0.65], // 10
      [pad + cell * 2.35, pad + cell * 0.28], // 11
    ];
    grid += eastPoints
      .map(([x, y], signIdx) => {
        const isLagna = signIdx === chart.lagna.signIndex;
        const planets = planetsInSign(signIdx);
        return `
          <text x="${x}" y="${y - 8}" text-anchor="middle" font-size="12" fill="${isLagna ? "#f3cf72" : "#9aa0b0"}" font-family="sans-serif">${esc(rashis[signIdx])}${isLagna ? " (LG)" : ""}</text>
          <text x="${x}" y="${y + 14}" text-anchor="middle" font-size="14" font-weight="600" fill="#f5efe2" font-family="monospace">${esc(planets)}</text>`;
      })
      .join("");
  } else {
    // North Indian Diamond (Lagna fixed at top)
    const mid = W / 2;
    const northCenters: [number, number][] = [
      [mid, pad + S * 0.26], // H1
      [pad + S * 0.25, pad + S * 0.12], // H2
      [pad + S * 0.11, pad + S * 0.25], // H3
      [pad + S * 0.26, mid], // H4
      [pad + S * 0.11, pad + S * 0.75], // H5
      [pad + S * 0.25, pad + S * 0.88], // H6
      [mid, pad + S * 0.74], // H7
      [pad + S * 0.75, pad + S * 0.88], // H8
      [pad + S * 0.89, pad + S * 0.75], // H9
      [pad + S * 0.74, mid], // H10
      [pad + S * 0.89, pad + S * 0.25], // H11
      [pad + S * 0.75, pad + S * 0.12], // H12
    ];
    grid = `
      <rect x="${pad}" y="${pad}" width="${S}" height="${S}" fill="#0b0e17" stroke="#c99a2e" stroke-width="2"/>
      <polygon points="${mid},${pad} ${pad + S},${mid} ${mid},${pad + S} ${pad},${mid}" fill="none" stroke="#c99a2e" stroke-width="1.6"/>
      <line x1="${pad}" y1="${pad}" x2="${pad + S}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.3"/>
      <line x1="${pad + S}" y1="${pad}" x2="${pad}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.3"/>`;
    grid += northCenters
      .map(([x, y], idx) => {
        const houseNum = idx + 1;
        const signIdx = houseSign(houseNum);
        const planets = planetsInSign(signIdx);
        return `
          <text x="${x}" y="${y - 10}" text-anchor="middle" font-size="12" fill="${houseNum === 1 ? "#f3cf72" : "#9aa0b0"}" font-family="sans-serif">${esc(rashis[signIdx])}${houseNum === 1 ? " · LG" : ""}</text>
          <text x="${x}" y="${y + 12}" text-anchor="middle" font-size="14" font-weight="600" fill="#f5efe2" font-family="monospace">${esc(planets)}</text>`;
      })
      .join("");
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#06080f"/>
  <text x="${W / 2}" y="26" text-anchor="middle" font-size="13" fill="#c99a2e" letter-spacing="1.5" font-family="Georgia, serif">${esc(title)} · ${esc(subtitle)}</text>
  ${grid}
</svg>`;
}

export function RegionalStudio() {
  const { chart: activeChart, birthInput } = useChart();
  const { stateName, isCustom, setRegionByState, resetRegion } = useRegional();
  const { t } = useLanguage();

  const initial = birthInput ?? activeChart?.input ?? DEFAULT_BIRTH;

  const [selectedState, setSelectedState] = useState<string>(stateName);
  const [date, setDate] = useState(initial.date || DEFAULT_BIRTH.date);
  const [time, setTime] = useState(initial.time || DEFAULT_BIRTH.time);
  const [place, setPlace] = useState(initial.place || DEFAULT_BIRTH.place);
  const [latitude, setLatitude] = useState(
    initial.latitude !== undefined ? String(initial.latitude) : "",
  );
  const [longitude, setLongitude] = useState(
    initial.longitude !== undefined ? String(initial.longitude) : "",
  );
  const [appliedBanner, setAppliedBanner] = useState(false);
  const [unlockedUrl, setUnlockedUrl] = useState<string | null>(null);

  const selectedSystem: RegionalSystemId = REGIONAL_SYSTEM_BY_STATE[selectedState] ?? "vedic";

  const birthPayload = useMemo<BirthInput>(() => {
    try {
      const lat = latitude.trim() ? Number.parseFloat(latitude) : undefined;
      const lon = longitude.trim() ? Number.parseFloat(longitude) : undefined;
      const validated = validateCoordinates(lat, lon);
      return {
        name: initial.name || "",
        date,
        time,
        place: selectedState,
        ...(validated.latitude !== undefined ? { latitude: validated.latitude } : {}),
        ...(validated.longitude !== undefined ? { longitude: validated.longitude } : {}),
        timezone: "Asia/Kolkata",
      };
    } catch {
      return { ...DEFAULT_BIRTH, place: selectedState };
    }
  }, [date, initial.name, latitude, longitude, selectedState, time]);

  const comparison = useMemo(() => {
    const regional = computeRegionalPanchanga(birthPayload, selectedSystem);
    const standard = computeRegionalPanchanga(
      { ...birthPayload, place: "Uttar Pradesh" },
      "vedic",
    );
    return { regional, standard };
  }, [birthPayload, selectedSystem]);

  const { regional, standard } = comparison;
  const systemMeta = REGIONAL_SYSTEMS.find((s) => s.id === selectedSystem) ?? REGIONAL_SYSTEMS[0];
  const chartStyle = chartStyleForSystem(selectedSystem);

  const regionalSvg = useMemo(
    () =>
      buildRegionalChartSvg({
        chart: regional.chart,
        system: selectedSystem,
        rashis: regional.tradition.rashis,
        title: `${regional.tradition.state} (${regional.tradition.language})`,
        subtitle:
          chartStyle === "south"
            ? "South Indian Square"
            : chartStyle === "east"
              ? "East Indian Grid"
              : "North Indian Diamond",
      }),
    [chartStyle, regional.chart, regional.tradition.language, regional.tradition.state, selectedSystem],
  );

  const handleApplyAcrossApp = () => {
    setRegionByState(selectedState);
    setAppliedBanner(true);
    setTimeout(() => setAppliedBanner(false), 3500);
  };

  const handleDownloadRegionalSvg = () => {
    const blob = new Blob([regionalSvg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(
      blob,
      `nakshatra-regional-${regional.tradition.language.toLowerCase().replace(/\s+/g, "-")}-chart.svg`,
    );
  };

  const handleDownloadRegionalReport = () => {
    const rows = regional.chart.planets
      .map(
        (p) =>
          `${GRAHAS[p.key].name}: ${regional.tradition.rashis[p.signIndex]} (${p.degreeInSign.toFixed(1)}°) ${p.retrograde ? "[R]" : ""}`,
      )
      .join("\n");
    const report = [
      `NAKSHATRA CANVAS — REGIONAL VEDIC REPORT`,
      `State / Tradition: ${regional.tradition.state} (${regional.tradition.language})`,
      `System: ${regional.displayName}`,
      `Birth: ${birthPayload.date} ${birthPayload.time} (${place || selectedState})`,
      `Ayanāṃśa: ${regional.chart.ayanamsa.toFixed(4)}° Lāhiri`,
      `Lunar Month (${regional.month.reckoning}): ${regional.month.name} (Amānta: ${regional.month.amantaName} | Pūrṇimānta: ${regional.month.purnimantaName})`,
      `Saṃvat Year (${regional.year.era}): ${regional.year.value} ${regional.year.adjusted ? "(adjusted before regional new year)" : ""}`,
      `New Year: ${regional.newYear.description}`,
      ``,
      `NATIVE-SCRIPT CHART SUMMARY`,
      `Lagna: ${regional.nativeLagnaRashiName}`,
      `Moon Rāśi: ${regional.nativeRashiName}`,
      `Moon Nakṣatra: ${regional.nativeNakshatraName} (Pada ${regional.chart.moonPada})`,
      ``,
      `PLANETARY POSITIONS (SIDEREAL)`,
      rows,
      ``,
      `REGIONAL DEITY & LINEAGE`,
      regional.tradition.deityTradition,
      ...regional.tradition.notes,
      ...(regional.notComputed.length ? ["", "TRANSPARENCY NOTES", ...regional.notComputed] : []),
    ].join("\n");
    const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
    downloadBlob(
      blob,
      `nakshatra-regional-${regional.tradition.language.toLowerCase().replace(/\s+/g, "-")}-report.txt`,
    );
  };

  const checkoutPurchase = useMemo(
    () => ({
      sku: "regional_pack" as const,
      chartSummary: `${regional.tradition.state} (${regional.tradition.language}) · ${regional.nativeLagnaRashiName} Lagna · ${regional.nativeNakshatraName}`,
      conditions: `${regional.month.reckoning} · ${regional.year.era} ${regional.year.value}`,
      reading: `${regional.displayName} — ${regional.tradition.deityTradition}`,
      wallpaperPrompt: `Regional ${regional.tradition.language} (${regional.tradition.state}) Vedic Chart & Panchanga Pack`,
      presetId: `regional-${selectedSystem}`,
      focusAreas: ["spiritual"],
    }),
    [regional, selectedSystem],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
      <header className="max-w-3xl border-b border-gold/15 pb-5">
        <p className="text-xs font-medium tracking-wide text-gold">
          {t("regional.eyebrow")}
        </p>
        <h1 className="display mt-1.5 text-balance text-2xl tracking-tight text-bone sm:text-4xl">
          {t("regional.title")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-mute sm:text-base">
          Choose your home state or preferred Indian jyotiṣa tradition. Every chart layout,
          amānta / pūrṇimānta lunar month, Śaka / Vikram year rollover, native-script Rāśi &amp;
          Nakṣatra name, and deity lineage switches authentically from our deterministic astronomy
          engine.
        </p>
      </header>

      {/* State & Quick Selector */}
      <section
        aria-label="Select Indian state or tradition"
        className="mt-8 rounded-2xl border border-gold/15 bg-white/[0.02] p-5 sm:p-6"
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
          <div className="space-y-4">
            <div>
              <label htmlFor="reg-state" className="text-xs font-medium text-gold">
                Select Indian state / union territory
              </label>
              <select
                id="reg-state"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-gold/30 bg-void/90 px-3.5 py-2.5 text-sm text-bone focus:border-gold focus:outline-none"
              >
                {INDIAN_STATES.map((t) => (
                  <option key={t.state} value={t.state}>
                    {t.state} — {t.language} ({t.reckoning})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {POPULAR_STATES.map((st) => {
                const active = selectedState === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSelectedState(st)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      active
                        ? "border border-gold/60 bg-gold/15 text-gold font-medium"
                        : "border border-white/10 bg-void/60 text-mute hover:border-gold/35 hover:text-bone"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleApplyAcrossApp}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-semibold text-void transition hover:from-gold-light hover:to-gold"
              >
                <MapPin size={15} aria-hidden="true" />
                <span>{t("regional.applyAll")}</span>
              </button>
              {isCustom ? (
                <button
                  type="button"
                  onClick={() => {
                    resetRegion();
                    setSelectedState("Uttar Pradesh");
                  }}
                  className="text-xs text-mute underline-offset-4 hover:text-bone hover:underline"
                >
                  Reset to default
                </button>
              ) : null}
              {appliedBanner ? (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                  <Check size={14} /> Active across app!
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="reg-date" className="text-xs text-mute">
                Birth date
              </label>
              <input
                id="reg-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 text-sm text-bone focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-time" className="text-xs text-mute">
                Birth time
              </label>
              <input
                id="reg-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 text-sm text-bone focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="reg-place" className="text-xs text-mute">
                Birth city
              </label>
              <input
                id="reg-place"
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 text-sm text-bone focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-lat" className="text-xs text-mute">
                Lat (opt)
              </label>
              <input
                id="reg-lat"
                type="text"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="Auto"
                className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 font-mono text-xs tabular-nums text-bone focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="reg-lon" className="text-xs text-mute">
                Lon (opt)
              </label>
              <input
                id="reg-lon"
                type="text"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="Auto"
                className="mt-1 w-full rounded-xl border border-white/15 bg-void/80 px-3 py-2 font-mono text-xs tabular-nums text-bone focus:border-gold/60 focus:outline-none"
              />
            </div>
            <div className="col-span-2 flex items-end sm:col-span-1">
              <p className="text-[11px] leading-snug text-mute">
                Style: <span className="text-gold">{systemMeta.name}</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Chart + Side-by-Side Comparison */}
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-gold/25 bg-[#06080f] shadow-xl">
            <div
              className="w-full [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: regionalSvg }}
            />
          </div>
          <p className="text-center text-xs text-mute">
            Free live regional chart rendered from <code className="text-gold/80">Lāhiri {regional.chart.ayanamsa.toFixed(2)}°</code>
          </p>
        </div>

        <div className="space-y-6">
          {/* Difference Table: Standard Vedic vs Selected State */}
          <div className="rounded-2xl border border-gold/20 bg-white/[0.02] p-5">
            <div className="flex items-center gap-2">
              <Globe2 size={16} className="text-gold" aria-hidden="true" />
              <h2 className="display text-xl text-bone">
                Standard Vedic vs {regional.tradition.state} ({regional.tradition.language})
              </h2>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-mute">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Calculation</th>
                    <th className="py-2 pr-3 font-medium">Standard Vedic</th>
                    <th className="py-2 font-medium text-gold">{regional.tradition.state}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-bone/90">
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Lunar reckoning</td>
                    <td className="py-2.5 pr-3">{standard.month.reckoning}</td>
                    <td className="py-2.5 font-medium text-gold">{regional.month.reckoning}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Birth lunar month</td>
                    <td className="py-2.5 pr-3">{standard.month.name}</td>
                    <td className="py-2.5 font-medium text-bone">{regional.month.name}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Saṃvat year</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">
                      {standard.year.era} {standard.year.value}
                    </td>
                    <td className="py-2.5 font-mono tabular-nums text-gold">
                      {regional.year.era} {regional.year.value}
                      {regional.year.adjusted ? " (adjusted)" : ""}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Regional New Year</td>
                    <td className="py-2.5 pr-3">{standard.newYear.name}</td>
                    <td className="py-2.5">{regional.newYear.name}</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Lagna Rāśi</td>
                    <td className="py-2.5 pr-3">{standard.nativeLagnaRashiName}</td>
                    <td className="py-2.5 text-lg font-medium text-gold">
                      {regional.nativeLagnaRashiName}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Moon Rāśi</td>
                    <td className="py-2.5 pr-3">{standard.nativeRashiName}</td>
                    <td className="py-2.5 text-lg font-medium text-bone">
                      {regional.nativeRashiName}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Moon Nakṣatra</td>
                    <td className="py-2.5 pr-3">{standard.nativeNakshatraName}</td>
                    <td className="py-2.5 text-lg font-medium text-bone">
                      {regional.nativeNakshatraName}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Chart layout</td>
                    <td className="py-2.5 pr-3">North Indian Diamond</td>
                    <td className="py-2.5">
                      {chartStyle === "south"
                        ? "South Indian Square (Fixed Meṣa)"
                        : chartStyle === "east"
                          ? "East Indian Grid"
                          : "North Indian Diamond"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Cultural Lineage & Transparency */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h3 className="text-sm font-medium text-bone">
              Deity &amp; Pañchāṅga Tradition
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-mute">
              {regional.tradition.deityTradition}
            </p>
            {regional.tradition.notes.length > 0 ? (
              <ul className="mt-2.5 space-y-1 text-xs text-mute/90">
                {regional.tradition.notes.map((n) => (
                  <li key={n}>• {n}</li>
                ))}
              </ul>
            ) : null}
            {regional.notComputed.length > 0 ? (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-[11px] font-medium text-gold/90">Calculation transparency</p>
                <ul className="mt-1 space-y-1 text-[11px] text-mute">
                  {regional.notComputed.map((n) => (
                    <li key={n}>· {n}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {/* ₹299 Complete Regional Pack Unlock */}
          <div className="rounded-2xl border border-gold/35 bg-gold/[0.05] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-gold">Complete Regional Edition</p>
                <h3 className="display mt-1 text-2xl text-bone">
                  {regional.tradition.language} Chart &amp; Report Pack
                </h3>
              </div>
              <span className="font-mono text-3xl tabular-nums text-gold">
                {DISPLAY_PRICES.regional_pack}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-mute">
              Unlocks high-resolution native-script {chartStyle === "south" ? "South Indian" : chartStyle === "east" ? "East Indian" : "North Indian"}{" "}
              chart SVG download + full regional Pañchāṅga, Saṃvat, planetary degree sheet, and
              regional deity lineage summary tailored to {regional.tradition.state}.
            </p>

            {unlockedUrl ? (
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadRegionalSvg}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 text-sm font-semibold text-void"
                >
                  <Download size={15} />
                  <span>Download Native Chart SVG</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadRegionalReport}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-gold/40 bg-void/80 px-5 text-sm font-medium text-gold"
                >
                  <Download size={15} />
                  <span>Download Regional Report</span>
                </button>
              </div>
            ) : (
              <div className="mt-4">
                <UpiCheckout
                  purchase={checkoutPurchase}
                  label={`Unlock Regional Pack — ${DISPLAY_PRICES.regional_pack}`}
                  onUnlocked={(url) => setUnlockedUrl(url)}
                />
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-4 border-t border-white/10 pt-3 text-xs">
              <Link to="/deity-wallpaper" className="text-gold underline-offset-4 hover:underline">
                Pair with Deity Mantra Wallpaper →
              </Link>
              <Link to="/jyotisha-chat" className="text-mute underline-offset-4 hover:text-bone hover:underline">
                Ask AI Jyotiṣa Chat →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
