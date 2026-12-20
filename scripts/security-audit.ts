/**
 * GOGAJI Security Audit Script
 *
 * Checks for common security issues across the codebase:
 * - Hardcoded secrets in source code
 * - Missing CSRF protection on state-changing endpoints
 * - Proper cookie flags (HttpOnly, Secure, SameSite)
 * - Rate limiting on auth endpoints
 * - PII leakage in API responses
 *
 * Prints findings and exits with code 1 if any findings are present.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = process.cwd();
const EXCLUDE_DIRS = new Set(["node_modules", ".git", "dist", ".tanstack", ".next", "playwright-report", "test-results"]);
const TS_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs"]);

interface Finding {
  severity: "critical" | "high" | "medium" | "low" | "info";
  file: string;
  line?: number;
  message: string;
  rule: string;
}

const findings: Finding[] = [];

function add(severity: Finding["severity"], file: string, message: string, rule: string, line?: number) {
  const rel = file.startsWith(ROOT) ? file.slice(ROOT.length + 1) : file;
  findings.push({ severity, file: rel, line, message, rule });
}

function walkDir(dir: string, callback: (file: string) => void): void {
  let entries: any[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (EXCLUDE_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkDir(full, callback);
    } else if (entry.isFile() && TS_EXTENSIONS.has(extname(entry.name))) {
      callback(full);
    }
  }
}

function readLines(file: string): string[] {
  try {
    return readFileSync(file, "utf8").split(/\r?\n/);
  } catch {
    return [];
  }
}

function isApiRoute(file: string): boolean {
  return file.includes("/api/") || file.includes("\\api\\");
}

function isAuthRoute(file: string): boolean {
  return file.includes("/api/auth/") || file.includes("\\api\\auth\\");
}

/**
 * 1. Hardcoded secrets: look for API keys, secrets, tokens hardcoded as string literals.
 */
function checkHardcodedSecrets(file: string, lines: string[]): void {
  const secretPatterns = [
    /sk_live_[0-9a-zA-Z]{20,}/,
    /sk_test_[0-9a-zA-Z]{20,}/,
    /AIza[0-9A-Za-z\-_]{35,}/,
    /[0-9a-zA-Z\-_]{24,}\.[0-9a-zA-Z\-_]{6,}\.[0-9a-zA-Z\-_]{27,}/,
    /secret[_-]?key["'\s]*[:=]["'\s]*[A-Za-z0-9+/=]{20,}/i,
    /api[_-]?key["'\s]*[:=]["'\s]*[A-Za-z0-9+/=]{20,}/i,
    /SESSION_SECRET["'\s]*[:=]["'\s]*[A-Za-z0-9+/=]{8,}/i,
  ];
  const envVarNames = new Set([
    "SESSION_SECRET", "DATABASE_URL", "GEMINI_API_KEY", "NVIDIA_API_KEY", "OPENROUTER_API_KEY",
    "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "PREMIUM_BYPASS_CODE",
  ]);
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) return;
    if (/process\.env\[|import\.meta\.env/.test(trimmed)) return;
    for (const pat of secretPatterns) {
      if (pat.test(trimmed)) {
        const varMatch = trimmed.match(/([A-Z_]{3,})\s*[:=]/);
        const varName = varMatch ? varMatch[1] : "";
        if (envVarNames.has(varName)) continue;
        add("high", file, `Possible hardcoded secret at line ${idx + 1}`, "hardcoded-secret", idx + 1);
        break;
      }
    }
  });
}

/**
 * 2. CSRF protection: state-changing endpoints should verify SameSite cookies or CSRF token.
 */
function checkCsrfProtection(file: string, lines: string[]): void {
  const joined = lines.join("\n");
  if (!isApiRoute(file)) return;
  const hasStateChanging = /method:\s*["'](POST|PUT|DELETE|PATCH)["']|handlers:\s*\{[^}]*(POST|PUT|DELETE|PATCH)/i.test(joined);
  const hasCsrfCheck = /csrf|xsrf|double.?submit|synchronizer.?token/i.test(joined);
  if (hasStateChanging && !hasCsrfCheck) {
    add("medium", file, "State-changing endpoint with no visible CSRF protection (relying on SameSite=Lax session cookie only)", "missing-csrf");
  }
}

/**
 * 3. Cookie flags: check session-helpers and session-worker for HttpOnly, Secure, SameSite.
 */
function checkCookieFlags(file: string, lines: string[]): void {
  const joined = lines.join("\n");
  if (!/setSessionCookie|setCookie|SESSION_COOKIE/.test(joined)) return;
  const hasHttpOnly = /httpOnly|HttpOnly/.test(joined);
  const hasSecure = /secure|Secure/.test(joined);
  const hasSameSite = /sameSite|SameSite/.test(joined);
  if (!hasHttpOnly) add("high", file, "Session cookie missing HttpOnly flag", "cookie-flags");
  if (!hasSecure) add("medium", file, "Session cookie missing Secure flag", "cookie-flags");
  if (!hasSameSite) add("medium", file, "Session cookie missing SameSite flag", "cookie-flags");
}

/**
 * 4. Rate limiting on auth endpoints.
 */
function checkAuthRateLimit(file: string, lines: string[]): void {
  const joined = lines.join("\n");
  if (!isAuthRoute(file)) return;
  const hasRateLimit = /checkAuthRateLimit|checkRateLimit|consumeAuthAttempt/.test(joined);
  if (!hasRateLimit) {
    add("high", file, "Auth endpoint with no rate limiting", "missing-rate-limit");
  }
}

/**
 * 5. PII leakage in API responses.
 */
function checkPiiLeakage(file: string, lines: string[]): void {
  const joined = lines.join("\n");
  const isResponse = /new Response\(|return json\(|Response\.json/.test(joined);
  if (!isResponse) return;
  const piiFields = /email|password_hash|user_name|phone|address/i;
  if (piiFields.test(joined)) {
    const linesWithPii = lines.filter((l) => piiFields.test(l) && !/SELECT|INSERT|UPDATE|WHERE|password_hash|FROM|into|VALUES/i.test(l));
    if (linesWithPii.length > 0) {
      add("medium", file, "API response may include PII fields (email, user_name, etc.)", "pii-leakage");
    }
  }
}

/**
 * 6. Check for eval / innerHTML / dangerous DOM APIs in client code.
 */
function checkDangerousApis(file: string, lines: string[]): void {
  const joined = lines.join("\n");
  if (/eval\(|innerHTML\s*=|document\.write/.test(joined)) {
    add("medium", file, "Potentially dangerous API usage (eval, innerHTML, document.write)", "dangerous-api");
  }
}

function main(): void {
  walkDir(ROOT, (file) => {
    const lines = readLines(file);
    checkHardcodedSecrets(file, lines);
    checkCsrfProtection(file, lines);
    checkCookieFlags(file, lines);
    checkAuthRateLimit(file, lines);
    checkPiiLeakage(file, lines);
    checkDangerousApis(file, lines);
  });

  if (findings.length === 0) {
    console.log("SECURITY AUDIT: No findings. All checks passed.");
    process.exit(0);
  }

  const bySeverity: Record<string, Finding[]> = {};
  for (const f of findings) {
    (bySeverity[f.severity] ??= []).push(f);
  }

  const order: Finding["severity"][] = ["critical", "high", "medium", "low", "info"];
  for (const sev of order) {
    const items = bySeverity[sev];
    if (!items) continue;
    console.log(`\n[${sev.toUpperCase()}] ${items.length} finding(s):`);
    for (const f of items) {
      const loc = f.line ? `${f.file}:${f.line}` : f.file;
      console.log(`  - [${f.rule}] ${loc}: ${f.message}`);
    }
  }

  console.log(`\nTotal findings: ${findings.length}`);
  process.exit(1);
}

main();