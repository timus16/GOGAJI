import { hmacHexWith, ipHashSecret } from "./auth";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_DEFAULT = 5;

function rateLimitPerMinute(): number {
  const raw = process.env.AI_RATE_LIMIT_PER_MIN;
  const n = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(n) && n > 0 ? n : RATE_LIMIT_DEFAULT;
}

function getClientIp(request?: Request): string | undefined {
  return request?.headers.get("cf-connecting-ip")?.trim() || undefined;
}

interface RateWindow {
  count: number;
  resetAt: number;
}

const rateWindows = new Map<string, RateWindow>();

export function rateLimitKey(request?: Request): string {
  return getClientIp(request) ?? "*global*";
}

interface RateLimitOptions {
  limit: number;
  windowMs: number;
  scope: string;
  allowMissingIp?: boolean;
  message?: string;
  keySuffix?: string;
  key?: string;
}

interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(input: string, init?: RequestInit): Promise<Response> };
}

interface EnvWithRateLimiter {
  RATE_LIMITER_DO?: DurableObjectNamespaceLike;
}

async function checkRateLimitDO(
  env: EnvWithRateLimiter | undefined,
  scope: string,
  key: string,
  windowMs: number,
  limit: number,
): Promise<{ allowed: boolean; remaining: number; resetAt: number } | null> {
  if (!env?.RATE_LIMITER_DO) return null;
  try {
    const id = env.RATE_LIMITER_DO.idFromName(`${scope}:${key}`);
    const stub = env.RATE_LIMITER_DO.get(id);
    const response = await stub.fetch("https://do/increment", {
      method: "POST",
      body: JSON.stringify({ scope, key, windowMs, limit }),
    });
    if (!response.ok) return null;
    return response.json() as Promise<{ allowed: boolean; remaining: number; resetAt: number }>;
  } catch {
    return null;
  }
}

async function checkRateLimitAsync(
  request: Request | undefined,
  options: RateLimitOptions | undefined,
  env: EnvWithRateLimiter | undefined,
): Promise<string | undefined> {
  const limit = options?.limit ?? rateLimitPerMinute();
  const windowMs = options?.windowMs ?? RATE_LIMIT_WINDOW_MS;
  const clientIp = getClientIp(request);
  const customKey = options?.key;

  const key = customKey
    ?? (options
      ? options.scope + ":" + (clientIp ?? "*global*") + (options.keySuffix ? ":" + options.keySuffix : "")
      : "*global*");

  const doResult = await checkRateLimitDO(env, options?.scope ?? "default", key, windowMs, limit);
  if (doResult) {
    if (!doResult.allowed) {
      if (options?.message) return options.message;
      const retry = Math.max(1, Math.ceil((doResult.resetAt - Date.now()) / 1000));
      return "Rate limit reached for AI generation (" + limit + " requests per minute). Try again in about " + retry + "s.";
    }
    return undefined;
  }

  let win = rateWindows.get(key);
  if (!win || Date.now() >= win.resetAt) {
    win = { count: 0, resetAt: Date.now() + windowMs };
    rateWindows.set(key, win);
  }
  win.count += 1;
  if (win.count > limit) {
    if (options?.message) return options?.message;
    const retry = Math.max(1, Math.ceil((win.resetAt - Date.now()) / 1000));
    return "Rate limit reached for AI generation (" + limit + " requests per minute). Try again in about " + retry + "s.";
  }
  if (rateWindows.size > 5000) {
    for (const [k, w] of rateWindows) if (Date.now() >= w.resetAt) rateWindows.delete(k);
  }
  return undefined;
}

export async function checkRateLimit(
  request?: Request,
  options?: RateLimitOptions,
  env?: EnvWithRateLimiter,
): Promise<string | undefined> {
  const limit = options?.limit ?? rateLimitPerMinute();
  const windowMs = options?.windowMs ?? RATE_LIMIT_WINDOW_MS;
  const clientIp = getClientIp(request);
  const customKey = options?.key;

  const now = Date.now();
  const key = customKey
    ?? (options
      ? options.scope + ':' + (clientIp ?? '*global*') + (options.keySuffix ? ':' + options.keySuffix : '')
      : rateLimitKey(request));

  const doResult = await checkRateLimitDO(env, options?.scope ?? 'default', key, windowMs, limit);
  if (doResult) {
    if (!doResult.allowed) {
      if (options?.message) return options.message;
      const retry = Math.max(1, Math.ceil((doResult.resetAt - now) / 1000));
      return 'Rate limit reached for AI generation (' + limit + ' requests per minute). Try again in about ' + retry + 's.';
    }
    return undefined;
  }

  let win = rateWindows.get(key);
  if (!win || now >= win.resetAt) {
    win = { count: 0, resetAt: now + windowMs };
    rateWindows.set(key, win);
  }
  win.count += 1;
  if (win.count > limit) {
    if (options?.message) return options.message;
    const retry = Math.max(1, Math.ceil((win.resetAt - now) / 1000));
    return 'Rate limit reached for AI generation (' + limit + ' requests per minute). Try again in about ' + retry + 's.';
  }
  if (rateWindows.size > 5000) {
    for (const [k, w] of rateWindows) if (now >= w.resetAt) rateWindows.delete(k);
  }
  return undefined;
}

export const GENERATION_RATE_LIMIT_MAX_REQUESTS = 30;
export const GENERATION_RATE_LIMIT_WINDOW_MS = 10 * 60_000;
export const GENERATION_RATE_LIMIT_MESSAGE =
  "Too many generation requests. Please try again in a few minutes.";

export async function checkGenerationRateLimit(request: Request, env?: EnvWithRateLimiter): Promise<string | undefined> {
  return checkRateLimitAsync(request, {
    limit: GENERATION_RATE_LIMIT_MAX_REQUESTS,
    windowMs: GENERATION_RATE_LIMIT_WINDOW_MS,
    scope: "generation",
    message: GENERATION_RATE_LIMIT_MESSAGE,
  }, env);
}

export const AUTH_RATE_LIMIT_MAX_REQUESTS = 10;
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60_000;
export const AUTH_RATE_LIMIT_MESSAGE =
  "Too many attempts. Please try again in about 15 minutes.";

export async function checkAuthRateLimit(
  request: Request,
  scope: string,
  identity?: string,
  env?: EnvWithRateLimiter,
): Promise<string | undefined> {
  const ipLimited = await checkRateLimitAsync(request, {
    limit: AUTH_RATE_LIMIT_MAX_REQUESTS,
    windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    scope: "auth:" + scope,
    message: AUTH_RATE_LIMIT_MESSAGE,
  }, env);
  if (ipLimited) return ipLimited;
  const normalized = identity?.trim().toLowerCase();
  if (!normalized) return undefined;
  const suffix = (await hmacHexWith(ipHashSecret(), normalized)).slice(0, 16);
  return checkRateLimitAsync(request, {
    limit: AUTH_RATE_LIMIT_MAX_REQUESTS,
    windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
    scope: "auth:" + scope,
    message: AUTH_RATE_LIMIT_MESSAGE,
    key: "auth:" + scope + ":account:" + suffix,
  }, env);
}

export { checkRateLimitAsync };