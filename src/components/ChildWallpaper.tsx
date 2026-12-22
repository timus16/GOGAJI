import { useMemo, useState } from "react";
import { computeChart, dms, validateCoordinates, type BirthInput, type Chart } from "~/lib/astro";
import { buildWallpaperSvg } from "~/lib/wallpaper";
import { downloadBlob, embeddedFontFaceCss, fontDataUris, previewFontFaceCss, svgToPngBlob } from "~/lib/exporter";
import { getProblemAreaMantra, NAKSHATRAS, RASHIS, type ProblemArea } from "~/content/vedic-mapping";
import { LIFE_AREAS } from "~/content/problems";

const PRESETS = [
  { id: "phone", label: "Phone", width: 1179, height: 2556 },
  { id: "android", label: "Android", width: 1080, height: 2400 },
  { id: "desktop", label: "Desktop", width: 2560, height: 1440 },
  { id: "square", label: "Square", width: 2048, height: 2048 },
] as const;

const CHILD_AREA_IDS = ["education", "health", "family", "spiritual", "protection"] as const;
const CHILD_AREAS = LIFE_AREAS.filter((area) => (CHILD_AREA_IDS as readonly string[]).includes(area));
const PRESET_ID = "temple-gold";
const PAD = (value: number) => String(value).padStart(2, "0");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function ChildWallpaper() {
  const [displayName, setDisplayName] = useState("");
  const [month, setMonth] = useState(1);
  const [day, setDay] = useState(1);
  const [year, setYear] = useState(2015);
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [meridiem, setMeridiem] = useState<"AM" | "PM">("AM");
  const [place, setPlace] = useState("Varanasi, India");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [area, setArea] = useState("");
  const [presetId, setPresetId] = useState("phone");
  const [motion, setMotion] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const preset = PRESETS.find((item) => item.id === presetId) ?? PRESETS[0];

  const coordinates = useMemo<{ latitude: number | undefined; longitude: number | undefined; error: string | null }>(() => {
    const latitudeRaw = latitude.trim();
    const longitudeRaw = longitude.trim();
    if (!latitudeRaw && !longitudeRaw) {
      return { latitude: undefined, longitude: undefined, error: null };
    }
    const parsedLatitude = latitudeRaw ? Number.parseFloat(latitudeRaw) : undefined;
    const parsedLongitude = longitudeRaw ? Number.parseFloat(longitudeRaw) : undefined;
    if ((parsedLatitude !== undefined && Number.isNaN(parsedLatitude)) || (parsedLongitude !== undefined && Number.isNaN(parsedLongitude))) {
      return { latitude: undefined, longitude: undefined, error: "Latitude and longitude must be numbers." };
    }
    try {
      const validated = validateCoordinates(parsedLatitude, parsedLongitude);
      return { latitude: validated.latitude, longitude: validated.longitude, error: null };
    } catch (coordinateError) {
      return { latitude: undefined, longitude: undefined, error: coordinateError instanceof Error ? coordinateError.message : "Invalid coordinates" };
    }
  }, [latitude, longitude]);

  const dateTimeError = useMemo<string | null>(() => {
    if (!Number.isInteger(year) || year < 1900 || year > 2100) return "Year must be between 1900 and 2100.";
    if (!Number.isInteger(month) || month < 1 || month > 12) return "Month must be between 1 and 12.";
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth) return `Day must be between 1 and ${daysInMonth} for the selected month.`;
    if (!Number.isInteger(hour) || hour < 1 || hour > 12) return "Hour must be between 1 and 12.";
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) return "Minute must be between 0 and 59.";
    return null;
  }, [year, month, day, hour, minute]);

  const isSample = useMemo(
    () =>
      displayName.trim() === "" &&
      year === 2015 &&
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
      name: "Child",
      date: `${year}-${PAD(month)}-${PAD(day)}`,
      time: `${PAD(hour24)}:${PAD(minute)}`,
      place: place.trim() || "Varanasi, India",
      timezone: "Asia/Kolkata",
      ...(coordinates.latitude !== undefined && coordinates.longitude !== undefined
        ? { latitude: coordinates.latitude, longitude: coordinates.longitude }
        : {}),
    };
  }, [month, day, year, hour, minute, meridiem, place, coordinates.latitude, coordinates.longitude]);

  const computed = useMemo<{ chart: Chart | null; error: string | null }>(() => {
    if (coordinates.error) {
      return { chart: null, error: coordinates.error };
    }
    if (dateTimeError) {
      return { chart: null, error: dateTimeError };
    }
    try {
      return { chart: computeChart(input), error: null };
    } catch (chartError) {
      return { chart: null, error: chartError instanceof Error ? chartError.message : "The chart could not be computed" };
    }
  }, [input, coordinates.error, dateTimeError]);

  const chart = computed.chart;
  const chartForArt = useMemo<Chart | null>(
    () => (chart ? { ...chart, input: { ...chart.input, name: displayName.trim() || "Child" } } : null),
    [chart, displayName],
  );

  const art = useMemo(() => {
    if (!chartForArt) return "";
    return buildWallpaperSvg({
      chart: chartForArt,
      presetId: PRESET_ID,
      width: preset.width,
      height: preset.height,
      size: { width: preset.width, height: preset.height },
      motion,
      fontFaceCss: previewFontFaceCss,
      focusAreas: area ? [area] : undefined,
      sample: isSample,
    });
  }, [chartForArt, preset.width, preset.height, motion, area, isSample]);

  const moon = chartForArt ? chartForArt.GRAHAS.find((placement) => placement.key === "moon") : undefined;
  const sun = chartForArt ? chartForArt.GRAHAS.find((placement) => placement.key === "sun") : undefined;
  const mantra = area ? getProblemAreaMantra(area as ProblemArea) : null;

  const downloadPng = async (width: number, height: number, filename: string) => {
    if (!chartForArt) {
      setError("The chart could not be computed yet.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const uris = await fontDataUris();
      const svg = buildWallpaperSvg({
        chart: chartForArt,
        presetId: PRESET_ID,
        width,
        height,
        size: { width, height },
        motion: false,
        fontFaceCss: embeddedFontFaceCss(uris),
        focusAreas: area ? [area] : undefined,
        sample: isSample,
      });
      const blob = await svgToPngBlob(svg, width, height);
      downloadBlob(blob, filename);
      setNotice("Wallpaper downloaded.");
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "The wallpaper could not be downloaded");
    } finally {
      setBusy(false);
    }
  };

  const downloadSvg = () => {
    if (!chartForArt) {
      setError("The chart could not be computed yet.");
      return;
    }
    try {
      downloadBlob(new Blob([art], { type: "image/svg+xml" }), `nakshatra-child-${preset.id}.svg`);
      setNotice("Vector wallpaper downloaded.");
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "The wallpaper could not be downloaded");
    }
  };

  return (
    <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <div className="space-y-4">
        <header className="space-y-1">
          <h1 className="text-2xl text-neutral-100">Child&apos;s kundli wallpaper</h1>
          <p className="text-sm text-neutral-400">
            The art is drawn from the child&apos;s own birth chart - nakshatra, pada, lagna and planetary positions.
          </p>
        </header>
        <div
          className="mx-auto w-full max-w-sm overflow-hidden rounded border border-gold/20 bg-void/40"
          style={{ aspectRatio: `${preset.width} / ${preset.height}` }}
        >
          {art ? (
            <div className="h-full w-full [&_svg]:block [&_svg]:h-full [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: art }} />
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-neutral-500">
              Enter the birth details to draw the wallpaper.
            </div>
          )}
        </div>
        {isSample ? (
          <p className="text-xs text-neutral-400">Sample chart - enter the birth details for a real kundli</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadPng(preset.width, preset.height, `nakshatra-child-${preset.id}.png`)}
            disabled={busy || !chartForArt}
            className="rounded border border-gold/40 bg-gold/10 px-4 py-2 text-sm text-gold transition hover:bg-gold/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Download PNG
          </button>
          <button
            type="button"
            onClick={downloadSvg}
            disabled={busy || !chartForArt}
            className="rounded border border-gold/20 px-4 py-2 text-sm text-neutral-300 transition hover:border-gold/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Download SVG
          </button>
          <button
            type="button"
            onClick={() => downloadPng(1179, 2556, "nakshatra-child-lock-screen.png")}
            disabled={busy || !chartForArt}
            className="rounded border border-gold/20 px-4 py-2 text-sm text-neutral-300 transition hover:border-gold/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Download lock-screen PNG
          </button>
        </div>
        {notice ? <p className="text-xs text-neutral-400">{notice}</p> : null}
        {computed.error || error ? (
          <p className="rounded border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            {computed.error ?? error}
          </p>
        ) : null}
      </div>

      <div className="space-y-5">
        <div className="space-y-3 rounded border border-gold/15 bg-gold/5 p-4">
          <h2 className="text-sm uppercase tracking-widest text-gold">Birth details</h2>
          <label className="block text-xs text-neutral-400" htmlFor="child-name">Child&apos;s name</label>
          <input id="child-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-month">Month</label>
              <select id="child-month" value={month} onChange={(event) => setMonth(Number(event.target.value))} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100">
                {MONTHS.map((label, index) => (
                  <option key={label} value={index + 1}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-day">Day</label>
              <input id="child-day" type="number" min={1} max={31} value={day} onChange={(event) => setDay(Number(event.target.value))} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-year">Year</label>
              <input id="child-year" type="number" min={1900} max={2100} value={year} onChange={(event) => setYear(Number(event.target.value))} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-hour">Hour</label>
              <input id="child-hour" type="number" min={1} max={12} value={hour} onChange={(event) => setHour(Number(event.target.value))} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-minute">Minute</label>
              <input id="child-minute" type="number" min={0} max={59} value={minute} onChange={(event) => setMinute(Number(event.target.value))} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
            </div>
            <div>
              <span className="block text-xs text-neutral-400">Meridiem</span>
              <div className="flex gap-1">
                <button type="button" aria-pressed={meridiem === "AM"} onClick={() => setMeridiem("AM")} className="flex-1 rounded border border-neutral-700 px-2 py-2 text-xs text-neutral-200">AM</button>
                <button type="button" aria-pressed={meridiem === "PM"} onClick={() => setMeridiem("PM")} className="flex-1 rounded border border-neutral-700 px-2 py-2 text-xs text-neutral-200">PM</button>
              </div>
            </div>
          </div>
          <label className="block text-xs text-neutral-400" htmlFor="child-place">Place</label>
          <input id="child-place" value={place} onChange={(event) => setPlace(event.target.value)} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-lat">Latitude (optional)</label>
              <input id="child-lat" value={latitude} onChange={(event) => setLatitude(event.target.value)} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
            </div>
            <div>
              <label className="block text-xs text-neutral-400" htmlFor="child-lon">Longitude (optional)</label>
              <input id="child-lon" value={longitude} onChange={(event) => setLongitude(event.target.value)} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100" />
            </div>
          </div>
          {chartForArt && chartForArt.location.approximate ? (
            <p className="text-xs text-neutral-500">Approximate location: {chartForArt.location.label}</p>
          ) : null}
        </div>

        <div className="space-y-3 rounded border border-gold/15 bg-gold/5 p-4">
          <h2 className="text-sm uppercase tracking-widest text-gold">Format</h2>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={presetId === item.id}
                onClick={() => setPresetId(item.id)}
                className={`rounded border px-3 py-1.5 text-xs transition ${presetId === item.id ? "border-gold/50 bg-gold/15 text-gold" : "border-neutral-700 text-neutral-300"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" aria-pressed={motion} onClick={() => setMotion((value) => !value)} className="rounded border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300">
            {motion ? "Pause motion" : "Play motion"}
          </button>
          <div>
            <label className="block text-xs text-neutral-400" htmlFor="child-area">Focus area (optional)</label>
            <select id="child-area" value={area} onChange={(event) => setArea(event.target.value)} className="w-full rounded border border-neutral-700 bg-neutral-950/60 px-3 py-2 text-sm text-neutral-100">
              <option value="">None</option>
              {CHILD_AREAS.map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>
          {mantra ? (
            <p className="text-xs text-neutral-400">
              Mantra: <span className="font-devanagari text-neutral-100">{mantra.devanagari}</span> - {mantra.roman}
            </p>
          ) : null}
        </div>

        {chartForArt ? (
          <div className="space-y-2 rounded border border-gold/15 bg-gold/5 p-4">
            <h2 className="text-sm uppercase tracking-widest text-gold">Kundli</h2>
            <p className="text-sm text-neutral-300">Lagna: {RASHIS[chartForArt.lagna.signIndex]?.name} {dms(chartForArt.lagna.degreeInSign)}</p>
            <p className="text-sm text-neutral-300">
              Moon: {NAKSHATRAS[moon?.nakshatraIndex ?? 0]?.name ?? chartForArt.moonNakshatra.name} (pada {chartForArt.moonPada})
            </p>
            <p className="text-sm text-neutral-300">Sun: {RASHIS[sun?.signIndex ?? chartForArt.sunSign]?.name}</p>
            <ul className="space-y-1 text-xs text-neutral-400">
              {chartForArt.GRAHAS.map((placement) => (
                <li key={placement.key}>
                  {placement.key} - {RASHIS[placement.signIndex]?.name} {dms(placement.degreeInSign)}
                  {placement.retrograde ? " (retrograde)" : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}