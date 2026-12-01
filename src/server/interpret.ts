import { calculateDasha, computeChart, computeTransits, type BirthInput, type Chart, type DashaSystem } from '~/lib/astro';
import { assessChart, chartFactSheet } from '~/content/problems';
import { geminiReading } from '~/lib/gemini';
import { NAKSHATRAS, RASHIS } from '~/content/vedic-mapping';

export type InterpretationScope = 'reading' | 'dasha' | 'rashifal' | 'sky' | 'atlas' | 'match';

export interface InterpretContext {
  dashaSystem?: DashaSystem;
  rashi?: string;
  month?: string;
  selectedNakshatra?: number;
  secondChart?: BirthInput;
}

export interface InterpretRequest {
  scope: InterpretationScope;
  birth: BirthInput;
  focusAreas?: string[];
  context?: InterpretContext;
  keys?: { gemini?: string };
}

export interface InterpretResult {
  text: string;
  degraded: boolean;
  model?: string;
}

const INTERPRET_TIMEOUT_MS = 60_000;

function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label + ' timed out')), ms);
    work.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

function rashiName(signIndex: number): string {
  return RASHIS[signIndex]?.name ?? 'unknown';
}

function scopeFacts(scope: InterpretationScope, chart: Chart, context: InterpretContext): string {
  const lines: string[] = [];
  if (scope === 'dasha') {
    const system = context.dashaSystem ?? 'vimshottari';
    const dasha = calculateDasha(chart, system);
    lines.push('Daśā system: ' + system + '.');
    if (dasha.currentMahadasha) lines.push('Current mahādaśā lord: ' + dasha.currentMahadasha.planet + '.');
    if (dasha.currentAntardasha) lines.push('Current antardaśā lord: ' + dasha.currentAntardasha.planet + '.');
    for (const item of dasha.upcomingTransitions.slice(0, 3)) lines.push('Upcoming transition: ' + item.period.planet + '.');
  } else if (scope === 'rashifal') {
    const sign = context.rashi ?? '';
    const signInfo = RASHIS.find((r) => r.name === sign || r.english.toLowerCase() === sign.toLowerCase());
    lines.push('Rāśi under discussion: ' + (signInfo ? signInfo.name + ' (' + signInfo.lord + ' lord)' : sign || 'not specified') + '.');
    if (context.month) lines.push('Month: ' + context.month + '.');
  } else if (scope === 'sky') {
    for (const transit of computeTransits(new Date())) {
      lines.push('Transit: ' + transit.key + ' at ' + transit.longitude.toFixed(2) + ' degrees' + (transit.retrograde ? ' retrograde' : '') + '.');
    }
  } else if (scope === 'atlas') {
    const nakshatra = context.selectedNakshatra ? NAKSHATRAS.find((n) => n.index === context.selectedNakshatra) : undefined;
    if (nakshatra) {
      lines.push('Nakṣatra: ' + nakshatra.name + '.');
      lines.push('Ruling planet: ' + nakshatra.lord + '.');
      lines.push('Deity: ' + nakshatra.deity + '.');
      lines.push('Gaṇa: ' + nakshatra.gana + '.');
    }
  } else if (scope === 'match') {
    lines.push('First chart lagna: ' + rashiName(chart.lagna.signIndex) + '.');
    if (context.secondChart) {
      const second = computeChart(context.secondChart);
      lines.push('Second chart lagna: ' + rashiName(second.lagna.signIndex) + '.');
      const firstMoon = chart.GRAHAS.find((g) => g.key === 'moon');
      const secondMoon = second.GRAHAS.find((g) => g.key === 'moon');
      lines.push('Moon signs: ' + (firstMoon ? rashiName(firstMoon.signIndex) : 'unknown') + ' and ' + (secondMoon ? rashiName(secondMoon.signIndex) : 'unknown') + '.');
    }
  }
  return lines.join(' ');
}

export async function interpret(req: InterpretRequest): Promise<InterpretResult> {
  let facts = '';
  try {
    const chart = computeChart(req.birth);
    const assessment = assessChart(chart);
    const sheet = chartFactSheet(chart, assessment, req.focusAreas);
    facts = sheet.text;
    const scopeText = scopeFacts(req.scope, chart, req.context ?? {});
    const prompt = facts + '\n\n' + scopeText +
      '\n\nDescribe only the chart facts above. Do not compute or correct any astronomical value. ' +
      'Write three to five calm sentences about the requested scope, then one short practical suggestion.';
    const reading = await withTimeout(geminiReading(prompt, req.keys?.gemini, undefined, INTERPRET_TIMEOUT_MS), INTERPRET_TIMEOUT_MS, 'interpretation');
    const text = [reading.condition, reading.primary, reading.reading].filter(Boolean).join('\n\n').trim();
    if (!text) return { text: 'Chart facts: ' + facts, degraded: true };
    return { text, degraded: false };
  } catch {
    const fallback = facts || 'The chart facts for this request could not be assembled. Please try again.';
    return {
      text: fallback + '\n\nThe AI narrative is unavailable right now, so the deterministic chart facts are shown instead.',
      degraded: true,
    };
  }
}