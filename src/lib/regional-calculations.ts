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

export type RegionalSystem = RegionalSystemId;

export interface RegionalInfo {
  id: RegionalSystem;
  name: string;
  description: string;
  flag?: string;
}

export const REGIONAL_SYSTEMS: RegionalInfo[] = [
  { id: 'vedic', name: 'Standard Vedic', description: 'Lāhiri ayanāṃśa and Vimśottarī daśā (All India)' },
  { id: 'tamil', name: 'Tamil Jathaka', description: 'Tamil reckoning, new-year and native names; Vimśottarī daśā', flag: '🇮🇳' },
  { id: 'bengali', name: 'Bengali', description: 'Bengali reckoning, new-year and native names; Vimśottarī daśā', flag: '🇮🇳' },
  { id: 'malayalam', name: 'Malayalam', description: 'Kerala reckoning, new-year and native names; Vimśottarī daśā', flag: '🇮🇳' },
  { id: 'north-indian', name: 'North Indian (KP)', description: 'North-Indian conventions; KP cusp houses are not computed', flag: '🇮🇳' },
  { id: 'south-indian', name: 'South Indian', description: 'South-Indian conventions; Sputa daśā is not computed', flag: '🇮🇳' },
];

export const REGIONAL_AYANAMSA_OFFSETS: Record<RegionalSystem, number> = {
  'vedic': 0,
  'tamil': 0,
  'bengali': 0,
  'malayalam': 0,
  'north-indian': 0,
  'south-indian': 0,
};

export const REGIONAL_NAKSHATRA_NAMES: Record<RegionalSystem, Record<string, string>> = {
  'vedic': {},
  'tamil': {},
  'bengali': {},
  'malayalam': {},
  'north-indian': {},
  'south-indian': {},
};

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

function newYearPassed(
  rule: RegionalNewYearRule,
  panchang: Panchang,
  date: CivilDate,
): boolean {
  if (rule.kind === 'lunar' && rule.month === 'chaitra') {
    return panchang.lunarMonth.amantaIndex === 0 || date.month >= 4;
  }
  if (rule.kind === 'lunar' && rule.month === 'kartika') {
    return date.month >= 10 && panchang.lunarMonth.amantaIndex >= 7;
  }
  if (rule.kind === 'solar') {
    return date.month > rule.approximateMonth
      || (date.month === rule.approximateMonth && date.day >= rule.approximateDay);
  }
  return false;
}

function regionalYear(
  era: RegionalTradition['samvatEra'],
  panchang: Panchang,
  rule: RegionalNewYearRule,
  date: CivilDate,
): RegionalYearInfo {
  const engineYear = era === 'śaka' ? panchang.samvat.shaka : panchang.samvat.vikram;
  const passed = newYearPassed(rule, panchang, date);
  const value = passed ? engineYear : engineYear - 1;
  return { era, value, adjusted: value !== engineYear, newYearPassed: passed };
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
  const precision = rule.kind === 'solar'
    ? 'published-approximation'
    : rule.kind === 'lunar'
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
  if (rule.kind === 'solar') {
    notes.push('Exact Meṣa saṅkrānti instant is not computed; the published April approximation is used.');
  }
  if (rule.kind === 'unspecified') {
    notes.push('Regional new-year rule is not computed because the content rule is unspecified.');
  }
  if (system === 'north-indian') {
    notes.push('KP/Placidus cusp houses are not computed; the engine exposes whole-sign houses only.');
  }
  if (system === 'south-indian') {
    notes.push('Sputa daśā is not computed; the engine-derived Vimśottarī daśā remains in use.');
  }
  return notes;
}

function calculateRegional(chart: Chart, system: RegionalSystem): RegionalCalculation {
  const panchang = computePanchang(chart.utc, chart.offsetMinutes);
  const tradition = selectRegionalTradition(chart.input.place, system);
  const rule = regionalNewYearRule(tradition);
  const date = civilDate(chart.input.date);
  const month = regionalMonth(tradition.reckoning, panchang);
  const year = regionalYear(tradition.samvatEra, panchang, rule, date);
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
