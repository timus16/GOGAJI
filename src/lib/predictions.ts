import { calculateDasha, type Chart, type DashaPeriod, type DashaResult } from "~/lib/astro";
import { GRAHAS, PLANET_ORDER, type PlanetKey } from "~/content/vedic-mapping";
import { LIFE_AREA_PROFILES, houseDisplayName } from "~/content/life-areas";

export interface PredictionWindow {
  id: string;
  kind: "mahadasha" | "antardasha";
  planet: string;
  label: string;
  start: string;
  end: string;
  focus: string[];
  headline: string;
  note: string;
  active: boolean;
}

export interface PredictionsTimeline {
  generatedAt: string;
  source: "dasha";
  windows: PredictionWindow[];
  active: PredictionWindow | null;
  upcoming: PredictionWindow[];
  horizonLabel: string;
  disclaimer: string;
}

const NEXT_MAHADASHAS = 4;
const MAX_WINDOWS = 12;

export const PREDICTIONS_HORIZON_LABEL = "Now to the next four mahadasha periods";

export const PREDICTIONS_DISCLAIMER =
  "An interpretive aid based on Vimśottarī daśā periods — an indicative reading, not certainty and not a promise of events.";

const HOUSE_THEME: Record<number, string> = {
  1: "self, direction and vitality",
  2: "speech, savings and family resources",
  3: "courage, effort and skill",
  4: "home, learning and inner steadiness",
  5: "creativity, children and romance",
  6: "work, service and daily routines",
  7: "partnership, exchange and balance",
  8: "transformation, hidden matters and resilience",
  9: "faith, dharma and teachers",
  10: "career, recognition and public standing",
  11: "gains, networks and fulfilment",
  12: "release, retreat and foreign lands",
};

const PLANET_GUIDANCE: Record<PlanetKey, string> = {
  sun: "clarify goals, own the decisions and keep a visible routine",
  moon: "protect rest, steady the emotions and make room for reflection",
  mars: "channel drive into one focused task and avoid hurry",
  mercury: "review details, learn something and communicate clearly",
  jupiter: "plan long term, teach what you know and stay generous",
  venus: "invest in craft, relationships and simple comforts",
  saturn: "commit to steady effort, clear boundaries and patience",
  rahu: "experiment carefully, check the facts and stay grounded",
  ketu: "simplify, reflect and let go of what has ended",
};

const PLANET_BY_NAME: Record<string, PlanetKey> = {};
for (const key of PLANET_ORDER) PLANET_BY_NAME[GRAHAS[key].english.toLowerCase()] = key;

function buildHouseFocus(): Record<number, string[]> {
  const focus: Record<number, string[]> = {};
  for (let house = 1; house <= 12; house += 1) {
    const themes: string[] = [HOUSE_THEME[house]];
    for (const profile of Object.values(LIFE_AREA_PROFILES)) {
      if (profile.house === house || profile.secondaryHouse === house) themes.push(profile.theme);
    }
    focus[house] = themes;
  }
  return focus;
}

export const HOUSE_FOCUS: Record<number, string[]> = buildHouseFocus();

function houseOfPlanet(chart: Chart, key: PlanetKey): number | null {
  if (!Array.isArray(chart.houses)) return null;
  const index = chart.houses.findIndex((house) => house.planets.includes(key));
  return index >= 0 ? index + 1 : null;
}

function toWindow(
  chart: Chart,
  period: DashaPeriod,
  kind: PredictionWindow["kind"],
  parentPlanet?: string,
): PredictionWindow | null {
  const start = new Date(period.startDate);
  const end = new Date(period.endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const key = PLANET_BY_NAME[period.planet.toLowerCase()];
  if (!key) return null;
  const graha = GRAHAS[key];
  const house = houseOfPlanet(chart, key);
  const houseLabel = house ? houseDisplayName(house) : "an unplaced house";
  const focus = house ? HOUSE_FOCUS[house] : [];
  const headline = house
    ? `${graha.name} in ${houseLabel}: ${HOUSE_THEME[house]}`
    : `${graha.name} period: ${graha.english} themes`;
  const note = `A period that often brings ${graha.name} energy through ${houseLabel}; ${PLANET_GUIDANCE[key]}.`;
  const parent = period.parent ?? parentPlanet;
  const label = kind === "mahadasha"
    ? `${period.planet} Mahadasha`
    : `${period.planet} Antardasha${parent ? ` in ${parent} Mahadasha` : ""}`;
  return {
    id: `${kind}-${period.planet}-${start.toISOString()}`,
    kind,
    planet: period.planet,
    label,
    start: start.toISOString(),
    end: end.toISOString(),
    focus,
    headline,
    note,
    active: false,
  };
}

function compareWindows(a: PredictionWindow, b: PredictionWindow): number {
  const startDiff = new Date(a.start).getTime() - new Date(b.start).getTime();
  if (startDiff !== 0) return startDiff;
  const endDiff = new Date(a.end).getTime() - new Date(b.end).getTime();
  if (endDiff !== 0) return endDiff;
  if (a.kind === b.kind) return 0;
  return a.kind === "antardasha" ? -1 : 1;
}

export function buildPredictionsTimeline(chart: Chart, now?: Date): PredictionsTimeline {
  const reference = now instanceof Date && !Number.isNaN(now.getTime()) ? now : new Date();
  const generatedAt = reference.toISOString();
  const empty: PredictionsTimeline = {
    generatedAt,
    source: "dasha",
    windows: [],
    active: null,
    upcoming: [],
    horizonLabel: PREDICTIONS_HORIZON_LABEL,
    disclaimer: PREDICTIONS_DISCLAIMER,
  };
  let dasha: DashaResult;
  try {
    dasha = calculateDasha(chart, "vimshottari");
  } catch {
    return empty;
  }
  const candidates: PredictionWindow[] = [];
  const sequence = Array.isArray(dasha?.mahadashaSequence) ? dasha.mahadashaSequence : [];
  for (const period of sequence) {
    const window = toWindow(chart, period, "mahadasha");
    if (window) candidates.push(window);
  }
  if (candidates.length === 0) return empty;

  const nowMs = reference.getTime();
  const startMs = (window: PredictionWindow): number => new Date(window.start).getTime();
  const endMs = (window: PredictionWindow): number => new Date(window.end).getTime();
  const contains = (window: PredictionWindow): boolean => startMs(window) <= nowMs && nowMs < endMs(window);

  const containingMahadasha = candidates.find(contains) ?? null;
  const antardasha = dasha?.currentAntardasha
    ? toWindow(chart, dasha.currentAntardasha, "antardasha", containingMahadasha?.planet)
    : null;
  const containingAntardasha = antardasha && contains(antardasha) ? antardasha : null;
  const upcomingMahadashas = candidates
    .filter((window) => startMs(window) > nowMs)
    .sort(compareWindows)
    .slice(0, NEXT_MAHADASHAS);

  const windows = [
    ...(containingMahadasha ? [{ ...containingMahadasha, active: true }] : []),
    ...(containingAntardasha ? [{ ...containingAntardasha, active: true }] : []),
    ...upcomingMahadashas,
  ].sort(compareWindows).slice(0, MAX_WINDOWS);

  const active = containingAntardasha
    ? windows.find((window) => window.kind === "antardasha" && window.active) ?? null
    : windows.find((window) => window.kind === "mahadasha" && window.active) ?? null;

  return {
    generatedAt,
    source: "dasha",
    windows,
    active,
    upcoming: windows.filter((window) => startMs(window) > nowMs),
    horizonLabel: PREDICTIONS_HORIZON_LABEL,
    disclaimer: PREDICTIONS_DISCLAIMER,
  };
}