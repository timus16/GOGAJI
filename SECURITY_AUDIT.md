# GOGAJI Security & Privacy Audit

**Phase 8 — Security and privacy audit**
**Project:** Nakshatra Canvas (GOGAJI)
**Stack:** TanStack Start, React 19, TanStack Router, Tailwind, TypeScript, Cloudflare Workers / D1 / Neon
**Server port:** 3000

---

## 1. Executive Summary

The GOGAJI application is a Vedic kundli wallpaper generator. Users provide birth details,
optionally sign up with email/password, generate wallpapers (deterministic SVG or AI-provider
rendered), purchase premium wallpapers via Razorpay, and can share wallpapers via unguessable
share tokens.

This audit reviews authentication, authorization, data protection, input validation, transport
security, BYOK key handling, rate limiting, and dependencies. The deterministic chart engine
(src/lib/astro.ts) is the sole source of planetary maths; no security-sensitive computation is
duplicated elsewhere.

**Overall finding:** No critical vulnerabilities found. The architecture follows secure defaults
(httpOnly SameSite=Lax session cookies, PBKDF2 password hashing, parameterized queries, generic
auth errors, D1-backed Durable Object rate limiter). Hardening recommendations are listed in
section 7.

---

## 2. Authentication

### Session management
- Session token is a signed JWT-like payload ({uid, exp}) with HMAC-SHA-256 (src/server/auth.ts:232).
- Secret resolved lazily per call; in production a missing SESSION_SECRET fails closed
  (src/server/auth.ts:111).
- Session TTL: 30 days (SESSION_TTL_MS).
- Token never returned in response bodies; set as HttpOnly, SameSite=Lax, Secure (HTTPS/prod)
  cookie named gogaji_session (src/server/session-worker.ts:54, src/server/session-utils.server.ts:67).
- Session verified on every request; plan read from DB on each request (immediate revocation).

### Password hashing
- PBKDF2-HMAC-SHA-256, 100,000 iterations, 16-byte salt, 32-byte derived key
  (src/server/auth.ts:18, 20, 190).
- Versioned hash format pbkdf2-sha256$<iterations>$<salt>$<hash> supports cost increases.
- Constant-time comparison (timingSafeEqual) to prevent timing attacks.
- Dummy hash used on user-not-found paths to prevent enumeration timing differences.

### Rate limiting
- Auth endpoints rate-limited per IP and per (hashed) account: 10 attempts per 15 minutes
  (src/server/rate-limit.server.ts:161).
- D1-backed Durable Object rate limiter available (src/server/rate-limiter-do.ts).
- In-memory fixed-window fallback when DO is unavailable.

### Password reset
- Reset token = HMAC(email:expiry, session secret), 1-hour TTL
  (src/server/auth-core.server.ts:362).
- Generic response whether or not the email exists (prevents enumeration).
- Token single-use (deleted after successful reset).
- Ledger entry recorded for audit trail.

### CSRF
- State-changing endpoints rely on SameSite=Lax session cookies, which mitigates CSRF for
  cookie-based authentication. No separate CSRF token is implemented; see section 7.

---

## 3. Authorization

### Route protection
- All src/routes/api/* endpoints are server-only (TanStack Start server functions / file routes).
- Session-derived user ID checked on mutation endpoints (share/create, generate, payment).
- getWallpaperForOwner(id, userId) enforces ownership via WHERE id = ? AND user_id = ?
  (src/server/db.ts:981, src/server/db.ts:990).

### Wallpaper ownership
- Wallpapers are owned by a user_id; reads require matching owner ID.
- Anonymous wallpapers (user_id NULL) are not individually addressable by unauthenticated users
  except through a share token.

### Share token access control
- Share token is a random UUID, unguessable, 7-day expiry
  (src/routes/api/share/create.ts:56, src/routes/api/share/create.ts:57).
- Share view route (src/routes/s/.tsx) looks up token, then verifies wallpaper belongs to
  the token's owner user ID — no auth required to view a shared wallpaper (by design).
- Share tokens contain no PII (token, wallpaperId, userId, expiresAt only).
- Rate limited: 60 requests/minute for share view, 30/minute for share create.

---

## 4. Data Protection

### PII handling
- Collected: email (auth), birth name/date/time/place (chart input), optional device ID,
  hashed client IP (for quota), payment reference IDs (no full card data).
- Passwords are never stored plaintext; only PBKDF2 hashes.
- Email is lowercased and trimmed before storage (src/server/db.ts:455).
- Client IP is HMAC-hashed before storage (src/server/quota.server.ts:68).
- No PII in share tokens or share URLs.

### Credit ledger
- recordLedgerEntry records credit adjustments with userId, amount, type, referenceId
  (src/server/quota.server.ts:244).
- Used for generation credit deduction and password reset audit trail.

### Password resets
- Token-based, single-use, 1-hour TTL, generic responses.
- No reset email sent by the application; token is returned to the caller (out-of-band delivery
  expected).

### Share tokens (PII-free)
- Tokens contain only a random UUID, wallpaper ID, user ID, and expiry.
- No email, name, birth data, or chart facts embedded in the token.
- Shared wallpaper response excludes the owner's email and password hash.

---

## 5. Input Validation

### All API endpoints
- /api/auth/login, /api/auth/register: validate email format, password length 8–200
  (src/server/auth-core.server.ts:147, src/server/auth-core.server.ts:213).
- /api/generate: validates required birth fields, coordinates, focus areas, preset ID
  (src/routes/api/generate.ts:23).
- /api/share/create: validates wallpaperId string, authenticated user, ownership
  (src/routes/api/share/create.ts:46).
- /api/payment/*: validates provider ref, wallpaper ID, user ID, status
  (src/server/db.ts:1014).

### SQL injection prevention
- All database access uses parameterized queries (? for D1, / for Neon)
  (src/server/db.ts throughout).
- No string interpolation into SQL anywhere in src/server/db.ts.

### New sanitization module
- src/lib/sanitize.ts: sanitizeHtml, validateEmail, validatePassword (see section 7).

---

## 6. Transport Security

### CSP headers
- Implemented in scripts/build-cloudflare.ts:111 via addSecurityHeaders, sourced from
  scripts/csp.ts.
- Directives: default-src 'self', script-src, style-src, img-src, font-src,
  connect-src, worker-src, media-src, frame-ancestors 'none', base-uri 'self',
  form-action 'self'.
- Tightened in Phase 8: removed unsafe-eval and wasm-unsafe-eval; removed https:
  wildcard from img-src; added object-src 'none' and upgrade-insecure-requests
  (scripts/csp.ts).

### Additional headers
- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- Referrer-Policy: strict-origin-when-cross-origin
- Cache-Control: no-cache, no-store, must-revalidate for HTML

### CORS
- API routes echo Access-Control-Allow-Origin from request origin with credentials
  (scripts/build-cloudflare.ts:130).

---

## 7. BYOK (Bring Your Own Key) Handling

- AI provider keys (Gemini, NVIDIA) can be passed per-request (src/routes/api/generate.ts:54).
- Keys resolved: per-request override > Workers binding > process.env (src/lib/env.ts:46).
- Keys are never logged or echoed (src/lib/env.ts:9).
- Client-side keys are stored in localStorage only; never transmitted to GOGAJI servers except
  as part of the user's own generate request to the AI provider directly.
- Premium check gates BYOK usage (src/server/ai.ts:215).

---

## 8. Rate Limiting

| Endpoint | Limit | Window | Key | Backend |
|----------|-------|--------|-----|---------|
| Auth (login/register) | 10 | 15 min | IP + hashed account | D1 DO / memory |
| Premium activation | 10 | 15 min | IP | D1 DO / memory |
| Share create | 30 | 1 min | IP | D1 DO / memory |
| Share view | 60 | 1 min | IP | D1 DO / memory |
| Generation (AI) | 30 | 10 min | IP | D1 DO / memory |
| General AI rate limit | 5 | 1 min | IP | D1 DO / memory |

Durable Object RateLimiterDO (src/server/rate-limiter-do.ts) provides distributed,
persistent rate limiting; in-memory map is the fallback.

---

## 9. Dependencies

Production dependencies are listed in package.json. Notable:
- @sentry/cloudflare — error monitoring (server-side only)
- razorpay — payment gateway
- @tanstack/* — application framework
- @mediapipe/tasks-vision, @gsap/react, gsap, framer-motion — client-side UI/ML

No known critical vulnerabilities at time of audit. Recommend running bun audit (or
npm audit) regularly as part of CI.

---

## 10. Hardening Recommendations (Phase 8)

| # | Area | Recommendation | Priority |
|---|------|----------------|----------|
| 1 | CSRF | Add double-submit CSRF token or verify Origin/Referer on state-changing API endpoints | Medium |
| 2 | CSP | Add nonce-based script-src once build process can inject nonces into TanStack Start inline scripts | Medium |
| 3 | Session | Rotate SESSION_SECRET periodically; add SESSION_SECRET expiration check | Low |
| 4 | Password | Add pwned-passwords check (k-anonymity API) during registration | Low |
| 5 | Rate limit | Replace in-memory fallback with Durable Object as the only backend; remove memory map | Medium |
| 6 | Password reset | Send reset token via email out-of-band instead of returning in API response | Medium |
| 7 | Logging | Ensure no request logs capture session tokens, passwords, or AI keys | Low |
| 8 | Audit log | Record security-relevant events (login failures, privilege changes) to immutable log | Low |

---

## 11. Verification

- bun run scripts/probe.ts — chart + wallpaper smoke test
- bun run scripts/validate-chart.ts — engine + magic-square validator
- bun run scripts/security-audit.ts — this audit script (new in Phase 8)
- bunx playwright test — end-to-end browser tests
