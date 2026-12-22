interface DurableObjectState {
  storage: {
    get<T = unknown>(key: string): Promise<T | undefined>;
    put<T = unknown>(key: string, value: T): Promise<void>;
  };
}

interface RateLimitRequest {
  scope: string;
  key: string;
  windowMs: number;
  limit: number;
}

interface RateLimitResponse {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface GetRequest {
  scope: string;
  key: string;
}

interface GetResponse {
  count: number;
  resetAt: number;
}

export class RateLimiterDO {
  state: DurableObjectState;

  constructor(state: DurableObjectState) {
    this.state = state;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/increment") return this.increment(await request.json());
    if (url.pathname === "/get") return this.get(await request.json());
    return new Response("Not found", { status: 404 });
  }

  async increment(params: RateLimitRequest): Promise<Response> {
    const { scope, key, windowMs, limit } = params;
    const storageKey = `rate:${scope}:${key}`;
    const now = Date.now();
    const resetAt = now + windowMs;

    let stored = await this.state.storage.get<{ count: number; resetAt: number }>(storageKey);
    if (!stored || now >= stored.resetAt) {
      stored = { count: 0, resetAt };
    }
    stored.count += 1;
    await this.state.storage.put(storageKey, stored);

    const allowed = stored.count <= limit;
    const remaining = Math.max(0, limit - stored.count);

    return Response.json({ allowed, remaining, resetAt } as RateLimitResponse);
  }

  async get(params: GetRequest): Promise<Response> {
    const storageKey = `rate:${params.scope}:${params.key}`;
    const stored = await this.state.storage.get<{ count: number; resetAt: number }>(storageKey);
    if (!stored) {
      return Response.json({ count: 0, resetAt: 0 } as GetResponse);
    }
    return Response.json(stored as GetResponse);
  }
}

