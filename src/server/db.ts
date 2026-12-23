/**
 * The accounts + quota repository.
 *
 * ONE API, THREE drivers, chosen at RUNTIME on every call:
 *   - `d1`    : Cloudflare D1 (SQLite) when DB binding is available. This is
 *               the primary driver on Cloudflare Workers.
 *   - `neon`  : the sanctioned Postgres layer (`~/db` -> Neon serverless) when
 *               DATABASE_URL is set. This is production for non-Workers.
 *   - `memory`: a pure in-process store when neither D1 nor Neon is available,
 *               so the site runs with zero setup in local dev and preview.
 *
 * There is no `bun:sqlite` and no `node:fs` here on purpose: the Cloudflare
 * Workers bundle is built with `target: "browser"`, and a filesystem database
 * cannot survive there anyway.
 *
 * Every public function returns a TYPED result (`DbResult<T>`): a database
 * outage is surfaced, never thrown, so a request can never crash because the
 * database blinked.
 */

import { sql } from "~/db";
import { isKnownSku } from "./price-table.server";

export type Plan = "free" | "premium";

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  plan: Plan;
  credits: number;
  created_at: string;
}

export type DbErrorCode = "conflict" | "unavailable" | "invalid" | "quota_exceeded" | "not_found";

export type DbResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string; code: DbErrorCode };

export type DbDriver = "d1" | "neon" | "memory";

/** The value stored in `generations.ip_hash` when no client IP is available. */
export const UNKNOWN_IP_HASH = "unknown";

const ok = <T>(value: T): DbResult<T> => ({ ok: true, value });
const fail = <T>(error: string, code: DbErrorCode = "unavailable"): DbResult<T> => ({
  ok: false,
  error,
  code,
});

function describeError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function normalizePlan(value: unknown): Plan {
  return String(value ?? "").trim().toLowerCase() === "premium" ? "premium" : "free";
}

/** `ip_hash` is NOT NULL, so it always gets a non-empty value. */
export function normalizeIpHash(value?: string | null): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : UNKNOWN_IP_HASH;
}

/** Which driver is in play right now? Re-read per call, never cached. */
export function activeDriver(): DbDriver {
  // Check for D1 binding first (Cloudflare Workers)
  if (typeof globalThis !== "undefined" && (globalThis as any).__D1_DB__) return "d1";
  // Then check for Neon (valid Postgres DATABASE_URL with host and database)
  const dbUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (!dbUrl) return "memory";
  try {
    const parsed = new URL(dbUrl);
    if (
      (parsed.protocol === "postgres:" || parsed.protocol === "postgresql:") &&
      parsed.hostname &&
      parsed.pathname.length > 1
    ) {
      return "neon";
    }
  } catch {
    return "memory";
  }
  return "memory";
}

/*
 * ----------------------------------------------------------------- D1 driver
 */

interface D1Runner {
  query: (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
  exec: (text: string) => Promise<void>;
}

let cachedD1Runner: D1Runner | null = null;

function getD1Binding(): any {
  return typeof globalThis !== "undefined" ? (globalThis as any).__D1_DB__ : null;
}

export async function d1Runner(): Promise<D1Runner> {
  if (cachedD1Runner) return cachedD1Runner;
  const db = getD1Binding();
  if (!db) throw new Error("D1 binding not available");
  
  const runner: D1Runner = {
    async query(text: string, params: unknown[] = []) {
      const stmt = db.prepare(text);
      const bound = params.length ? stmt.bind(...params) : stmt;
      const result = await bound.all();
      if (!result.success) throw new Error(result.error || "D1 query failed");
      return (result.results || []) as Record<string, unknown>[];
    },
      async exec(text: string) {
    const stmt = db.prepare(text);
    const result = await stmt.run();
    if (!result.success) throw new Error(result.error || "D1 exec failed");
  },
  };
  cachedD1Runner = runner;
  return runner;
}

const D1_SCHEMA_STATEMENTS: string[] = [
  "CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, email text UNIQUE NOT NULL, password_hash text NOT NULL, plan text NOT NULL DEFAULT 'free', credits integer NOT NULL DEFAULT 0, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE TABLE IF NOT EXISTS generations (id text PRIMARY KEY, user_id text, device_id text, ip_hash text NOT NULL, preset_id text, nakshatra text, focus_areas text, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_generations_user_id ON generations(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_generations_device_id ON generations(device_id);",
  "CREATE INDEX IF NOT EXISTS idx_generations_ip_hash ON generations(ip_hash);",
  "CREATE INDEX IF NOT EXISTS idx_generations_created_at ON generations(created_at);",
  "CREATE TABLE IF NOT EXISTS wallpapers (id text PRIMARY KEY, user_id text NOT NULL, device_id text, ip_hash text NOT NULL, preset_id text, nakshatra text, focus_areas text, chart_summary text, conditions text, reading text, wallpaper_prompt text, image_data text, sku text NOT NULL DEFAULT 'standard', status text NOT NULL DEFAULT 'pending_payment', razorpay_order_id text, razorpay_payment_id text, paid_at text, failed_at text, failure_reason text, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_wallpapers_user_id ON wallpapers(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_wallpapers_status ON wallpapers(status);",
  "CREATE INDEX IF NOT EXISTS idx_wallpapers_razorpay_order_id ON wallpapers(razorpay_order_id);",
  "CREATE TABLE IF NOT EXISTS payment_events (id text PRIMARY KEY, provider_ref text NOT NULL UNIQUE, razorpay_payment_id text, razorpay_order_id text, wallpaper_id text NOT NULL, user_id text NOT NULL, status text NOT NULL, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_payment_events_wallpaper_id ON payment_events(wallpaper_id);",
  "CREATE TABLE IF NOT EXISTS feedback (id text PRIMARY KEY, user_id text, type text NOT NULL, subject text NOT NULL, message text NOT NULL, rating integer, page_url text, user_agent text, status text NOT NULL DEFAULT 'open', created_at text NOT NULL DEFAULT (datetime('now')), updated_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_feedback_user_id ON feedback(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status);",
  "CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);",
  "CREATE TABLE IF NOT EXISTS reviews (id text PRIMARY KEY, user_id text NOT NULL, user_name text NOT NULL, rating integer NOT NULL, title text NOT NULL, body text NOT NULL, verified boolean NOT NULL DEFAULT false, status text NOT NULL DEFAULT 'pending', created_at text NOT NULL DEFAULT (datetime('now')), updated_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status);",
  "CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at);",
  "CREATE TABLE IF NOT EXISTS credit_ledger (id text PRIMARY KEY, user_id text NOT NULL, amount integer NOT NULL, type text NOT NULL, reference_id text, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_id ON credit_ledger(user_id);",
  "CREATE TABLE IF NOT EXISTS password_resets (id text PRIMARY KEY, email text NOT NULL, token text UNIQUE NOT NULL, expires_at text NOT NULL, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email);",
  "CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token);",
  "CREATE TABLE IF NOT EXISTS subscriptions (id text PRIMARY KEY, user_id text NOT NULL, plan_id text NOT NULL, razorpay_subscription_id text NOT NULL UNIQUE, razorpay_plan_id text NOT NULL, status text NOT NULL DEFAULT 'created', current_period_start text, current_period_end text, ai_wallpapers_used integer NOT NULL DEFAULT 0, ai_readings_used integer NOT NULL DEFAULT 0, created_at text NOT NULL DEFAULT (datetime('now')), updated_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);",
  "CREATE TABLE IF NOT EXISTS subscription_events (id text PRIMARY KEY, provider_ref text NOT NULL UNIQUE, razorpay_subscription_id text NOT NULL, event_type text NOT NULL, status text NOT NULL, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_subscription_events_sub_id ON subscription_events(razorpay_subscription_id);",
  "CREATE TABLE IF NOT EXISTS wallet_orders (id text PRIMARY KEY, user_id text NOT NULL, pack_id text NOT NULL, credits integer NOT NULL, amount_paise integer NOT NULL, currency text NOT NULL DEFAULT 'INR', order_ref text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'pending_payment', provider_ref text, paid_at text, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_wallet_orders_user_id ON wallet_orders(user_id);",
  "CREATE INDEX IF NOT EXISTS idx_wallet_orders_status ON wallet_orders(status);",
  "CREATE TABLE IF NOT EXISTS chat_threads (id text PRIMARY KEY, user_id text NOT NULL, title text NOT NULL, chart_input_json text NOT NULL, chart_summary text NOT NULL, memory_notes text NOT NULL DEFAULT '[]', language text NOT NULL DEFAULT 'en', created_at text NOT NULL DEFAULT (datetime('now')), updated_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_chat_threads_user_id ON chat_threads(user_id);",
  "CREATE TABLE IF NOT EXISTS chat_messages (id text PRIMARY KEY, thread_id text NOT NULL, user_id text NOT NULL, role text NOT NULL, content text NOT NULL, credits_charged integer NOT NULL DEFAULT 0, degraded integer NOT NULL DEFAULT 0, created_at text NOT NULL DEFAULT (datetime('now')));",
  "CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_id ON chat_messages(thread_id);",
  "CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON chat_messages(user_id);",
];

async function ensureD1WallpaperSkuColumn(runner: D1Runner): Promise<void> {
  let hasSku = false;
  try {
    const columns = await runner.query("PRAGMA table_info(wallpapers)");
    hasSku = columns.some((row) => String(row.name) === "sku");
  } catch {
    hasSku = false;
  }
  if (hasSku) return;
  try {
    await runner.exec("ALTER TABLE wallpapers ADD COLUMN sku text NOT NULL DEFAULT 'standard'");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (!/duplicate column name/i.test(message)) throw err;
  }
}

let d1SchemaPromise: Promise<void> | null = null;

/** Create the schema once per process. Idempotent, and retried after a failure. */
export function ensureD1Schema(): Promise<void> {
  if (!d1SchemaPromise) {
    d1SchemaPromise = (async () => {
      const runner = await d1Runner();
      for (const statement of D1_SCHEMA_STATEMENTS) {
        await runner.exec(statement);
      }
      await ensureD1WallpaperSkuColumn(runner);
    })().catch((err) => {
      d1SchemaPromise = null;
      throw err;
    });
  }
  return d1SchemaPromise;
}

/*
 * ----------------------------------------------------------------- Neon driver
 */

interface SqlRunner {
  query: (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
}

let cachedRunner: { url: string; runner: SqlRunner } | null = null;

export async function neonRunner(): Promise<SqlRunner> {
  const url = process.env.DATABASE_URL?.trim() ?? "";
  if (!url) throw new Error("DATABASE_URL is not set");
  if (cachedRunner && cachedRunner.url === url) return cachedRunner.runner;
  const runner = (await sql()) as unknown as SqlRunner;
  cachedRunner = { url, runner };
  return runner;
}

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
     id text PRIMARY KEY,
     email text UNIQUE NOT NULL,
     password_hash text NOT NULL,
     plan text NOT NULL DEFAULT 'free',
     credits integer NOT NULL DEFAULT 0,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free'`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS credits integer NOT NULL DEFAULT 0`,
  `CREATE TABLE IF NOT EXISTS generations (
     id text PRIMARY KEY,
     user_id text,
     device_id text,
     ip_hash text NOT NULL,
     preset_id text,
     nakshatra text,
     focus_areas text,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE generations ADD COLUMN IF NOT EXISTS focus_areas text`,
  `CREATE INDEX IF NOT EXISTS idx_generations_user_id ON generations(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_generations_device_id ON generations(device_id)`,
  `CREATE INDEX IF NOT EXISTS idx_generations_ip_hash ON generations(ip_hash)`,
  `CREATE INDEX IF NOT EXISTS idx_generations_created_at ON generations(created_at)`,
  `CREATE TABLE IF NOT EXISTS wallpapers (
     id text PRIMARY KEY,
     user_id text NOT NULL,
     device_id text,
     ip_hash text NOT NULL,
     preset_id text,
     nakshatra text,
     focus_areas text,
     chart_summary text,
     conditions text,
     reading text,
     wallpaper_prompt text,
     image_data text,
     sku text NOT NULL DEFAULT 'standard',
     status text NOT NULL DEFAULT 'pending_payment',
     razorpay_order_id text,
     razorpay_payment_id text,
     paid_at timestamptz,
     failed_at timestamptz,
     failure_reason text,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `ALTER TABLE wallpapers ADD COLUMN IF NOT EXISTS sku text NOT NULL DEFAULT 'standard'`,
  `CREATE INDEX IF NOT EXISTS idx_wallpapers_user_id ON wallpapers(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_wallpapers_status ON wallpapers(status)`,
  `CREATE INDEX IF NOT EXISTS idx_wallpapers_razorpay_order_id ON wallpapers(razorpay_order_id)`,
  `CREATE TABLE IF NOT EXISTS payment_events (
     id text PRIMARY KEY,
     provider_ref text NOT NULL UNIQUE,
     razorpay_payment_id text,
     razorpay_order_id text,
     wallpaper_id text NOT NULL,
     user_id text NOT NULL,
     status text NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now()
   )`,
  `CREATE INDEX IF NOT EXISTS idx_payment_events_wallpaper_id ON payment_events(wallpaper_id)`,
   `CREATE TABLE IF NOT EXISTS feedback (
      id text PRIMARY KEY,
      user_id text,
      type text NOT NULL,
      subject text NOT NULL,
      message text NOT NULL,
      rating integer,
      page_url text,
      user_agent text,
      status text NOT NULL DEFAULT 'open',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
   )`,
   `CREATE INDEX IF NOT EXISTS idx_feedback_user_id ON feedback(user_id)`,
   `CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status)`,
   `CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at)`,
   `CREATE TABLE IF NOT EXISTS reviews (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      user_name text NOT NULL,
      rating integer NOT NULL,
      title text NOT NULL,
      body text NOT NULL,
      verified boolean NOT NULL DEFAULT false,
      status text NOT NULL DEFAULT 'pending',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
   )`,
   `CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id)`,
   `CREATE INDEX IF NOT EXISTS idx_reviews_status ON reviews(status)`,
   `CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at)`,
   `CREATE TABLE IF NOT EXISTS credit_ledger (id text PRIMARY KEY, user_id text NOT NULL, amount integer NOT NULL, type text NOT NULL, reference_id text, created_at timestamptz NOT NULL DEFAULT now())`,
   `CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_id ON credit_ledger(user_id)`,
   `CREATE TABLE IF NOT EXISTS password_resets (id text PRIMARY KEY, email text NOT NULL, token text UNIQUE NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
   `CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email)`,
   `CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token)`,
   `CREATE TABLE IF NOT EXISTS subscriptions (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      plan_id text NOT NULL,
      razorpay_subscription_id text NOT NULL UNIQUE,
      razorpay_plan_id text NOT NULL,
      status text NOT NULL DEFAULT 'created',
      current_period_start timestamptz,
      current_period_end timestamptz,
      ai_wallpapers_used integer NOT NULL DEFAULT 0,
      ai_readings_used integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`,
   `CREATE INDEX IF NOT EXISTS idx_subscriptions_user_id ON subscriptions(user_id)`,
   `CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status)`,
   `CREATE TABLE IF NOT EXISTS subscription_events (
      id text PRIMARY KEY,
      provider_ref text NOT NULL UNIQUE,
      razorpay_subscription_id text NOT NULL,
      event_type text NOT NULL,
      status text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`,
   `CREATE INDEX IF NOT EXISTS idx_subscription_events_sub_id ON subscription_events(razorpay_subscription_id)`,
   `CREATE TABLE IF NOT EXISTS wallet_orders (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      pack_id text NOT NULL,
      credits integer NOT NULL,
      amount_paise integer NOT NULL,
      currency text NOT NULL DEFAULT 'INR',
      order_ref text NOT NULL UNIQUE,
      status text NOT NULL DEFAULT 'pending_payment',
      provider_ref text,
      paid_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    )`,
   `CREATE INDEX IF NOT EXISTS idx_wallet_orders_user_id ON wallet_orders(user_id)`,
   `CREATE INDEX IF NOT EXISTS idx_wallet_orders_status ON wallet_orders(status)`,
   `CREATE TABLE IF NOT EXISTS chat_threads (
      id text PRIMARY KEY,
      user_id text NOT NULL,
      title text NOT NULL,
      chart_input_json text NOT NULL,
      chart_summary text NOT NULL,
      memory_notes text NOT NULL DEFAULT '[]',
      language text NOT NULL DEFAULT 'en',
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`,
   `CREATE INDEX IF NOT EXISTS idx_chat_threads_user_id ON chat_threads(user_id)`,
   `CREATE TABLE IF NOT EXISTS chat_messages (
      id text PRIMARY KEY,
      thread_id text NOT NULL,
      user_id text NOT NULL,
      role text NOT NULL,
      content text NOT NULL,
      credits_charged integer NOT NULL DEFAULT 0,
      degraded boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    )`,
   `CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_id ON chat_messages(thread_id)`,
   `CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON chat_messages(user_id)`,
];

let schemaPromise: Promise<void> | null = null;

/** Create the schema once per process. Idempotent, and retried after a failure. */
export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const runner = await neonRunner();
      for (const statement of SCHEMA_STATEMENTS) {
        await runner.query(statement, []);
      }
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

/*
 * --------------------------------------------------------------- Memory driver
 */

interface MemoryUser {
  id: string;
  email: string;
  password_hash: string;
  plan: Plan;
  credits: number;
  created_at: string;
}

interface MemoryGeneration {
  id: string;
  user_id: string | null;
  device_id: string | null;
  ip_hash: string;
  preset_id: string | null;
  nakshatra: string | null;
  focus_areas: string | null;
  created_at: string;
}

interface MemoryWallpaper {
  id: string;
  user_id: string;
  device_id: string | null;
  ip_hash: string;
  preset_id: string | null;
  nakshatra: string | null;
  focus_areas: string | null;
  chart_summary: string | null;
  conditions: string | null;
  reading: string | null;
  wallpaper_prompt: string | null;
  image_data: string | null;
  sku: string | null;
  status: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  paid_at: string | null;
  failed_at: string | null;
  failure_reason: string | null;
  created_at: string;
}

interface MemoryPaymentEvent {
  id: string;
  provider_ref: string;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  wallpaper_id: string;
  user_id: string;
  status: string;
  created_at: string;
}


interface MemoryFeedback {
  id: string;
  user_id: string | null;
  type: string;
  subject: string;
  message: string;
  rating: number | null;
  page_url: string | null;
  user_agent: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

interface MemoryReview {
  id: string;
  user_id: string;
  user_name: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}
interface MemorySubscription {
  id: string;
  user_id: string;
  plan_id: string;
  razorpay_subscription_id: string;
  razorpay_plan_id: string;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
  ai_wallpapers_used: number;
  ai_readings_used: number;
  created_at: string;
  updated_at: string;
}

interface MemorySubscriptionEvent {
  id: string;
  provider_ref: string;
  razorpay_subscription_id: string;
  event_type: string;
  status: string;
  created_at: string;
}

interface MemoryCreditLedger {
  id: string;
  user_id: string;
  amount: number;
  type: string;
  reference_id: string | null;
  created_at: string;
}

interface MemoryWalletOrder {
  id: string;
  user_id: string;
  pack_id: string;
  credits: number;
  amount_paise: number;
  currency: string;
  order_ref: string;
  status: string;
  provider_ref: string | null;
  paid_at: string | null;
  created_at: string;
}

interface MemoryChatThread {
  id: string;
  user_id: string;
  title: string;
  chart_input_json: string;
  chart_summary: string;
  memory_notes: string;
  language: string;
  created_at: string;
  updated_at: string;
}

interface MemoryChatMessage {
  id: string;
  thread_id: string;
  user_id: string;
  role: string;
  content: string;
  credits_charged: number;
  degraded: boolean;
  created_at: string;
}

export const memoryStore = {
  users: new Map<string, MemoryUser>(),
  emails: new Map<string, string>(),
  generations: [] as MemoryGeneration[],
  wallpapers: [] as MemoryWallpaper[],
        paymentEvents: new Map<string, MemoryPaymentEvent>(),
  feedback: [] as MemoryFeedback[],
  reviews: [] as MemoryReview[],
  subscriptions: new Map<string, MemorySubscription>(),
  subscriptionEvents: new Map<string, MemorySubscriptionEvent>(),
  creditLedger: [] as MemoryCreditLedger[],
  walletOrders: new Map<string, MemoryWalletOrder>(),
  chatThreads: new Map<string, MemoryChatThread>(),
  chatMessages: [] as MemoryChatMessage[],
  memoryPasswordResets: new Map<string, { email: string; expiresAt: number }>(),
};

/** Drop every in-memory row. Used by tests; a no-op on the Neon/D1 driver. */
export function resetMemoryStore(): void {
  memoryStore.users.clear();
  memoryStore.emails.clear();
  memoryStore.generations.length = 0;
  memoryStore.wallpapers.length = 0;
  memoryStore.paymentEvents.clear();
  memoryStore.feedback.length = 0;
  memoryStore.reviews.length = 0;
  memoryStore.subscriptions.clear();
  memoryStore.subscriptionEvents.clear();
  memoryStore.creditLedger.length = 0;
  memoryStore.walletOrders.clear();
  memoryStore.chatThreads.clear();
  memoryStore.chatMessages.length = 0;
  memoryStore.memoryPasswordResets.clear();
}

export const memoryPasswordResets = memoryStore.memoryPasswordResets;

/*
 * ----------------------------------------------------------------- Public API
 */

export interface GenerationFilter {
  userId?: string;
  /** Count only rows that belong to NO account (anonymous usage). */
  userIdIsNull?: boolean;
  deviceId?: string;
  /** Count only rows that were recorded without a device id. */
  deviceIdIsNull?: boolean;
  ipHash?: string;
  sinceUtc?: Date | string;
  /** How the device and IP filters combine: "any" (OR, default) or "all" (AND). */
  scope?: "any" | "all";
}

export interface GenerationInput {
  id?: string;
  userId?: string;
  deviceId?: string;
  ipHash?: string;
  presetId?: string;
  nakshatra?: string;
  focusAreas?: string | string[];
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : value;
}

function toUserRow(row: Record<string, unknown>): UserRow {
  const created = row.created_at;
  return {
    id: String(row.id ?? ""),
    email: String(row.email ?? ""),
    password_hash: String(row.password_hash ?? ""),
    plan: normalizePlan(row.plan),
    credits: Number(row.credits ?? 0),
    created_at: created instanceof Date ? created.toISOString() : String(created ?? ""),
  };
}

export async function findUserByEmail(email: string): Promise<DbResult<UserRow | null>> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return ok(null);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT id, email, password_hash, plan, credits, created_at FROM users WHERE email = ? LIMIT 1",
        [normalized],
      );
      const row = rows[0];
      return ok(row ? toUserRow(row) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT id, email, password_hash, plan, credits, created_at FROM users WHERE email = $1 LIMIT 1",
        [normalized],
      );
      const row = rows[0];
      return ok(row ? toUserRow(row) : null);
    }
    const id = memoryStore.emails.get(normalized);
    if (!id) return ok(null);
    const user = memoryStore.users.get(id);
    if (!user) return ok(null);
    return ok({ ...user });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function findUserById(id: string): Promise<DbResult<UserRow | null>> {
  const userId = id.trim();
  if (!userId) return ok(null);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT id, email, password_hash, plan, credits, created_at FROM users WHERE id = ? LIMIT 1",
        [userId],
      );
      const row = rows[0];
      return ok(row ? toUserRow(row) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT id, email, password_hash, plan, credits, created_at FROM users WHERE id = $1 LIMIT 1",
        [userId],
      );
      const row = rows[0];
      return ok(row ? toUserRow(row) : null);
    }
    const user = memoryStore.users.get(userId);
    return ok(user ? { ...user } : null);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function insertUser(user: {
  id: string;
  email: string;
  password_hash: string;
}): Promise<DbResult<{ id: string }>> {
  const email = user.email.trim().toLowerCase();
  if (!email) return fail("email is required", "invalid");
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "INSERT INTO users (id, email, password_hash, plan, credits) VALUES (?, ?, ?, 'free', 5) ON CONFLICT (email) DO NOTHING RETURNING id",
        [user.id, email, user.password_hash],
      );
      if (!rows.length) return fail("email already registered", "conflict");
      return ok({ id: user.id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "INSERT INTO users (id, email, password_hash, plan, credits) VALUES ($1, $2, $3, 'free', 5) ON CONFLICT (email) DO NOTHING RETURNING id",
        [user.id, email, user.password_hash],
      );
      if (!rows.length) return fail("email already registered", "conflict");
      return ok({ id: user.id });
    }
    if (memoryStore.emails.has(email)) return fail("email already registered", "conflict");
    const record: MemoryUser = {
      id: user.id,
      email,
      password_hash: user.password_hash,
      plan: "free",
      credits: 5,
      created_at: new Date().toISOString(),
    };
    memoryStore.users.set(record.id, record);
    memoryStore.emails.set(email, record.id);
    return ok({ id: record.id });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function setUserPlan(userId: string, plan: Plan): Promise<DbResult<Plan>> {
  const id = userId.trim();
  if (!id) return fail("user id is required", "invalid");
  const next = normalizePlan(plan);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "UPDATE users SET plan = ? WHERE id = ? RETURNING plan",
        [next, id],
      );
      if (!rows.length) return fail("user not found", "invalid");
      return ok(normalizePlan(rows[0]?.plan));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "UPDATE users SET plan = $2 WHERE id = $1 RETURNING plan",
        [id, next],
      );
      if (!rows.length) return fail("user not found", "invalid");
      return ok(normalizePlan(rows[0]?.plan));
    }
    const user = memoryStore.users.get(id);
    if (!user) return fail("user not found", "invalid");
    user.plan = next;
    return ok(user.plan);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getCredits(userId: string): Promise<DbResult<number>> {
  const id = userId.trim();
  if (!id) return fail("user id is required", "invalid");
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT credits FROM users WHERE id = ? LIMIT 1",
        [id],
      );
      if (!rows.length) return fail("user not found", "invalid");
      return ok(Number(rows[0]?.credits ?? 0));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT credits FROM users WHERE id = $1 LIMIT 1",
        [id],
      );
      if (!rows.length) return fail("user not found", "invalid");
      return ok(Number(rows[0]?.credits ?? 0));
    }
    const user = memoryStore.users.get(id);
    if (!user) return fail("user not found", "invalid");
    return ok(user.credits);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function deductCredits(userId: string, amount: number): Promise<DbResult<number>> {
  const id = userId.trim();
  if (!id) return fail("user id is required", "invalid");
  if (!Number.isInteger(amount) || amount <= 0) return fail("amount must be a positive integer", "invalid");
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "UPDATE users SET credits = credits - ? WHERE id = ? AND credits >= ? RETURNING credits",
        [amount, id, amount],
      );
      if (!rows.length) return fail("insufficient credits", "invalid");
      return ok(Number(rows[0]?.credits ?? 0));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "UPDATE users SET credits = credits - $2 WHERE id = $1 AND credits >= $2 RETURNING credits",
        [id, amount],
      );
      if (!rows.length) return fail("insufficient credits", "invalid");
      return ok(Number(rows[0]?.credits ?? 0));
    }
    const user = memoryStore.users.get(id);
    if (!user) return fail("user not found", "invalid");
    if (user.credits < amount) return fail("insufficient credits", "invalid");
    user.credits -= amount;
    return ok(user.credits);
  } catch (err) {
    return fail(describeError(err));
  }
}

function matchesGeneration(row: MemoryGeneration, filters: GenerationFilter): boolean {
  if (filters.userId && row.user_id !== filters.userId) return false;
  if (filters.userIdIsNull && row.user_id !== null) return false;
  const deviceIp: boolean[] = [];
  if (filters.deviceId) deviceIp.push(row.device_id === filters.deviceId);
  if (filters.ipHash) deviceIp.push(row.ip_hash === filters.ipHash);
  if (deviceIp.length) {
    const matched =
      filters.scope === "all" ? deviceIp.every(Boolean) : deviceIp.some(Boolean);
    if (!matched) return false;
  }
  if (filters.deviceIdIsNull && row.device_id !== null) return false;
  if (filters.sinceUtc) {
    const since = new Date(toIso(filters.sinceUtc)).getTime();
    const created = new Date(row.created_at).getTime();
    if (Number.isFinite(since) && Number.isFinite(created) && created < since) return false;
  }
  return true;
}

export async function countGenerationsFor(
  filters: GenerationFilter,
): Promise<DbResult<number>> {
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const params: unknown[] = [];
      const clauses: string[] = [];
      if (filters.userId) {
        params.push(filters.userId);
        clauses.push(`user_id = ?`);
      }
      if (filters.userIdIsNull) clauses.push("user_id IS NULL");
      if (filters.deviceIdIsNull) clauses.push("device_id IS NULL");
      const deviceIp: string[] = [];
      if (filters.deviceId) {
        params.push(filters.deviceId);
        deviceIp.push(`device_id = ?`);
      }
      if (filters.ipHash) {
        params.push(filters.ipHash);
        deviceIp.push(`ip_hash = ?`);
      }
      if (deviceIp.length) {
        const joiner = filters.scope === "all" ? " AND " : " OR ";
        const group = deviceIp.length > 1 ? `(${deviceIp.join(joiner)})` : deviceIp[0];
        clauses.push(group);
      }
      if (filters.sinceUtc) {
        params.push(toIso(filters.sinceUtc));
        clauses.push(`created_at >= ?`);
      }
      const where = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
      const rows = await runner.query(
        `SELECT count(*) AS n FROM generations${where}`,
        params,
      );
      const n = Number(rows[0]?.n ?? 0);
      return ok(Number.isFinite(n) ? n : 0);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const params: unknown[] = [];
      const clauses: string[] = [];
      if (filters.userId) {
        params.push(filters.userId);
        clauses.push(`user_id = $${params.length}`);
      }
      if (filters.userIdIsNull) clauses.push("user_id IS NULL");
      if (filters.deviceIdIsNull) clauses.push("device_id IS NULL");
      const deviceIp: string[] = [];
      if (filters.deviceId) {
        params.push(filters.deviceId);
        deviceIp.push(`device_id = $${params.length}`);
      }
      if (filters.ipHash) {
        params.push(filters.ipHash);
        deviceIp.push(`ip_hash = $${params.length}`);
      }
      if (deviceIp.length) {
        const joiner = filters.scope === "all" ? " AND " : " OR ";
        const group = deviceIp.length > 1 ? `(${deviceIp.join(joiner)})` : deviceIp[0];
        clauses.push(group);
      }
      if (filters.sinceUtc) {
        params.push(toIso(filters.sinceUtc));
        clauses.push(`created_at >= $${params.length}`);
      }
      const where = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
      const rows = await runner.query(
        `SELECT count(*)::int AS n FROM generations${where}`,
        params,
      );
      const n = Number(rows[0]?.n ?? 0);
      return ok(Number.isFinite(n) ? n : 0);
    }
    let count = 0;
    for (const row of memoryStore.generations) {
      if (matchesGeneration(row, filters)) count += 1;
    }
    return ok(count);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function countGenerationsSince(
  filters: GenerationFilter & { sinceUtc: Date | string },
): Promise<DbResult<number>> {
  return countGenerationsFor(filters);
}

export async function insertGeneration(
  input: GenerationInput,
): Promise<DbResult<{ id: string }>> {
  const id = input.id ?? crypto.randomUUID();
  const userId = input.userId?.trim() || null;
  const deviceId = input.deviceId?.trim() || null;
  const ipHash = normalizeIpHash(input.ipHash);
  const presetId = input.presetId?.trim() || null;
  const nakshatra = input.nakshatra?.trim() || null;
  const focusAreas = Array.isArray(input.focusAreas)
    ? input.focusAreas.join(",").trim() || null
    : input.focusAreas?.trim() || null;
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO generations (id, user_id, device_id, ip_hash, preset_id, nakshatra, focus_areas) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, userId, deviceId, ipHash, presetId, nakshatra, focusAreas],
      );
      return ok({ id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO generations (id, user_id, device_id, ip_hash, preset_id, nakshatra, focus_areas) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [id, userId, deviceId, ipHash, presetId, nakshatra, focusAreas],
      );
      return ok({ id });
    }
    memoryStore.generations.push({
      id,
      user_id: userId,
      device_id: deviceId,
      ip_hash: ipHash,
      preset_id: presetId,
      nakshatra,
      focus_areas: focusAreas,
      created_at: new Date().toISOString(),
    });
    return ok({ id });
  } catch (err) {
    return fail(describeError(err));
  }
}

export interface WallpaperInput {
  id: string;
  userId: string;
  deviceId?: string | null;
  ipHash?: string | null;
  presetId?: string | null;
  nakshatra?: string | null;
  focusAreas?: string | null;
  chartSummary?: string | null;
  conditions?: string | null;
  reading?: string | null;
  wallpaperPrompt?: string | null;
  imageData?: string | null;
  sku?: string | null;
  status?: string;
}

export async function insertWallpaper(input: WallpaperInput): Promise<DbResult<{ id: string }>> {
  const id = input.id.trim();
  const userId = input.userId.trim();
  if (!id || !userId) return fail("wallpaper id and user id are required", "invalid");
  const deviceId = input.deviceId?.trim() || null;
  const ipHash = normalizeIpHash(input.ipHash);
  const presetId = input.presetId?.trim() || null;
  const nakshatra = input.nakshatra?.trim() || null;
  const focusAreas = input.focusAreas?.trim() || null;
  const chartSummary = input.chartSummary ?? null;
  const conditions = input.conditions ?? null;
  const reading = input.reading ?? null;
  const wallpaperPrompt = input.wallpaperPrompt ?? null;
  const imageData = input.imageData ?? null;
  const sku = isKnownSku(input.sku) ? input.sku : "standard";
  const status = input.status?.trim() || "pending_payment";
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO wallpapers (id, user_id, device_id, ip_hash, preset_id, nakshatra, focus_areas, chart_summary, conditions, reading, wallpaper_prompt, image_data, sku, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, userId, deviceId, ipHash, presetId, nakshatra, focusAreas, chartSummary, conditions, reading, wallpaperPrompt, imageData, sku, status],
      );
      return ok({ id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO wallpapers (id, user_id, device_id, ip_hash, preset_id, nakshatra, focus_areas, chart_summary, conditions, reading, wallpaper_prompt, image_data, sku, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)",
        [id, userId, deviceId, ipHash, presetId, nakshatra, focusAreas, chartSummary, conditions, reading, wallpaperPrompt, imageData, sku, status],
      );
      return ok({ id });
    }
    memoryStore.wallpapers.push({
      id,
      user_id: userId,
      device_id: deviceId,
      ip_hash: ipHash,
      preset_id: presetId,
      nakshatra,
      focus_areas: focusAreas,
      chart_summary: chartSummary,
      conditions,
      reading,
      wallpaper_prompt: wallpaperPrompt,
      image_data: imageData,
      sku,
      status,
      razorpay_order_id: null,
      razorpay_payment_id: null,
      paid_at: null,
      failed_at: null,
      failure_reason: null,
      created_at: new Date().toISOString(),
    });
    return ok({ id });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getWallpaperForOwner(
  id: string,
  userId: string,
): Promise<
  | {
      id: string;
      wallpaper_prompt: string | null;
      image_data: string | null;
      status: string;
      preset_id: string | null;
      focus_areas: string | null;
      chart_summary: string | null;
      conditions: string | null;
      reading: string | null;
      created_at: string | number | null;
      sku: string | null;
    }
  | null
> {
  const wallpaperId = id.trim();
  const ownerId = userId.trim();
  if (!wallpaperId || !ownerId) return null;

  const nullableString = (value: unknown): string | null =>
    value === null || value === undefined ? null : String(value);
  const toWallpaper = (row: {
    id?: unknown;
    wallpaper_prompt?: unknown;
    image_data?: unknown;
    status?: unknown;
    preset_id?: unknown;
    focus_areas?: unknown;
    chart_summary?: unknown;
    conditions?: unknown;
    reading?: unknown;
    created_at?: unknown;
    sku?: unknown;
  }) => {
    const createdAt = row.created_at;
    return {
      id: String(row.id ?? ""),
      wallpaper_prompt: nullableString(row.wallpaper_prompt),
      image_data: nullableString(row.image_data),
      status: String(row.status ?? ""),
      preset_id: nullableString(row.preset_id),
      focus_areas: nullableString(row.focus_areas),
      chart_summary: nullableString(row.chart_summary),
      conditions: nullableString(row.conditions),
      reading: nullableString(row.reading),
      created_at:
        typeof createdAt === "number"
          ? createdAt
          : typeof createdAt === "string"
            ? createdAt
            : createdAt instanceof Date
              ? createdAt.toISOString()
              : null,
      sku: nullableString(row.sku),
    };
  };

  const driver = activeDriver();
  if (driver === "d1") {
    await ensureD1Schema();
    const runner = await d1Runner();
    const rows = await runner.query(
      "SELECT id, wallpaper_prompt, image_data, status, preset_id, focus_areas, chart_summary, conditions, reading, created_at, sku FROM wallpapers WHERE id = ? AND user_id = ? LIMIT 1",
      [wallpaperId, ownerId],
    );
    return rows[0] ? toWallpaper(rows[0]) : null;
  }
  if (driver === "neon") {
    await ensureSchema();
    const runner = await neonRunner();
    const rows = await runner.query(
      "SELECT id, wallpaper_prompt, image_data, status, preset_id, focus_areas, chart_summary, conditions, reading, created_at, sku FROM wallpapers WHERE id = $1 AND user_id = $2 LIMIT 1",
      [wallpaperId, ownerId],
    );
    return rows[0] ? toWallpaper(rows[0]) : null;
  }
  const wallpaper = memoryStore.wallpapers.find(
    (row) => row.id === wallpaperId && row.user_id === ownerId,
  );
  return wallpaper ? toWallpaper(wallpaper) : null;
}

export type PaymentSettleOutcome = "credited" | "duplicate" | "not_found";

export interface PaymentSettleInput {
  providerRef: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
  wallpaperId: string;
  userId: string;
  sku?: string | null;
  status: "paid" | "failed";
  failureReason?: string;
}

export async function settleWallpaperPayment(
  input: PaymentSettleInput,
): Promise<DbResult<PaymentSettleOutcome>> {
  const providerRef = input.providerRef.trim();
  const wallpaperId = input.wallpaperId.trim();
  const userId = input.userId.trim();
  if (!providerRef || !wallpaperId || !userId) {
    return fail("invalid payment reference", "invalid");
  }
  const nextStatus = input.status === "failed" ? "failed" : "paid";
  const orderId = input.razorpayOrderId?.trim() || null;
  const paymentId = input.razorpayPaymentId?.trim() || null;
  const failureReason = input.failureReason?.slice(0, 200) || "Payment failed";
  const sku = isKnownSku(input.sku) ? input.sku : "standard";
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const claimed = await runner.query(
        "INSERT INTO payment_events (id, provider_ref, razorpay_payment_id, razorpay_order_id, wallpaper_id, user_id, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (provider_ref) DO NOTHING RETURNING id",
        [crypto.randomUUID(), providerRef, paymentId, orderId, wallpaperId, userId, nextStatus, now],
      );
      if (!claimed.length) return ok("duplicate");
      const rows = await runner.query(
        nextStatus === "paid"
          ? "UPDATE wallpapers SET status = ?, razorpay_order_id = ?, razorpay_payment_id = ?, paid_at = ?, sku = ? WHERE id = ? AND user_id = ? AND status = ? RETURNING id"
          : "UPDATE wallpapers SET status = ?, razorpay_order_id = ?, razorpay_payment_id = ?, failed_at = ?, failure_reason = ?, sku = ? WHERE id = ? AND user_id = ? AND status = ? RETURNING id",
        nextStatus === "paid"
          ? [nextStatus, orderId, paymentId, now, sku, wallpaperId, userId, "pending_payment"]
          : [nextStatus, orderId, paymentId, now, failureReason, sku, wallpaperId, userId, "pending_payment"],
      );
      return ok(rows.length ? "credited" : "not_found");
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const claimed = await runner.query(
        "INSERT INTO payment_events (id, provider_ref, razorpay_payment_id, razorpay_order_id, wallpaper_id, user_id, status, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (provider_ref) DO NOTHING RETURNING id",
        [crypto.randomUUID(), providerRef, paymentId, orderId, wallpaperId, userId, nextStatus, now],
      );
      if (!claimed.length) return ok("duplicate");
      const rows = await runner.query(
        nextStatus === "paid"
          ? "UPDATE wallpapers SET status = $1, razorpay_order_id = $2, razorpay_payment_id = $3, paid_at = $4, sku = $5 WHERE id = $6 AND user_id = $7 AND status = $8 RETURNING id"
          : "UPDATE wallpapers SET status = $1, razorpay_order_id = $2, razorpay_payment_id = $3, failed_at = $4, failure_reason = $5, sku = $6 WHERE id = $7 AND user_id = $8 AND status = $9 RETURNING id",
        nextStatus === "paid"
          ? [nextStatus, orderId, paymentId, now, sku, wallpaperId, userId, "pending_payment"]
          : [nextStatus, orderId, paymentId, now, failureReason, sku, wallpaperId, userId, "pending_payment"],
      );
      return ok(rows.length ? "credited" : "not_found");
    }
    if (memoryStore.paymentEvents.has(providerRef)) return ok("duplicate");
    memoryStore.paymentEvents.set(providerRef, {
      id: crypto.randomUUID(),
      provider_ref: providerRef,
      razorpay_payment_id: paymentId,
      razorpay_order_id: orderId,
      wallpaper_id: wallpaperId,
      user_id: userId,
      status: nextStatus,
      created_at: now,
    });
    const wallpaper = memoryStore.wallpapers.find(
      (row) =>
        row.id === wallpaperId &&
        row.user_id === userId &&
        row.status === "pending_payment",
    );
    if (!wallpaper) return ok("not_found");
    wallpaper.status = nextStatus;
    wallpaper.sku = sku;
    wallpaper.razorpay_order_id = orderId;
    wallpaper.razorpay_payment_id = paymentId;
    if (nextStatus === "paid") {
      wallpaper.paid_at = now;
    } else {
      wallpaper.failed_at = now;
      wallpaper.failure_reason = failureReason;
    }
    return ok("credited");
  } catch (err) {
    return fail(describeError(err));
  }
}

export type FeedbackStatus = "open" | "reviewed" | "closed";
export type ReviewStatus = "pending" | "approved" | "rejected";

export interface FeedbackInput {
  userId?: string;
  type: "bug" | "feature" | "praise" | "general";
  subject: string;
  message: string;
  rating?: number;
  pageUrl?: string;
  userAgent?: string;
}

export interface FeedbackRow {
  id: string;
  userId: string | null;
  type: string;
  subject: string;
  message: string;
  rating: number | null;
  pageUrl: string | null;
  userAgent: string | null;
  status: FeedbackStatus;
  created_at: string;
  updated_at: string;
}

export interface ReviewInput {
  userId: string;
  userName: string;
  rating: number;
  title: string;
  body: string;
}

export interface ReviewRow {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  body: string;
  verified: boolean;
  status: ReviewStatus;
  created_at: string;
  updated_at: string;
}

const validFeedbackTypes = new Set<"bug" | "feature" | "praise" | "general">(["bug", "feature", "praise", "general"]);

export async function createFeedback(input: FeedbackInput): Promise<DbResult<{ id: string }>> {
  const userId = input.userId?.trim() || null;
  const type = input.type;
  const subject = input.subject.trim();
  const message = input.message.trim();
  const rating = input.rating ?? null;
  const pageUrl = input.pageUrl?.trim() || null;
  const userAgent = input.userAgent?.trim() || null;
  if (!type || !validFeedbackTypes.has(type as "bug" | "feature" | "praise" | "general")) return fail("invalid feedback type", "invalid");
  if (!subject) return fail("subject is required", "invalid");
  if (!message) return fail("message is required", "invalid");
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return fail("rating must be an integer between 1 and 5", "invalid");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO feedback (id, user_id, type, subject, message, rating, page_url, user_agent, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)",
        [id, userId, type, subject, message, rating, pageUrl, userAgent, now, now],
      );
      return ok({ id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO feedback (id, user_id, type, subject, message, rating, page_url, user_agent, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open', $9, $10)",
        [id, userId, type, subject, message, rating, pageUrl, userAgent, now, now],
      );
      return ok({ id });
    }
    memoryStore.feedback.push({
      id,
      user_id: userId,
      type,
      subject,
      message,
      rating,
      page_url: pageUrl,
      user_agent: userAgent,
      status: "open",
      created_at: now,
      updated_at: now,
    });
    return ok({ id });
  } catch (err) {
    return fail(describeError(err));
  }
}



export async function createReview(input: ReviewInput): Promise<DbResult<{ id: string }>> {
  const userId = input.userId.trim();
  const userName = input.userName.trim();
  const rating = input.rating;
  const title = input.title.trim();
  const body = input.body.trim();
  if (!userId) return fail("user id is required", "invalid");
  if (!userName) return fail("user name is required", "invalid");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("rating must be an integer between 1 and 5", "invalid");
  if (!title) return fail("title is required", "invalid");
  if (!body) return fail("body is required", "invalid");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO reviews (id, user_id, user_name, rating, title, body, verified, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, false, 'pending', ?, ?)",
        [id, userId, userName, rating, title, body, now, now],
      );
      return ok({ id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO reviews (id, user_id, user_name, rating, title, body, verified, status, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, false, 'pending', $7, $8)",
        [id, userId, userName, rating, title, body, now, now],
      );
      return ok({ id });
    }
    memoryStore.reviews.push({
      id,
      user_id: userId,
      user_name: userName,
      rating,
      title,
      body,
      verified: false,
      status: "pending",
      created_at: now,
      updated_at: now,
    });
    return ok({ id });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function listReviews(approvedOnly = true): Promise<DbResult<ReviewRow[]>> {
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        approvedOnly ? "SELECT id, user_id, user_name, rating, title, body, verified, status, created_at, updated_at FROM reviews WHERE status = \'approved\' ORDER BY created_at DESC"
          : "SELECT id, user_id, user_name, rating, title, body, verified, status, created_at, updated_at FROM reviews ORDER BY created_at DESC",
      );
      return ok(rows.map(toReviewRow));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        approvedOnly ? "SELECT id, user_id, user_name, rating, title, body, verified, status, created_at, updated_at FROM reviews WHERE status = \'approved\' ORDER BY created_at DESC"
          : "SELECT id, user_id, user_name, rating, title, body, verified, status, created_at, updated_at FROM reviews ORDER BY created_at DESC",
      );
      return ok(rows.map(toReviewRow));
    }
    let items = memoryStore.reviews;
    if (approvedOnly) items = items.filter((row) => row.status === "approved");
    return ok(items.slice().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((row) => toReviewRow(row as unknown as Record<string, unknown>)));
  } catch (err) {
    return fail(describeError(err));
  }
}
function toReviewRow(row: Record<string, unknown>): ReviewRow {
  const createdAt = row.created_at;
  const updatedAt = row.updated_at;
  return {
    id: String(row.id ?? ''),
    userId: String(row.user_id ?? ''),
    userName: String(row.user_name ?? ''),
    rating: Number(row.rating ?? 0),
    title: String(row.title ?? ''),
    body: String(row.body ?? ''),
    verified: Boolean(row.verified),
    status: (String(row.status ?? '') as ReviewStatus),
    created_at: createdAt instanceof Date ? createdAt.toISOString() : String(createdAt ?? ''),
    updated_at: updatedAt instanceof Date ? updatedAt.toISOString() : String(updatedAt ?? ''),
  };
}

export interface ShareTokenInput {
  token: string;
  wallpaperId: string;
  userId: string;
  expiresAt: number | string;
}

export interface ShareTokenRow {
  id: string;
  token: string;
  wallpaperId: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

function shareTokenSql(dialect: "d1" | "neon"): string {
  if (dialect === "d1") {
    return "CREATE TABLE IF NOT EXISTS share_tokens (id text PRIMARY KEY, token text UNIQUE NOT NULL, wallpaper_id text NOT NULL, user_id text NOT NULL, expires_at text NOT NULL, created_at text NOT NULL)";
  }
  return "CREATE TABLE IF NOT EXISTS share_tokens (id text PRIMARY KEY, token text UNIQUE NOT NULL, wallpaper_id text NOT NULL, user_id text NOT NULL, expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now())";
}

export async function createShareToken(input: ShareTokenInput): Promise<DbResult<{ token: string }>> {
  const token = input.token.trim();
  const wallpaperId = input.wallpaperId.trim();
  const userId = input.userId.trim();
  if (!token || !wallpaperId || !userId) { return fail("token, wallpaper id and user id are required", "invalid"); }
  const expiresAt = typeof input.expiresAt === "number" ? new Date(input.expiresAt).toISOString() : toIso(input.expiresAt);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(shareTokenSql("d1"), []);
      await runner.query("INSERT INTO share_tokens (id, token, wallpaper_id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)", [id, token, wallpaperId, userId, expiresAt, now]);
      return ok({ token });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(shareTokenSql("neon"), []);
      await runner.query("INSERT INTO share_tokens (id, token, wallpaper_id, user_id, expires_at, created_at) VALUES ($1, $2, $3, $4, $5, $6)", [id, token, wallpaperId, userId, expiresAt, now]);
      return ok({ token });
    }
    const store = (memoryStore as any).shareTokens ??= [];
    store.push({ id, token, wallpaper_id: wallpaperId, user_id: userId, expires_at: expiresAt, created_at: now });
    return ok({ token });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getShareToken(token: string): Promise<ShareTokenRow | null> {
  const t = token.trim();
  if (!t) { return null; }
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(shareTokenSql("d1"), []);
      const rows = await runner.query("SELECT id, token, wallpaper_id, user_id, expires_at, created_at FROM share_tokens WHERE token = ? LIMIT 1", [t]);
      return rows[0] ? toShareTokenRow(rows[0]) : null;
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(shareTokenSql("neon"), []);
      const rows = await runner.query("SELECT id, token, wallpaper_id, user_id, expires_at, created_at FROM share_tokens WHERE token = $1 LIMIT 1", [t]);
      return rows[0] ? toShareTokenRow(rows[0]) : null;
    }
    const row = ((memoryStore as any).shareTokens ?? []).find((r: any) => r.token === t);
    return row ? toShareTokenRow(row) : null;
  } catch {
    return null;
  }
}

function toShareTokenRow(row: Record<string, unknown>): ShareTokenRow {
  const createdAt = row.created_at;
  const expiresAt = row.expires_at;
  return {
    id: String(row.id ?? ""),
    token: String(row.token ?? ""),
    wallpaperId: String(row.wallpaper_id ?? ""),
    userId: String(row.user_id ?? ""),
    expiresAt: expiresAt instanceof Date ? expiresAt.toISOString() : String(expiresAt ?? ""),
    createdAt: createdAt instanceof Date ? createdAt.toISOString() : String(createdAt ?? ""),
  };
}

export interface LedgerEntryInput {
  userId: string;
  amount: number;
  type: string;
  referenceId?: string;
}

export async function recordLedgerEntry(input: LedgerEntryInput): Promise<DbResult<{ id: string }>> {
  const id = crypto.randomUUID();
  const userId = input.userId.trim();
  const amount = input.amount;
  const type = input.type.trim();
  const referenceId = input.referenceId?.trim() || null;
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO credit_ledger (id, user_id, amount, type, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        [id, userId, amount, type, referenceId, now],
      );
      return ok({ id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO credit_ledger (id, user_id, amount, type, reference_id, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
        [id, userId, amount, type, referenceId, now],
      );
      return ok({ id });
    }
    const store = (memoryStore as any).creditLedger ??= [];
    store.push({ id, userId, amount, type, referenceId, createdAt: now });
    return ok({ id });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function updateUserPasswordHash(userId: string, newHash: string): Promise<DbResult<void>> {
  const id = userId.trim();
  if (!id) return fail("user id is required", "invalid");
  if (!newHash) return fail("password hash is required", "invalid");
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "UPDATE users SET password_hash = ? WHERE id = ? RETURNING id",
        [newHash, id],
      );
      if (!rows.length) return fail("user not found", "invalid");
      return ok(undefined);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "UPDATE users SET password_hash = $2 WHERE id = $1 RETURNING id",
        [id, newHash],
      );
      if (!rows.length) return fail("user not found", "invalid");
      return ok(undefined);
    }
    const user = memoryStore.users.get(id);
    if (!user) return fail("user not found", "invalid");
    user.password_hash = newHash;
    return ok(undefined);
  } catch (err) {
    return fail(describeError(err));
  }
}

export interface WallpaperListItem {
  id: string;
  userId: string;
  status: string;
  createdAt: string;
  presetId: string | null;
  nakshatra: string | null;
  imageData: string | null;
}

export async function listWallpapersForUser(userId: string): Promise<DbResult<WallpaperListItem[]>> {
  const id = userId.trim();
  if (!id) return fail("user id is required", "invalid");
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT id, user_id, status, created_at, preset_id, nakshatra, image_data FROM wallpapers WHERE user_id = ? ORDER BY created_at DESC",
        [id],
      );
      return ok(rows.map(toWallpaperListItem));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT id, user_id, status, created_at, preset_id, nakshatra, image_data FROM wallpapers WHERE user_id = $1 ORDER BY created_at DESC",
        [id],
      );
      return ok(rows.map(toWallpaperListItem));
    }
    const all = (memoryStore as any).wallpapers ?? [];
    const filtered = all.filter((w: any) => w.user_id === id).sort((a: any, b: any) => {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return ok(filtered.map(toWallpaperListItem));
  } catch (err) {
    return fail(describeError(err));
  }
}

function toWallpaperListItem(row: Record<string, unknown>): WallpaperListItem {
  return {
    id: String(row.id ?? ""),
    userId: String(row.user_id ?? ""),
    status: String(row.status ?? ""),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
    presetId: (row.preset_id ?? null) as string | null,
    nakshatra: (row.nakshatra ?? null) as string | null,
    imageData: (row.image_data ?? null) as string | null,
  };
}

export interface RegionalEntitlementRecord {
  id: string;
  sku: "regional_toggle" | "regional_pack";
  createdAt: string | null;
}

export async function findPaidRegionalEntitlement(
  userId: string,
): Promise<DbResult<RegionalEntitlementRecord | null>> {
  const id = userId.trim();
  if (!id) return ok(null);
  try {
    const toRecord = (row: Record<string, unknown>): RegionalEntitlementRecord => ({
      id: String(row.id ?? ""),
      sku: row.sku === "regional_pack" ? "regional_pack" : "regional_toggle",
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at
            ? String(row.created_at)
            : null,
    });
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT id, sku, created_at FROM wallpapers WHERE user_id = ? AND status = 'paid' AND sku IN ('regional_toggle', 'regional_pack') ORDER BY created_at DESC LIMIT 1",
        [id],
      );
      return ok(rows[0] ? toRecord(rows[0]) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT id, sku, created_at FROM wallpapers WHERE user_id = $1 AND status = 'paid' AND sku IN ('regional_toggle', 'regional_pack') ORDER BY created_at DESC LIMIT 1",
        [id],
      );
      return ok(rows[0] ? toRecord(rows[0]) : null);
    }
    const found = memoryStore.wallpapers.find(
      (row) =>
        row.user_id === id &&
        row.status === "paid" &&
        (row.sku === "regional_toggle" || row.sku === "regional_pack"),
    );
    return ok(
      found
        ? {
            id: found.id,
            sku: found.sku === "regional_pack" ? "regional_pack" : "regional_toggle",
            createdAt: found.created_at ? new Date(found.created_at).toISOString() : null,
          }
        : null,
    );
  } catch (err) {
    return fail(describeError(err));
  }
}

export interface MasterEngineEntitlementRecord {
  id: string;
  sku: "master_engine";
  createdAt: string | null;
}

export async function findPaidMasterEngineEntitlement(
  userId: string,
): Promise<DbResult<MasterEngineEntitlementRecord | null>> {
  const id = userId.trim();
  if (!id) return ok(null);
  try {
    const toRecord = (row: Record<string, unknown>): MasterEngineEntitlementRecord => ({
      id: String(row.id ?? ""),
      sku: "master_engine",
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : row.created_at
            ? String(row.created_at)
            : null,
    });
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT id, sku, created_at FROM wallpapers WHERE user_id = ? AND status = 'paid' AND sku = 'master_engine' ORDER BY created_at DESC LIMIT 1",
        [id],
      );
      return ok(rows[0] ? toRecord(rows[0]) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT id, sku, created_at FROM wallpapers WHERE user_id = $1 AND status = 'paid' AND sku = 'master_engine' ORDER BY created_at DESC LIMIT 1",
        [id],
      );
      return ok(rows[0] ? toRecord(rows[0]) : null);
    }
    const found = memoryStore.wallpapers.find(
      (row) => row.user_id === id && row.status === "paid" && row.sku === "master_engine",
    );
    return ok(
      found
        ? {
            id: found.id,
            sku: "master_engine",
            createdAt: found.created_at ? new Date(found.created_at).toISOString() : null,
          }
        : null,
    );
  } catch (err) {
    return fail(describeError(err));
  }
}

export type SubscriptionStatus =
  | "created"
  | "authenticated"
  | "active"
  | "pending"
  | "halted"
  | "cancelled"
  | "completed"
  | "paused"
  | "expired";

export interface SubscriptionRow {
  id: string;
  user_id: string;
  plan_id: string;
  razorpay_subscription_id: string;
  razorpay_plan_id: string;
  status: SubscriptionStatus;
  current_period_start: string | null;
  current_period_end: string | null;
  ai_wallpapers_used: number;
  ai_readings_used: number;
  created_at: string;
  updated_at: string;
}

function nullableString(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  const s = String(value);
  return s.length > 0 ? s : null;
}

function toSubscriptionRow(row: Record<string, unknown>): SubscriptionRow {
  return {
    id: String(row.id ?? ""),
    user_id: String(row.user_id ?? ""),
    plan_id: String(row.plan_id ?? ""),
    razorpay_subscription_id: String(row.razorpay_subscription_id ?? ""),
    razorpay_plan_id: String(row.razorpay_plan_id ?? ""),
    status: String(row.status ?? "created") as SubscriptionStatus,
    current_period_start: nullableString(row.current_period_start),
    current_period_end: nullableString(row.current_period_end),
    ai_wallpapers_used: Number(row.ai_wallpapers_used ?? 0),
    ai_readings_used: Number(row.ai_readings_used ?? 0),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
    updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at ?? ""),
  };
}

function isEntitlementActive(row: SubscriptionRow, nowMs: number = Date.now()): boolean {
  if (row.status === "active" || row.status === "authenticated") {
    if (!row.current_period_end) return true;
    const endMs = new Date(row.current_period_end).getTime();
    return Number.isNaN(endMs) || endMs > nowMs;
  }
  if (row.status === "cancelled" && row.current_period_end) {
    const endMs = new Date(row.current_period_end).getTime();
    return !Number.isNaN(endMs) && endMs > nowMs;
  }
  return false;
}

export async function createSubscriptionRecord(input: {
  id: string;
  userId: string;
  planId: string;
  razorpaySubscriptionId: string;
  razorpayPlanId: string;
  status?: SubscriptionStatus;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
}): Promise<DbResult<SubscriptionRow>> {
  const now = new Date().toISOString();
  const status: SubscriptionStatus = input.status ?? "created";
  const periodStart = input.currentPeriodStart ?? null;
  const periodEnd = input.currentPeriodEnd ?? null;
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO subscriptions (id, user_id, plan_id, razorpay_subscription_id, razorpay_plan_id, status, current_period_start, current_period_end, ai_wallpapers_used, ai_readings_used, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)",
        [input.id, input.userId, input.planId, input.razorpaySubscriptionId, input.razorpayPlanId, status, periodStart, periodEnd, now, now],
      );
      return ok({
        id: input.id,
        user_id: input.userId,
        plan_id: input.planId,
        razorpay_subscription_id: input.razorpaySubscriptionId,
        razorpay_plan_id: input.razorpayPlanId,
        status,
        current_period_start: periodStart,
        current_period_end: periodEnd,
        ai_wallpapers_used: 0,
        ai_readings_used: 0,
        created_at: now,
        updated_at: now,
      });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "INSERT INTO subscriptions (id, user_id, plan_id, razorpay_subscription_id, razorpay_plan_id, status, current_period_start, current_period_end, ai_wallpapers_used, ai_readings_used, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, 0, $9, $9) RETURNING *",
        [input.id, input.userId, input.planId, input.razorpaySubscriptionId, input.razorpayPlanId, status, periodStart, periodEnd, now],
      );
      return ok(toSubscriptionRow(rows[0]));
    }
    const record: MemorySubscription = {
      id: input.id,
      user_id: input.userId,
      plan_id: input.planId,
      razorpay_subscription_id: input.razorpaySubscriptionId,
      razorpay_plan_id: input.razorpayPlanId,
      status,
      current_period_start: periodStart,
      current_period_end: periodEnd,
      ai_wallpapers_used: 0,
      ai_readings_used: 0,
      created_at: now,
      updated_at: now,
    };
    memoryStore.subscriptions.set(record.razorpay_subscription_id, record);
    return ok({ ...record, status });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getSubscriptionByRazorpayId(
  razorpaySubscriptionId: string,
): Promise<DbResult<SubscriptionRow | null>> {
  const subId = razorpaySubscriptionId.trim();
  if (!subId) return ok(null);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT * FROM subscriptions WHERE razorpay_subscription_id = ? LIMIT 1",
        [subId],
      );
      return ok(rows[0] ? toSubscriptionRow(rows[0]) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT * FROM subscriptions WHERE razorpay_subscription_id = $1 LIMIT 1",
        [subId],
      );
      return ok(rows[0] ? toSubscriptionRow(rows[0]) : null);
    }
    const record = memoryStore.subscriptions.get(subId);
    return ok(record ? toSubscriptionRow(record as unknown as Record<string, unknown>) : null);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getActiveSubscriptionForUser(
  userId: string,
): Promise<DbResult<SubscriptionRow | null>> {
  const uid = userId.trim();
  if (!uid) return ok(null);
  try {
    const driver = activeDriver();
    let rows: SubscriptionRow[] = [];
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const raw = await runner.query(
        "SELECT * FROM subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 10",
        [uid],
      );
      rows = raw.map(toSubscriptionRow);
    } else if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const raw = await runner.query(
        "SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 10",
        [uid],
      );
      rows = raw.map(toSubscriptionRow);
    } else {
      rows = Array.from(memoryStore.subscriptions.values())
        .filter((s) => s.user_id === uid)
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .map((s) => toSubscriptionRow(s as unknown as Record<string, unknown>));
    }
    const nowMs = Date.now();
    const active = rows.find((r) => isEntitlementActive(r, nowMs)) ?? null;
    return ok(active);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function applySubscriptionEvent(input: {
  providerRef: string;
  razorpaySubscriptionId: string;
  eventType: string;
  status: SubscriptionStatus;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  resetUsage?: boolean;
}): Promise<DbResult<"updated" | "duplicate" | "not_found">> {
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const existing = await runner.query(
        "SELECT * FROM subscriptions WHERE razorpay_subscription_id = ? LIMIT 1",
        [input.razorpaySubscriptionId],
      );
      if (!existing.length) return ok("not_found");
      const sub = toSubscriptionRow(existing[0]);
      const inserted = await runner.query(
        "INSERT INTO subscription_events (id, provider_ref, razorpay_subscription_id, event_type, status, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (provider_ref) DO NOTHING RETURNING id",
        [crypto.randomUUID(), input.providerRef, input.razorpaySubscriptionId, input.eventType, input.status, now],
      );
      if (!inserted.length) return ok("duplicate");
      const periodStart = input.currentPeriodStart ?? sub.current_period_start;
      const periodEnd = input.currentPeriodEnd ?? sub.current_period_end;
      if (input.resetUsage) {
        await runner.query(
          "UPDATE subscriptions SET status = ?, current_period_start = ?, current_period_end = ?, ai_wallpapers_used = 0, ai_readings_used = 0, updated_at = ? WHERE razorpay_subscription_id = ?",
          [input.status, periodStart, periodEnd, now, input.razorpaySubscriptionId],
        );
      } else {
        await runner.query(
          "UPDATE subscriptions SET status = ?, current_period_start = ?, current_period_end = ?, updated_at = ? WHERE razorpay_subscription_id = ?",
          [input.status, periodStart, periodEnd, now, input.razorpaySubscriptionId],
        );
      }
      const nextSub = { ...sub, status: input.status, current_period_end: periodEnd };
      await runner.query(
        "UPDATE users SET plan = ? WHERE id = ?",
        [isEntitlementActive(nextSub) ? "premium" : "free", sub.user_id],
      );
      return ok("updated");
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const existing = await runner.query(
        "SELECT * FROM subscriptions WHERE razorpay_subscription_id = $1 LIMIT 1",
        [input.razorpaySubscriptionId],
      );
      if (!existing.length) return ok("not_found");
      const sub = toSubscriptionRow(existing[0]);
      const inserted = await runner.query(
        "INSERT INTO subscription_events (id, provider_ref, razorpay_subscription_id, event_type, status, created_at) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (provider_ref) DO NOTHING RETURNING id",
        [crypto.randomUUID(), input.providerRef, input.razorpaySubscriptionId, input.eventType, input.status, now],
      );
      if (!inserted.length) return ok("duplicate");
      const periodStart = input.currentPeriodStart ?? sub.current_period_start;
      const periodEnd = input.currentPeriodEnd ?? sub.current_period_end;
      if (input.resetUsage) {
        await runner.query(
          "UPDATE subscriptions SET status = $1, current_period_start = $2, current_period_end = $3, ai_wallpapers_used = 0, ai_readings_used = 0, updated_at = $4 WHERE razorpay_subscription_id = $5",
          [input.status, periodStart, periodEnd, now, input.razorpaySubscriptionId],
        );
      } else {
        await runner.query(
          "UPDATE subscriptions SET status = $1, current_period_start = $2, current_period_end = $3, updated_at = $4 WHERE razorpay_subscription_id = $5",
          [input.status, periodStart, periodEnd, now, input.razorpaySubscriptionId],
        );
      }
      const nextSub = { ...sub, status: input.status, current_period_end: periodEnd };
      await runner.query(
        "UPDATE users SET plan = $1 WHERE id = $2",
        [isEntitlementActive(nextSub) ? "premium" : "free", sub.user_id],
      );
      return ok("updated");
    }
    const sub = memoryStore.subscriptions.get(input.razorpaySubscriptionId);
    if (!sub) return ok("not_found");
    if (memoryStore.subscriptionEvents.has(input.providerRef)) return ok("duplicate");
    memoryStore.subscriptionEvents.set(input.providerRef, {
      id: crypto.randomUUID(),
      provider_ref: input.providerRef,
      razorpay_subscription_id: input.razorpaySubscriptionId,
      event_type: input.eventType,
      status: input.status,
      created_at: now,
    });
    sub.status = input.status;
    if (input.currentPeriodStart !== undefined) sub.current_period_start = input.currentPeriodStart;
    if (input.currentPeriodEnd !== undefined) sub.current_period_end = input.currentPeriodEnd;
    if (input.resetUsage) {
      sub.ai_wallpapers_used = 0;
      sub.ai_readings_used = 0;
    }
    sub.updated_at = now;
    const user = memoryStore.users.get(sub.user_id);
    if (user) {
      user.plan = isEntitlementActive(toSubscriptionRow(sub as unknown as Record<string, unknown>))
        ? "premium"
        : "free";
    }
    return ok("updated");
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function consumeSubscriptionQuota(
  subscriptionId: string,
  kind: "wallpaper" | "reading",
  limit: number,
): Promise<DbResult<{ used: number; limit: number; remaining: number }>> {
  const now = new Date().toISOString();
  const column = kind === "wallpaper" ? "ai_wallpapers_used" : "ai_readings_used";
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        `UPDATE subscriptions SET ${column} = ${column} + 1, updated_at = ? WHERE id = ? AND ${column} < ? RETURNING ${column} AS used`,
        [now, subscriptionId, limit],
      );
      if (!rows.length) return fail("Monthly plan quota reached", "quota_exceeded");
      const used = Number(rows[0].used ?? 0);
      return ok({ used, limit, remaining: Math.max(0, limit - used) });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        `UPDATE subscriptions SET ${column} = ${column} + 1, updated_at = $1 WHERE id = $2 AND ${column} < $3 RETURNING ${column} AS used`,
        [now, subscriptionId, limit],
      );
      if (!rows.length) return fail("Monthly plan quota reached", "quota_exceeded");
      const used = Number(rows[0].used ?? 0);
      return ok({ used, limit, remaining: Math.max(0, limit - used) });
    }
    const sub = Array.from(memoryStore.subscriptions.values()).find((s) => s.id === subscriptionId);
    if (!sub) return fail("Subscription not found", "not_found");
    if (sub[column] >= limit) return fail("Monthly plan quota reached", "quota_exceeded");
    sub[column] += 1;
    sub.updated_at = now;
    const used = sub[column];
    return ok({ used, limit, remaining: Math.max(0, limit - used) });
  } catch (err) {
    return fail(describeError(err));
  }
}

/*
 * -------------------------------------------- Wallet Credits & Jyotiṣa Chat
 */

export interface CreditLedgerRow {
  id: string;
  userId: string;
  amount: number;
  type: string;
  referenceId: string | null;
  created_at: string;
}

export interface WalletOrderRow {
  id: string;
  userId: string;
  packId: string;
  credits: number;
  amountPaise: number;
  currency: string;
  orderRef: string;
  status: string;
  providerRef: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface ChatThreadRow {
  id: string;
  userId: string;
  title: string;
  chartInputJson: string;
  chartSummary: string;
  memoryNotes: string[];
  language: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessageRow {
  id: string;
  threadId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
  creditsCharged: number;
  degraded: boolean;
  created_at: string;
}

function parseNotesJson(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string").slice(0, 16) : [];
  } catch {
    return [];
  }
}

function toWalletOrderRow(row: Record<string, unknown>): WalletOrderRow {
  return {
    id: String(row.id ?? ""),
    userId: String(row.user_id ?? ""),
    packId: String(row.pack_id ?? ""),
    credits: Number(row.credits ?? 0),
    amountPaise: Number(row.amount_paise ?? 0),
    currency: String(row.currency ?? "INR"),
    orderRef: String(row.order_ref ?? ""),
    status: String(row.status ?? "pending_payment"),
    providerRef: row.provider_ref ? String(row.provider_ref) : null,
    paid_at: row.paid_at instanceof Date ? row.paid_at.toISOString() : row.paid_at ? String(row.paid_at) : null,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
  };
}

function toChatThreadRow(row: Record<string, unknown>): ChatThreadRow {
  return {
    id: String(row.id ?? ""),
    userId: String(row.user_id ?? ""),
    title: String(row.title ?? "Chart Conversation"),
    chartInputJson: String(row.chart_input_json ?? "{}"),
    chartSummary: String(row.chart_summary ?? ""),
    memoryNotes: parseNotesJson(row.memory_notes),
    language: String(row.language ?? "en"),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
    updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at ?? ""),
  };
}

function toChatMessageRow(row: Record<string, unknown>): ChatMessageRow {
  return {
    id: String(row.id ?? ""),
    threadId: String(row.thread_id ?? ""),
    userId: String(row.user_id ?? ""),
    role: row.role === "assistant" ? "assistant" : "user",
    content: String(row.content ?? ""),
    creditsCharged: Number(row.credits_charged ?? 0),
    degraded: row.degraded === true || Number(row.degraded ?? 0) === 1,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? ""),
  };
}

export async function recordCreditLedger(
  userId: string,
  amount: number,
  type: string,
  referenceId?: string | null,
): Promise<DbResult<{ id: string }>> {
  const id = crypto.randomUUID();
  const ref = referenceId?.trim() || null;
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO credit_ledger (id, user_id, amount, type, reference_id, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        [id, userId, amount, type, ref, now],
      );
      return ok({ id });
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO credit_ledger (id, user_id, amount, type, reference_id, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
        [id, userId, amount, type, ref, now],
      );
      return ok({ id });
    }
    memoryStore.creditLedger.push({ id, user_id: userId, amount, type, reference_id: ref, created_at: now });
    return ok({ id });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function addCreditsWithLedger(
  userId: string,
  amount: number,
  type: string,
  referenceId?: string | null,
): Promise<DbResult<number>> {
  const id = userId.trim();
  if (!id || !Number.isInteger(amount) || amount <= 0) return fail("invalid credit grant", "invalid");
  try {
    const driver = activeDriver();
    let balance = 0;
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "UPDATE users SET credits = credits + ? WHERE id = ? RETURNING credits",
        [amount, id],
      );
      if (!rows.length) return fail("user not found", "not_found");
      balance = Number(rows[0]?.credits ?? 0);
    } else if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "UPDATE users SET credits = credits + $2 WHERE id = $1 RETURNING credits",
        [id, amount],
      );
      if (!rows.length) return fail("user not found", "not_found");
      balance = Number(rows[0]?.credits ?? 0);
    } else {
      const user = memoryStore.users.get(id);
      if (!user) return fail("user not found", "not_found");
      user.credits += amount;
      balance = user.credits;
    }
    await recordCreditLedger(id, amount, type, referenceId);
    return ok(balance);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function deductCreditsWithLedger(
  userId: string,
  amount: number,
  type: string,
  referenceId?: string | null,
): Promise<DbResult<number>> {
  const result = await deductCredits(userId, amount);
  if (!result.ok) return result;
  await recordCreditLedger(userId, -amount, type, referenceId);
  return result;
}

export async function listCreditLedger(userId: string, limit = 15): Promise<DbResult<CreditLedgerRow[]>> {
  const bounded = Math.max(1, Math.min(50, Math.floor(limit)));
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT id, user_id, amount, type, reference_id, created_at FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
        [userId, bounded],
      );
      return ok(
        rows.map((r) => ({
          id: String(r.id ?? ""),
          userId: String(r.user_id ?? ""),
          amount: Number(r.amount ?? 0),
          type: String(r.type ?? ""),
          referenceId: r.reference_id ? String(r.reference_id) : null,
          created_at: String(r.created_at ?? ""),
        })),
      );
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT id, user_id, amount, type, reference_id, created_at FROM credit_ledger WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2",
        [userId, bounded],
      );
      return ok(
        rows.map((r) => ({
          id: String(r.id ?? ""),
          userId: String(r.user_id ?? ""),
          amount: Number(r.amount ?? 0),
          type: String(r.type ?? ""),
          referenceId: r.reference_id ? String(r.reference_id) : null,
          created_at: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at ?? ""),
        })),
      );
    }
    const items = memoryStore.creditLedger
      .filter((r) => r.user_id === userId)
      .slice(-bounded)
      .reverse()
      .map((r) => ({
        id: r.id,
        userId: r.user_id,
        amount: r.amount,
        type: r.type,
        referenceId: r.reference_id,
        created_at: r.created_at,
      }));
    return ok(items);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function createWalletOrder(input: {
  id: string;
  userId: string;
  packId: string;
  credits: number;
  amountPaise: number;
  currency?: string;
  orderRef: string;
}): Promise<DbResult<WalletOrderRow>> {
  const currency = input.currency ?? "INR";
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO wallet_orders (id, user_id, pack_id, credits, amount_paise, currency, order_ref, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?)",
        [input.id, input.userId, input.packId, input.credits, input.amountPaise, currency, input.orderRef, now],
      );
    } else if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO wallet_orders (id, user_id, pack_id, credits, amount_paise, currency, order_ref, status, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_payment', $8)",
        [input.id, input.userId, input.packId, input.credits, input.amountPaise, currency, input.orderRef, now],
      );
    } else {
      memoryStore.walletOrders.set(input.orderRef, {
        id: input.id,
        user_id: input.userId,
        pack_id: input.packId,
        credits: input.credits,
        amount_paise: input.amountPaise,
        currency,
        order_ref: input.orderRef,
        status: "pending_payment",
        provider_ref: null,
        paid_at: null,
        created_at: now,
      });
    }
    return ok({
      id: input.id,
      userId: input.userId,
      packId: input.packId,
      credits: input.credits,
      amountPaise: input.amountPaise,
      currency,
      orderRef: input.orderRef,
      status: "pending_payment",
      providerRef: null,
      paid_at: null,
      created_at: now,
    });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getWalletOrderForOwner(orderRef: string, userId: string): Promise<DbResult<WalletOrderRow | null>> {
  const ref = orderRef.trim();
  if (!ref || !userId.trim()) return ok(null);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT * FROM wallet_orders WHERE order_ref = ? AND user_id = ? LIMIT 1",
        [ref, userId],
      );
      return ok(rows[0] ? toWalletOrderRow(rows[0]) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT * FROM wallet_orders WHERE order_ref = $1 AND user_id = $2 LIMIT 1",
        [ref, userId],
      );
      return ok(rows[0] ? toWalletOrderRow(rows[0]) : null);
    }
    const order = memoryStore.walletOrders.get(ref);
    if (!order || order.user_id !== userId) return ok(null);
    return ok(toWalletOrderRow(order as unknown as Record<string, unknown>));
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function settleWalletOrder(input: {
  orderRef: string;
  providerRef: string;
  status: "paid" | "failed";
  reportedPaise?: number | null;
}): Promise<DbResult<"credited" | "duplicate" | "not_found" | "amount_mismatch">> {
  const ref = input.orderRef.trim();
  const providerRef = input.providerRef.trim();
  if (!ref || !providerRef) return fail("missing order identifiers", "invalid");
  const now = new Date().toISOString();
  try {
    const driver = activeDriver();
    let order: WalletOrderRow | null = null;
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query("SELECT * FROM wallet_orders WHERE order_ref = ? LIMIT 1", [ref]);
      order = rows[0] ? toWalletOrderRow(rows[0]) : null;
      if (!order) return ok("not_found");
      if (order.status === "paid") return ok("duplicate");
      if (input.status === "paid" && input.reportedPaise != null && input.reportedPaise < order.amountPaise) {
        return ok("amount_mismatch");
      }
      const updated = await runner.query(
        input.status === "paid"
          ? "UPDATE wallet_orders SET status = 'paid', provider_ref = ?, paid_at = ? WHERE order_ref = ? AND status = 'pending_payment' RETURNING id"
          : "UPDATE wallet_orders SET status = 'failed', provider_ref = ? WHERE order_ref = ? AND status = 'pending_payment' RETURNING id",
        input.status === "paid" ? [providerRef, now, ref] : [providerRef, ref],
      );
      if (!updated.length) return ok("duplicate");
    } else if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query("SELECT * FROM wallet_orders WHERE order_ref = $1 LIMIT 1", [ref]);
      order = rows[0] ? toWalletOrderRow(rows[0]) : null;
      if (!order) return ok("not_found");
      if (order.status === "paid") return ok("duplicate");
      if (input.status === "paid" && input.reportedPaise != null && input.reportedPaise < order.amountPaise) {
        return ok("amount_mismatch");
      }
      const updated = await runner.query(
        input.status === "paid"
          ? "UPDATE wallet_orders SET status = 'paid', provider_ref = $1, paid_at = $2 WHERE order_ref = $3 AND status = 'pending_payment' RETURNING id"
          : "UPDATE wallet_orders SET status = 'failed', provider_ref = $1 WHERE order_ref = $2 AND status = 'pending_payment' RETURNING id",
        input.status === "paid" ? [providerRef, now, ref] : [providerRef, ref],
      );
      if (!updated.length) return ok("duplicate");
    } else {
      const mem = memoryStore.walletOrders.get(ref);
      if (!mem) return ok("not_found");
      if (mem.status === "paid") return ok("duplicate");
      if (input.status === "paid" && input.reportedPaise != null && input.reportedPaise < mem.amount_paise) {
        return ok("amount_mismatch");
      }
      if (mem.status !== "pending_payment") return ok("duplicate");
      mem.status = input.status;
      mem.provider_ref = providerRef;
      if (input.status === "paid") mem.paid_at = now;
      order = toWalletOrderRow(mem as unknown as Record<string, unknown>);
    }

    if (input.status === "paid" && order) {
      const granted = await addCreditsWithLedger(order.userId, order.credits, `wallet_topup:${order.packId}`, ref);
      if (!granted.ok) return fail(granted.error, granted.code);
    }
    return ok("credited");
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function createChatThread(input: {
  id: string;
  userId: string;
  title: string;
  chartInputJson: string;
  chartSummary: string;
  language: string;
  memoryNotes?: string[];
}): Promise<DbResult<ChatThreadRow>> {
  const now = new Date().toISOString();
  const notesJson = JSON.stringify(input.memoryNotes ?? []);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO chat_threads (id, user_id, title, chart_input_json, chart_summary, memory_notes, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [input.id, input.userId, input.title, input.chartInputJson, input.chartSummary, notesJson, input.language, now, now],
      );
    } else if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO chat_threads (id, user_id, title, chart_input_json, chart_summary, memory_notes, language, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
        [input.id, input.userId, input.title, input.chartInputJson, input.chartSummary, notesJson, input.language, now, now],
      );
    } else {
      memoryStore.chatThreads.set(input.id, {
        id: input.id,
        user_id: input.userId,
        title: input.title,
        chart_input_json: input.chartInputJson,
        chart_summary: input.chartSummary,
        memory_notes: notesJson,
        language: input.language,
        created_at: now,
        updated_at: now,
      });
    }
    return ok({
      id: input.id,
      userId: input.userId,
      title: input.title,
      chartInputJson: input.chartInputJson,
      chartSummary: input.chartSummary,
      memoryNotes: input.memoryNotes ?? [],
      language: input.language,
      created_at: now,
      updated_at: now,
    });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function listChatThreads(userId: string, limit = 25): Promise<DbResult<ChatThreadRow[]>> {
  const bounded = Math.max(1, Math.min(50, Math.floor(limit)));
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT * FROM chat_threads WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?",
        [userId, bounded],
      );
      return ok(rows.map(toChatThreadRow));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT * FROM chat_threads WHERE user_id = $1 ORDER BY updated_at DESC LIMIT $2",
        [userId, bounded],
      );
      return ok(rows.map(toChatThreadRow));
    }
    const items = Array.from(memoryStore.chatThreads.values())
      .filter((t) => t.user_id === userId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, bounded)
      .map((t) => toChatThreadRow(t as unknown as Record<string, unknown>));
    return ok(items);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function getChatThreadForOwner(threadId: string, userId: string): Promise<DbResult<ChatThreadRow | null>> {
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query("SELECT * FROM chat_threads WHERE id = ? AND user_id = ? LIMIT 1", [threadId, userId]);
      return ok(rows[0] ? toChatThreadRow(rows[0]) : null);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query("SELECT * FROM chat_threads WHERE id = $1 AND user_id = $2 LIMIT 1", [threadId, userId]);
      return ok(rows[0] ? toChatThreadRow(rows[0]) : null);
    }
    const thread = memoryStore.chatThreads.get(threadId);
    if (!thread || thread.user_id !== userId) return ok(null);
    return ok(toChatThreadRow(thread as unknown as Record<string, unknown>));
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function updateChatThreadMemory(input: {
  threadId: string;
  userId: string;
  memoryNotes: string[];
  language?: string;
  title?: string;
}): Promise<DbResult<boolean>> {
  const now = new Date().toISOString();
  const notesJson = JSON.stringify(input.memoryNotes.slice(-12));
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "UPDATE chat_threads SET memory_notes = ?, language = COALESCE(?, language), title = COALESCE(?, title), updated_at = ? WHERE id = ? AND user_id = ? RETURNING id",
        [notesJson, input.language ?? null, input.title ?? null, now, input.threadId, input.userId],
      );
      return ok(rows.length > 0);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "UPDATE chat_threads SET memory_notes = $1, language = COALESCE($2, language), title = COALESCE($3, title), updated_at = $4 WHERE id = $5 AND user_id = $6 RETURNING id",
        [notesJson, input.language ?? null, input.title ?? null, now, input.threadId, input.userId],
      );
      return ok(rows.length > 0);
    }
    const thread = memoryStore.chatThreads.get(input.threadId);
    if (!thread || thread.user_id !== input.userId) return ok(false);
    thread.memory_notes = notesJson;
    if (input.language) thread.language = input.language;
    if (input.title) thread.title = input.title;
    thread.updated_at = now;
    return ok(true);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function deleteChatThreadForOwner(threadId: string, userId: string): Promise<DbResult<boolean>> {
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query("DELETE FROM chat_messages WHERE thread_id = ? AND user_id = ?", [threadId, userId]);
      const rows = await runner.query("DELETE FROM chat_threads WHERE id = ? AND user_id = ? RETURNING id", [threadId, userId]);
      return ok(rows.length > 0);
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query("DELETE FROM chat_messages WHERE thread_id = $1 AND user_id = $2", [threadId, userId]);
      const rows = await runner.query("DELETE FROM chat_threads WHERE id = $1 AND user_id = $2 RETURNING id", [threadId, userId]);
      return ok(rows.length > 0);
    }
    const thread = memoryStore.chatThreads.get(threadId);
    if (!thread || thread.user_id !== userId) return ok(false);
    memoryStore.chatThreads.delete(threadId);
    for (let i = memoryStore.chatMessages.length - 1; i >= 0; i -= 1) {
      if (memoryStore.chatMessages[i].thread_id === threadId && memoryStore.chatMessages[i].user_id === userId) {
        memoryStore.chatMessages.splice(i, 1);
      }
    }
    return ok(true);
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function appendChatMessage(input: {
  id: string;
  threadId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
  creditsCharged?: number;
  degraded?: boolean;
}): Promise<DbResult<ChatMessageRow>> {
  const now = new Date().toISOString();
  const charged = Math.max(0, Math.floor(input.creditsCharged ?? 0));
  const degraded = Boolean(input.degraded);
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      await runner.query(
        "INSERT INTO chat_messages (id, thread_id, user_id, role, content, credits_charged, degraded, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [input.id, input.threadId, input.userId, input.role, input.content, charged, degraded ? 1 : 0, now],
      );
      await runner.query("UPDATE chat_threads SET updated_at = ? WHERE id = ? AND user_id = ?", [now, input.threadId, input.userId]);
    } else if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      await runner.query(
        "INSERT INTO chat_messages (id, thread_id, user_id, role, content, credits_charged, degraded, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        [input.id, input.threadId, input.userId, input.role, input.content, charged, degraded, now],
      );
      await runner.query("UPDATE chat_threads SET updated_at = $1 WHERE id = $2 AND user_id = $3", [now, input.threadId, input.userId]);
    } else {
      memoryStore.chatMessages.push({
        id: input.id,
        thread_id: input.threadId,
        user_id: input.userId,
        role: input.role,
        content: input.content,
        credits_charged: charged,
        degraded,
        created_at: now,
      });
      const thread = memoryStore.chatThreads.get(input.threadId);
      if (thread && thread.user_id === input.userId) thread.updated_at = now;
    }
    return ok({
      id: input.id,
      threadId: input.threadId,
      userId: input.userId,
      role: input.role,
      content: input.content,
      creditsCharged: charged,
      degraded,
      created_at: now,
    });
  } catch (err) {
    return fail(describeError(err));
  }
}

export async function listChatMessages(threadId: string, userId: string, limit = 60): Promise<DbResult<ChatMessageRow[]>> {
  const bounded = Math.max(1, Math.min(100, Math.floor(limit)));
  try {
    const driver = activeDriver();
    if (driver === "d1") {
      await ensureD1Schema();
      const runner = await d1Runner();
      const rows = await runner.query(
        "SELECT * FROM chat_messages WHERE thread_id = ? AND user_id = ? ORDER BY created_at ASC LIMIT ?",
        [threadId, userId, bounded],
      );
      return ok(rows.map(toChatMessageRow));
    }
    if (driver === "neon") {
      await ensureSchema();
      const runner = await neonRunner();
      const rows = await runner.query(
        "SELECT * FROM chat_messages WHERE thread_id = $1 AND user_id = $2 ORDER BY created_at ASC LIMIT $3",
        [threadId, userId, bounded],
      );
      return ok(rows.map(toChatMessageRow));
    }
    const items = memoryStore.chatMessages
      .filter((m) => m.thread_id === threadId && m.user_id === userId)
      .slice(-bounded)
      .map((m) => toChatMessageRow(m as unknown as Record<string, unknown>));
    return ok(items);
  } catch (err) {
    return fail(describeError(err));
  }
}




