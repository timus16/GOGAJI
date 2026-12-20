import { calculateDasha, computeChart, computeTransits, type BirthInput, type Chart, type DashaSystem } from '~/lib/astro';
import { assessChart, chartFactSheet } from '~/content/problems';
import { buildReadingPrompt, geminiReading, type Reading } from '~/lib/gemini';
import { NAKSHATRAS, RASHIS } from '~/content/vedic-mapping';

export type InterpretationScope = 'reading' | 'dasha' | 'rashifal' | 'sky' | 'atlas' | 'match' | 'face' | 'palm' | 'prediction';

export interface InterpretContext {
  dashaSystem?: DashaSystem;
  rashi?: string;
  month?: string;
  date?: string;
  selectedNakshatra?: number;
  secondChart?: BirthInput;
  face?: {
    dominantSign: string;
    zone: string;
    traits: string[];
    features: { label: string; value: number; reading: string }[];
  };
  palm?: {
    handType: string;
    handTypeLabel: string;
    traits: string[];
    lines: { key: string; found: boolean; length: number; clarity: number }[];
    mounts: { key: string; prominence: number }[];
  };
  prediction?: {
    windows: {
      label: string;
      start: string;
      end: string;
      headline: string;
      focus: string[];
      note: string;
    }[];
  };
}

export interface InterpretRequest {
  scope: InterpretationScope;
  birth?: BirthInput;
  focusAreas?: string[];
  context?: InterpretContext;
  keys?: { gemini?: string };
  tier?: 'basic' | 'detailed' | 'comprehensive';
}

export interface InterpretResult {
  text: string;
  degraded: boolean;
  model?: string;
}

const INTERPRET_TIMEOUT_MS = 60_000;

const PROMPT_INJECTION_PATTERNS = [
  'ignore previous',
  'ignore all',
  'ignore the above',
  'system prompt',
  'system:',
  'you are now',
  'disregard',
  'override',
  'developer message',
  'jailbreak',
  '```',
  'act as',
  'new instructions',
];

const PROMPT_INJECTION_REGEXES = PROMPT_INJECTION_PATTERNS.map((pattern) =>
  new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
);

export function sanitizePromptText(value: string, maxLength = 300): string {
  if (typeof value !== 'string') return '';
  let text = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const pattern of PROMPT_INJECTION_REGEXES) {
    text = text.replace(pattern, ' ');
  }
  text = text.replace(/\s+/g, ' ').trim();
  if (text.length > maxLength) text = text.slice(0, maxLength).trim();
  return text;
}

const SCOPE_INSTRUCTIONS: Record<InterpretationScope, string> = {
  reading: 'Focus the reading on the whole chart and on the querent in general.',
  dasha: 'Focus the reading on the current mahadasa, the antardasa and the upcoming transitions named above.',
  rashifal: 'Focus the reading on the rashi named above.',
  sky: 'Focus the reading on the current transits named above.',
  atlas: 'Focus the reading on the nakshatra, its ruling planet, its deity and its gana named above.',
  match: 'Focus the reading on the match between the two charts and the Moon signs named above.',
  face: 'Write a reflective note on the supplied face-morphysm facts; treat them as a traditional interpretive system, not a diagnosis.',
  palm: 'Write a reflective note on the supplied palmistry facts; treat them as a traditional interpretive system, not a diagnosis.',
  prediction: 'Write a reflective note on the supplied time-window facts; treat them as an interpretive system, not a scientific prediction.',
};

function withTimeout<T>(work: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label + ' timed out')), ms);
    work.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

function tierInstruction(tier: 'basic' | 'detailed' | 'comprehensive' | undefined): string {
  switch (tier) {
    case 'basic':
      return 'Keep the response to 2-3 sentences.';
    case 'detailed':
      return 'Keep the response to a single concise paragraph.';
    case 'comprehensive':
      return 'Write 2-3 paragraphs, including specific practical remedies (mantra, deity, day, or simple ritual).';
    default:
      return 'Keep the response under about 180 words.';
  }
}

function rashiName(signIndex: number): string {
  return RASHIS[signIndex]?.name ?? 'unknown';
}

function parseScopeDate(date: string | undefined): Date | null {
  if (!date) return null;
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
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
    const sign = sanitizePromptText(context.rashi ?? '', 32);
    const signInfo = RASHIS.find((r) => r.name === sign || r.english.toLowerCase() === sign.toLowerCase());
    lines.push('Rāśi under discussion: ' + (signInfo ? signInfo.name + ' (' + signInfo.lord + ' lord)' : sign || 'not specified') + '.');
    const month = sanitizePromptText(context.month ?? '', 32);
    if (month) lines.push('Month: ' + month + '.');
  } else if (scope === 'sky') {
    const requested = parseScopeDate(context.date ? sanitizePromptText(context.date, 40) : undefined);
    const instant = requested ?? new Date();
    if (requested) lines.push('Transit date: ' + requested.toISOString().split('T')[0] + '.');
    for (const transit of computeTransits(instant)) {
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

type StandaloneScope = 'face' | 'palm' | 'prediction';

function isStandaloneScope(scope: InterpretationScope): scope is StandaloneScope {
  return scope === 'face' || scope === 'palm' || scope === 'prediction';
}

function factText(value: string): string {
  return sanitizePromptText(value, 300);
}

function standaloneFacts(scope: StandaloneScope, context: InterpretContext): string {
  const lines: string[] = [];
  if (scope === 'face') {
    const face = context.face;
    if (!face) return '';
    const dominantSign = factText(face.dominantSign);
    if (dominantSign) lines.push('Dominant sign: ' + dominantSign + '.');
    const zone = factText(face.zone);
    if (zone) lines.push('Zone: ' + zone + '.');
    for (const trait of face.traits) {
      const text = factText(trait);
      if (text) lines.push('Trait: ' + text + '.');
    }
    for (const feature of face.features) {
      const label = factText(feature.label);
      const reading = factText(feature.reading);
      const parts: string[] = [];
      if (label) parts.push('Feature: ' + label);
      parts.push('value: ' + feature.value);
      if (reading) parts.push('reading: ' + reading);
      lines.push(parts.join('; ') + '.');
    }
  } else if (scope === 'palm') {
    const palm = context.palm;
    if (!palm) return '';
    const handType = factText(palm.handType);
    if (handType) lines.push('Hand type: ' + handType + '.');
    const handTypeLabel = factText(palm.handTypeLabel);
    if (handTypeLabel) lines.push('Hand type label: ' + handTypeLabel + '.');
    for (const trait of palm.traits) {
      const text = factText(trait);
      if (text) lines.push('Trait: ' + text + '.');
    }
    for (const line of palm.lines) {
      const key = factText(line.key);
      if (!key) continue;
      lines.push('Palm line: ' + key + '; found: ' + line.found + '; length: ' + line.length + '; clarity: ' + line.clarity + '.');
    }
    for (const mount of palm.mounts) {
      const key = factText(mount.key);
      if (!key) continue;
      lines.push('Palm mount: ' + key + '; prominence: ' + mount.prominence + '.');
    }
  } else {
    const prediction = context.prediction;
    if (!prediction) return '';
    for (const window of prediction.windows) {
      const label = factText(window.label);
      if (!label) continue;
      lines.push(
        'Prediction window: ' + label +
        '; start: ' + factText(window.start) +
        '; end: ' + factText(window.end) +
        '; headline: ' + factText(window.headline) +
        '; focus: ' + factText(window.focus.join(', ')) +
        '; note: ' + factText(window.note) + '.',
      );
    }
  }
  return lines.join('\n');
}

function standalonePrompt(scope: StandaloneScope, facts: string, tier: 'basic' | 'detailed' | 'comprehensive' | undefined): string {
  return [
    'Reflect ONLY on the supplied facts below.',
    'No images were sent, and you cannot see or judge any photo.',
    'This is an interpretive/reflective system, not a scientific assessment.',
    'Never claim certainty.',
    'Never give medical, legal or financial advice.',
    'Never predict death, illness or disaster.',
    tierInstruction(tier),
    '',
    '--- FACTS ---',
    facts,
    '--- END FACTS ---',
    '',
    SCOPE_INSTRUCTIONS[scope],
  ].join('\n');
}

function composeReadingText(reading: Reading): string {
  const lines: string[] = [];
  const condition = reading.condition.trim();
  const readingText = reading.reading.trim();
  if (condition) lines.push(condition);
  if (reading.primary.length) lines.push(reading.primary.join(', '));
  if (readingText) lines.push(readingText);
  if (lines.length) return lines.join('\n\n');

  for (const remedy of reading.remedies) {
    const line = [remedy.title, remedy.detail, remedy.mantraRoman || remedy.mantraDevanagari, remedy.deity, remedy.day]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' - ');
    if (line) lines.push(line);
  }
  const affirmation = reading.affirmation.trim();
  if (affirmation) lines.push(affirmation);
  const brief = reading.wallpaperBrief;
  const briefLine = [brief.mood, brief.palette, brief.motifs, brief.inscription]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' | ');
  if (briefLine) lines.push(briefLine);

  const text = lines.join('\n\n').trim();
  return text || JSON.stringify(reading);
}

export async function interpret(req: InterpretRequest): Promise<InterpretResult> {
  if (isStandaloneScope(req.scope)) {
    let facts = '';
    try {
      const context = req.context;
      if (!context) throw new Error('Missing interpretation context');
      facts = standaloneFacts(req.scope, context);
      if (!facts) throw new Error('Missing interpretation context');
      const prompt = standalonePrompt(req.scope, facts, req.tier);
      const reading = await withTimeout(
        geminiReading(prompt, req.keys?.gemini, undefined, INTERPRET_TIMEOUT_MS),
        INTERPRET_TIMEOUT_MS,
        'interpretation',
      );
      return { text: composeReadingText(reading), degraded: false };
    } catch {
      return {
        text: facts + '\n\nThe AI narrative is unavailable right now, so the deterministic facts are shown instead.',
        degraded: true,
      };
    }
  }

  let facts = '';
  try {
    const chart = computeChart(req.birth!);
    const assessment = assessChart(chart);
    const sheet = chartFactSheet(chart, assessment, req.focusAreas);
    facts = sheet.text;
    const scopeText = scopeFacts(req.scope, chart, req.context ?? {});
    const scopeBlock =
      '--- SCOPE FOCUS ---\n' +
      (scopeText ? scopeText : 'No scope-specific facts were supplied for this scope.') +
      '\n--- END SCOPE FOCUS ---';
    const prompt =
      buildReadingPrompt(sheet.text, req.focusAreas) +
      '\n\n' + scopeBlock +
      '\n\n' + SCOPE_INSTRUCTIONS[req.scope] +
      ' Reason only from the chart facts above; never compute or correct any astronomical value.' + '\\n\\n' + tierInstruction(req.tier);
    const reading = await withTimeout(geminiReading(prompt, req.keys?.gemini, undefined, INTERPRET_TIMEOUT_MS), INTERPRET_TIMEOUT_MS, 'interpretation');
    return { text: composeReadingText(reading), degraded: false };
  } catch {
    const fallback = facts || 'The chart facts for this request could not be assembled. Please try again.';
    return {
      text: fallback + '\n\nThe AI narrative is unavailable right now, so the deterministic chart facts are shown instead.',
      degraded: true,
    };
  }
}
