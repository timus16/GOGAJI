/**
 * Regional pañchāṅga conventions applied to deterministic engine facts.
 *
 * The engine remains the only source of positions, tithi, lunar-month and
 * saṃvat facts. This layer selects a state convention and labels those facts.
 */

import {
  computeChart,
  computePanchang,
  type BirthInput,
  type Chart,
  type Panchang,
} from '~/lib/astro';
import {
  REGIONAL_SYSTEM_BY_STATE,
  REGIONAL_SYSTEM_DEFAULTS,
  REGIONAL_SYSTEM_TRADITIONS,
  regionalNewYearRule,
  traditionByState,
  traditionsByPlace,
  type RegionalNewYearRule,
  type RegionalSystemId,
  type RegionalTradition,
} from '~/content/regional';
import { NAKSHATRAS } from '~/content/vedic-mapping';

export type RegionalSystem = RegionalSystemId;

export interface RegionalInfo {
  id: RegionalSystem;
  name: string;
  description: string;
}

export const REGIONAL_SYSTEMS: RegionalInfo[] = [
  { id: 'vedic', name: 'Standard Vedic', description: 'Lāhiri ayanāṃśa, whole-sign houses and Vimśottarī daśā (All India)' },
  { id: 'tamil', name: 'Tamil Jathaka', description: 'Tamil Puthandu (Meṣa saṅkrānti), South Indian square, 60-year Samvatsara & native Tamil names' },
  { id: 'bengali', name: 'Bengali (East Indian)', description: 'Poila Boiśākh (Meṣa saṅkrānti), Bangābda era, East Indian 3×3 grid & native Bengali names' },
  { id: 'malayalam', name: 'Malayalam (Kerala)', description: 'Viṣu (Meṣa saṅkrānti), Kolla Varṣam era, South Indian square & native Malayalam names' },
  { id: 'north-indian', name: 'North Indian (Diamond)', description: 'North-Indian diamond layout, Vikrama / Śaka era & Devanagari/regional scripts (whole-sign houses)' },
  { id: 'south-indian', name: 'South Indian (Square)', description: 'Fixed-Meṣa South-Indian square, amānta reckoning, 60-year Samvatsara & Telugu/Kannada/Tamil scripts' },
];

export const REGIONAL_AYANAMSA_OFFSETS: Record<RegionalSystem, number> = {
  'vedic': 0,
  'tamil': 0,
  'bengali': 0,
  'malayalam': 0,
  'north-indian': 0,
  'south-indian': 0,
};

function buildNakshatraMap(system: RegionalSystem): Record<string, string> {
  const tradition = traditionByState(REGIONAL_SYSTEM_DEFAULTS[system]);
  if (!tradition) return {};
  const map: Record<string, string> = {};
  for (let i = 0; i < NAKSHATRAS.length && i < tradition.nakshatras.length; i++) {
    map[NAKSHATRAS[i].name] = tradition.nakshatras[i];
  }
  return map;
}

export const REGIONAL_NAKSHATRA_NAMES: Record<RegionalSystem, Record<string, string>> = {
  'vedic': buildNakshatraMap('vedic'),
  'tamil': buildNakshatraMap('tamil'),
  'bengali': buildNakshatraMap('bengali'),
  'malayalam': buildNakshatraMap('malayalam'),
  'north-indian': buildNakshatraMap('north-indian'),
  'south-indian': buildNakshatraMap('south-indian'),
};

export const SAMVATSARA_60 = [
  'Prabhava', 'Vibhava', 'Śukla', 'Pramoda', 'Prajāpati', 'Āṅgirasa',
  'Śrīmukha', 'Bhāva', 'Yuvan', 'Dhātri', 'Īśvara', 'Bahudhānya',
  'Pramāthin', 'Vikrama', 'Vṛṣa', 'Citrabhānu', 'Svabhānu', 'Tāraṇa',
  'Pārthiva', 'Vyaya', 'Sarvajit', 'Sarvadhārin', 'Virodhin', 'Vikṛta',
  'Khara', 'Nandana', 'Vijaya', 'Jaya', 'Manmatha', 'Durmukha',
  'Hevilambin', 'Vilambin', 'Vikārin', 'Śārvari', 'Plava', 'Śubhakṛt',
  'Śobhana', 'Krodhin', 'Viśvāvasu', 'Parābhava', 'Plavaṅga', 'Kīlaka',
  'Saumya', 'Sādhāraṇa', 'Virodhikṛt', 'Paridhāvin', 'Pramādica', 'Ānanda',
  'Rākṣasa', 'Nala', 'Piṅgala', 'Kālayukti', 'Siddhārtha', 'Raudra',
  'Durmati', 'Dundubhi', 'Rudhirodgārin', 'Raktākṣa', 'Krodhana', 'Akṣaya',
] as const;

export interface RegionalSecondaryEra {
  label: string;
  value: string;
  note: string;
}

export interface RegionalNewYearSummary {
  name: string;
  date: string;
  month: number;
}

export interface RegionalNewYearInfo extends RegionalNewYearSummary {
  description: string;
  kind: RegionalNewYearRule['kind'];
  passed: boolean;
  precision: 'engine-boundary' | 'published-approximation' | 'not computed';
}

export interface RegionalMonthInfo {
  name: string;
  index: number;
  reckoning: RegionalTradition['reckoning'];
  amantaName: string;
  purnimantaName: string;
}

export interface RegionalYearInfo {
  era: RegionalTradition['samvatEra'];
  value: number;
  adjusted: boolean;
  newYearPassed: boolean;
}

export interface RegionalCalculation {
  system: RegionalSystem;
  displayName: string;
  tradition: RegionalTradition;
  month: RegionalMonthInfo;
  year: RegionalYearInfo;
  secondaryEra?: RegionalSecondaryEra;
  samvatsara: string;
  newYear: RegionalNewYearInfo;
  nativeRashiName: string;
  nativeNakshatraName: string;
  nativeLagnaRashiName: string;
  panchang: Panchang;
  dashaSystem: 'vimshottari';
  notComputed: string[];
}

export interface RegionalChart extends Chart {
  regionalSystem: RegionalSystem;
  regionalName: string;
  regionalTradition: RegionalTradition;
  regionalMonthName: string;
  regionalYear: number;
  regionalEra: RegionalTradition['samvatEra'];
  regionalRashiName: string;
  regionalNakshatraName: string;
  malayalamNakshatra?: string;
}

export interface RegionalPanchanga extends RegionalCalculation {
  chart: RegionalChart;
}

function regionalInfo(system: RegionalSystem): RegionalInfo {
  const info = REGIONAL_SYSTEMS.find((candidate) => candidate.id === system);
  if (!info) throw new Error('Unsupported regional system');
  return info;
}

/**
 * Automatic selection is deterministic: the longest matching state alias wins;
 * equal aliases retain INDIAN_STATES order. The canonical state-to-system map
 * then selects one of the six supported systems. An explicit request always
 * wins and is never overridden by place matching.
 */
export function selectRegionalSystem(place: string): RegionalSystem {
  const matched = traditionsByPlace(place)[0];
  return matched ? (REGIONAL_SYSTEM_BY_STATE[matched.state] ?? 'vedic') : 'vedic';
}

/**
 * Explicit-system state selection uses the same longest-alias/table-order tie
 * break, restricted to states valid for that system. If the place does not
 * identify a valid state, the system's first canonical default is used.
 */
export function selectRegionalTradition(
  place: string,
  system: RegionalSystem,
): RegionalTradition {
  const candidates = new Set(REGIONAL_SYSTEM_TRADITIONS[system]);
  const matched = traditionsByPlace(place).find((tradition) => candidates.has(tradition.state));
  if (matched) return matched;

  const fallback = traditionByState(REGIONAL_SYSTEM_DEFAULTS[system]);
  if (!fallback) throw new Error('Regional default tradition is missing');
  return fallback;
}

interface CivilDate {
  year: number;
  month: number;
  day: number;
}

function civilDate(date: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) throw new Error('Invalid regional birth date');
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function siderealSunLongitude(chart: Chart): number {
  return chart.planets.find((planet) => planet.key === 'sun')?.longitude ?? 0;
}

function mesaSankrantiPassed(sunLon: number, date: CivilDate): boolean {
  if (date.month <= 2) return false;
  if (date.month >= 6) return true;
  // Between March and May, sidereal Sun crosses 0° (Mīna -> Meṣa).
  return sunLon < 180;
}

function chingamSankrantiPassed(sunLon: number, date: CivilDate): boolean {
  if (date.month <= 7) return false;
  if (date.month >= 10) return true;
  // Between August and September, sidereal Sun crosses 120° (Karka -> Siṃha).
  return sunLon >= 120 && sunLon < 300;
}

function newYearPassed(
  rule: RegionalNewYearRule,
  panchang: Panchang,
  date: CivilDate,
  sunLon: number,
): boolean {
  if (rule.kind === 'lunar' && rule.month === 'chaitra') {
    if (date.month <= 2) return false;
    if (date.month >= 5) return true;
    // In March/April, Phālguna is 11 (and late Māgha is 10); Chaitra resets to 0.
    return panchang.lunarMonth.amantaIndex < 10;
  }
  if (rule.kind === 'lunar' && rule.month === 'kartika') {
    // Gujarati Bestu Vāras (Kārtika Śukla 1) rolls over in Oct/Nov.
    return date.month >= 10
      && panchang.lunarMonth.amantaIndex >= 7
      && panchang.lunarMonth.amantaIndex <= 9;
  }
  if (rule.kind === 'solar') {
    return mesaSankrantiPassed(sunLon, date);
  }
  return false;
}

function regionalYear(
  era: RegionalTradition['samvatEra'],
  panchang: Panchang,
  rule: RegionalNewYearRule,
  date: CivilDate,
  sunLon: number,
): RegionalYearInfo {
  const engineYear = era === 'śaka' ? panchang.samvat.shaka : panchang.samvat.vikram;
  const passed = newYearPassed(rule, panchang, date, sunLon);
  const value = passed ? engineYear : engineYear - 1;
  return { era, value, adjusted: value !== engineYear, newYearPassed: passed };
}

function computeSamvatsara(panchang: Panchang, date: CivilDate, sunLon: number): string {
  const shakaBase = panchang.samvat.shaka;
  const adjustedShaka = mesaSankrantiPassed(sunLon, date) ? shakaBase : shakaBase - 1;
  const idx = ((adjustedShaka - 1909) % 60 + 60) % 60;
  return SAMVATSARA_60[idx];
}

function computeSecondaryEra(
  tradition: RegionalTradition,
  date: CivilDate,
  sunLon: number,
  samvatsara: string,
): RegionalSecondaryEra | undefined {
  if (tradition.state === 'Kerala' || tradition.state === 'Lakṣadwīp') {
    const passed = chingamSankrantiPassed(sunLon, date);
    return {
      label: 'Kolla Varṣam',
      value: `${date.year - (passed ? 824 : 825)} ME`,
      note: 'Rolls over at Siṃha saṅkrānti (Chingam 1, sidereal Sun 120°).',
    };
  }
  if (
    tradition.state === 'West Bengal'
    || tradition.state === 'Tripurā'
    || tradition.state === 'Andaman and Nicobar Islands'
  ) {
    const passed = mesaSankrantiPassed(sunLon, date);
    return {
      label: 'Bangābda (Bengali San)',
      value: `${date.year - (passed ? 593 : 594)} BS`,
      note: 'Rolls over at Meṣa saṅkrānti (Poila Boiśākh, sidereal Sun 0°).',
    };
  }
  if (
    tradition.state === 'Tamiḻnāḍu'
    || tradition.state === 'Puducherry'
    || tradition.state === 'Āndhra Pradesh'
    || tradition.state === 'Telaṅgāṇa'
    || tradition.state === 'Karṇāṭaka'
    || tradition.state === 'Mahārāṣṭra'
  ) {
    return {
      label: 'Samvatsara (60-year cycle)',
      value: samvatsara,
      note: 'Prabhava–Akṣaya Jovian cycle anchored to Śaka 1909 = Prabhava.',
    };
  }
  return undefined;
}

function regionalMonth(
  reckoning: RegionalTradition['reckoning'],
  panchang: Panchang,
): RegionalMonthInfo {
  const index = reckoning === 'amānta'
    ? panchang.lunarMonth.amantaIndex
    : panchang.lunarMonth.purnimantaIndex;
  const name = reckoning === 'amānta'
    ? panchang.lunarMonth.amantaName
    : panchang.lunarMonth.purnimantaName;
  return {
    name,
    index,
    reckoning,
    amantaName: panchang.lunarMonth.amantaName,
    purnimantaName: panchang.lunarMonth.purnimantaName,
  };
}

function regionalNewYearInfo(
  rule: RegionalNewYearRule,
  passed: boolean,
): RegionalNewYearInfo {
  const month = rule.kind === 'solar'
    ? rule.approximateMonth
    : rule.kind === 'lunar'
      ? (rule.month === 'chaitra' ? 4 : 11)
      : 0;
  const precision = rule.kind === 'solar' || rule.kind === 'lunar'
    ? 'engine-boundary'
    : 'not computed';
  return {
    name: rule.name,
    date: rule.description,
    month,
    description: rule.description,
    kind: rule.kind,
    passed,
    precision,
  };
}

function regionalNotComputed(
  system: RegionalSystem,
  rule: RegionalNewYearRule,
): string[] {
  const notes: string[] = [];
  if (rule.kind === 'unspecified') {
    notes.push('Regional new-year rule is not computed because the content rule is unspecified.');
  }
  if (system === 'north-indian') {
    notes.push('KP/Placidus cusp houses are not computed; whole-sign houses from the Lāhiri engine are shown.');
  }
  if (system === 'south-indian') {
    notes.push('Sputa daśā is not computed; engine-derived Vimśottarī daśā remains in use.');
  }
  notes.push('Pañchāṅga vāra uses civil-midnight boundary; sunrise-to-sunrise vāra is not yet implemented.');
  return notes;
}

function calculateRegional(chart: Chart, system: RegionalSystem): RegionalCalculation {
  const panchang = computePanchang(chart.utc, chart.offsetMinutes);
  const tradition = selectRegionalTradition(chart.input.place, system);
  const rule = regionalNewYearRule(tradition);
  const date = civilDate(chart.input.date);
  const sunLon = siderealSunLongitude(chart);
  const month = regionalMonth(tradition.reckoning, panchang);
  const year = regionalYear(tradition.samvatEra, panchang, rule, date, sunLon);
  const samvatsara = computeSamvatsara(panchang, date, sunLon);
  const secondaryEra = computeSecondaryEra(tradition, date, sunLon, samvatsara);
  const nativeRashiName = tradition.rashis[chart.moonSign];
  const nativeNakshatraName = tradition.nakshatras[chart.moon.nakshatraIndex];
  const nativeLagnaRashiName = tradition.rashis[chart.lagna.signIndex];

  if (!nativeRashiName || !nativeNakshatraName || !nativeLagnaRashiName) {
    throw new Error('Regional tradition is missing a native rāśi or nakṣatra');
  }

  return {
    system,
    displayName: regionalInfo(system).name,
    tradition,
    month,
    year,
    secondaryEra,
    samvatsara,
    newYear: regionalNewYearInfo(rule, year.newYearPassed),
    nativeRashiName,
    nativeNakshatraName,
    nativeLagnaRashiName,
    panchang,
    dashaSystem: 'vimshottari',
    notComputed: regionalNotComputed(system, rule),
  };
}

function computeRegionalDetails(
  input: BirthInput,
  system: RegionalSystem,
): RegionalPanchanga {
  const chart = computeChart(input);
  const calculation = calculateRegional(chart, system);
  const regionalChart = chart as RegionalChart;
  regionalChart.regionalSystem = calculation.system;
  regionalChart.regionalName = calculation.displayName;
  regionalChart.regionalTradition = calculation.tradition;
  regionalChart.regionalMonthName = calculation.month.name;
  regionalChart.regionalYear = calculation.year.value;
  regionalChart.regionalEra = calculation.year.era;
  regionalChart.regionalRashiName = calculation.nativeRashiName;
  regionalChart.regionalNakshatraName = calculation.nativeNakshatraName;
  regionalChart.malayalamNakshatra = calculation.nativeNakshatraName;
  return { ...calculation, chart: regionalChart };
}

export function computeRegionalChart(
  input: BirthInput,
  regional: RegionalSystem,
): RegionalChart {
  return computeRegionalDetails(input, regional).chart;
}

export function computeRegionalPanchanga(
  input: BirthInput,
  regional: RegionalSystem,
): RegionalPanchanga {
  return computeRegionalDetails(input, regional);
}

export function getRegionalNakshatraName(chart: Chart, regional: RegionalSystem): string {
  const regionalChart = chart as Partial<RegionalChart>;
  if (regionalChart.regionalSystem === regional && regionalChart.regionalNakshatraName) {
    return regionalChart.regionalNakshatraName;
  }
  return calculateRegional(chart, regional).nativeNakshatraName;
}

export function getRegionalDisplayName(chart: Chart): string {
  return (chart as Partial<RegionalChart>).regionalName ?? 'Standard Vedic';
}

export function isRegionalVariant(regional: RegionalSystem): boolean {
  return regional !== 'vedic';
}

function legacyNewYear(system: RegionalSystem): RegionalNewYearSummary {
  const tradition = selectRegionalTradition('', system);
  const rule = regionalNewYearRule(tradition);
  const month = rule.kind === 'solar'
    ? rule.approximateMonth
    : rule.kind === 'lunar'
      ? (rule.month === 'chaitra' ? 4 : 11)
      : 0;
  return { name: rule.name, date: rule.description, month };
}

export const REGIONAL_NEW_YEAR: Record<RegionalSystem, RegionalNewYearSummary> = {
  'vedic': legacyNewYear('vedic'),
  'tamil': legacyNewYear('tamil'),
  'bengali': legacyNewYear('bengali'),
  'malayalam': legacyNewYear('malayalam'),
  'north-indian': legacyNewYear('north-indian'),
  'south-indian': legacyNewYear('south-indian'),
};

export function getRegionalNewYear(regional: RegionalSystem): RegionalNewYearSummary {
  return REGIONAL_NEW_YEAR[regional];
}
