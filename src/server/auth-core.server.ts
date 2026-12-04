import {
  hashPassword,
  verifyPassword,
  verifyPasswordDummy,
  signSession,
  verifySession,
  randomId,
  safeEqual,
  MAX_PASSWORD_LENGTH,
} from "./auth";
import {
  findUserByEmail,
  findUserById,
  insertUser,
  setUserPlan,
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

const GENERIC_AUTH_ERROR = "Invalid email or password";
const GENERIC_LOGIN_ERROR = "Login failed. Please try again.";
const GENERIC_REGISTER_ERROR = "Registration failed. Please try again.";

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

  const valid = await verifyPassword(password, userResult.value.password_hash);
  if (!valid) {
    return { ok: false, error: GENERIC_AUTH_ERROR };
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