import { createFileRoute } from '@tanstack/react-router';
import { checkGenerationRateLimit } from '~/server/rate-limit.server';
import { currentQuotaIdentity } from '~/server/session-helpers';
import { enforceQuota, recordGeneration } from '~/server/quota.server';
import { LIFE_AREAS } from '~/content/problems';
import { interpret, type InterpretContext, type InterpretationScope } from '~/server/interpret';
import type { BirthInput, DashaSystem } from '~/lib/astro';

const SCOPES: InterpretationScope[] = ['reading', 'dasha', 'rashifal', 'sky', 'atlas', 'match'];
const DASHA_SYSTEMS: DashaSystem[] = ['vimshottari', 'sputa', 'yogini', 'kalachakra', 'char', 'ashtottari'];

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

function parseContext(value: unknown): InterpretContext | undefined {
  if (!isRecord(value)) return undefined;
  const context: InterpretContext = {};
  if (value.dashaSystem !== undefined) {
    if (typeof value.dashaSystem !== 'string' || !DASHA_SYSTEMS.includes(value.dashaSystem as DashaSystem)) return undefined;
    context.dashaSystem = value.dashaSystem as DashaSystem;
  }
  if (value.rashi !== undefined) {
    if (typeof value.rashi !== 'string') return undefined;
    context.rashi = value.rashi;
  }
  if (value.month !== undefined) {
    if (typeof value.month !== 'string') return undefined;
    context.month = value.month;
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

        const birth = parseBirth(body.birth);
        if (!birth) return invalid('INVALID_BIRTH', 'Missing required fields', 400);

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

        let context: InterpretContext | undefined;
        if (body.context !== undefined) {
          context = parseContext(body.context);
          if (!context) return invalid('INVALID_CONTEXT', 'Invalid context', 400);
        }

        const keys = isRecord(body.keys) && typeof body.keys.gemini === 'string' ? { gemini: body.keys.gemini } : undefined;

        const limited = checkGenerationRateLimit(request);
        if (limited) {
          return new Response(JSON.stringify({ error: limited }), {
            status: 429,
            headers: { 'content-type': 'application/json' },
          });
        }

        const deviceId = typeof body.deviceId === 'string' ? body.deviceId : undefined;
        const identity = await currentQuotaIdentity(request, deviceId);
        const quota = await enforceQuota(identity);
        if (!quota.allowed) {
          return new Response(
            JSON.stringify({ error: quota.reason ?? 'Daily limit reached', code: 'QUOTA_EXCEEDED' }),
            { status: 429, headers: { 'content-type': 'application/json' } },
          );
        }

        try {
          const result = await interpret({ scope: scope as InterpretationScope, birth, focusAreas, context, keys });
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