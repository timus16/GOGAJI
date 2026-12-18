/**
 * Engine validator. Run:  cd /home/team/shared/site && bun run scripts/validate-chart.ts
 * Prints, for each reference birth moment, the resolved UTC instant, ayana?sa,
 * tropical longitudes (for comparison with an independent ephemeris) and the
 * sidereal results (nakshatra + pada, lagna, rasis). Also verifies that every
 * planetary yantra is a genuine magic square, and that the transcriber of this
 * file did not fumble an array.
 */
import {
  calculateDasha,
  computeAspects,
  computeChartSync,
  computePanchang,
  computeVargaChart,
  dms,
  formatOffset,
  rashiOf,
  type BirthInput,
  type DashaSystem,
  type Panchang,
} from "../src/lib/astro";
import { GRAHAS, NAKSHATRAS, PLANET_ORDER } from "../src/content/vedic-mapping";
import { REGIONAL_SYSTEMS, type RegionalSystem, computeRegionalChart } from "../src/lib/regional-calculations";

const CASES: BirthInput[] = [
  { name: "Test A (brief's example)", date: "1992-08-14", time: "05:45", place: "New Delhi, India", latitude: 28.6139, longitude: 77.2090, timezone: "Asia/Kolkata" },
  { name: "Test B", date: "2000-01-01", time: "12:00", place: "London, UK", latitude: 51.5074, longitude: -0.1278, timezone: "Europe/London" },
  { name: "Test C", date: "1969-07-20", time: "20:17", place: "Houston, USA", latitude: 29.7604, longitude: -95.3698, timezone: "America/Chicago" },
];

// Standard validation
for (const c of CASES) {
  const ch = computeChartSync(c);
  console.log("=".repeat(78));
  console.log(c.name + ": " + c.date + " " + c.time + " @ " + c.place + " (" + c.latitude + ", " + c.longitude + ", " + c.timezone + ")");
  console.log("  UTC instant       : " + ch.utc.toISOString() + "  (offset " + formatOffset(ch.offsetMinutes) + ")");
  console.log("  JD                : " + ch.jd.toFixed(6) + "   L\u0101hiri ayan\u0101\u1E43\u015Ba: " + ch.ayanamsa.toFixed(4) + "\u00B0 = " + dms(ch.ayanamsa));
  const trop = (k: string) => {
    const jd = ch.jd;
    const p = ch.planets.find((x) => x.key === k)!;
    void jd;
    return (p.longitude + ch.ayanamsa + 360) % 360;
  };
  for (const p of ch.planets) {
    console.log("  " + p.key.padEnd(8) + " tropical " + ((p.longitude + ch.ayanamsa) % 360).toFixed(4).padStart(9) + "   sidereal " + p.longitude.toFixed(4).padStart(9) + "   " + rashiOf(p.signIndex).name.padEnd(9) + " " + dms(p.degreeInSign).padStart(10) + "  " + NAKSHATRAS[p.nakshatraIndex].name + " p" + p.pada + (p.retrograde ? " R" : ""));
  }
  void trop;
  console.log("  LAGNA     tropical " + ((ch.lagna.longitude + ch.ayanamsa) % 360).toFixed(4) + "   sidereal " + ch.lagna.longitude.toFixed(4) + "   " + rashiOf(ch.lagna.signIndex).name + " (" + rashiOf(ch.lagna.signIndex).english + ") " + dms(ch.lagna.degreeInSign) + "   nakshatra " + NAKSHATRAS[ch.lagna.nakshatraIndex].name + " p" + ch.lagna.pada);
  console.log("  MOON nakshatra    : " + ch.moonNakshatra.name + " pada " + ch.moonPada + "  (lord " + GRAHAS[ch.rulingPlanet].name + ")  syllable " + ch.syllable.devanagari + " / " + ch.syllable.roman);
  console.log("  R\u0101\u015Bis             : moon " + rashiOf(ch.moonSign).name + ", sun " + rashiOf(ch.sunSign).name);
  console.log("  Houses (whole sign): " + ch.houses.map((h, i) => i + 1 + ":" + rashiOf(h.signIndex).name + (h.planets.length ? "[" + h.planets.join(",") + "]" : "")).join(" "));
}

console.log("=".repeat(78));
console.log("Magic-square verification (rows, columns and both diagonals):");
let allOk = true;
for (const g of Object.values(GRAHAS)) {
  if (!g.yantra) { console.log("  " + g.name.padEnd(8) + " \u2014 no classical square (geometric yantra only)"); continue; }
  const s = g.yantra.square;
  const n = s.length;
  const target = (n * (n * n + 1)) / 2;
  const rows = s.map((r) => r.reduce((a, b) => a + b, 0));
  const cols = Array.from({ length: n }, (_, c) => s.reduce((a, r) => a + r[c], 0));
  const d1 = s.reduce((a, r, i) => a + r[i], 0);
  const d2 = s.reduce((a, r, i) => a + r[n - 1 - i], 0);
  const flat = s.flat().sort((a, b) => a - b);
  const distinct = flat.every((v, i) => v === i + 1);
  const ok = [...rows, ...cols, d1, d2].every((v) => v === target) && distinct;
  allOk = allOk && ok;
  console.log("  " + g.name.padEnd(8) + " " + n + "\u00D7" + n + "  constant " + target + "  " + (ok ? "OK" : "*** FAILED ***") + "  (order=" + g.yantra.order + ")");
}
console.log(allOk ? "ALL MAGIC SQUARES VERIFIED" : "*** SQUARE DEFECT ***");
if (!allOk) process.exitCode = 1;

// Sample the day's motion to show pada-boundary sensitivity.
const base = CASES[0];
const a = computeChartSync({ ...base, time: "05:45" });
const b = computeChartSync({ ...base, time: "05:55" });
console.log("=".repeat(78));
console.log("Moon moves " + (b.moon.longitude - a.moon.longitude).toFixed(4) + "\u00B0 in 10 minutes of birth time; sadvarga = " + ((360 / 27) / 4 / 0.55 * 60).toFixed(0) + " minutes per pada at the mean rate.");

// ============================================================================
// REGIONAL VALIDATION
// ============================================================================
console.log("\n\n");
console.log("=".repeat(78));
console.log("REGIONAL SYSTEM VALIDATION");
console.log("=".repeat(78));

// Default dasha system per regional system
const REGIONAL_DEFAULT_DASHA = {
  'vedic': 'vimshottari',
  'tamil': 'vimshottari',
  'bengali': 'vimshottari',
  'malayalam': 'vimshottari',
  'north-indian': 'vimshottari',
  'south-indian': 'sputa',
} as Record<RegionalSystem, DashaSystem>;

const REGIONAL_CASES = [
  { input: CASES[0], systems: ['vedic', 'tamil', 'bengali', 'malayalam', 'north-indian', 'south-indian'] as RegionalSystem[] },
];

for (const { input, systems } of REGIONAL_CASES) {
  for (const regional of systems) {
    console.log("-".repeat(78));
    console.log(input.name + " \u2014 " + (REGIONAL_SYSTEMS.find(s => s.id === regional)?.name || regional));
    
    const chart = computeRegionalChart(input, regional);
    
    console.log("  Regional System   : " + regional);
    console.log("  Regional Name     : " + (chart.regionalName || 'Standard'));
    const malayalamName = chart.malayalamNakshatra || chart.moonNakshatra.name;
    console.log("  Moon Nakshatra    : " + chart.moonNakshatra.name + " (regional: " + (malayalamName || chart.moonNakshatra.name) + ")");
    console.log("  Lagna             : " + rashiOf(chart.lagna.signIndex).name + " " + dms(chart.lagna.degreeInSign));
    console.log("  Ayan\u0101\u1E43\u015Ba          : " + chart.ayanamsa.toFixed(4) + "\u00B0");
    
    // Test da\u015Ba systems
    const defaultDasha = REGIONAL_DEFAULT_DASHA[regional];
    const dashaSystems = ['vimshottari', defaultDasha] as DashaSystem[];
    
    for (const dashaSystem of dashaSystems) {
      const dasha = calculateDasha(chart, dashaSystem);
      console.log("  Da\u015Ba (" + dashaSystem + ") : " + dasha.currentMahadasha.planet + "-" + dasha.currentAntardasha.planet + " (" + dasha.currentMahadasha.startDate + " \u2192 " + dasha.currentMahadasha.endDate + ")");
    }
    
    // Test KP cusps for north-indian (not implemented yet)
    if (regional === 'north-indian') {
      console.log("  KP Cusps (Placidus): NOT IMPLEMENTED");
    }
  }
}

console.log("=".repeat(78));
console.log("REGIONAL VALIDATION COMPLETE");

console.log("\n\n");
console.log("=".repeat(78));
console.log("PANCHANGA ANCHOR VALIDATION (traditional values)");
console.log("=".repeat(78));

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const TRADITIONAL_MONTHS = ["Chaitra", "Vaiśākha", "Jyeṣṭha", "Āṣāḍha", "Śrāvaṇa", "Bhādrapada", "Āśvina", "Kārttika", "Mārgaśīrṣa", "Pauṣa", "Māgha", "Phālguna"];

let anchorsOk = true;
const anchor = (id: string, actual: string, ok: boolean, expected: string) => {
  anchorsOk = anchorsOk && ok;
  console.log("ANCHOR " + id + ": " + actual + " expected[" + expected + "] -> " + (ok ? "PASS" : "FAIL"));
};

const chartA = computeChartSync(CASES[0]);
const panA = computePanchang(chartA.utc, chartA.offsetMinutes);
const chartB = computeChartSync({ name: "Anchor B (Gudi Padwa)", date: "2024-04-09", time: "12:00", place: "New Delhi, India", latitude: 28.6139, longitude: 77.2090, timezone: "Asia/Kolkata" });
const panB = computePanchang(chartB.utc, chartB.offsetMinutes);

const monthIndexDifference = (p: Panchang) =>
  (p.lunarMonth.purnimantaIndex - p.lunarMonth.amantaIndex + 12) % 12;

const summary = (p: Panchang) => {
  const difference = monthIndexDifference(p);
  return "amanta=" + p.lunarMonth.amantaName + "[" + p.lunarMonth.amantaIndex + "] purnimanta=" + p.lunarMonth.purnimantaName + "[" + p.lunarMonth.purnimantaIndex + "] paksha=" + p.paksha + " monthIndexDifference=" + (difference === 0 ? "0" : "+" + difference);
};

const aOk = fold(panA.lunarMonth.amantaName).includes("sravana")
  && fold(panA.lunarMonth.purnimantaName) === fold("Bhādrapada")
  && fold(panA.paksha) === fold("Kṛṣṇa")
  && fold(chartA.moonNakshatra.name) === fold("Dhaniṣṭhā");
anchor("A 1992-08-14", summary(panA) + " nakshatra=" + chartA.moonNakshatra.name + " p" + chartA.moonPada, aOk, "amanta contains Sravana, purnimanta = Bhādrapada, paksha = Kṛṣṇa, nakshatra = Dhaniṣṭhā");

const bOk = fold(panB.lunarMonth.amantaName).includes("chaitra")
  && fold(panB.lunarMonth.purnimantaName) === fold("Chaitra")
  && fold(panB.paksha) === fold("Śukla");
anchor("B 2024-04-09", summary(panB) + " nakshatra=" + chartB.moonNakshatra.name + " p" + chartB.moonPada, bOk, "amanta contains Chaitra, purnimanta = Chaitra, paksha = Śukla");

const relation = (p: Panchang) => {
  const difference = monthIndexDifference(p);
  const isKrishna = fold(p.paksha) === fold("Kṛṣṇa");
  const isShukla = fold(p.paksha) === fold("Śukla");
  const expectedDifference = isKrishna ? 1 : isShukla ? 0 : -1;
  const expectedName = isKrishna
    ? TRADITIONAL_MONTHS[(p.lunarMonth.amantaIndex + 1) % 12]
    : p.lunarMonth.amantaName;
  const ok = (isKrishna || isShukla)
    && difference === expectedDifference
    && fold(p.lunarMonth.purnimantaName) === fold(expectedName);
  const rule = isKrishna
    ? "Krishna paksha: purnimanta name = next amanta month"
    : isShukla
      ? "Shukla paksha: purnimanta name = amanta name"
      : "unknown paksha";
  return {
    ok,
    expected: rule + "; expected purnimanta=" + expectedName + ", expected month index difference=" + (expectedDifference < 0 ? "n/a" : "+" + expectedDifference),
  };
};

const relA = relation(panA);
anchor("C 1992-08-14", summary(panA), relA.ok, relA.expected);
const relB = relation(panB);
anchor("C 2024-04-09", summary(panB), relB.ok, relB.expected);

const chartC = computeChartSync({ name: "Anchor C (second Krishna month)", date: "1992-09-15", time: "12:00", place: "New Delhi, India", latitude: 28.6139, longitude: 77.2090, timezone: "Asia/Kolkata" });
const panC = computePanchang(chartC.utc, chartC.offsetMinutes);
const relC = relation(panC);
anchor("C 1992-09-15", summary(panC), relC.ok, relC.expected);

const dOk = fold(chartA.moonNakshatra.name) === fold("Dhaniṣṭhā") && chartA.moonPada === 4;
anchor("D 1992-08-14", "nakshatra=" + chartA.moonNakshatra.name + " p" + chartA.moonPada + " utc=" + chartA.utc.toISOString(), dOk, "reference nakshatra = Dhaniṣṭhā pada 4");

console.log(anchorsOk ? "ALL PANCHANGA ANCHORS VERIFIED" : "*** ANCHOR DEFECT ***");
if (!anchorsOk) process.exitCode = 1;

console.log("=".repeat(78));
console.log("P16 VARGA AND ASPECT ANCHOR VALIDATION");
console.log("=".repeat(78));

const closeTo = (actual: number, expected: number): boolean =>
  Math.abs(actual - expected) < 1e-9;

const PINNED_VARGA_EXPECTATIONS = [
  {
    varga: "d9",
    lagna: { signIndex: 10, degreeInSign: 25.837972224244027 },
    planets: {
      sun: { signIndex: 11, degreeInSign: 27.71967510216757 },
      moon: { signIndex: 11, degreeInSign: 3.9248994026635273 },
      jupiter: { signIndex: 11, degreeInSign: 24.041526146089836 },
      saturn: { signIndex: 3, degreeInSign: 20.908824139000444 },
    },
  },
  {
    varga: "d10",
    lagna: { signIndex: 0, degreeInSign: 18.379722242440266 },
    planets: {
      sun: { signIndex: 0, degreeInSign: 7.196751021675709 },
      moon: { signIndex: 7, degreeInSign: 9.248994026635273 },
      jupiter: { signIndex: 1, degreeInSign: 0.415261460898364 },
      saturn: { signIndex: 6, degreeInSign: 29.08824139000444 },
    },
  },
  {
    varga: "d12",
    lagna: { signIndex: 2, degreeInSign: 10.05566669092832 },
    planets: {
      sun: { signIndex: 2, degreeInSign: 2.636101226010851 },
      moon: { signIndex: 9, degreeInSign: 17.098792831962328 },
      jupiter: { signIndex: 3, degreeInSign: 18.498313753078037 },
      saturn: { signIndex: 8, degreeInSign: 10.90588966800533 },
    },
  },
] as const;

let vargaAnchorsOk = true;
const d1 = computeVargaChart(chartA, "d1");
const d1PlanetsOk =
  d1.placements.length === chartA.planets.length
  && chartA.planets.every((expected) => {
    const actual = d1.placements.find((placement) => placement.planet === expected.key);
    return actual !== undefined
      && actual.signIndex === expected.signIndex
      && closeTo(actual.degreeInSign, expected.degreeInSign);
  });
const d1LagnaOk =
  d1.lagnaSignIndex === chartA.lagna.signIndex
  && d1.lagnaSign === rashiOf(chartA.lagna.signIndex).name
  && closeTo(d1.lagnaDegreeInSign, chartA.lagna.degreeInSign);
const d1Ok = d1PlanetsOk && d1LagnaOk;
vargaAnchorsOk = vargaAnchorsOk && d1Ok;
console.log(
  "P16 VARGA d1: "
  + (d1Ok ? "PASS" : "FAIL")
  + " expected[lagna sign=3; every planet keeps sign and degree]",
);

for (const expected of PINNED_VARGA_EXPECTATIONS) {
  const actual = computeVargaChart(chartA, expected.varga);
  const lagnaOk =
    actual.lagnaSignIndex === expected.lagna.signIndex
    && actual.lagnaSign === rashiOf(expected.lagna.signIndex).name
    && closeTo(actual.lagnaDegreeInSign, expected.lagna.degreeInSign);
  const planetsOk = Object.entries(expected.planets).every(([planet, pinned]) => {
    const placement = actual.placements.find((candidate) => candidate.planet === planet);
    return placement !== undefined
      && placement.signIndex === pinned.signIndex
      && closeTo(placement.degreeInSign, pinned.degreeInSign);
  });
  const ok = lagnaOk && planetsOk;
  vargaAnchorsOk = vargaAnchorsOk && ok;
  console.log(
    "P16 VARGA " + expected.varga + ": "
    + (ok ? "PASS" : "FAIL")
    + " expected[lagna sign=" + expected.lagna.signIndex
    + " degree=" + expected.lagna.degreeInSign
    + "; sun/moon/jupiter/saturn pinned]",
  );
}

console.log(vargaAnchorsOk ? "VARGA ANCHORS VERIFIED" : "*** VARGA ANCHOR DEFECT ***");

const aspects = computeAspects(chartA);
const aspectsAgain = computeAspects(chartA);
const deterministic = JSON.stringify(aspects) === JSON.stringify(aspectsAgain);
const sorted = aspects.every((aspect, index) => {
  if (index === 0) return true;
  const previous = aspects[index - 1];
  const previousFrom = PLANET_ORDER.indexOf(previous.from);
  const currentFrom = PLANET_ORDER.indexOf(aspect.from);
  if (previousFrom !== currentFrom) return previousFrom < currentFrom;
  return PLANET_ORDER.indexOf(previous.to) < PLANET_ORDER.indexOf(aspect.to);
});
const pairKeys = aspects.map((aspect) => {
  const from = PLANET_ORDER.indexOf(aspect.from);
  const to = PLANET_ORDER.indexOf(aspect.to);
  return Math.min(from, to) + ":" + Math.max(from, to);
});
const uniquePairs = new Set(pairKeys).size === pairKeys.length;
const sunMercury = aspects.filter(
  (aspect) =>
    (aspect.from === "sun" && aspect.to === "mercury")
    || (aspect.from === "mercury" && aspect.to === "sun"),
);
const sunMercuryConjunction =
  sunMercury.length === 1
  && sunMercury[0].type === "conjunction"
  && sunMercury[0].sameSign;
const sunMars = aspects.filter(
  (aspect) =>
    (aspect.from === "sun" && aspect.to === "mars")
    || (aspect.from === "mars" && aspect.to === "sun"),
);
const aspectAnchorsOk =
  aspects.length > 0
  && deterministic
  && sorted
  && uniquePairs
  && sunMercuryConjunction
  && sunMars.length === 0;

console.log(
  "P16 ASPECTS: "
  + (aspectAnchorsOk ? "PASS" : "FAIL")
  + " expected[non-empty; deterministic; PLANET_ORDER-sorted; one sun-mercury conjunction; no sun-mars aspect]",
);
console.log(aspectAnchorsOk ? "ASPECT ANCHORS VERIFIED" : "*** ASPECT ANCHOR DEFECT ***");

if (!vargaAnchorsOk || !aspectAnchorsOk) process.exit(1);
