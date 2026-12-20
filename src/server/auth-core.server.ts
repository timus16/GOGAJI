import {
  hashPassword,
  verifyPassword,
  verifyPasswordDummy,
  signSession,
  verifySession,
  randomId,
  safeEqual,
  MAX_PASSWORD_LENGTH,
  type VerifyPasswordResult,
} from "./auth";
import {
  findUserByEmail,
  findUserById,
  insertUser,
  setUserPlan,
  updateUserPasswordHash,
  recordLedgerEntry,
  type DbResult,
} from "./db";
import {
  checkQuota,
  currentQuotaIdentity,
  type QuotaResult,
} from "./quota.server";
import {
  readSessionToken,
  setSessionCookie,
  clearSessionCookie,
} from "./session-helpers";
import { checkAuthRateLimit } from "./rate-limit.server";

export type Plan = "free" | "premium";

export interface CredentialsInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  ok: boolean;
  error?: string;
  cookieHeader?: string;
}

export interface LogoutResponse {
  ok: boolean;
  error?: string;
  cookieHeader?: string;
}

export interface CheckQuotaInput {
  userId?: string;
}

export interface CheckQuotaResponse extends QuotaResult {}

export interface SessionInput {
  token?: string;
}

export interface SessionResponse {
  loggedIn?: boolean;
  isPremium?: boolean;
  email?: string;
  plan?: Plan;
  ok: boolean;
  user?: {
    id: string;
    email: string;
    plan: Plan;
    credits: number;
    created_at: string;
  };
  quota?: QuotaResult;
  error?: string;
}

export interface SetPremiumInput {
  code: string;
}

export interface SetPremiumResponse {
  ok: boolean;
  error?: string;
}

export interface ForceResetInput {
  email: string;
}

export interface ForceResetResponse {
  ok: boolean;
  token?: string;
  error?: string;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export interface ResetPasswordResponse {
  ok: boolean;
  error?: string;
}

const GENERIC_AUTH_ERROR = "Invalid email or password";
const GENERIC_LOGIN_ERROR = "Login failed. Please try again.";
const GENERIC_REGISTER_ERROR = "Registration failed. Please try again.";
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function parseCredentialsInput(raw: unknown): CredentialsInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { email: "", password: "" };
  }
  const record = raw as Record<string, unknown>;
  return {
    email: typeof record.email === "string" ? record.email : "",
    password: typeof record.password === "string" ? record.password : "",
  };
}

async function rateLimitCheck(
  scope: string,
  request: Request,
  identity?: string,
): Promise<string | undefined> {
  return checkAuthRateLimit(request, scope, identity);
}

export async function registerAccount(
  data: CredentialsInput,
  request: Request,
): Promise<AuthResponse> {
  const email = normalizeEmail(data?.email);
  const password = typeof data?.password === "string" ? data.password : "";

  if (!email || !password) {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }

  if (password.length < 8 || password.length > MAX_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: "Password must be between 8 and " + MAX_PASSWORD_LENGTH + " characters",
    };
  }

  const rateError = await rateLimitCheck("register", request, email);
  if (rateError) {
    return { ok: false, error: rateError };
  }

  const existing = await findUserByEmail(email);
  if (!existing.ok) {
    console.error("register: user lookup failed");
    return { ok: false, error: GENERIC_REGISTER_ERROR };
  }

  if (existing.value) {
    await verifyPassword(password, existing.value.password_hash);
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }

  let passwordHash: string;
  try {
    passwordHash = await hashPassword(password);
  } catch {
    console.error("register: password hashing failed");
    return { ok: false, error: GENERIC_REGISTER_ERROR };
  }

  let insertResult: DbResult<{ id: string }>;
  try {
    insertResult = await insertUser({
      id: randomId(),
      email,
      password_hash: passwordHash,
    });
  } catch {
    console.error("register: insert failed");
    return { ok: false, error: GENERIC_REGISTER_ERROR };
  }

  if (!insertResult.ok) {
    if (insertResult.code === "conflict") {
      await verifyPasswordDummy(password);
      return { ok: false, error: GENERIC_AUTH_ERROR };
    }
    console.error("register: insert rejected");
    return { ok: false, error: GENERIC_REGISTER_ERROR };
  }

  try {
    const token = await signSession(insertResult.value.id);
    const cookieHeader = await setSessionCookie(token, request);
    return { ok: true, cookieHeader: typeof cookieHeader === "string" ? cookieHeader : undefined };
  } catch {
    console.error("register: session creation failed");
    return { ok: false, error: GENERIC_REGISTER_ERROR };
  }
}

export async function loginAccount(
  data: CredentialsInput,
  request: Request,
): Promise<AuthResponse> {
  const email = normalizeEmail(data?.email);
  const password = typeof data?.password === "string" ? data.password : "";

  if (!email || !password) {
    await verifyPasswordDummy(password);
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }

  const rateError = await rateLimitCheck("login", request, email);
  if (rateError) {
    return { ok: false, error: rateError };
  }

  const userResult = await findUserByEmail(email);
  if (!userResult.ok) {
    console.error("login: user lookup failed");
    await verifyPasswordDummy(password);
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }

  if (!userResult.value) {
    await verifyPasswordDummy(password);
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }

  const result: VerifyPasswordResult = await verifyPassword(password, userResult.value.password_hash);
  if (!result.valid) {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }

  if (result.needsRehash) {
    const newHash = await hashPassword(password);
    const updateResult = await updateUserPasswordHash(userResult.value.id, newHash);
    if (!updateResult.ok) {
      console.warn("login: failed to rehash password");
    }
  }

  try {
    const token = await signSession(userResult.value.id);
    const cookieHeader = await setSessionCookie(token, request);
    return { ok: true, cookieHeader: typeof cookieHeader === "string" ? cookieHeader : undefined };
  } catch {
    console.error("login: session creation failed");
    return { ok: false, error: GENERIC_LOGIN_ERROR };
  }
}

export async function logoutAccount(request: Request): Promise<LogoutResponse> {
  const cookieHeader = await clearSessionCookie(request);
  return { ok: true, cookieHeader: typeof cookieHeader === "string" ? cookieHeader : undefined };
}

export async function quotaState(
  _input: CheckQuotaInput,
  request: Request,
): Promise<CheckQuotaResponse> {
  const identity = await currentQuotaIdentity(request);
  return checkQuota(identity);
}

export async function sessionState(
  input: SessionInput,
  request: Request,
): Promise<SessionResponse> {
  try {
    const token = input?.token ?? (await readSessionToken(request));
    if (!token) {
      return { ok: false, loggedIn: false, isPremium: false, plan: "free", error: "Not authenticated" };
    }

    const userId = await verifySession(token);
    if (!userId) {
      return { ok: false, loggedIn: false, isPremium: false, plan: "free", error: "Not authenticated" };
    }

    const userResult = await findUserById(userId);
    if (!userResult.ok || !userResult.value) {
      console.error("session: user lookup failed");
      return { ok: false, loggedIn: false, isPremium: false, plan: "free", error: "Session unavailable" };
    }

    const user = userResult.value;
    const identity = await currentQuotaIdentity(request);
    const quotaResult = await checkQuota(identity);

    return {
      ok: true,
      loggedIn: true,
      email: user.email,
      isPremium: user.plan === "premium",
      plan: user.plan,
      user: {
        id: user.id,
        email: user.email,
        plan: user.plan,
        credits: user.credits,
        created_at: user.created_at,
      },
      quota: quotaResult,
    };
  } catch {
    console.error("session: lookup failed");
    return { ok: false, loggedIn: false, isPremium: false, plan: "free", error: "Session unavailable" };
  }
}

export async function upgradeAccount(
  input: SetPremiumInput,
  request: Request,
): Promise<SetPremiumResponse> {
  const code = typeof input?.code === "string" ? input.code.trim() : "";
  const bypassCode = process.env.PREMIUM_BYPASS_CODE?.trim() ?? "";

  if (!code || !bypassCode || !safeEqual(code, bypassCode)) {
    const rateError = await rateLimitCheck("premium", request);
    if (rateError) {
      return { ok: false, error: rateError };
    }
    return { ok: false, error: "Invalid premium code" };
  }

  const token = await readSessionToken(request);
  if (!token) {
    return { ok: false, error: "Not authenticated" };
  }

  const userId = await verifySession(token);
  if (!userId) {
    return { ok: false, error: "Not authenticated" };
  }

  const result = await setUserPlan(userId, "premium");
  if (!result.ok) {
    return { ok: false, error: "Failed to upgrade account" };
  }

  return { ok: true };
}

export async function premiumStatusFor(userId: string): Promise<Plan> {
  const userResult = await findUserById(userId);
  if (!userResult.ok || !userResult.value) {
    return "free";
  }
  return userResult.value.plan;
}

/** Generate a reset token: HMAC(email + expiry, secret) */
async function generateResetToken(email: string, secret: Uint8Array<ArrayBuffer>): Promise<string> {
  const expiry = Date.now() + RESET_TOKEN_TTL_MS;
  const payload = email + ":" + expiry;
  const mac = await hmacHexWith(secret, payload);
  return payload + "." + mac;
}

/** Verify a reset token and return the email if valid */
async function verifyResetToken(token: string, secret: Uint8Array<ArrayBuffer>): Promise<string | null> {
  try {
    const dot = token.lastIndexOf(".");
    if (dot <= 0) return null;
    const payload = token.slice(0, dot);
    const mac = token.slice(dot + 1);
    const expected = await hmacHexWith(secret, payload);
    if (!safeEqual(mac, expected)) return null;
    const parts = payload.split(":");
    if (parts.length !== 2) return null;
    const email = parts[0];
    const expiry = Number.parseInt(parts[1], 10);
    if (!Number.isFinite(expiry) || Date.now() > expiry) return null;
    return email;
  } catch {
    return null;
  }
}

import { hmacHexWith, sessionSecret } from "./auth";

export async function forcePasswordReset(
  input: ForceResetInput,
  _request: Request,
): Promise<ForceResetResponse> {
  const email = normalizeEmail(input?.email);
  if (!email) {
    return { ok: false, error: "Email is required" };
  }

  const userResult = await findUserByEmail(email);
  if (!userResult.ok || !userResult.value) {
    return { ok: true, token: "" };
  }

  const secret = sessionSecret();
  const token = await generateResetToken(email, secret);

  const db = activeDriver();
  if (db === "d1") {
    await ensureD1Schema();
    const runner = await d1Runner();
    await runner.query(
      "INSERT INTO password_resets (email, token, expires_at) VALUES (?, ?, ?)",
      [email, token, new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString()],
    );
  } else if (db === "neon") {
    await ensureSchema();
    const runner = await neonRunner();
    await runner.query(
      "INSERT INTO password_resets (email, token, expires_at) VALUES ($1, $2, $3)",
      [email, token, new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString()],
    );
  } else {
    memoryPasswordResets.set(token, { email, expiresAt: Date.now() + RESET_TOKEN_TTL_MS });
  }

  try {
    await recordLedgerEntry({
      userId: userResult.value.id,
      amount: 0,
      type: "password_reset",
      referenceId: token,
    });
  } catch {
    // Ledger entry failure must not block the reset flow
  }

  return { ok: true, token };
}

export async function resetPassword(
  input: ResetPasswordInput,
  _request: Request,
): Promise<ResetPasswordResponse> {
  const token = typeof input?.token === "string" ? input.token.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";

  if (!token || !password) {
    return { ok: false, error: "Token and password are required" };
  }

  if (password.length < 8 || password.length > MAX_PASSWORD_LENGTH) {
    return { ok: false, error: "Password must be between 8 and " + MAX_PASSWORD_LENGTH + " characters" };
  }

  const secret = sessionSecret();
  const email = await verifyResetToken(token, secret);
  if (!email) {
    return { ok: false, error: "Invalid or expired reset token" };
  }

  const userResult = await findUserByEmail(email);
  if (!userResult.ok || !userResult.value) {
    return { ok: false, error: "Invalid or expired reset token" };
  }

  const db = activeDriver();
  if (db === "d1") {
    await ensureD1Schema();
    const runner = await d1Runner();
    const rows = await runner.query("DELETE FROM password_resets WHERE token = ? RETURNING id", [token]);
    if (!rows.length) return { ok: false, error: "Invalid or expired reset token" };
  } else if (db === "neon") {
    await ensureSchema();
    const runner = await neonRunner();
    const rows = await runner.query("DELETE FROM password_resets WHERE token = $1 RETURNING id", [token]);
    if (!rows.length) return { ok: false, error: "Invalid or expired reset token" };
  } else {
    if (!memoryPasswordResets.has(token)) return { ok: false, error: "Invalid or expired reset token" };
    memoryPasswordResets.delete(token);
  }

  const newHash = await hashPassword(password);
  const updateResult = await updateUserPasswordHash(userResult.value.id, newHash);
  if (!updateResult.ok) {
    return { ok: false, error: "Failed to reset password" };
  }

  return { ok: true };
}

import { activeDriver, ensureD1Schema, ensureSchema, d1Runner, neonRunner, memoryStore, memoryPasswordResets } from "./db";
