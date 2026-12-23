import { useMemo, useState } from "react";
import { Check, Download, Globe2, MapPin } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useChart } from "~/components/ChartProvider";
import { useLanguage } from "~/components/LanguageProvider";
import { useRegional } from "~/components/RegionalProvider";
import { UpiCheckout } from "~/components/UpiCheckout";
import {
  INDIAN_STATES,
  REGIONAL_SYSTEM_BY_STATE,
  STATE_FALLBACK_COORDS,
  type RegionalSystemId,
} from "~/content/regional";
import { GRAHAS, type PlanetKey } from "~/content/vedic-mapping";
import { computeRegionalPanchanga, REGIONAL_SYSTEMS } from "~/lib/regional-calculations";
import {
  computeVargaChart,
  dms,
  validateCoordinates,
  vimshottariDasha,
  type BirthInput,
  type Chart,
} from "~/lib/astro";
import { downloadBlob } from "~/lib/exporter";
import { DISPLAY_PRICES } from "~/lib/pricing";
import { PreviewShield } from "~/components/PreviewShield";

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

  const planetsInSign = (signIdx: number): string[] =>
    chart.planets
      .filter((p) => p.signIndex === signIdx)
      .map((p) => `${shortPlanetLabel(p.key)}${p.retrograde ? "(R)" : ""} ${Math.floor(p.degreeInSign)}°`);

  const houseSign = (houseNum: number): number =>
    (chart.lagna.signIndex + (houseNum - 1)) % 12;

  const renderLines = (
    x: number,
    y: number,
    items: string[],
    fontSize: number,
    lineGap: number,
    fill = "#f5efe2",
  ): string => {
    if (!items.length) return "";
    const startY = y - ((items.length - 1) * lineGap) / 2;
    return items
      .map(
        (txt, i) =>
          `<text x="${x}" y="${startY + i * lineGap}" text-anchor="middle" font-size="${fontSize}" font-weight="600" fill="${fill}" font-family="ui-monospace, SFMono-Regular, monospace">${esc(txt)}</text>`,
      )
      .join("");
  };

  let grid = "";
  if (style === "south") {
    const cell = S / 4;
    const southCoords: [number, number][] = [
      [1, 0], [2, 0], [3, 0], [3, 1],
      [3, 2], [3, 3], [2, 3], [1, 3],
      [0, 3], [0, 2], [0, 1], [0, 0],
    ];
    grid = southCoords
      .map(([col, row], signIdx) => {
        const x = pad + col * cell;
        const y = pad + row * cell;
        const isLagna = signIdx === chart.lagna.signIndex;
        const isMoon = signIdx === chart.moonSign;
        const planets = planetsInSign(signIdx);
        return `
          <rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${isLagna ? "#241b0c" : isMoon ? "#131926" : "#0b0e17"}" stroke="#c99a2e" stroke-width="${isLagna ? "2" : "1.35"}"/>
          ${isLagna ? `<line x1="${x}" y1="${y + 18}" x2="${x + 18}" y2="${y}" stroke="#f3cf72" stroke-width="1.4"/><line x1="${x}" y1="${y + 24}" x2="${x + 24}" y2="${y}" stroke="#f3cf72" stroke-width="0.9"/>` : ""}
          <text x="${x + 10}" y="${y + 21}" font-size="12.5" fill="${isLagna ? "#f3cf72" : "#b8bfd0"}" font-family="sans-serif">${esc(rashis[signIdx])}</text>
          ${isLagna ? `<text x="${x + cell - 9}" y="${y + 20}" text-anchor="end" font-size="10" fill="#f3cf72" font-weight="700">LG</text>` : isMoon ? `<text x="${x + cell - 9}" y="${y + 20}" text-anchor="end" font-size="10" fill="#9bc3ff" font-weight="600">CH</text>` : ""}
          ${renderLines(x + cell / 2, y + cell * 0.61, planets.slice(0, 4), 11.5, 16)}`;
      })
      .join("");
    grid += `
      <rect x="${pad + cell}" y="${pad + cell}" width="${cell * 2}" height="${cell * 2}" fill="#07090f" stroke="#c99a2e" stroke-width="1.5"/>
      <rect x="${pad + cell + 10}" y="${pad + cell + 10}" width="${cell * 2 - 20}" height="${cell * 2 - 20}" fill="none" stroke="#c99a2e" stroke-width="0.6" opacity="0.45"/>
      <text x="${W / 2}" y="${H / 2 - 14}" text-anchor="middle" font-size="17" fill="#f3cf72" font-family="Georgia, serif">${esc(title)}</text>
      <text x="${W / 2}" y="${H / 2 + 10}" text-anchor="middle" font-size="11.5" fill="#aeb5c5" font-family="sans-serif">${esc(subtitle)}</text>
      <text x="${W / 2}" y="${H / 2 + 30}" text-anchor="middle" font-size="10.5" fill="#c99a2e" font-family="monospace">Lagna ${esc(chart.lagna.degreeInSign.toFixed(1))}° · Lāhiri</text>`;
  } else if (style === "east") {
    const cell = S / 3;
    grid = `
      <rect x="${pad}" y="${pad}" width="${S}" height="${S}" fill="#0b0e17" stroke="#c99a2e" stroke-width="1.9"/>
      <line x1="${pad + cell}" y1="${pad}" x2="${pad + cell}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.35"/>
      <line x1="${pad + cell * 2}" y1="${pad}" x2="${pad + cell * 2}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.35"/>
      <line x1="${pad}" y1="${pad + cell}" x2="${pad + S}" y2="${pad + cell}" stroke="#c99a2e" stroke-width="1.35"/>
      <line x1="${pad}" y1="${pad + cell * 2}" x2="${pad + S}" y2="${pad + cell * 2}" stroke="#c99a2e" stroke-width="1.35"/>
      <line x1="${pad}" y1="${pad}" x2="${pad + cell}" y2="${pad + cell}" stroke="#c99a2e" stroke-width="1.15"/>
      <line x1="${pad + S}" y1="${pad}" x2="${pad + cell * 2}" y2="${pad + cell}" stroke="#c99a2e" stroke-width="1.15"/>
      <line x1="${pad}" y1="${pad + S}" x2="${pad + cell}" y2="${pad + cell * 2}" stroke="#c99a2e" stroke-width="1.15"/>
      <line x1="${pad + S}" y1="${pad + S}" x2="${pad + cell * 2}" y2="${pad + cell * 2}" stroke="#c99a2e" stroke-width="1.15"/>
      <text x="${W / 2}" y="${H / 2 - 12}" text-anchor="middle" font-size="16" fill="#f3cf72" font-family="Georgia, serif">${esc(title)}</text>
      <text x="${W / 2}" y="${H / 2 + 10}" text-anchor="middle" font-size="11" fill="#aeb5c5" font-family="sans-serif">${esc(subtitle)}</text>
      <text x="${W / 2}" y="${H / 2 + 28}" text-anchor="middle" font-size="10" fill="#c99a2e" font-family="monospace">Lagna ${esc(chart.lagna.degreeInSign.toFixed(1))}°</text>`;
    const eastPoints: [number, number][] = [
      [pad + cell * 1.5, pad + cell * 0.5],
      [pad + cell * 0.67, pad + cell * 0.25],
      [pad + cell * 0.25, pad + cell * 0.67],
      [pad + cell * 0.5, pad + cell * 1.5],
      [pad + cell * 0.25, pad + cell * 2.33],
      [pad + cell * 0.67, pad + cell * 2.75],
      [pad + cell * 1.5, pad + cell * 2.5],
      [pad + cell * 2.33, pad + cell * 2.75],
      [pad + cell * 2.75, pad + cell * 2.33],
      [pad + cell * 2.5, pad + cell * 1.5],
      [pad + cell * 2.75, pad + cell * 0.67],
      [pad + cell * 2.33, pad + cell * 0.25],
    ];
    grid += eastPoints
      .map(([x, y], signIdx) => {
        const isLagna = signIdx === chart.lagna.signIndex;
        const planets = planetsInSign(signIdx);
        return `
          <text x="${x}" y="${y - 16}" text-anchor="middle" font-size="11.5" fill="${isLagna ? "#f3cf72" : "#aeb5c5"}" font-family="sans-serif">${esc(rashis[signIdx])}${isLagna ? " · LG" : ""}</text>
          ${renderLines(x, y + 10, planets.slice(0, 3), 10.5, 13.5)}`;
      })
      .join("");
  } else {
    const mid = W / 2;
    const northCenters: [number, number][] = [
      [mid, pad + S * 0.24],
      [pad + S * 0.25, pad + S * 0.13],
      [pad + S * 0.12, pad + S * 0.25],
      [pad + S * 0.25, mid],
      [pad + S * 0.12, pad + S * 0.75],
      [pad + S * 0.25, pad + S * 0.87],
      [mid, pad + S * 0.76],
      [pad + S * 0.75, pad + S * 0.87],
      [pad + S * 0.88, pad + S * 0.75],
      [pad + S * 0.75, mid],
      [pad + S * 0.88, pad + S * 0.25],
      [pad + S * 0.75, pad + S * 0.13],
    ];
    grid = `
      <rect x="${pad}" y="${pad}" width="${S}" height="${S}" fill="#0b0e17" stroke="#c99a2e" stroke-width="1.9"/>
      <polygon points="${mid},${pad} ${pad + S},${mid} ${mid},${pad + S} ${pad},${mid}" fill="#0d111d" stroke="#c99a2e" stroke-width="1.5"/>
      <line x1="${pad}" y1="${pad}" x2="${pad + S}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.25"/>
      <line x1="${pad + S}" y1="${pad}" x2="${pad}" y2="${pad + S}" stroke="#c99a2e" stroke-width="1.25"/>`;
    grid += northCenters
      .map(([x, y], idx) => {
        const houseNum = idx + 1;
        const signIdx = houseSign(houseNum);
        const planets = planetsInSign(signIdx);
        return `
          <text x="${x}" y="${y - 20}" text-anchor="middle" font-size="9.5" fill="#c99a2e" font-family="monospace">H${houseNum}</text>
          <text x="${x}" y="${y - 7}" text-anchor="middle" font-size="11.5" fill="${houseNum === 1 ? "#f3cf72" : "#b5bccb"}" font-family="sans-serif">${esc(rashis[signIdx])}${houseNum === 1 ? " · LG" : ""}</text>
          ${renderLines(x, y + 14, planets.slice(0, 3), 10.5, 13.5)}`;
      })
      .join("");
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
  <rect width="${W}" height="${H}" fill="#06080f"/>
  <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="12" fill="none" stroke="#c99a2e" stroke-width="1.1" opacity="0.55"/>
  <rect x="17" y="17" width="${W - 34}" height="${H - 34}" rx="9" fill="none" stroke="#c99a2e" stroke-width="0.6" opacity="0.32"/>
  <circle cx="24" cy="24" r="3" fill="#c99a2e" opacity="0.65"/>
  <circle cx="${W - 24}" cy="24" r="3" fill="#c99a2e" opacity="0.65"/>
  <circle cx="24" cy="${H - 24}" r="3" fill="#c99a2e" opacity="0.65"/>
  <circle cx="${W - 24}" cy="${H - 24}" r="3" fill="#c99a2e" opacity="0.65"/>
  <text x="${W / 2}" y="31" text-anchor="middle" font-size="12" fill="#e0be6b" letter-spacing="1.4" font-family="Georgia, serif">${esc(title)} · ${esc(subtitle)}</text>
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

  const fallbackCoord = STATE_FALLBACK_COORDS[selectedState] ?? {
    city: "Varanasi",
    latitude: DEFAULT_BIRTH.latitude!,
    longitude: DEFAULT_BIRTH.longitude!,
  };

  const hasCustomCoords = Boolean(latitude.trim() && longitude.trim());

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
        latitude: validated.latitude ?? fallbackCoord.latitude,
        longitude: validated.longitude ?? fallbackCoord.longitude,
        timezone: "Asia/Kolkata",
      };
    } catch {
      return {
        ...DEFAULT_BIRTH,
        date,
        time,
        place: selectedState,
        latitude: fallbackCoord.latitude,
        longitude: fallbackCoord.longitude,
      };
    }
  }, [date, fallbackCoord.latitude, fallbackCoord.longitude, initial.name, latitude, longitude, selectedState, time]);

  const comparison = useMemo(() => {
    const regional = computeRegionalPanchanga(birthPayload, selectedSystem);
    // Keep exact same lat/lon so the comparison isolates authentic regional calendar/script/layout differences.
    const standard = computeRegionalPanchanga(
      { ...birthPayload, place: "Uttar Pradesh" },
      "vedic",
    );
    const navamsa = computeVargaChart(regional.chart, "d9");
    const dasha = vimshottariDasha(regional.chart, 5);
    return { regional, standard, navamsa, dasha };
  }, [birthPayload, selectedSystem]);

  const { regional, standard, navamsa, dasha } = comparison;
  const displayCity = hasCustomCoords ? (place || selectedState) : `${place && place !== DEFAULT_BIRTH.place ? place : fallbackCoord.city} (${selectedState} coord)`;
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
      .map((p) => {
        const house = regional.chart.houses.findIndex((h) => h.planets.includes(p.key)) + 1;
        const d9 = navamsa.placements.find((x) => x.planet === p.key);
        const d9Name = d9 ? regional.tradition.rashis[d9.signIndex] : "—";
        return `${GRAHAS[p.key].name.padEnd(10)} | H${String(house).padStart(2)} | ${regional.tradition.rashis[p.signIndex]} ${dms(p.degreeInSign)} | ${regional.tradition.nakshatras[p.nakshatraIndex]} P${p.pada} | D9: ${d9Name}${p.retrograde ? " [R]" : ""}`;
      })
      .join("\n");
    const dashaRows = dasha.periods
      .map((dp) => `${dp.lord} (${dp.lordDevanagari}): ${dp.start.toISOString().slice(0, 10)} → ${dp.end.toISOString().slice(0, 10)} (${dp.years.toFixed(2)} yrs)`)
      .join("\n");
    const report = [
      `NAKSHATRA CANVAS — REGIONAL VEDIC REPORT`,
      `State / Tradition: ${regional.tradition.state} (${regional.tradition.language})`,
      `System: ${regional.displayName}`,
      `Birth: ${birthPayload.date} ${birthPayload.time} (${displayCity})`,
      `Coordinates: ${birthPayload.latitude?.toFixed(4)}°, ${birthPayload.longitude?.toFixed(4)}° (${birthPayload.timezone})`,
      `Ayanāṃśa: ${regional.chart.ayanamsa.toFixed(4)}° Lāhiri (Citrāpakṣa)`,
      ``,
      `PAÑCHĀṄGA & REGIONAL CALENDAR`,
      `Tithi: ${regional.panchang.tithiName} (${regional.panchang.paksha} Pakṣa)`,
      `Vāra: ${regional.panchang.varaName}`,
      `Yoga: ${regional.panchang.yogaName}`,
      `Karaṇa: ${regional.panchang.karanaName}`,
      `Lunar Month (${regional.month.reckoning}): ${regional.month.name} (Amānta: ${regional.month.amantaName} | Pūrṇimānta: ${regional.month.purnimantaName})`,
      `Saṃvat Year (${regional.year.era}): ${regional.year.value}${regional.year.adjusted ? " (adjusted before regional new year)" : ""}`,
      `60-Year Samvatsara: ${regional.samvatsara}`,
      ...(regional.secondaryEra ? [`${regional.secondaryEra.label}: ${regional.secondaryEra.value} (${regional.secondaryEra.note})`] : []),
      `New Year: ${regional.newYear.description} [${regional.newYear.passed ? "passed" : "upcoming"}]`,
      ``,
      `NATIVE-SCRIPT CHART SUMMARY`,
      `Lagna: ${regional.nativeLagnaRashiName} (${dms(regional.chart.lagna.degreeInSign)}) · D9: ${regional.tradition.rashis[navamsa.lagnaSignIndex]}`,
      `Moon Rāśi: ${regional.nativeRashiName} (${dms(regional.chart.moon.degreeInSign)})`,
      `Moon Nakṣatra: ${regional.nativeNakshatraName} (Pada ${regional.chart.moonPada})`,
      ``,
      `PLANETARY POSITIONS (SIDEREAL + D9 NAVĀṀŚA)`,
      rows,
      ``,
      `VIMŚOTTARĪ DAŚĀ TIMELINE`,
      `Balance at birth: ${dasha.balance.lord} (${dasha.balance.yearsLeft.toFixed(2)} yrs)`,
      dashaRows,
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
          <PreviewShield protected={!unlockedUrl} tone="light" opacity={0.25} className="rounded-2xl border border-gold/25 bg-[#06080f] shadow-xl">
            <div
              className="w-full [&_svg]:block [&_svg]:h-auto [&_svg]:w-full"
              dangerouslySetInnerHTML={{ __html: regionalSvg }}
            />
          </PreviewShield>
          <p className="text-center text-xs text-mute">
            Watermarked regional preview from <code className="text-gold/80">Lāhiri {regional.chart.ayanamsa.toFixed(2)}°</code> — unlock removes watermark
          </p>
        </div>

        <div className="space-y-6">
          {/* Difference Table: Standard Vedic vs Selected State */}
          <div className="rounded-2xl border border-gold/20 bg-white/[0.02] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe2 size={16} className="text-gold" aria-hidden="true" />
                <h2 className="display text-xl text-bone">
                  Standard Vedic vs {regional.tradition.state} ({regional.tradition.language})
                </h2>
              </div>
              <span className="font-mono text-[11px] text-mute">
                {birthPayload.latitude?.toFixed(2)}°N, {birthPayload.longitude?.toFixed(2)}°E
              </span>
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
                  {regional.secondaryEra ? (
                    <tr>
                      <td className="py-2.5 pr-3 text-mute">{regional.secondaryEra.label}</td>
                      <td className="py-2.5 pr-3 text-mute/70">—</td>
                      <td className="py-2.5 font-medium text-gold">{regional.secondaryEra.value}</td>
                    </tr>
                  ) : null}
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Regional New Year</td>
                    <td className="py-2.5 pr-3">{standard.newYear.name}</td>
                    <td className="py-2.5">
                      {regional.newYear.name}{" "}
                      <span className="text-[11px] text-mute">
                        ({regional.newYear.passed ? "passed" : "upcoming"})
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Lagna Rāśi · D9</td>
                    <td className="py-2.5 pr-3">{standard.nativeLagnaRashiName}</td>
                    <td className="py-2.5 text-base font-medium text-gold">
                      {regional.nativeLagnaRashiName} ·{" "}
                      <span className="text-sm text-bone/85">{regional.tradition.rashis[navamsa.lagnaSignIndex]}</span>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Moon Rāśi</td>
                    <td className="py-2.5 pr-3">{standard.nativeRashiName}</td>
                    <td className="py-2.5 text-base font-medium text-bone">
                      {regional.nativeRashiName}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 text-mute">Moon Nakṣatra</td>
                    <td className="py-2.5 pr-3">{standard.nativeNakshatraName}</td>
                    <td className="py-2.5 text-base font-medium text-bone">
                      {regional.nativeNakshatraName} · Pada {regional.chart.moonPada}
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

          {/* Authentic Five-Limb Pañchāṅga */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h3 className="text-sm font-medium text-bone">
              Pañchāṅga (Engine-Derived 5 Limbs)
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-void/50 p-3">
                <p className="text-[11px] text-mute">Tithi · Pakṣa</p>
                <p className="mt-1 font-medium text-bone">
                  {regional.panchang.tithiName} · {regional.panchang.paksha}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-void/50 p-3">
                <p className="text-[11px] text-mute">Vāra</p>
                <p className="mt-1 font-medium text-bone">{regional.panchang.varaName}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-void/50 p-3">
                <p className="text-[11px] text-mute">Yoga</p>
                <p className="mt-1 font-medium text-bone">{regional.panchang.yogaName}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-void/50 p-3">
                <p className="text-[11px] text-mute">Karaṇa</p>
                <p className="mt-1 font-medium text-bone">{regional.panchang.karanaName}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-void/50 p-3">
                <p className="text-[11px] text-mute">Samvatsara (60-yr)</p>
                <p className="mt-1 font-medium text-gold">{regional.samvatsara}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-void/50 p-3">
                <p className="text-[11px] text-mute">Ayanāṃśa (Lāhiri)</p>
                <p className="mt-1 font-mono tabular-nums text-bone">
                  {regional.chart.ayanamsa.toFixed(4)}°
                </p>
              </div>
            </div>
          </div>

          {/* Sidereal Navagraha + D9 Navāṁśa in Native Script */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h3 className="text-sm font-medium text-bone">
              Sidereal Navagraha &amp; D9 Navāṁśa ({regional.tradition.language})
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-mute">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Graha</th>
                    <th className="py-2 pr-3 font-medium">H</th>
                    <th className="py-2 pr-3 font-medium">Rāśi (D1)</th>
                    <th className="py-2 pr-3 font-medium">Degree</th>
                    <th className="py-2 pr-3 font-medium">Nakṣatra · Pada</th>
                    <th className="py-2 font-medium text-gold">D9 Navāṁśa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-bone/90">
                  {regional.chart.planets.map((p) => {
                    const house = regional.chart.houses.findIndex((h) => h.planets.includes(p.key)) + 1;
                    const d9 = navamsa.placements.find((x) => x.planet === p.key);
                    const d9Name = d9 ? regional.tradition.rashis[d9.signIndex] : "—";
                    return (
                      <tr key={p.key}>
                        <td className="py-2 pr-3 font-medium text-bone">
                          {GRAHAS[p.key].name}
                          {p.retrograde ? <span className="ml-1 text-[10px] text-gold">(R)</span> : null}
                        </td>
                        <td className="py-2 pr-3 font-mono tabular-nums text-mute">{house}</td>
                        <td className="py-2 pr-3">{regional.tradition.rashis[p.signIndex]}</td>
                        <td className="py-2 pr-3 font-mono tabular-nums text-mute">{dms(p.degreeInSign)}</td>
                        <td className="py-2 pr-3">
                          {regional.tradition.nakshatras[p.nakshatraIndex]} · P{p.pada}
                        </td>
                        <td className="py-2 text-gold">{d9Name}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vimśottarī Daśā Timeline */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-bone">Vimśottarī Daśā (from Birth)</h3>
              <span className="text-xs text-gold">
                Balance: {dasha.balance.lord} ({dasha.balance.yearsLeft.toFixed(2)} yrs)
              </span>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {dasha.periods.map((dp) => (
                <div key={`${dp.lord}-${dp.start.toISOString()}`} className="rounded-xl border border-white/10 bg-void/50 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-bone">{dp.lord}</span>
                    <span className="text-[11px] text-gold">{dp.lordDevanagari}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-mute">
                    {dp.start.toISOString().slice(0, 10)} → {dp.end.toISOString().slice(0, 10)}
                  </p>
                </div>
              ))}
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
