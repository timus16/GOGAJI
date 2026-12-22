import { createFileRoute } from '@tanstack/react-router';
import { checkGenerationRateLimit } from '~/server/rate-limit.server';
import { currentQuotaIdentity } from '~/server/session-helpers';
import { enforceQuota, recordGeneration } from '~/server/quota.server';
import { LIFE_AREAS } from '~/content/problems';
import { interpret, sanitizePromptText, type InterpretContext, type InterpretationScope } from '~/server/interpret';
import { GRAHAS, PLANET_ORDER, RASHIS } from '~/content/vedic-mapping';
import { FACE_FEATURE_SPECS, FACE_SIGN_PROFILES, type FaceSign } from '~/content/face-morphysm';
import { PALM_HAND_TYPE_PROFILES, PALM_LINE_MEANINGS, PALM_MOUNT_MEANINGS, type PalmHandType } from '~/content/palmistry';
import type { BirthInput, DashaSystem } from '~/lib/astro';

const SCOPES: InterpretationScope[] = ['reading', 'dasha', 'rashifal', 'sky', 'atlas', 'match', 'face', 'palm', 'prediction'];
const DASHA_SYSTEMS: DashaSystem[] = ['vimshottari', 'sputa', 'yogini', 'kalachakra', 'char', 'ashtottari'];
type NarrativeTier = 'basic' | 'detailed' | 'comprehensive';
const NARRATIVE_TIERS: NarrativeTier[] = ['basic', 'detailed', 'comprehensive'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const RASHI_IDS = new Set(RASHIS.map((rashi) => rashi.english.toLowerCase()));
const FACE_SIGN_IDS = new Set<string>(Object.keys(FACE_SIGN_PROFILES));
const PALM_HAND_TYPE_IDS = new Set<string>(Object.keys(PALM_HAND_TYPE_PROFILES));
const PALM_LINE_KEYS = new Set<string>(Object.keys(PALM_LINE_MEANINGS));
const PALM_MOUNT_KEYS = new Set<string>(Object.keys(PALM_MOUNT_MEANINGS));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function invalid(code: string, error: string, status: number): Response {
  return new Response(JSON.stringify({ error, code }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function parseBirth(value: unknown): BirthInput | undefined {
  if (!isRecord(value)) return undefined;
  if (!isNonEmptyString(value.date) || !isNonEmptyString(value.time) || !isNonEmptyString(value.place)) return undefined;
  const birth: BirthInput = {
    name: typeof value.name === 'string' ? value.name : '',
    date: value.date.trim(),
    time: value.time.trim(),
    place: value.place.trim(),
    timezone: isNonEmptyString(value.timezone) ? value.timezone.trim() : 'Asia/Kolkata',
  };
  if (typeof value.latitude === 'number' && Number.isFinite(value.latitude)) birth.latitude = value.latitude;
  if (typeof value.longitude === 'number' && Number.isFinite(value.longitude)) birth.longitude = value.longitude;
  return birth;
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? sanitizePromptText(value, maxLength) : '';
}

function normalizeSignId(value: unknown): string | undefined {
  const text = cleanText(value, 32).toLowerCase();
  if (!text || !RASHI_IDS.has(text)) return undefined;
  return text;
}

function normalizeRashi(value: unknown): string | undefined {
  const text = cleanText(value, 32);
  if (!text) return undefined;
  const lower = text.toLowerCase();
  const match = RASHIS.find((rashi) =>
    rashi.english.toLowerCase() === lower ||
    rashi.name.toLowerCase() === lower ||
    rashi.devanagari.toLowerCase() === lower,
  );
  return match ? match.english.toLowerCase() : undefined;
}

function normalizeMonth(value: unknown): string | undefined {
  const text = cleanText(value, 32);
  if (!text) return undefined;
  const lower = text.toLowerCase();
  let monthIndex = -1;
  let monthStart = -1;
  for (let index = 0; index < MONTH_NAMES.length; index += 1) {
    const found = lower.indexOf(MONTH_NAMES[index].toLowerCase());
    if (found !== -1) {
      monthIndex = index;
      monthStart = found;
      break;
    }
  }
  if (monthIndex === -1) return undefined;
  const before = text.slice(0, monthStart).trim();
  const after = text.slice(monthStart + MONTH_NAMES[monthIndex].length).trim();
  const tokens = [...(before ? before.split(/\s+/) : []), ...(after ? after.split(/\s+/) : [])];
  let day = '';
  let year = '';
  for (const token of tokens) {
    if (!/^\d{1,4}$/.test(token)) return undefined;
    if (token.length === 4) {
      if (year) return undefined;
      year = token;
    } else {
      if (day) return undefined;
      day = token;
    }
  }
  return [day, MONTH_NAMES[monthIndex], year].filter(Boolean).join(' ');
}

function normalizeDate(value: unknown): string | undefined {
  const text = cleanText(value, 40);
  if (!text) return undefined;
  if (Number.isNaN(Date.parse(text))) return undefined;
  return text;
}

function knownFaceZone(sign: FaceSign, value: unknown): string {
  const text = cleanText(value, 200);
  const profile = FACE_SIGN_PROFILES[sign];
  if (!profile || !text) return '';
  return text.toLowerCase() === profile.zone.toLowerCase() ? profile.zone : '';
}

function knownFaceTraits(sign: FaceSign, value: unknown): string[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 12) return undefined;
  const profile = FACE_SIGN_PROFILES[sign];
  if (!profile) return [];
  const traits: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = sanitizePromptText(item, 200);
    if (!text) continue;
    const known = profile.traits.find((trait) => trait.toLowerCase() === text.toLowerCase());
    if (known) traits.push(known);
  }
  return traits;
}

function knownFaceReading(value: unknown): string {
  const text = cleanText(value, 200);
  if (!text) return '';
  const lower = text.toLowerCase();
  for (const spec of FACE_FEATURE_SPECS) {
    if (spec.lowLabel.toLowerCase() === lower) return spec.lowLabel;
    if (spec.highLabel.toLowerCase() === lower) return spec.highLabel;
    const middle = (spec as unknown as { middleLabel?: unknown }).middleLabel;
    if (typeof middle === 'string' && middle.toLowerCase() === lower) return middle;
    const combined = `${spec.lowLabel} to ${spec.highLabel}`;
    if (combined.toLowerCase() === lower) return combined;
  }
  return '';
}

function parseFaceContext(value: unknown): NonNullable<InterpretContext['face']> | undefined {
  if (!isRecord(value)) return undefined;
  const dominantSign = normalizeSignId(value.dominantSign);
  if (!dominantSign || !FACE_SIGN_IDS.has(dominantSign)) return undefined;
  const sign = dominantSign as FaceSign;
  const traits = knownFaceTraits(sign, value.traits);
  if (!traits) return undefined;
  const features: NonNullable<InterpretContext['face']>['features'] = [];
  if (value.features !== undefined) {
    if (!Array.isArray(value.features) || value.features.length > 20) return undefined;
    for (const item of value.features) {
      if (!isRecord(item)) return undefined;
      if (typeof item.value !== 'number' || !Number.isFinite(item.value)) return undefined;
      const label = cleanText(item.label, 200);
      const spec = label ? FACE_FEATURE_SPECS.find((candidate) => candidate.label.toLowerCase() === label.toLowerCase()) : undefined;
      features.push({ label: spec ? spec.label : '', value: item.value, reading: knownFaceReading(item.reading) });
    }
  }
  return { dominantSign: sign, zone: knownFaceZone(sign, value.zone), traits, features };
}

function knownPalmTraits(handType: PalmHandType, value: unknown): string[] | undefined {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 12) return undefined;
  const profile = PALM_HAND_TYPE_PROFILES[handType];
  if (!profile) return [];
  const traits: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = sanitizePromptText(item, 200);
    if (!text) continue;
    const known = profile.traits.find((trait) => trait.toLowerCase() === text.toLowerCase());
    if (known) traits.push(known);
  }
  return traits;
}

function parsePalmContext(value: unknown): NonNullable<InterpretContext['palm']> | undefined {
  if (!isRecord(value)) return undefined;
  const handType = cleanText(value.handType, 32).toLowerCase();
  if (!PALM_HAND_TYPE_IDS.has(handType)) return undefined;
  const type = handType as PalmHandType;
  const profile = PALM_HAND_TYPE_PROFILES[type];
  if (!profile) return undefined;
  const handTypeLabel = cleanText(value.handTypeLabel, 80);
  if (!handTypeLabel || handTypeLabel.toLowerCase() !== profile.label.toLowerCase()) return undefined;
  const traits = knownPalmTraits(type, value.traits);
  if (!traits) return undefined;
  const lines: NonNullable<InterpretContext['palm']>['lines'] = [];
  if (value.lines !== undefined) {
    if (!Array.isArray(value.lines) || value.lines.length > 8) return undefined;
    for (const item of value.lines) {
      if (!isRecord(item)) return undefined;
      const key = cleanText(item.key, 80).toLowerCase();
      if (!PALM_LINE_KEYS.has(key)) continue;
      if (typeof item.found !== 'boolean') return undefined;
      if (typeof item.length !== 'number' || !Number.isFinite(item.length)) return undefined;
      if (typeof item.clarity !== 'number' || !Number.isFinite(item.clarity)) return undefined;
      lines.push({ key, found: item.found, length: item.length, clarity: item.clarity });
    }
  }
  const mounts: NonNullable<InterpretContext['palm']>['mounts'] = [];
  if (value.mounts !== undefined) {
    if (!Array.isArray(value.mounts) || value.mounts.length > 12) return undefined;
    for (const item of value.mounts) {
      if (!isRecord(item)) return undefined;
      const key = cleanText(item.key, 80).toLowerCase();
      if (!PALM_MOUNT_KEYS.has(key)) continue;
      if (typeof item.prominence !== 'number' || !Number.isFinite(item.prominence)) return undefined;
      mounts.push({ key, prominence: item.prominence });
    }
  }
  return { handType: type, handTypeLabel: profile.label, traits, lines, mounts };
}

function isPredictionLabel(label: string): boolean {
  const lower = label.toLowerCase();
  for (const key of PLANET_ORDER) {
    const graha = GRAHAS[key];
    for (const name of [graha.english, graha.name]) {
      const prefix = name.toLowerCase();
      if (!lower.startsWith(prefix + ' ')) continue;
      const rest = lower.slice(prefix.length).trim();
      if (rest.startsWith('mahadasha') || rest.startsWith('antardasha')) return true;
    }
  }
  return false;
}

function parsePredictionContext(value: unknown): NonNullable<InterpretContext['prediction']> | undefined {
  if (!isRecord(value)) return undefined;
  if (!Array.isArray(value.windows) || value.windows.length > 12) return undefined;
  const windows: NonNullable<InterpretContext['prediction']>['windows'] = [];
  for (const item of value.windows) {
    if (!isRecord(item)) return undefined;
    const label = cleanText(item.label, 300);
    if (!isPredictionLabel(label)) continue;
    if (typeof item.headline !== 'string' || typeof item.note !== 'string') return undefined;
    if (typeof item.start !== 'string' || typeof item.end !== 'string') return undefined;
    const start = cleanText(item.start, 300);
    const end = cleanText(item.end, 300);
    if (!start || !end || Number.isNaN(Date.parse(start)) || Number.isNaN(Date.parse(end))) return undefined;
    const focus: string[] = [];
    if (item.focus !== undefined) {
      if (!Array.isArray(item.focus) || item.focus.length > 8) return undefined;
      for (const entry of item.focus) {
        if (typeof entry !== 'string') continue;
        const text = sanitizePromptText(entry, 120);
        if (text) focus.push(text);
      }
    }
    windows.push({
      label,
      start,
      end,
      headline: cleanText(item.headline, 300),
      focus,
      note: cleanText(item.note, 300),
    });
  }
  return { windows };
}

function parseContext(value: unknown): InterpretContext | undefined {
  if (!isRecord(value)) return undefined;
  const context: InterpretContext = {};
  if (value.dashaSystem !== undefined) {
    if (typeof value.dashaSystem !== 'string' || !DASHA_SYSTEMS.includes(value.dashaSystem as DashaSystem)) return undefined;
    context.dashaSystem = value.dashaSystem as DashaSystem;
  }
  if (value.rashi !== undefined) {
    const rashi = normalizeRashi(value.rashi);
    if (!rashi) return undefined;
    context.rashi = rashi;
  }
  if (value.month !== undefined) {
    const month = normalizeMonth(value.month);
    if (!month) return undefined;
    context.month = month;
  }
  if (value.date !== undefined) {
    const date = normalizeDate(value.date);
    if (!date) return undefined;
    context.date = date;
  }
  if (value.selectedNakshatra !== undefined) {
    if (typeof value.selectedNakshatra !== 'number' || !Number.isInteger(value.selectedNakshatra)) return undefined;
    context.selectedNakshatra = value.selectedNakshatra;
  }
  if (value.secondChart !== undefined) {
    const second = parseBirth(value.secondChart);
    if (!second) return undefined;
    context.secondChart = second;
  }
  if (value.face !== undefined) {
    const face = parseFaceContext(value.face);
    if (!face) return undefined;
    context.face = face;
  }
  if (value.palm !== undefined) {
    const palm = parsePalmContext(value.palm);
    if (!palm) return undefined;
    context.palm = palm;
  }
  if (value.prediction !== undefined) {
    const prediction = parsePredictionContext(value.prediction);
    if (!prediction) return undefined;
    context.prediction = prediction;
  }
  return context;
}

export const Route = createFileRoute('/api/interpret')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return invalid('INVALID_BODY', 'Invalid request body', 400);
        }
        if (!isRecord(body)) return invalid('INVALID_BODY', 'Invalid request body', 400);

        const scope = body.scope;
        if (typeof scope !== 'string' || !SCOPES.includes(scope as InterpretationScope)) {
          return invalid('INVALID_SCOPE', 'Invalid scope', 400);
        }

        const scopeValue = scope as InterpretationScope;
        const birthRequired = scopeValue !== 'face' && scopeValue !== 'palm' && scopeValue !== 'prediction';
        const birth = body.birth === undefined ? undefined : parseBirth(body.birth);
        if ((birthRequired || body.birth !== undefined) && !birth) {
          return invalid('INVALID_BIRTH', 'Missing required fields', 400);
        }

        let focusAreas: string[] | undefined;
        if (body.focusAreas !== undefined) {
          if (!Array.isArray(body.focusAreas)) return invalid('INVALID_FOCUS_AREAS', 'Invalid focus areas', 400);
          const areas: string[] = [];
          for (const area of body.focusAreas) {
            if (typeof area !== 'string' || !LIFE_AREAS.some((allowed) => allowed === area)) {
              return invalid('INVALID_FOCUS_AREAS', 'Invalid focus areas', 400);
            }
            areas.push(area);
          }
          focusAreas = areas;
        }

        let tier: NarrativeTier | undefined;
        if (body.tier !== undefined) {
          if (typeof body.tier !== 'string' || !NARRATIVE_TIERS.includes(body.tier as NarrativeTier)) {
            return invalid('INVALID_TIER', 'Invalid tier', 400);
          }
          tier = body.tier as NarrativeTier;
        }

        let context: InterpretContext | undefined;
        if (body.context !== undefined) {
          context = parseContext(body.context);
          if (!context) return invalid('INVALID_CONTEXT', 'Invalid context', 400);
        }
        if (!birthRequired) {
          let hasMatchingContext =
            (scopeValue === 'face' && context?.face !== undefined) ||
            (scopeValue === 'palm' && context?.palm !== undefined) ||
            (scopeValue === 'prediction' && context?.prediction !== undefined);
          if (!hasMatchingContext && isRecord(body.context)) {
            const flat = body.context;
            if (scopeValue === 'face') {
              const face = parseFaceContext(flat);
              if (face) {
                context = { ...(context ?? {}), face };
                hasMatchingContext = true;
              }
            } else if (scopeValue === 'palm') {
              const palm = parsePalmContext(flat);
              if (palm) {
                context = { ...(context ?? {}), palm };
                hasMatchingContext = true;
              }
            } else {
              const prediction = parsePredictionContext(flat);
              if (prediction) {
                context = { ...(context ?? {}), prediction };
                hasMatchingContext = true;
              }
            }
          }
          if (!hasMatchingContext) return invalid('INVALID_CONTEXT', 'Invalid context', 400);
        }

        const keys = isRecord(body.keys) && typeof body.keys.gemini === 'string' ? { gemini: body.keys.gemini } : undefined;

        const limited = await checkGenerationRateLimit(request);
        if (limited) {
          return new Response(JSON.stringify({ error: limited }), {
            status: 429,
            headers: { 'content-type': 'application/json' },
          });
        }

        const deviceId = typeof body.deviceId === 'string' ? body.deviceId : undefined;
        const identity = await currentQuotaIdentity(request, deviceId);
        const quota = await enforceQuota(identity, "reading");
        if (!quota.allowed) {
          return new Response(
            JSON.stringify({ error: quota.reason ?? 'Daily limit reached', code: 'QUOTA_EXCEEDED' }),
            { status: 429, headers: { 'content-type': 'application/json' } },
          );
        }

        try {
          const result = await interpret({ scope: scope as InterpretationScope, birth, focusAreas, context, keys, tier });
          if (!result.degraded) {
            try {
              await recordGeneration({ ...identity, focusAreas });
            } catch {
            }
          }
          return new Response(JSON.stringify({ text: result.text, degraded: result.degraded, model: result.model }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        } catch {
          return new Response(JSON.stringify({ text: 'Interpretation unavailable.', degraded: true }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        }
      },
    },
  },
});

