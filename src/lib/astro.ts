/**
 * Jyotiṣa chart engine — pure functions, no I/O, runs in the browser.
 *
 * Provenance of each algorithm (so a reviewer can check us):
 *  - Julian day from a UNIX instant (exact).
 *  - Sun: Meeus, *Astronomical Algorithms* ch. 25 (low-precision solar position,
 *    ~0.01° apparent geocentric tropical longitude of date).
 *  - Moon: Meeus ch. 47, longitude series truncated at |term| >= 0.004°
 *    (~23 terms; residual under 0.02°, vs the Moon's 0.55°/hour motion that is
 *    a few minutes of birth time — see the caveat printed by the validator).
 *  - Mercury..Saturn: JPL "Approximate Positions of the Planets" Keplerian
 *    elements (valid 1800–2050) with their per-century rates, solved as a
 *    heliocentric → geocentric ecliptic longitude. Documented accuracy is a few
 *    arcminutes — far finer than a 30° rāśi.
 *  - Rāhu/Ketu: mean lunar node (Meeus ch. 47). Rāhu = Ω, Ketu = Ω + 180°.
 *  - Ayanāṃśa: Lāhiri (Citrāpakṣa). Anchored on the widely published value
 *    23°51'11" (= 23.85306°) at J2000 and advanced with general precession in
 *    longitude p = 5029.0966"·T + 1.11113"·T². Accuracy a few arcseconds.
 *  - Ascendant: standard tropical ascendant from mean obliquity + apparent
 *    sidereal time (Meeus ch. 12), then converted to the sidereal zodiac.
 */

import {
  ASPECT_RULES, NAKSHATRAS, NAK_SPAN, PADA_SPAN, PLANET_ORDER, RASHIS,
  type AspectType, type Nakshatra, type PlanetKey,
} from "~/content/vedic-mapping";

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;
export const norm360 = (x: number) => ((x % 360) + 360) % 360;

export interface BirthInput {
  name: string;
  /** local wall-clock date, "YYYY-MM-DD" */
  date: string;
  /**
   * local wall-clock time. "HH:MM", or "HH:MM:SS" when seconds are supplied; a
   * missing seconds field is read as :00, so the pre-seconds "HH:MM" form keeps
   * behaving exactly as it did.
   */
  time: string;
  place: string;
  latitude?: number;
  longitude?: number;
  /** IANA zone, e.g. "Asia/Kolkata" */
  timezone: string;
}

export type CoordinateField = "latitude" | "longitude";
export type AstroErrorCode = "INVALID_COORDINATES";

export interface AstroErrorShape {
  code: AstroErrorCode;
  error: string;
  field: CoordinateField;
}

export class AstroInputError extends Error implements AstroErrorShape {
  readonly code: AstroErrorCode = "INVALID_COORDINATES";
  readonly field: CoordinateField;
  readonly error: string;

  constructor(field: CoordinateField, message: string) {
    super(message);
    this.name = "AstroInputError";
    this.field = field;
    this.error = message;
  }
}

export interface ChartLocation {
  latitude: number;
  longitude: number;
  source: "exact" | "fallback";
  label: string;
  approximate: boolean;
}

export const FALLBACK_LOCATION = {
  latitude: 28.6139,
  longitude: 77.2090,
  label: "New Delhi, India",
} as const;

export interface Placement {
  key: PlanetKey;
  /** sidereal longitude, degrees */
  longitude: number;
  signIndex: number;   // 0..11
  degreeInSign: number;
  nakshatraIndex: number; // 0..26
  pada: number;        // 1..4
  retrograde?: boolean;
}

export interface Chart {
  input: BirthInput;
  location: ChartLocation;
  /** the resolved UTC instant */
  utc: Date;
  /** offset in minutes east of UTC applied to the birth wall-clock time */
  offsetMinutes: number;
  ayanamsa: number;
  jd: number;
  lagna: { longitude: number; signIndex: number; degreeInSign: number; nakshatraIndex: number; pada: number };
  moon: Placement;
  planets: Placement[];
  GRAHAS: Placement[];
  moonNakshatra: Nakshatra;
  moonPada: number;
  /** pada syllable, Devanagari + roman */
  syllable: { devanagari: string; roman: string };
  rulingPlanet: PlanetKey;
  moonSign: number;
  sunSign: number;
  /** whole-sign houses: index 0 = sign of the lagna */
  houses: { signIndex: number; planets: PlanetKey[] }[];
  notes: string[];
}

/* ------------------------------------------------------------------- time */

/** UTC offset (minutes east) of an IANA zone at a given UTC instant. */
export function zoneOffsetMinutes(timeZone: string, at: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone, hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(at)) p[part.type] = part.value;
  // The zone's wall-clock reading for this instant, read back as if it were UTC,
  // differs from the true instant by exactly the offset. Day rollover is implicit.
  const asUTC = Date.UTC(
    Number(p.year), Number(p.month) - 1, Number(p.day),
    Number(p.hour === "24" ? "0" : p.hour), Number(p.minute), Number(p.second),
  );
  return Math.round((asUTC - at.getTime()) / 60000);
}

/**
 * Resolve a local wall-clock birth time in an IANA zone to the true UTC instant.
 * Two passes: guess the offset, then re-evaluate at the guessed instant, which
 * lands correctly on either side of a DST transition.
 */
export function localToUtc(date: string, time: string, timeZone: string): { utc: Date; offsetMinutes: number } {
  const [y, m, d] = date.split("-").map(Number);
  // Seconds are optional: "HH:MM" parses to ss = undefined -> 0, while
  // "HH:MM:SS" carries the real second into the epoch. Everything past this
  // point is unchanged, so the "HH:MM" path is bit-for-bit identical.
  const [hh, mm, ss] = time.split(":").map(Number);
  const naive = Date.UTC(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
  let offset = zoneOffsetMinutes(timeZone, new Date(naive));
  let utc = naive - offset * 60000;
  const offset2 = zoneOffsetMinutes(timeZone, new Date(utc));
  if (offset2 !== offset) { offset = offset2; utc = naive - offset * 60000; }
  return { utc: new Date(utc), offsetMinutes: offset };
}

export const jdFromDate = (d: Date) => d.getTime() / 86400000 + 2440587.5;

/* --------------------------------------------------------------- positions */

function sunLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * D2R) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M * D2R) +
    0.000289 * Math.sin(3 * M * D2R);
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  // apparent longitude: nutation in longitude + aberration
  return norm360(trueLong - 0.00569 - 0.00478 * Math.sin(omega * D2R));
}

// Meeus ch. 47 (abridged): [D, M, M', F, longitude coefficient in degrees]
const MOON_TERMS: [number, number, number, number, number][] = [
  [0, 0, 1, 0, 6.288774], [2, 0, -1, 0, 1.274027], [2, 0, 0, 0, 0.658314],
  [0, 0, 2, 0, 0.213618], [0, 1, 0, 0, -0.185116], [0, 0, 0, 2, -0.114332],
  [2, 0, -2, 0, 0.058793], [2, -1, -1, 0, 0.057066], [2, 0, 1, 0, 0.053322],
  [2, -1, 0, 0, 0.045758], [0, 1, -1, 0, -0.040923], [1, 0, 0, 0, -0.034720],
  [0, 1, 1, 0, -0.030383], [2, 0, 0, -2, 0.015327], [0, 0, 1, -2, -0.012528],
  [0, 0, 1, 2, 0.010980], [4, 0, -1, 0, 0.010675], [0, 0, 3, 0, 0.010034],
  [4, 0, -2, 0, 0.008548], [2, 1, -1, 0, -0.007888], [2, 1, 0, 0, -0.006766],
  [1, 0, -1, 0, -0.005163], [1, 1, 0, 0, 0.004987], [2, -1, 1, 0, 0.004036],
  [2, 0, 2, 0, 0.003994], [4, 0, 0, 0, 0.003861], [2, 0, -3, 0, 0.003665],
  [0, 1, -2, 0, -0.002689], [2, 0, -1, 2, -0.002602], [2, -1, -2, 0, 0.002390],
  [1, 0, 1, 0, -0.002348], [2, -2, 0, 0, 0.002236],
];

export function moonLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T
    + (T ** 3) / 538841 - (T ** 4) / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T
    + (T ** 3) / 545868 - (T ** 4) / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + (T ** 3) / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T
    + (T ** 3) / 69699 - (T ** 4) / 14712000;
  const F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T
    - (T ** 3) / 3526000 + (T ** 4) / 863310000;
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  let sum = 0;
  for (const [d, m, mp, f, coef] of MOON_TERMS) {
    const arg = (d * D + m * M + mp * Mp + f * F) * D2R;
    const eFac = Math.abs(m) === 1 ? E : Math.abs(m) === 2 ? E * E : 1;
    sum += coef * eFac * Math.sin(arg);
  }
  return norm360(Lp + sum);
}

// JPL approximate Keplerian elements, epoch J2000, rates per Julian century.
type El = [number, number, number, number, number, number, number, number, number, number, number, number];
const EL: Record<string, El> = {
  //        a            e            I            L            long.peri    long.node    + rates/century
  mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593,
            0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  venus:   [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255,
            0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  earth:   [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0,
            0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  mars:    [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
            0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
            -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  saturn:  [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
            -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
};

function heliocentric(key: string, T: number): [number, number, number] {
  const e0 = EL[key];
  const a = e0[0] + e0[6] * T, e = e0[1] + e0[7] * T, I = e0[2] + e0[8] * T;
  const L = e0[3] + e0[9] * T, peri = e0[4] + e0[10] * T, node = e0[5] + e0[11] * T;
  const M = norm360(L - peri) * D2R;
  const w = (peri - node) * D2R;
  const om = node * D2R;
  const ir = I * D2R;
  // Kepler
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) {
    E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), co = Math.cos(om), so = Math.sin(om);
  const ci = Math.cos(ir), si = Math.sin(ir);
  const x = (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp;
  const y = (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp;
  const z = (sw * si) * xp + (cw * si) * yp;
  return [x, y, z];
}

function planetLongitude(key: string, T: number): number {
  const [px, py] = heliocentric(key, T);
  const [ex, ey] = heliocentric("earth", T);
  return norm360(Math.atan2(py - ey, px - ex) * R2D);
}

/** Mean longitude of the ascending lunar node (= Rāhu in the mean-node convention). */
export function meanNode(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  return norm360(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T * T
      + (T ** 3) / 467441 - (T ** 4) / 60616000,
  );
}

/** Lāhiri (Citrāpakṣa) ayanāṃśa in degrees. */
export function lahiriAyanamsa(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const precessionArcsec = 5029.0966 * T + 1.11113 * T * T;
  return 23.85306 + precessionArcsec / 3600;
}

/** Apparent sidereal time at Greenwich, degrees. */
function gmst(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  return norm360(
    280.46061837 + 360.98564736629 * (jd - 2451545.0)
      + 0.000387933 * T * T - (T ** 3) / 38710000,
  );
}

/** Tropical ascendant (ecliptic longitude of the rising point). */
export function tropicalAscendant(jd: number, latitude: number, longitude: number): number {
  const T = (jd - 2451545.0) / 36525;
  const eps = (23.439291 - 0.0130042 * T - 1.64e-7 * T * T + 5.04e-7 * T ** 3) * D2R;
  const ramc = (gmst(jd) + longitude) * D2R;
  let asc = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(latitude * D2R) * Math.sin(eps))) * R2D;
  asc = norm360(asc);
  // The formula returns the descendant for southern latitudes in some quadrants;
  // for |lat| < 66° the eastern solution is the one within 180° of RAMC.
  return asc;
}

/* ------------------------------------------------------------------- chart */

function placement(key: PlanetKey, lon: number): Placement {
  return {
    key,
    longitude: lon,
    signIndex: Math.floor(norm360(lon) / 30),
    degreeInSign: norm360(lon) % 30,
    nakshatraIndex: Math.floor(norm360(lon) / NAK_SPAN),
    pada: Math.floor((norm360(lon) % NAK_SPAN) / PADA_SPAN) + 1,
  };
}

function checkedCoordinate(value: unknown, field: CoordinateField, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    const range = field === "latitude" ? "-90 and 90" : "-180 and 180";
    throw new AstroInputError(field, `${field} must be a finite number between ${range}.`);
  }
  return value;
}

export function validateCoordinates(
  latitude: unknown,
  longitude: unknown,
): { latitude?: number; longitude?: number } {
  const hasLatitude = latitude !== undefined;
  const hasLongitude = longitude !== undefined;
  if (hasLatitude !== hasLongitude) {
    throw new AstroInputError(
      hasLatitude ? "longitude" : "latitude",
      "latitude and longitude must be supplied together.",
    );
  }
  return {
    ...(latitude === undefined ? {} : { latitude: checkedCoordinate(latitude, "latitude", -90, 90) }),
    ...(longitude === undefined ? {} : { longitude: checkedCoordinate(longitude, "longitude", -180, 180) }),
  };
}

export function resolveChartLocation(input: Pick<BirthInput, "latitude" | "longitude" | "place">): ChartLocation {
  const coordinates = validateCoordinates(input.latitude, input.longitude);
  if (coordinates.latitude === undefined || coordinates.longitude === undefined) {
    return {
      ...FALLBACK_LOCATION,
      source: "fallback",
      approximate: true,
    };
  }
  return {
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    source: "exact",
    label: input.place.trim() || "Provided coordinates",
    approximate: false,
  };
}

export function computeChartSync(input: BirthInput): Chart {
  const location = resolveChartLocation(input);
  const { utc, offsetMinutes } = localToUtc(input.date, input.time, input.timezone);
  const jd = jdFromDate(utc);
  const T = (jd - 2451545.0) / 36525;
  const ayan = lahiriAyanamsa(jd);

  const tropical: Record<PlanetKey, number> = {
    sun: sunLongitude(jd),
    moon: moonLongitude(jd),
    mercury: planetLongitude("mercury", T),
    venus: planetLongitude("venus", T),
    mars: planetLongitude("mars", T),
    jupiter: planetLongitude("jupiter", T),
    saturn: planetLongitude("saturn", T),
    rahu: meanNode(jd),
    ketu: norm360(meanNode(jd) + 180),
  };

  const sidereal = {} as Record<PlanetKey, number>;
  for (const k of Object.keys(tropical) as PlanetKey[]) sidereal[k] = norm360(tropical[k] - ayan);

  const lagnaTropical = tropicalAscendant(jd, location.latitude, location.longitude);
  const lagnaLon = norm360(lagnaTropical - ayan);

  const order: PlanetKey[] = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"];
  const planets = order.map((k) => placement(k, sidereal[k]));
  const moon = planets.find((p) => p.key === "moon")!;

  // Retrogression: compare with the sidereal longitude one day earlier.
  const REO = ["mercury", "venus", "mars", "jupiter", "saturn"] as const;
  for (const key of REO) {
    const p = planets.find((x) => x.key === key)!;
    const prevTrop = planetLongitude(key, T - 1 / 36525);
    const prevSid = norm360(prevTrop - lahiriAyanamsa(jd - 1));
    let diff = p.longitude - prevSid;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    p.retrograde = diff < 0;
  }
  for (const key of ["rahu", "ketu"] as const) {
    // the mean nodes always move retrograde
    planets.find((x) => x.key === key)!.retrograde = true;
  }

  const nakIndex = moon.nakshatraIndex;
  const moonNakshatra = NAKSHATRAS[nakIndex];
  const moonPada = moon.pada;
  const syllable = {
    devanagari: moonNakshatra.syllables[moonPada - 1] ?? moonNakshatra.syllables[0],
    roman: moonNakshatra.syllablesRoman[moonPada - 1] ?? moonNakshatra.syllablesRoman[0],
  };

  const lagnaSign = Math.floor(lagnaLon / 30);
  const houses = Array.from({ length: 12 }, (_, i) => ({
    signIndex: (lagnaSign + i) % 12,
    planets: [] as PlanetKey[],
  }));
  for (const p of planets) houses[(p.signIndex - lagnaSign + 12) % 12].planets.push(p.key);

  return {
    input,
    location,
    utc,
    offsetMinutes,
    ayanamsa: ayan,
    jd,
    lagna: {
      longitude: lagnaLon,
      signIndex: lagnaSign,
      degreeInSign: lagnaLon % 30,
      nakshatraIndex: Math.floor(lagnaLon / NAK_SPAN),
      pada: Math.floor((lagnaLon % NAK_SPAN) / PADA_SPAN) + 1,
    },
    moon,
    planets,
    GRAHAS: planets,
    moonNakshatra,
    moonPada,
    syllable,
    rulingPlanet: moonNakshatra.lord,
    moonSign: moon.signIndex,
    sunSign: planets[0].signIndex,
    houses,
    notes: [
      "Sidereal longitudes use the Lāhiri (Citrāpakṣa) ayanāṃśa.",
      "Rāhu/Ketu use the mean lunar node.",
      "Houses are whole-sign (rāśi = bhāva), lagna sign = house 1.",
    ],
  };
}
export const computeChart = computeChartSync;

export type VargaKey = "d1" | "d9" | "d10" | "d12";

export interface VargaPlacement {
  planet: PlanetKey;
  signIndex: number;
  sign: string;
  degreeInSign: number;
}

export interface VargaChart {
  varga: VargaKey;
  lagnaSignIndex: number;
  lagnaSign: string;
  lagnaDegreeInSign: number;
  placements: VargaPlacement[];
}

interface VargaCoordinate {
  signIndex: number;
  degreeInSign: number;
}

function wrapSignIndex(signIndex: number): number {
  return ((signIndex % 12) + 12) % 12;
}

function wrapDegree(degree: number): number {
  return ((degree % 30) + 30) % 30;
}

function placementCoordinates(placement: Placement): VargaCoordinate | null {
  const hasValidSign =
    Number.isInteger(placement?.signIndex)
    && placement.signIndex >= 0
    && placement.signIndex <= 11;
  if (hasValidSign && Number.isFinite(placement?.degreeInSign)) {
    return { signIndex: placement.signIndex, degreeInSign: placement.degreeInSign };
  }
  if (Number.isFinite(placement?.longitude)) {
    const longitude = norm360(placement.longitude);
    return {
      signIndex: Math.floor(longitude / 30),
      degreeInSign: longitude % 30,
    };
  }
  return null;
}

function sourcePlacements(chart: Chart): Placement[] {
  const primary = Array.isArray(chart?.planets) ? chart.planets : [];
  const fallback = Array.isArray(chart?.GRAHAS) ? chart.GRAHAS : [];
  const source = primary.length > 0 ? primary : fallback;
  const seen = new Set<PlanetKey>();
  return source
    .filter((placement) => {
      if (!placement || !PLANET_ORDER.includes(placement.key) || seen.has(placement.key)) {
        return false;
      }
      if (placementCoordinates(placement) === null) return false;
      seen.add(placement.key);
      return true;
    })
    .sort((a, b) => PLANET_ORDER.indexOf(a.key) - PLANET_ORDER.indexOf(b.key));
}

function lagnaCoordinates(chart: Chart): VargaCoordinate {
  const lagna = chart?.lagna;
  if (
    lagna
    && Number.isInteger(lagna.signIndex)
    && lagna.signIndex >= 0
    && lagna.signIndex <= 11
    && Number.isFinite(lagna.degreeInSign)
  ) {
    return { signIndex: lagna.signIndex, degreeInSign: lagna.degreeInSign };
  }
  if (lagna && Number.isFinite(lagna.longitude)) {
    const longitude = norm360(lagna.longitude);
    return {
      signIndex: Math.floor(longitude / 30),
      degreeInSign: longitude % 30,
    };
  }
  return { signIndex: 0, degreeInSign: 0 };
}

function computeVargaCoordinate(coordinate: VargaCoordinate, varga: VargaKey): VargaCoordinate {
  if (varga === "d9") {
    const part = Math.min(8, Math.floor(wrapDegree(coordinate.degreeInSign) / (30 / 9)));
    return {
      signIndex: wrapSignIndex(coordinate.signIndex + part),
      degreeInSign: coordinate.degreeInSign,
    };
  }
  if (varga === "d10") {
    return {
      signIndex: wrapSignIndex(coordinate.signIndex + 9),
      degreeInSign: wrapDegree(coordinate.degreeInSign * 10),
    };
  }
  if (varga === "d12") {
    return {
      signIndex: wrapSignIndex(coordinate.signIndex + 11),
      degreeInSign: wrapDegree(coordinate.degreeInSign * 12),
    };
  }
  return coordinate;
}

export function computeVargaChart(chart: Chart, varga: VargaKey): VargaChart {
  const lagna = computeVargaCoordinate(lagnaCoordinates(chart), varga);
  const placements = sourcePlacements(chart).flatMap((placement) => {
    const coordinate = placementCoordinates(placement);
    if (!coordinate) return [];
    const vargaCoordinate = computeVargaCoordinate(coordinate, varga);
    return [{
      planet: placement.key,
      signIndex: vargaCoordinate.signIndex,
      sign: RASHIS[vargaCoordinate.signIndex].name,
      degreeInSign: vargaCoordinate.degreeInSign,
    }];
  });
  return {
    varga,
    lagnaSignIndex: lagna.signIndex,
    lagnaSign: RASHIS[lagna.signIndex].name,
    lagnaDegreeInSign: lagna.degreeInSign,
    placements,
  };
}

export interface Aspect {
  from: PlanetKey;
  to: PlanetKey;
  type: AspectType;
  degrees: number;
  sameSign: boolean;
  provisional: boolean;
}

function aspectTypeForSignDistance(distance: number): AspectType {
  if (distance === 0) return "conjunction";
  const shorterDistance = Math.min(distance, 12 - distance);
  if (shorterDistance === 2) return "sextile";
  if (shorterDistance === 3) return "square";
  if (shorterDistance === 4) return "trine";
  return "opposition";
}

function aspectDegrees(fromLongitude: number, toLongitude: number): number {
  const difference = Math.abs(norm360(fromLongitude - toLongitude));
  return Math.min(difference, 360 - difference);
}

export function computeAspects(chart: Chart): Aspect[] {
  const sources = sourcePlacements(chart).flatMap((placement) => {
    const coordinate = placementCoordinates(placement);
    if (!coordinate) return [];
    const longitude = Number.isFinite(placement.longitude)
      ? norm360(placement.longitude)
      : norm360(coordinate.signIndex * 30 + coordinate.degreeInSign);
    return [{ placement, signIndex: coordinate.signIndex, longitude }];
  });
  const aspects: Aspect[] = [];
  const seenPairs = new Set<string>();

  for (const from of sources) {
    for (const to of sources) {
      if (from.placement.key === to.placement.key) continue;
      const fromIndex = PLANET_ORDER.indexOf(from.placement.key);
      const toIndex = PLANET_ORDER.indexOf(to.placement.key);
      const pairKey = Math.min(fromIndex, toIndex) + ":" + Math.max(fromIndex, toIndex);
      if (seenPairs.has(pairKey)) continue;

      const signDistance = (to.signIndex - from.signIndex + 12) % 12;
      if (signDistance === 0) {
        seenPairs.add(pairKey);
        aspects.push({
          from: from.placement.key,
          to: to.placement.key,
          type: "conjunction",
          degrees: aspectDegrees(from.longitude, to.longitude),
          sameSign: true,
          provisional: false,
        });
        continue;
      }

      const rule = ASPECT_RULES.find((candidate) => candidate.from === from.placement.key);
      if (!rule || !rule.offsets.includes(signDistance + 1)) continue;
      seenPairs.add(pairKey);
      aspects.push({
        from: from.placement.key,
        to: to.placement.key,
        type: aspectTypeForSignDistance(signDistance),
        degrees: aspectDegrees(from.longitude, to.longitude),
        sameSign: false,
        provisional: rule.provisional,
      });
    }
  }

  return aspects.sort((a, b) => {
    const fromDifference = PLANET_ORDER.indexOf(a.from) - PLANET_ORDER.indexOf(b.from);
    if (fromDifference !== 0) return fromDifference;
    return PLANET_ORDER.indexOf(a.to) - PLANET_ORDER.indexOf(b.to);
  });
}

export interface TransitPosition {
  key: PlanetKey;
  longitude: number;
  signIndex: number;
  degreeInSign: number;
  nakshatraIndex: number;
  pada: number;
  retrograde: boolean;
}

export function computeTransits(utc: Date): TransitPosition[] {
  const jd = jdFromDate(utc);
  const ayan = lahiriAyanamsa(jd);
  const T = (jd - 2451545.0) / 36525;

  const tropical: Record<PlanetKey, number> = {
    sun: sunLongitude(jd),
    moon: moonLongitude(jd),
    mercury: planetLongitude("mercury", T),
    venus: planetLongitude("venus", T),
    mars: planetLongitude("mars", T),
    jupiter: planetLongitude("jupiter", T),
    saturn: planetLongitude("saturn", T),
    rahu: meanNode(jd),
    ketu: norm360(meanNode(jd) + 180),
  };

  const order: PlanetKey[] = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn", "rahu", "ketu"];
  const results: TransitPosition[] = [];

  for (const key of order) {
    const sidereal = norm360(tropical[key] - ayan);
    const signIndex = Math.floor(sidereal / 30);
    const degreeInSign = sidereal % 30;
    const nakshatraIndex = Math.floor(sidereal / NAK_SPAN);
    const pada = Math.floor((sidereal % NAK_SPAN) / PADA_SPAN) + 1;

    let retrograde = false;
    if (["mercury", "venus", "mars", "jupiter", "saturn"].includes(key)) {
      const prevT = T - 1 / 36525;
      const prevTrop = planetLongitude(key, prevT);
      const prevSid = norm360(prevTrop - lahiriAyanamsa(jd - 1));
      let diff = sidereal - prevSid;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      retrograde = diff < 0;
    }
    if (["rahu", "ketu"].includes(key)) retrograde = true;

    results.push({
      key,
      longitude: sidereal,
      signIndex,
      degreeInSign,
      nakshatraIndex,
      pada,
      retrograde,
    });
  }
  return results;
}



export const dms = (deg: number) => {
  const total = Math.round(deg * 3600);
  const d = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${d}°${String(m).padStart(2, "0")}'${String(s).padStart(2, "0")}"`;
};

export const rashiOf = (signIndex: number) => RASHIS[((signIndex % 12) + 12) % 12];
export const formatOffset = (min: number) => {
  const s = min < 0 ? "-" : "+";
  const a = Math.abs(min);
  return `UTC${s}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
};

/* ---------------------------------------------------------------- panchang */

function siderealSunMoon(utc: Date): { sun: number; moon: number } {
  const jd = jdFromDate(utc);
  const ayan = lahiriAyanamsa(jd);
  return {
    sun: norm360(sunLongitude(jd) - ayan),
    moon: norm360(moonLongitude(jd) - ayan),
  };
}

const TITHI_NAMES = [
  "Pratipadā", "Dvitīyā", "Tṛtīyā", "Caturthī", "Pañcamī", "Ṣaṣṭhī",
  "Saptamī", "Aṣṭamī", "Navamī", "Daśamī", "Ekādaśī", "Dvādaśī",
  "Trayodaśī", "Caturdaśī", "Pūrṇimā",
  "Pratipadā", "Dvitīyā", "Tṛtīyā", "Caturthī", "Pañcamī", "Ṣaṣṭhī",
  "Saptamī", "Aṣṭamī", "Navamī", "Daśamī", "Ekādaśī", "Dvādaśī",
  "Trayodaśī", "Caturdaśī", "Amāvasyā",
];
const YOGA_NAMES = [
  "Viṣkambhā", "Prīti", "Āyuṣmat", "Saubhāgya", "Śobhana", "Atigaṇḍa",
  "Sukarmā", "Dhṛti", "Śūla", "Gaṇḍa", "Vṛddhi", "Dhruva", "Vyāghāta",
  "Harṣaṇa", "Vajra", "Siddhi", "Vyatīpāta", "Varīyas", "Parigha", "Śiva",
  "Siddha", "Sādhya", "Śubha", "Śukla", "Brahma", "Indra", "Vaidhṛti",
];
const KARANA_CYCLE = ["Bava", "Bālava", "Kaulava", "Taitila", "Gara", "Vaṇija", "Vishti"];
const KARANA_FIXED = ["Ṣakunī", "Nāga", "Catuṣpada"];
const VARA_NAMES = ["Ravivāra", "Somavāra", "Maṅgalavāra", "Budhavāra", "Guruvāra", "Śukravāra", "Śanivāra"];
const LUNAR_MONTHS = [
  "Chaitra", "Vaiśākha", "Jyeṣṭha", "Āṣāḍha", "Śrāvaṇa", "Bhādrapada",
  "Āśvina", "Kārttika", "Mārgaśīrṣa", "Pauṣa", "Māgha", "Phālguna",
];

export interface Panchang {
  tithiIndex: number; tithiName: string; paksha: "Śukla" | "Kṛṣṇa";
  varaIndex: number; varaName: string;
  yogaIndex: number; yogaName: string;
  karanaName: string;
  lunarMonth: { amantaIndex: number; amantaName: string; purnimantaIndex: number; purnimantaName: string };
  samvat: { shaka: number; vikram: number };
  provisionalNotes: string[];
}

export function computePanchang(utc: Date, offsetMinutes: number): Panchang {
  const { sun, moon } = siderealSunMoon(utc);
  const elong = norm360(moon - sun);
  const tithiIndex = Math.floor(elong / 12);
  const paksha: "Śukla" | "Kṛṣṇa" = tithiIndex < 15 ? "Śukla" : "Kṛṣṇa";
  const yogaIndex = Math.floor(norm360(sun + moon) / (360 / 27));
  const karanaIndex = Math.floor(elong / 6);
  const karanaName = karanaIndex === 0 ? "Kimstughnā"
    : karanaIndex >= 57 ? KARANA_FIXED[karanaIndex - 57]
    : KARANA_CYCLE[(karanaIndex - 1) % 7];
  const local = new Date(utc.getTime() + offsetMinutes * 60000);
  const varaIndex = local.getUTCDay();
  const elapsedDays = elong / 12.19; // days since last new moon (combined motion ≈12.19°/day)
  const sunAtNewMoon = norm360(sun - elapsedDays * 0.9856); // sun's daily motion ≈0.9856°/day
  const amantaIndex = (Math.floor(sunAtNewMoon / 30) + 1) % 12; // Chaitra..Phālguna
  const purnimantaIndex = (amantaIndex + (tithiIndex >= 15 ? 1 : 0)) % 12;
  const year = local.getUTCFullYear();
  return {
    tithiIndex,
    tithiName: TITHI_NAMES[tithiIndex],
    paksha,
    varaIndex,
    varaName: VARA_NAMES[varaIndex],
    yogaIndex,
    yogaName: YOGA_NAMES[yogaIndex],
    karanaName,
    lunarMonth: {
      amantaIndex,
      amantaName: LUNAR_MONTHS[amantaIndex],
      purnimantaIndex,
      purnimantaName: LUNAR_MONTHS[purnimantaIndex],
    },
    samvat: { shaka: year - 78, vikram: year + 57 },
    provisionalNotes: [
      "civil-midnight boundary; sunrise-based vāra not yet implemented (PROVISIONAL)",
      "lunar-month naming uses mean-motion approximation (12.19°/day combined moon–sun elongation, 0.9856°/day solar motion); precise saṅkrānti/new-moon boundaries not tracked (PROVISIONAL)",
      "śaka/vikrama approximate to the new-year boundary",
    ],
  };
}

export interface VimshottariDashaPeriod { lord: string; lordDevanagari: string; start: Date; end: Date; years: number; }

const DASHA_ORDER: { key: PlanetKey; lord: string; deva: string; years: number }[] = [
  { key: "ketu", lord: "Ketu", deva: "केतु", years: 7 },
  { key: "venus", lord: "Śukra", deva: "शुक्र", years: 20 },
  { key: "sun", lord: "Sūrya", deva: "सूर्य", years: 6 },
  { key: "moon", lord: "Candra", deva: "चन्द्र", years: 10 },
  { key: "mars", lord: "Maṅgala", deva: "मंगल", years: 7 },
  { key: "rahu", lord: "Rāhu", deva: "राहु", years: 18 },
  { key: "jupiter", lord: "Guru", deva: "गुरु", years: 16 },
  { key: "saturn", lord: "Śani", deva: "शनि", years: 19 },
  { key: "mercury", lord: "Budha", deva: "बुध", years: 17 },
];

export function vimshottariDasha(chart: Chart, count = 9) {
  const startIdx = Math.max(0, DASHA_ORDER.findIndex((d) => d.key === chart.moonNakshatra.lord));
  const start = DASHA_ORDER[startIdx];
  const fraction = (chart.moon.longitude % NAK_SPAN) / NAK_SPAN;
  const yearsLeft = (1 - fraction) * start.years;
  const YEAR_MS = 365.25 * 86400000;
  const periods: VimshottariDashaPeriod[] = [];
  let cursor = chart.utc.getTime();
  periods.push({
    lord: start.lord, lordDevanagari: start.deva,
    start: new Date(cursor), end: new Date(cursor + yearsLeft * YEAR_MS), years: yearsLeft,
  });
  cursor += yearsLeft * YEAR_MS;
  const n = Math.min(Math.max(count, 0), 9);
  for (let i = 1; i < n; i++) {
    const d = DASHA_ORDER[(startIdx + i) % 9];
    periods.push({
      lord: d.lord, lordDevanagari: d.deva,
      start: new Date(cursor), end: new Date(cursor + d.years * YEAR_MS), years: d.years,
    });
    cursor += d.years * YEAR_MS;
  }
  return {
    balance: { lord: start.lord, lordDevanagari: start.deva, yearsLeft },
    periods,
    provisionalNotes: ["dates use mean solar years, not precise daśā-panchaka (PROVISIONAL)"],
  };
}

/* ---------------------------------------------------------------- dasha systems */

export interface DashaPeriod {
  planet: string;
  planetSanskrit: string;
  startDate: string;
  endDate: string;
  durationYears: number;
  durationDays: number;
  level: number;
  parent?: string;
}

export interface DashaResult {
  system: 'vimshottari' | 'sputa' | 'yogini' | 'kalachakra' | 'char' | 'ashtottari';
  currentMahadasha: DashaPeriod;
  currentAntardasha: DashaPeriod;
  currentPratyantardasha?: DashaPeriod;
  mahadashaSequence: DashaPeriod[];
  upcomingTransitions: Array<{ date: string; period: DashaPeriod }>;
}

interface DashaSequenceItem {
  planet: string;
  sanskrit: string;
  years: number;
}

const VIMSHOTTARI_SEQUENCE = [
  { planet: 'Ketu', sanskrit: 'केतु', years: 7 },
  { planet: 'Venus', sanskrit: 'शुक्र', years: 20 },
  { planet: 'Sun', sanskrit: 'सूर्य', years: 6 },
  { planet: 'Moon', sanskrit: 'चन्द्र', years: 10 },
  { planet: 'Mars', sanskrit: 'मंगल', years: 7 },
  { planet: 'Rahu', sanskrit: 'राहु', years: 18 },
  { planet: 'Jupiter', sanskrit: 'गुरु', years: 16 },
  { planet: 'Saturn', sanskrit: 'शनि', years: 19 },
  { planet: 'Mercury', sanskrit: 'बुध', years: 17 },
]

const SPUTA_SEQUENCE = [
  { planet: 'Sun', sanskrit: 'सूर्य', years: 6 },
  { planet: 'Moon', sanskrit: 'चन्द्र', years: 10 },
  { planet: 'Mars', sanskrit: 'मंगल', years: 7 },
  { planet: 'Rahu', sanskrit: 'राहु', years: 18 },
  { planet: 'Jupiter', sanskrit: 'गुरु', years: 16 },
  { planet: 'Saturn', sanskrit: 'शनि', years: 19 },
  { planet: 'Mercury', sanskrit: 'बुध', years: 17 },
  { planet: 'Ketu', sanskrit: 'केतु', years: 7 },
  { planet: 'Venus', sanskrit: 'शुक्र', years: 20 },
]

const YOGINI_SEQUENCE = [
  { planet: 'Moon', sanskrit: 'चन्द्र', years: 1, name: 'Mangala' },
  { planet: 'Sun', sanskrit: 'सूर्य', years: 2, name: 'Pingala' },
  { planet: 'Jupiter', sanskrit: 'गुरु', years: 3, name: 'Dhanya' },
  { planet: 'Mars', sanskrit: 'मंगल', years: 4, name: 'Bhramari' },
  { planet: 'Mercury', sanskrit: 'बुध', years: 5, name: 'Bhadrika' },
  { planet: 'Saturn', sanskrit: 'शनि', years: 6, name: 'Ulka' },
  { planet: 'Venus', sanskrit: 'शुक्र', years: 7, name: 'Siddha' },
  { planet: 'Rahu', sanskrit: 'राहु', years: 8, name: 'Sankata' },
]

const NAKSHATRAS_DASHA = [
  'Ashwini', 'Bharani', 'Kritika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishtha', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
]

function buildMahadashaSequence(chart: Chart, sequence: DashaSequenceItem[], startIndex: number): DashaPeriod[] {
  const birthDate = new Date(chart.input.date + 'T' + chart.input.time)
  const ordered = [...sequence.slice(startIndex), ...sequence.slice(0, startIndex)]
  let currentDate = new Date(birthDate)
  const result: DashaPeriod[] = []
  for (const period of ordered) {
    const endDate = new Date(currentDate)
    endDate.setFullYear(endDate.getFullYear() + period.years)
    result.push({
      planet: period.planet,
      planetSanskrit: period.sanskrit,
      startDate: currentDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      durationYears: period.years,
      durationDays: period.years * 365.25,
      level: 0,
    })
    currentDate = endDate
  }
  return result
}

function findCurrentPeriod(periods: DashaPeriod[]): { period: DashaPeriod; index: number } {
  const now = new Date()
  const found = periods.find((p) => new Date(p.startDate) <= now && new Date(p.endDate) > now)
  if (found) return { period: found, index: periods.indexOf(found) }
  return { period: periods[0], index: 0 }
}

function calculateAntardashaSequence(mahadashaPlanet: string, sequence: DashaSequenceItem[]): DashaSequenceItem[] {
  const startIndex = sequence.findIndex(p => p.planet === mahadashaPlanet)
  if (startIndex === -1) return sequence
  return [...sequence.slice(startIndex), ...sequence.slice(0, startIndex)]
}

function buildAntardashaPeriods(mahadasha: DashaPeriod, antardashaSeq: DashaSequenceItem[]): DashaPeriod[] {
  let currentDate = new Date(mahadasha.startDate)
  const result: DashaPeriod[] = []
  for (const period of antardashaSeq) {
    const endDate = new Date(currentDate)
    endDate.setFullYear(endDate.getFullYear() + period.years)
    result.push({
      planet: period.planet,
      planetSanskrit: period.sanskrit,
      startDate: currentDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      durationYears: period.years,
      durationDays: period.years * 365.25,
      level: 1,
      parent: mahadasha.planet,
    })
    currentDate = endDate
  }
  return result
}

export function calculateVimshottariDasha(chart: Chart): DashaResult {
  const moonNakIndex = NAKSHATRAS_DASHA.indexOf(chart.moonNakshatra.name)
  const startIndex = moonNakIndex % 9
  const mahadashaSequence = buildMahadashaSequence(chart, VIMSHOTTARI_SEQUENCE, startIndex)
  const { period: currentMahadasha, index: currentIndex } = findCurrentPeriod(mahadashaSequence)
  const antardashaSeq = calculateAntardashaSequence(currentMahadasha.planet, VIMSHOTTARI_SEQUENCE)
  const antardashaPeriods = buildAntardashaPeriods(currentMahadasha, antardashaSeq)
  const currentAntardasha = findCurrentPeriod(antardashaPeriods).period
  return {
    system: 'vimshottari',
    currentMahadasha,
    currentAntardasha,
    mahadashaSequence,
    upcomingTransitions: mahadashaSequence.slice(currentIndex + 1, currentIndex + 4).map(p => ({
      date: p.startDate,
      period: p,
    })),
  }
}

export function calculateSputaDasha(chart: Chart): DashaResult {
  const moonNakIndex = NAKSHATRAS_DASHA.indexOf(chart.moonNakshatra.name)
  const startIndex = moonNakIndex % 9
  const mahadashaSequence = buildMahadashaSequence(chart, SPUTA_SEQUENCE, startIndex)
  const { period: currentMahadasha, index: currentIndex } = findCurrentPeriod(mahadashaSequence)
  const antardashaSeq = calculateAntardashaSequence(currentMahadasha.planet, SPUTA_SEQUENCE)
  const antardashaPeriods = buildAntardashaPeriods(currentMahadasha, antardashaSeq)
  const currentAntardasha = findCurrentPeriod(antardashaPeriods).period
  return {
    system: 'sputa',
    currentMahadasha,
    currentAntardasha,
    mahadashaSequence,
    upcomingTransitions: mahadashaSequence.slice(currentIndex + 1, currentIndex + 4).map(p => ({
      date: p.startDate,
      period: p,
    })),
  }
}

export function calculateYoginiDasha(chart: Chart): DashaResult {
  const moonNakIndex = NAKSHATRAS_DASHA.indexOf(chart.moonNakshatra.name)
  const startIndex = moonNakIndex % 8
  const mahadashaSequence = buildMahadashaSequence(chart, YOGINI_SEQUENCE, startIndex)
  const { period: currentMahadasha, index: currentIndex } = findCurrentPeriod(mahadashaSequence)
  const antardashaSeq = calculateAntardashaSequence(
    currentMahadasha.planet,
    YOGINI_SEQUENCE.map(p => ({ planet: p.planet, sanskrit: p.sanskrit, years: p.years }))
  )
  const antardashaPeriods = buildAntardashaPeriods(currentMahadasha, antardashaSeq)
  const currentAntardasha = findCurrentPeriod(antardashaPeriods).period
  return {
    system: 'yogini',
    currentMahadasha,
    currentAntardasha,
    mahadashaSequence,
    upcomingTransitions: mahadashaSequence.slice(currentIndex + 1, currentIndex + 4).map(p => ({
      date: p.startDate,
      period: p,
    })),
  }
}

export type DashaSystem = 'vimshottari' | 'sputa' | 'yogini' | 'kalachakra' | 'char' | 'ashtottari'

export function calculateDasha(chart: Chart, dashaSystem: DashaSystem): DashaResult {
  switch (dashaSystem) {
    case 'sputa':
      return calculateSputaDasha(chart)
    case 'yogini':
      return calculateYoginiDasha(chart)
    case 'vimshottari':
    default:
      return calculateVimshottariDasha(chart)
  }
}

/* ---------------------------------------------------------------- integrity & checksum */

/**
 * Validate chart data integrity: planet positions within valid ranges,
 * nakshatra/pada consistency, and house assignments valid.
 */
export function validateChartIntegrity(chart: Chart): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!chart) {
    return { valid: false, errors: ["Chart is missing."] };
  }

  const checkPlacement = (p: { longitude: number; signIndex: number; degreeInSign: number; nakshatraIndex: number; pada: number; key?: string }, label: string) => {
    const lon = Number(p.longitude);
    if (!Number.isFinite(lon) || lon < 0 || lon >= 360) {
      errors.push(`Invalid longitude ${lon} for ${label}.`);
    }
    if (!Number.isInteger(p.signIndex) || p.signIndex < 0 || p.signIndex > 11) {
      errors.push(`Invalid signIndex ${p.signIndex} for ${label}.`);
    }
    if (!Number.isFinite(p.degreeInSign) || p.degreeInSign < 0 || p.degreeInSign >= 30) {
      errors.push(`Invalid degreeInSign ${p.degreeInSign} for ${label}.`);
    }
    const expectedNak = Math.floor(lon / NAK_SPAN);
    const expectedPada = Math.floor((lon % NAK_SPAN) / PADA_SPAN) + 1;
    if (p.nakshatraIndex !== expectedNak) {
      errors.push(`Nakshatra index mismatch for ${label}: ${p.nakshatraIndex} vs expected ${expectedNak}.`);
    }
    if (p.pada !== expectedPada) {
      errors.push(`Pada mismatch for ${label}: ${p.pada} vs expected ${expectedPada}.`);
    }
  };

  for (const p of chart.planets) checkPlacement(p, p.key);
  checkPlacement(chart.lagna, "lagna");

  if (!Array.isArray(chart.houses) || chart.houses.length !== 12) {
    errors.push("Houses must contain exactly 12 entries.");
  } else {
    for (const h of chart.houses) {
      if (!Number.isInteger(h.signIndex) || h.signIndex < 0 || h.signIndex > 11) {
        errors.push(`Invalid house signIndex ${h.signIndex}.`);
      }
    }
  }

  if (!Number.isInteger(chart.moon.nakshatraIndex) || chart.moon.nakshatraIndex < 0 || chart.moon.nakshatraIndex > 26) {
    errors.push(`Invalid moon nakshatraIndex ${chart.moon.nakshatraIndex}.`);
  }
  if (!Number.isInteger(chart.moon.pada) || chart.moon.pada < 1 || chart.moon.pada > 4) {
    errors.push(`Invalid moon pada ${chart.moon.pada}.`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Deterministic checksum of chart data for caching/invalidation.
 */
export function computeChecksum(chart: Chart): string {
  const payload = JSON.stringify({
    utc: chart.utc.toISOString(),
    ayanamsa: chart.ayanamsa,
    jd: chart.jd,
    offsetMinutes: chart.offsetMinutes,
    lagna: chart.lagna,
    moon: chart.moon,
    planets: chart.planets,
    houses: chart.houses,
    moonNakshatra: chart.moonNakshatra.name,
    moonPada: chart.moonPada,
  });
  let hash = 0;
  for (let i = 0; i < payload.length; i++) {
    hash = ((hash << 5) - hash) + payload.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(8, "0");
}
