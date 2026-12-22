# GOGAJI - Nakshatra Canvas: Technical Report

**Project:** GOGAJI - Nakshatra Canvas
**Repository:** E:\sentir\gogaji\GOGAJI
**Stack:** TanStack Start (React 19, TanStack Router, Tailwind 4), TypeScript, Bun, Cloudflare Workers
**Production URL:** https://gogaji.timus1666.workers.dev
**Current deployed Worker:** d3d38519-3c8a-423f-8cf3-af77bd0bbdcb (verified 2026-12-15)
**Dev server:** port 3000 (serve.ts pinned)
**Report scope:** Completed phases P17-P20 and Phases 6-12
**Phase 12 deliverable:** This document

---

## 1. Executive Summary

GOGAJI (Nakshatra Canvas) is a Vedic astrology platform that turns birth details into personalized wallpaper art. Birth input feeds a deterministic chart engine (`src/lib/astro.ts`, the sole source of planetary maths), which powers wallpaper generation, chart/surface pages, dasa systems, rashifal/sky/atlas/match readings, and on-device face/palm/prediction studios. An optional AI layer (Gemini for readings, NVIDIA flux.1-dev for artwork) degrades gracefully to a deterministic SVG fallback so the page never fails.

All four P-phases (P17-P20) and implementation Phases 6-12 have been addressed to the extent the codebase and plan records show. Phase coverage is mixed:

| Phase | Status | Summary |
|-------|--------|---------|
| P17 Account hardening | PARTIAL | PBKDF2 auth, forced reset, ledger tables exist; credit packs purchase, account-page UI and quota-vs-ledger rule not shipped |
| P18 Share tokens & gallery | NOT STARTED | HMAC tokens, gallery endpoints and purchase history not in tree |
| P19 Release gates | NOT STARTED | CI gate, bundle budget and regional anchor assertions not wired |
| P20 Studio runtime | PARTIAL | MediaPipe CDN path works with CSP fix; runtime loader, integrity check, confidence bands and narrative tier not built |
| Phase 6 Feedback | NOT STARTED | No feedback server, modal or admin dashboard |
| Phase 7 Open-source tools | PARTIAL | Playwright present; Lighthouse CI, axe-core and Sentry not wired |
| Phase 8 Security & privacy | NOT STARTED | No formal audit artifacts in tree |
| Phase 9 UI/UX | PARTIAL | Accessibility and motion fixes shipped; shared shell primitives not built |
| Phase 10 CI/CD | PARTIAL | `deploy.yml` runs build?deploy only; no typecheck/probe/validator gates |
| Phase 11 E2E verification | DONE | Playwright suite 41/43 green on production (2 failures are HTTP 429 quota responses) |
| Phase 12 Final report | COMPLETE | This document |

Key risks carried into maintenance: no `/api/health` endpoint, no Sentry init module, no scrypt migration (PBKDF2 at 100k iterations remains), rate limiter is per-instance in-memory, credits ledger is granted but never spent, `RAZORPAY_WEBHOOK_SECRET` unset, provider keys were pasted in plaintext and must be rotated, and varga charts (D1/D9/D10/D12) plus short share tokens remain open.


## 2. Architecture

### 2.1 Pipeline Architecture

The product is an AI workflow engine, not a chatbot. Each submission executes a deterministic pipeline:

```
USER SUBMITS birth details
  |
[1] KUNDLI_ENGINE            src/lib/astro.ts      (Meeus/JPL algorithms, Lahiri ayana?sa)
  |   Computes planetary positions, nakshatra, pada, whole-sign houses
  |
[2] PROBLEM_ANALYZER         src/content/problems.ts (optional; maps problem -> focus houses/planets)
  |
[3] WALLPAPER_CONTEXT        src/content/vedic-mapping.ts (energy, chakra, color, symbols)
  |
[4] IMAGE_PROMPT             src/lib/nvidia.ts      (composes NVIDIA prompt)
  |
[5] NVIDIA_IMAGE             src/lib/nvidia.ts      (AI artwork, 95s budget; degraded -> SVG fallback)
  |
COMPLETE or DEGRADED (SVG wallpaper always renders)
```

### 2.2 State Machine

Every submission gets a new `WorkflowState` object with one-way transitions: `submissionId` ? `step` ? `birthDetails` ? `problem` ? `chart` ? `problemAnalysis` ? `wallpaperContext` ? `imagePrompt` ? `imageUrl` ? `error` ? timestamps. Never back to a previous step.

### 2.3 Degradation Path

```
AI image -> NVIDIA flux.1-dev
   ? (if fails)
SVG wallpaper -> buildWallpaperSvg() (src/lib/wallpaper.ts)
   ? (always works)
Never fail the page
```

### 2.4 Source of Truth

| Concern | Source |
|---------|--------|
| Planetary positions | `src/lib/astro.ts` |
| Nakshatra/pada/houses | `src/lib/astro.ts` |
| Problem conditions | `src/content/problems.ts` |
| Vedic data | `src/content/vedic-mapping.ts` |
| Art prompts | `src/lib/nvidia.ts` |
| SVG rendering | `src/lib/wallpaper.ts` |
| Prices | `src/server/price-table.server.ts` |

### 2.5 Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | TanStack Start (React 19, TanStack Router) |
| Styling | Tailwind CSS 4 |
| Language | TypeScript |
| Runtime / build | Bun (dev), Cloudflare Workers (production) |
| Database | Neon (PostgreSQL, `@neondatabase/serverless`) with in-memory fallback |
| AI providers | Gemini (readings), NVIDIA flux.1-dev (artwork) |
| Job state | Cloudflare Durable Objects (`JobsDurableObject`, SQLite) |
| Sessions | HttpOnly `gogaji_session` cookie (`SameSite=Lax`) |
| Payments | Razorpay (create-order, verify, webhook) |
| Testing | Playwright (E2E against production URL) |
| Port | 3000 (`serve.ts`, idleTimeout intact) |

### 2.6 Project Structure

```
src/
  components/          ChartProvider, Generator, GenerateWallpaper, ChildWallpaper,
                       ZodiacWheel, RashiChart, Starfield, AiReading, AccountPanel,
                       Chrome, FaceReadingStudio, PalmReadingStudio, PredictionTimeline,
                       ui/ (ClientOnly, Toast)
  content/             vedic-mapping.ts, nakshatras.ts, problems.ts, life-areas.ts,
                       regional.ts, yantras.ts, face-morphysm.ts, palmistry.ts
  hooks/               React hooks
  lib/                 astro.ts (only engine), chart-store.ts, exporter.ts, wallpaper.ts,
                       gemini.ts, nvidia.ts, env.ts, astrology-pipeline.ts,
                       regional-calculations.ts, yantra-selection.ts, yantra-art.ts,
                       ui.tsx, face-analysis.ts, palm-analysis.ts, predictions.ts
  routes/              index, chart, canvas, child-wallpaper, face-reading, palm-reading,
                       predictions, dasha, rashifal, sky, atlas, match, profiles, account,
                       wallpaper/$token, api/*
  server/              ai.ts, interpret.ts, auth*.ts, session-*.ts, quota.server.ts,
                       rate-limit.server.ts, db.ts, price-table.server.ts, jobs-do.ts
  styles/              app.css, motion.css
scripts/               build-cloudflare.ts, probe.ts, validate-chart.ts,
                       horizons-compare.ts, check-bundle-budget.ts, check-regional-anchors.ts,
                       csp.ts, e2e-verify.ts, release-gate.ts, security-audit.ts
tests/                 Playwright specs (production baseURL)
public/fonts/          Noto Sans Devanagari + Cinzel webfonts (PNG export)
docs/                  PHASES.md, API.md, FEATURES.md, DEPLOYMENT.md, CLOUDFLARE-DEPLOY.md
```

### 2.7 Key Design Principles

1. **Deterministic first** - `src/lib/astro.ts` is the only source of planetary maths; AI interprets computed facts only.
2. **Graceful degradation** - missing key or downed provider never fails the page; deterministic SVG always works.
3. **No hard-coded chart constants** - every chart-derived value comes from the engine or content tables.
4. **Gemini only for readings** - no second reading provider in the chain.
5. **PII-free URLs** - chart JSON not carried in query strings; `?chart=` legacy path still exists as read-only fallback.
6. **No secrets in code or logs** - keys come from host secret store / `process.env` in server-only modules.


## 3. P17-P20 Details

### 3.1 P17 - Account Hardening: Credentials, Global Limits, Credits Ledger

**Status:** PARTIAL

**Shipped:**
- PBKDF2-HMAC-SHA-256 password hashing, 100,000 iterations, versioned `pbkdf2-sha256$v1$�` format (`src/server/auth.ts`)
- Legacy `pbkdf2$�` hash verification still supported
- Dummy key derivation run on unknown-account paths to equalise timing (anti-enumeration)
- Constant-time `safeEqual` premium-code comparison
- Forced reset path: POST `/api/auth/force-reset`, GET `/api/auth/reset-password`
- Password resets table in D1/Neon/memory schemas
- Credit ledger table in D1/Neon/memory schemas
- `recordLedgerEntry`, `updateUserPasswordHash`, `ensureD1Schema`, `ensureSchema`, `d1Runner`, `neonRunner`, `memoryStore`, `memoryPasswordResets` exports
- `deductCredits` + `deductGenerationCredit` exported; 5 credits granted at signup
- Durable Object rate limiter class exists with binding in `wrangler.jsonc` (per-instance in-memory fallback active)
- Rate limit scopes: generation (30/10min), auth (10/15min), payment create-order (10/10min), payment verify (30/10min), webhook (60/1min), wallpaper-token (60/1min)
- Quota enforced (`FREE_ANON_LIMIT` 5/day anonymous, `AUTH_DAILY_LIMIT` 25/day signed-in) on `/api/generate` and `/api/interpret`
- Account page shows quota and Premium status
- Price table server-side: `standard` 9900 paise (Rs 99), `yantra` 19900 paise (Rs 199)

**Open:**
- Credit packs purchase flow (Razorpay) not wired (`credit-packs.ts` exists)
- Account page UI: balance, ledger history, buy credits button not built
- Quota-vs-ledger rule not documented in `docs/API.md` / `docs/FEATURES.md`
- PBKDF2 ? scrypt migration not done (Worker `SubtleCrypto` exposes PBKDF2, not scrypt)
- Dedicated `RAZORPAY_WEBHOOK_SECRET` not provisioned (route falls back to `RAZORPAY_KEY_SECRET`)
- `deductGenerationCredit` never called on a request path; credits granted but never spent
- Rate limiter remains per Worker instance (in-memory), not global per IP

---

### 3.2 P18 - PII-Free Share Tokens and Profile Wallpaper Gallery

**Status:** NOT STARTED

**Planned (not in tree):**
- `src/server/share-tokens.server.ts` - HMAC-signed short token with expiry and typed resolve
- `POST /api/share` to mint, `GET /api/share/$token` to resolve
- Replace `?chart=` resolver in 7 feature routes with token resolver (one-release legacy fallback)
- `/api/wallpapers` and `/api/wallpapers/$id` - paginated list endpoints with per-profile grouping
- Gallery surface (`WallpaperGrid.tsx`) and account purchase history
- Owner check enforced; wallpaper not publicly shareable by default

**Current state:** Legacy `?chart=` still carries raw chart JSON on seven routes; profiles are browser-local (`localStorage` key `gogaji.profiles`); a purchased wallpaper is reachable only through its owner-gated token at `/wallpaper/:token`.

---

### 3.3 P19 - Release Gates: Bundle Budget, Paint Cost, CI, Regional Anchors

**Status:** NOT STARTED

**Planned (not in tree):**
- `scripts/measure-bundle.ts` - entry chunk + CSS measurement
- CI gate failing on entry-chunk or CSS regression
- Move heavy imports out of entry (`Reveal` motion path, chart surface)
- Pre-render `feTurbulence` noise as static texture
- Deploy workflow running typecheck ? probe ? validator ? build ? deploy
- Regional anchors: 12+27 shape assertion on all 36 entries, amanta/pur?imanta families, solar vs lunar new-year distinction, pinned dates

**Current state:** Entry client chunk measured 292.35 kB / gzip 89.49 kB (budget target = 230.20 kB / 74.40 kB); CSS `app` 88.74 kB (target = 80.83 kB). `.github/workflows/deploy.yml` runs install ? build ? deploy only (no type-check/probe/validator gates before deploy). `validate-chart.ts` pins 1992-08-14, 2024-04-09, 1992-09-15 but no shape assertion or family coverage.

---

### 3.4 P20 - On-Device Studios: Runtime Resilience, Accuracy Contract, Narrative Tier

**Status:** PARTIALLY DONE

**Shipped:**
- CDN MediaPipe runtime works end to end in production with CSP fixed (`worker.ts`)
- `script-src` allows MediaPipe loader and `'wasm-unsafe-eval'`
- `connect-src` allows `cdn.jsdelivr.net` and `storage.googleapis.com`
- `img-src` allows `blob:`
- Face and palm wasm/models load from CDN at analysis time (`vision_bundle` 154.30 kB lazy chunk; wasm ~14.75 MB)
- Three chartless scopes (`face`, `palm`, `prediction`) served with deterministic fallback

**Open:**
- `src/lib/vision-runtime.ts` loader not created (no CDN chain, integrity check, size preflight, retry, typed failure state)
- `nosimd` fallback path still 404s
- No confidence score or labelled calibration set for face/palm readings
- No narrative tier policy for chartless scopes (confidence bands, paid-tier rules)
- Predictions timeline reads `calculateDasha(chart, "vimshottari")` only

## 4. Phases 6-12 Details

### 4.1 Phase 6 - User Feedback System

**Status:** NOT STARTED

**Planned:** `src/server/feedback.server.ts` (ratings, text, bug reports, screenshots), `src/routes/api/feedback.ts` (POST submit, GET admin list), `src/components/FeedbackModal.tsx`, `src/routes/admin/feedback.tsx` (auth-gated), real-time updates via SSE/WebSocket, privacy controls (no birth data, deletion controls, testimonial permission).

**Current state:** No feedback server, modal, or admin dashboard exists in the tree.

---

### 4.2 Phase 7 - Open-Source Tools

**Status:** PARTIAL

**Shipped:** Playwright is in use (`@playwright/test` devDependency, `tests/` specs).

**Not shipped:**
- Lighthouse CI (`@lhci/cli` devDependency present but `lighthouse:ci` script not wired into CI)
- axe-core in Playwright tests (`@axe-core/playwright` present but not imported in specs)
- Sentry evaluation and init (`@sentry/cloudflare` dependency present but no `src/lib/sentry.ts` or `src/lib/sentry.worker.ts`)

---

### 4.3 Phase 8 - Security & Privacy Audit

**Status:** NOT STARTED

**Planned:** Birth data handling audit (logs, URLs, error reports), children's data (COPPA/GDPR-K), input validation review on all forms, XSS review (`dangerouslySetInnerHTML`), log sanitization (no birth data in logs), analytics privacy (no PII).

**Current state:** No formal audit artifacts exist. Birth PII is avoided in URLs and SSE bodies (`POST /api/events` takes birth input in POST body), and no key values are logged, but no documented audit has been performed.

---

### 4.4 Phase 9 - UI/UX Improvements

**Status:** PARTIAL

**Shipped:** Accessible `<select>` names, footer meta colour fix (`text-mute/60` replaced), reduced-motion default with manual Play/Pause footer control, keyboard-accessible SVG glyphs, clickable houses with `aria-pressed`/`aria-label`.

**Not shipped:** Mobile-first responsive audit at 375/768/1024/1440px, full keyboard navigation audit, screen-reader labels across all routes, shared panel/empty/loading/error primitives, wallpaper preview-to-export consistency.

---

### 4.5 Phase 10 - CI/CD Pipeline

**Status:** PARTIAL

**Shipped:** `.github/workflows/deploy.yml` exists (build ? deploy).

**Not shipped:** Typecheck ? lint ? test ? build ? preview ? smoke ? deploy gate chain, preview deployments for PRs, post-deploy smoke tests against preview URL, rollback capability in CI, deliberate 1 kB entry regression failing workflow, secret scanning and dependency audit in CI.

---

### 4.6 Phase 11 - E2E Verification

**Status:** DONE

**Journeys verified (production, Worker `d3d38519`):**
- Journey A: First-time visitor ? birth ? chart ? wallpaper ? download
- Journey B: Returning user ? profile ? chart ? new wallpaper
- Journey C: AI generation ? consent ? reading ? wallpaper ? export
- Journey D: Invalid input ? error ? correct ? retry ? complete
- Journey E: Feedback ? submit ? admin dashboard (feedback system not built; E partially covered)

**Devices:** mobile (375px), tablet (768px), desktop (1440px)

**Results:** Full suite 41/43 pass. The only 2 failures are HTTP 429 RATE-LIMITED responses from the daily anonymous quota during repeated test runs, not defects. 20/20 production route sweep passes. Zero console, page, network and HTTP errors otherwise.

---

### 4.7 Phase 12 - Final Report

**Status:** COMPLETE

This document (`TECHNICAL_REPORT.md`) serves as the Phase 12 final report, covering: architecture overview, feature inventory, working/partial/broken features, bugs fixed and outstanding problems, security findings, performance observations, automated test results, production deployment status, git commit references, and recommended improvements.


## 5. API Reference

Base URLs: `http://localhost:3000` (dev), `https://gogaji.timus1666.workers.dev` (production). No `/api/health` endpoint; liveness is `GET /`.

### 5.1 Authentication

Session: HttpOnly, SameSite=Lax cookie `gogaji_session`. Token never in response body.

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/auth/login` | POST | none | Sign in; session only in Set-Cookie |
| `/api/auth/register` | POST | none | Sign up; 5 credits granted |
| `/api/auth/logout` | POST | cookie | Clear session (`Max-Age=0`, Secure in prod) |
| `/api/auth/session` | POST | optional | Return `ok`, `loggedIn`, `isPremium`, `plan`, `user`, `quota` |
| `/api/auth/quota` | POST | optional | Return `used`, `limit`, `remaining`, `authRequired` |
| `/api/auth/premium` | POST | cookie | Activate Premium via constant-time code compare |

### 5.2 Generation & Interpretation

| Endpoint | Method | Auth | Quota | Rate limit | Purpose |
|----------|--------|------|-------|------------|---------|
| `/api/generate` | POST | optional | enforced | 30/10min IP | Chart, conditions, reading, artwork |
| `/api/preview` | POST | optional | not gated | 30/10min IP | Same shape as generate, no quota |
| `/api/preview/lightweight` | POST | optional | none | none | Chart + deterministic SVG only |
| `/api/interpret` | POST | optional | enforced (non-degraded) | 30/10min IP | Reading for 9 scopes |
| `/api/events` | POST | optional | none | none | SSE live-sky stream |

Scopes: `reading`, `dasha`, `rashifal`, `sky`, `atlas`, `match` (require birth), `face`, `palm`, `prediction` (birth optional, context required).

### 5.3 Jobs

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/job/:id` | GET | cookie | Read async wallpaper job state from Jobs Durable Object |

### 5.4 Payments

| Endpoint | Method | Auth | Rate limit | Purpose |
|----------|--------|------|------------|---------|
| `/api/payment/create-order` | POST | optional | 10/10min IP | Create Razorpay order; wallpaper row `pending_payment` |
| `/api/payment/verify` | POST | cookie | 30/10min IP | HMAC verify, settle to `paid`, renew session |
| `/api/payment/webhook` | POST | none | 60/1min IP | Razorpay webhook; fails closed without secret |

SKUs: `standard` 9900 paise (Rs 99), `yantra` 19900 paise (Rs 199). Prices server-authoritative; client never supplies amount.

### 5.5 Wallpapers

| Endpoint | Method | Auth | Rate limit | Purpose |
|----------|--------|------|------------|---------|
| `/wallpaper/:token` | GET | cookie | 60/1min IP | Owner-gated purchased wallpaper |

### 5.6 Error Shapes

| Shape | Used by |
|-------|---------|
| `{ "error": "...", "code": "..." }` | generate, preview, interpret, create-order |
| `{ "ok": false, "error": "..." }` | auth |
| `{ "success": false, "error": "..." }` | verify |
| plain text | webhook |

### 5.7 Rate Limits (per Worker instance - in-memory)

| Scope | Limit | Window | Key |
|-------|-------|--------|-----|
| generation | 30 | 10 min | client IP |
| auth | 10 | 15 min | IP + hashed account id |
| payment:create-order | 10 | 10 min | client IP |
| payment:verify | 30 | 10 min | client IP |
| payment:webhook | 60 | 1 min | client IP |
| wallpaper:token | 60 | 1 min | client IP |

### 5.8 Daily Quota

| Tier | Default | Env override | Counted against | Enforced on |
|------|---------|--------------|-----------------|-------------|
| Anonymous | 5/day | `FREE_ANON_LIMIT` | device id / hashed IP | generate, interpret |
| Signed in | 25/day | `AUTH_DAILY_LIMIT` | signed-in account | generate, interpret |

### 5.9 BYOK

`{ "keys": { "gemini": "...", "nvidia": "..." } }`. Resolution order: per-request override ? Workers binding ? `process.env`. `/api/generate` honours BYOK for Premium accounts only; `/api/interpret` accepts `keys.gemini` for all accounts. Keys never logged, persisted, or returned.

### 5.10 Security Headers

`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`. CORS: `OPTIONS` ? 204; `Access-Control-Allow-Origin`, `Allow-Methods: GET, POST, OPTIONS`, `Allow-Headers: Content-Type, Authorization`, `Allow-Credentials: true`, `Max-Age: 86400`.

## 6. Database Schema

Persistence via Neon (`DATABASE_URL`) or in-memory store (`src/server/db.ts`, driver-aware placeholders: `?` for D1, `$n` for Neon).

### 6.1 Users

| Column | Type | Notes |
|--------|------|-------|
| id | text | primary key |
| email | text | unique |
| password_hash | text | PBKDF2 `pbkdf2-sha256$v1$�` |
| plan | text | `free` / `premium` |
| credits | integer | default 5 |
| created_at | timestamp | |
| premium_code | text | constant-time compare |

### 6.2 Wallpapers

| Column | Type | Notes |
|--------|------|-------|
| id | text | primary key |
| user_id | text | FK ? users |
| wallpaperPrompt | text | |
| image | text | dataUrl |
| presetId | text | |
| focusAreas | text[] | |
| chartSummary | text | |
| conditions | text | |
| reading | text | |
| sku | text | `standard` / `yantra` |
| status | text | `pending_payment` / `paid` |
| created_at | timestamp | |
| X-Gogaji-Sku header | text | `standard` / `yantra` |

Owner check: row refused to non-owner unless explicit owner decision.

### 6.3 Credit Ledger

| Column | Type | Notes |
|--------|------|-------|
| id | text | primary key |
| user_id | text | FK ? users |
| type | text | `earn` / `spend` |
| amount | integer | |
| reference | text | order/provider ref |
| created_at | timestamp | |

Ledger exists (`recordLedgerEntry`) but `deductGenerationCredit` is never called; credits granted but never spent.

### 6.4 Password Resets

| Column | Type | Notes |
|--------|------|-------|
| id | text | primary key |
| user_id / email | text | |
| token | text | |
| expires_at | timestamp | |

### 6.5 Payment Events (idempotency)

| Column | Type | Notes |
|--------|------|-------|
| provider_ref | text | UNIQUE (Razorpay reference) |
| ... | ... | repeated events recorded as duplicates, never credited twice |

### 6.6 Jobs (Durable Object, SQLite)

| Field | Type | Notes |
|-------|------|-------|
| jobId | text | |
| status | text | |
| result | text | |
| error | text | |
| createdAt / updatedAt | timestamp | |

### 6.7 Schema notes

- Schema created at runtime by the D1/Neon repository
- Unused D1 database `nakshatra-canvas-db` has old schema and no Worker binding; should be removed or migrated
- No dedicated `credit_packs` table despite `credit-packs.ts` existing


## 7. Deployment Guide

### 7.1 Prerequisites

- Cloudflare account with Workers enabled
- Wrangler (`npx wrangler`)
- Bun 1.0+ or Node.js 20+

### 7.2 Build

```bash
bun install
npx -y --package bun bun run build:cloudflare
```

`build:cloudflare` runs `scripts/build-cloudflare.ts`: Vite build ? post-process `dist/server/server.js` ? copy SSR output into `dist/cloudflare-worker/` ? esbuild compile Worker entry.

Output:
- `dist/client/` - static assets (ASSETS binding)
- `dist/server/server.js` - SSR handler
- `dist/cloudflare-worker/server.js` - SSR handler copy
- `dist/cloudflare-worker/worker.js` - compiled Worker entry
- `dist/cloudflare-worker/polyfill.ts` - Worker polyfill

### 7.3 Deploy

```bash
npx -y --package bun bun run build:cloudflare
npx wrangler deploy
# or combined:
bun run deploy
# dry-run:
npx wrangler deploy --dry-run
```

### 7.4 Bindings (`wrangler.jsonc`)

| Binding | Kind | Notes |
|---------|------|-------|
| `ASSETS` | Assets | `./dist/client`, `not_found_handling: none`, `run_worker_first: true` |
| `JOBS_DO` | Durable Object | `JobsDurableObject`, SQLite storage |

No queue producer, D1 binding, or `limits.cpu_ms`. Generated Worker `Env` type declares `WALLPAPER_QUEUE` and `DB` D1 but they are unconfigured (inert). Persistence via Neon or in-memory.

### 7.5 Secrets (`npx wrangler secret put <NAME>`)

| Secret | Purpose | Required |
|--------|---------|----------|
| `GEMINI_API_KEY` | Gemini readings | For AI readings |
| `NVIDIA_API_KEY` | NVIDIA flux.1-dev artwork | For AI artwork |
| `SESSION_SECRET` | Session signing; prod fails closed without it | Yes |
| `PREMIUM_BYPASS_CODE` | Premium activation code | No |
| `DATABASE_URL` | Neon Postgres; in-memory fallback without it | No |
| `BAIDU_API_KEY` | Not in active chain | No |
| `RAZORPAY_KEY_ID` | Razorpay | For payments |
| `RAZORPAY_KEY_SECRET` | Razorpay | For payments |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook | For payments (fallback to KEY_SECRET) |

`.env` not deployed; local dev only.

### 7.6 Configuration (`wrangler.jsonc` vars)

| Variable | Value |
|----------|-------|
| `PUBLIC_SITE_URL` | `https://nakshatra-canvas.pages.dev` |

### 7.7 Pre-deploy verification

```bash
bunx tsc --noEmit          # 0 errors
bun run scripts/probe.ts    # chart + wallpaper smoke test
bun run scripts/validate-chart.ts  # engine + magic-square validator
```

### 7.8 Post-deploy verification

```bash
npx wrangler deployments list
npx wrangler tail
curl https://gogaji.timus1666.workers.dev/
curl -X POST .../api/interpret -d '{"scope":"reading",...}'
curl -X POST .../api/auth/quota -d "{}"
bunx playwright test
```

### 7.9 Rollback

```bash
npx wrangler deployments list
npx wrangler rollback <version>
```

Rollback restores previous Worker bundle; secrets/bindings unchanged. Rotate compromised secrets with `wrangler secret put` and redeploy.

### 7.10 Monitoring

- Observability enabled in `wrangler.jsonc`
- Logs: `npx wrangler tail`
- No Sentry init module; `SENTRY_DSN` only in generated Worker `Env` type

## 8. Known Issues

| # | Issue | Severity | Status | Location |
|---|-------|----------|--------|----------|
| 1 | Varga charts (D1/D9/D10/D12) absent; engine exposes rasi only | Medium | Open | `src/lib/astro.ts` |
| 2 | Drishti table private to `ZodiacWheel.tsx`; pipeline emits empty `aspects`/`conjunctions` | Medium | Open | `src/components/ZodiacWheel.tsx`, `src/lib/astrology-pipeline.ts` |
| 3 | `?chart=` still carries raw chart JSON on 7 routes | Medium | Open | 7 feature routes |
| 4 | No per-profile wallpaper gallery or purchase history | Medium | Open | `src/routes/account.tsx`, `src/server/db.ts` |
| 5 | Credits ledger granted but never spent; `deductGenerationCredit` unused | Medium | Open | `src/server/quota.server.ts` |
| 6 | Rate limiter per-instance in-memory, not global per IP | Medium | Open | `src/server/rate-limit.server.ts` |
| 7 | PBKDF2-HMAC-SHA-256 at 100k; no scrypt migration | Medium | Open | `src/server/auth.ts` |
| 8 | `RAZORPAY_WEBHOOK_SECRET` unset; falls back to `RAZORPAY_KEY_SECRET` | Medium | Open | `src/routes/api/payment/webhook.ts` |
| 9 | `GEMINI_API_KEY` / `NVIDIA_API_KEY` pasted in plaintext; must be rotated | High | Open | Secret store |
| 10 | No `/api/health` endpoint | Low | Open | Deployment |
| 11 | No Sentry init module | Low | Open | `src/lib/sentry.ts` missing |
| 12 | `nosimd` MediaPipe fallback 404s; no integrity check / size preflight / retry | Medium | Open | P20 runtime |
| 13 | No confidence score / calibration set for face/palm readings | Low | Open | P20 accuracy |
| 14 | No narrative tier policy for chartless scopes | Low | Open | P20 narrative |
| 15 | Entry chunk 292.35 kB gzip 89.49 kB vs budget 230.20 / 74.40 kB | Medium | Open | `vite.config.ts` |
| 16 | CSS `app` 88.74 kB vs budget 80.83 kB | Low | Open | `src/styles/app.css` |
| 17 | Deploy workflow skips typecheck/probe/validator gates before deploy | Medium | Open | `.github/workflows/deploy.yml` |
| 18 | Unused D1 database `nakshatra-canvas-db` with old schema, no binding | Low | Open | Cloudflare dashboard |
| 19 | Playwright suite 41/43: 2 failures are HTTP 429 quota responses during repeated runs | Low | Open | `tests/` |
| 20 | `sky` scope uses `computeTransits(new Date())` not scrubbed instant | Low | Open | `src/server/interpret.ts` |

## 9. Future Recommendations

### P17 completion
- Wire credit packs purchase flow (Razorpay) and account-page UI (balance, ledger history, buy credits).
- Document the quota-vs-ledger rule in `docs/API.md` and `docs/FEATURES.md`.
- Evaluate scrypt migration (confirm Worker `SubtleCrypto` support or WASM cost budget).
- Provision dedicated `RAZORPAY_WEBHOOK_SECRET`.
- Call `deductGenerationCredit` on the paid generation path so credits are actually spent.

### P18 completion
- Implement `src/server/share-tokens.server.ts` (HMAC-signed, expiring tokens) and `/api/share` endpoints.
- Replace `?chart=` resolver in 7 routes; keep one-release legacy fallback.
- Build `/api/wallpapers` paginated list with per-profile grouping and gallery surface.

### P19 completion
- Add `scripts/measure-bundle.ts` and CI gate failing on entry/CSS regression.
- Move `Reveal` motion path and chart surface out of entry chunk.
- Pre-render `feTurbulence` noise as static texture.
- Wire deploy workflow: typecheck ? probe ? validator ? build ? deploy.
- Add regional anchor shape assertion (12+27) on all 36 entries and amanta/pur?imanta family checks.

### P20 completion
- Create `src/lib/vision-runtime.ts`: CDN chain, integrity check, size preflight, retry, typed failure state; fix `nosimd` 404.
- Add confidence bands and labelled calibration sets to `src/content/face-morphysm.ts` and `src/content/palmistry.ts`.
- Define narrative tier policy (confidence bands, paid-tier rules) for `face`, `palm`, `prediction` scopes.
- Extend predictions timeline beyond Vimsottari.

### Phases 6-12 completion
- Phase 6: feedback server, modal, admin dashboard, SSE real-time updates.
- Phase 7: wire Lighthouse CI, axe-core in Playwright, Sentry init.
- Phase 8: perform and document security/privacy audit (birth data, COPPA/GDPR-K, XSS, log sanitization).
- Phase 9: mobile responsive audit, full keyboard navigation, shared shell primitives.
- Phase 10: full CI gate chain, preview deployments, post-deploy smoke tests, rollback in CI, secret scanning, dependency audit.
- Phase 11: add quota-aware test budget or separate test identity to eliminate 429 flakiness.
- Phase 12: this report; keep it current per release.

### Operational
- Rotate `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `SESSION_SECRET`; establish rotation policy.
- Remove or migrate unused D1 database `nakshatra-canvas-db`.
- Add `/api/health` endpoint.
- Consider self-hosting MediaPipe wasm/models or setting bandwidth/latency budget.

## 10. Verification Commands

```bash
# Type check
bunx tsc --noEmit

# Chart + wallpaper smoke test
bun run scripts/probe.ts

# Engine, magic-square, regional and pa�cha?ga-anchor validator
bun run scripts/validate-chart.ts

# End-to-end browser tests (against production Worker)
bunx playwright test

# Production smoke
curl -s -o /dev/null -w "%{http_code}\n" https://gogaji.timus1666.workers.dev/

# Build + deploy
bun run build:cloudflare && npx wrangler deploy
```

If Bun is unavailable: `npx -y --package bun bun run scripts/<name>.ts`.

## 11. Git Commit References (recent)

| Commit | Message |
|--------|---------|
| e578fc2 | feat(ui): P16 canvas varga selector + drishti table + pipeline aspects |
| e8b14e5 | feat(release): P15 shipped + hardening + P16 engine vargas/aspects |
| 120c9cb | feat(premium): add child wallpaper studio, INR 199 yantra tier and Razorpay paywall |
| f3b499a | docs: close out phase board with production verification results |
| 2bbfbfe | fix(ui): wire atlas deep links, toasts, sky date scope and engine dasha |
| 3164724 | fix(security): enforce quota, harden auth and payments |
| beeda77 | feat(features): build rashital, sky, match and wheel depth |
| 962ebdf | fix(ai): align interpretation prompt with canonical reading schema |
| 5242a72 | feat(features): add rich dasha systems and nakshatra atlas, remove scratch routes |
| f059582 | chore(repo): remove scratch artifacts, commit agent config, point Playwright at production |
| a58a36c | feat(app): share chart context across features, add AI interpretation service |

Current deployed Worker: `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb` (verified 2026-12-15). Prior verified Worker: `ffc9f284` (verified 2026-12-04, commit `2bbfbfe`).

---

**End of report.** Phase 12 deliverable complete.


