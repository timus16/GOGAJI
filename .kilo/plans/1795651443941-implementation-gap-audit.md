# GOGAJI — Full Implementation Gap Analysis (Read-Only Audit)

**Date:** 2026-11-26
**Scope:** Entire repository at `E:\sentir\gogaji\GOGAJI`, including the large untracked working tree
**Constraint honored:** No source file was created, edited, deleted, formatted, or committed. The only file written is this report.
**Audit target:** the **current working tree** (not `HEAD`), because the working tree contains most of the newer backend/feature code as untracked files.

---

## 1. Executive verdict

**The product is not production-ready. The deterministic chart + SVG wallpaper core is the only coherent, largely working part of the system. Everything layered on top of it — accounts, quota, payments, queue jobs, regional variants, extra pages, CI/delivery — is partial, stubbed, or disconnected, and the tree does not type-check.**

Three independent read-only audits (backend/AI, frontend/UX, astrology domain) plus a verification/delivery audit were run, and every P0 claim was re-verified by the coordinator against source lines.

| Layer | Verdict |
|---|---|
| Deterministic engine (`src/lib/astro.ts`, `src/lib/wallpaper.ts`) | **Mostly implemented**, with real correctness defects in daśā and unasserted pañchāṅga anchors |
| AI wallpaper composite (BYOK → Gemini/OpenRouter → NVIDIA → deterministic fallback) | **Implemented in shape, broken in wiring** (BYOK overrides unreachable; quota bypassed; no secret bridging in Workers) |
| Auth / session / quota | **Partial** — compiles broken, session token leaks into JSON body, quota is recorded but never enforced |
| Payments (Razorpay) | **Partial** — order/verify/webhook exist; persistence failures swallowed, signature compare can throw, session cookie not emitted |
| Queue + Durable Object jobs | **Stubbed/integration-broken** — code exists, bindings and env plumbing do not |
| Regional / pañchāṅga variants | **Not implemented** — canonical 36-entry regional table is never imported; "regional" is label-only; hardcoded new-year constants |
| Product surface (canvas, dasha, rashifal, sky, match, atlas, profiles, account) | **Partial** — pages exist, chart-state handoff and several chart-shape usages are broken |
| Tests / CI / deployment | **Not production-grade** — CI paths point at a nonexistent nested folder; no typecheck/test/migration gates; Playwright has no `webServer` |
| Repo hygiene | **High risk** — 9 modified tracked files plus a very large untracked tree containing build output, backups, and helper scripts |

**Recommended release posture:** ship a **chart-only release** (deterministic engine + SVG wallpaper + export) and defer the auth/quota/payment/queue/regional layers until the P0 set below is closed. The premium stack is currently more liability than feature.

---

## 2. How the audit was run

- **Read-only throughout.** Existing working-tree changes were preserved untouched (9 tracked files modified, plus a large untracked set).
- **Evidence discipline.** Every claim below carries a `file:line` citation; "dead" verdicts were checked against routes, exports, and config references.
- **Method.** Repo orientation → requirement extraction from `README.md`, `ARCHITECTURE.md`, `SITE.md`, `.21st/DESIGN.md`, `docs/API.md`, `docs/DEPLOYMENT.md`, `.kilo/AGENTS-CONTEXT.md`, and the product skills (`astrology-premium-service`, `ai-wallpaper-composite`, `regional-panchanga`, `problem-area-wallpaper`, `kundli-engine`, `image-prompt`, `vedic-wallpaper-aesthetics`) → four parallel read-only audits → coordinator re-verification of each P0 claim against source.
- **Execution limits (disclosed).** The coordinator's own `bunx tsc --noEmit` / `bun run scripts/*` calls were blocked by the sandbox permission policy, so they were **not** independently re-run here. The verification audit ran `node_modules/.bin/tsc.cmd --noEmit --incremental false` and reported **failure with numerous errors**; it also reports `scripts/probe.ts` and `scripts/validate-chart.ts` passing at its run time. Playwright was **not** executed (no `webServer` in `playwright.config.ts`; suite not run in this audit).

---

## 3. Architecture map (as actually built)

| Area | Owning files | State |
|---|---|---|
| App shell / routing | `src/router.tsx`, `src/routes/*.tsx`, `src/server.tsx` | File-based routing; manual `src/router.tsx` also exists; `src/routeTree.gen.ts` is generated at build time (absent now) |
| Deterministic engine | `src/lib/astro.ts` (788 lines), `src/lib/wallpaper.ts` | Real implementation; only sanctioned source of chart maths |
| Chart content tables | `src/content/vedic-mapping.ts`, `src/content/problems.ts`, `src/content/life-areas.ts` | Implemented |
| Regional content | `src/content/regional.ts` (36 state/UT traditions) | **Written but never imported** |
| Regional "calculation" | `src/lib/regional-calculations.ts` | Label-only stubs |
| Internal report | `src/lib/astrology-pipeline.ts` (+ duplicate `src/lib/astrology/pipeline.ts`) | Present but type-invalid and largely hardcoded |
| AI providers | `src/lib/gemini.ts`, `src/lib/openrouter.ts`, `src/lib/nvidia.ts`, `src/lib/env.ts` | Implemented; key-resolution order is wrong |
| Server orchestration | `src/server/ai.ts` (+ `src/server/queue-consumer.ts`) | Implemented; quota gate disabled |
| Auth / session | `src/server/auth-core.server.ts`, `src/server/api-auth.server.ts`, `src/server/session-helpers.ts`, `src/server/session-worker.ts`, `src/server/session-utils.server.ts` | Three parallel session implementations; one has a missing import |
| DB | `src/server/db.ts` (memory / Neon / D1 drivers) | Implemented; D1 path unreachable in deployed Worker |
| Payments | `src/routes/api/payment/{create-order,verify,webhook}.ts` | Present; error handling gaps |
| Jobs | `src/server/jobs-do.ts`, `src/server/queue-consumer.ts`, `src/routes/api/job/$id.ts` | Present; bindings/env not wired |
| Edge runtime | `worker.ts`, `wrangler.jsonc`, `scripts/build-cloudflare.ts` | Worker wrapper does not forward bindings or secrets |
| CI | `.github/workflows/deploy.yml` | **Broken paths**, no quality gates |

---

## 4. Requirement-to-status matrix

Status key: **IMP** implemented · **PART** partial · **STUB** stubbed/TODO · **MISS** missing · **BROK** present but broken

| # | Requirement (source) | Status | Evidence |
|---|---|---|---|
| 1 | Deterministic chart from birth input (AGENTS.md) | IMP | `src/lib/astro.ts:277-583` |
| 2 | Deterministic SVG wallpaper always renders | IMP | `src/lib/wallpaper.ts:464-482`, `src/components/Generator.tsx:363-368` |
| 3 | AI failure degrades gracefully | IMP | `src/server/ai.ts:143-306` |
| 4 | Focus areas reach prompt + art mood | IMP | `src/lib/nvidia.ts:360-373`, `src/content/problems.ts:633-658` |
| 5 | Focus areas shape the **internal report** | PART | only first area used: `src/components/Generator.tsx:373`, `src/components/GenerateWallpaper.tsx:131` |
| 6 | BYOK per-request keys override env keys | **BROK** | `src/lib/env.ts:46-56` (`requireKey` throws before `?? override`) |
| 7 | BYOK keys never logged/persisted server-side | IMP | `src/lib/server-key.ts`, `src/server/ai.ts` (no key logging found) |
| 8 | Anonymous daily quota enforced (skills: 5–10/day) | **BROK** | `src/server/ai.ts:161-167` (`quotaAllowed = true`); `src/routes/api/generate.ts:31` bypasses limiter |
| 9 | 5 requests/min per-IP on AI path | PART | in-memory limiter only on the server-fn path `src/server/ai.ts:309-315` |
| 10 | Premium gating via platform billing | PART | `src/routes/api/auth/premium.ts` exists; server premium check type-broken `src/server/ai.ts:174-176` |
| 11 | Session cookie HttpOnly, not readable by JS | **BROK** | token returned in JSON body: `src/server/auth-core.server.ts:154-155,190-191`, `src/routes/api/auth/login.ts:12-17` |
| 12 | Regional engine with 36 traditions, alias lookup | **MISS** (unused) | `src/content/regional.ts:58-103`; grep finds no importer |
| 13 | Regional variations change the chart | STUB | `src/lib/regional-calculations.ts:117-222` (labels only) |
| 14 | Solar vs lunar new-year rules | **BROK** | hardcoded month/date strings `src/lib/astrology-pipeline.ts:435-441` |
| 15 | Amānta vs Pūrṇimānta reckoning | PART (engine) / MISS (UI wiring) | `src/lib/astro.ts` computes both; `src/content/regional.ts` (data) never read |
| 16 | Vimśottarī balance + proportional antardaśā | **BROK** | `src/lib/astro.ts:657-677` (no balance), `:692-711` (full-year antardaśā), `:713-715` (ASCII nakṣatra index lookup) |
| 17 | Daśā maths only in `astro.ts` | **BROK** | duplicate maths: `src/routes/api/events.ts:60-96` (antardaśā), `:98-132` (kāla tables) |
| 18 | Pañchāṅga anchors asserted in validator | MISS | `scripts/validate-chart.ts:57-60` prints but never fails/exits non-zero |
| 19 | Sunrise-boundary vāra | MISS (declared future work) | `.kilo/skills/regional-panchanga/SKILL.md:63` |
| 20 | `GET /api/wallpapers`, `GET /api/wallpapers/[id]`, `POST /api/credits/consume` | **MISS** | no route files under `src/routes/api` |
| 21 | `GET /api/preview` lightweight, no AI | **BROK** | POST-only `src/routes/api/preview.ts:7`; real lightweight route is `src/routes/api/preview/lightweight.ts:21` |
| 22 | `/dashboard` | MISS | no route file; referenced by `README.md`, `ARCHITECTURE.md` |
| 23 | Canvas/dasha/rashifal/sky/match/atlas share chart state | **BROK** | links omit `search.chart`: `src/routes/dasha.tsx:63`, `src/routes/sky.tsx:70`, `src/routes/rashifal.tsx:82,286`, `src/routes/match.tsx:146`, `src/routes/atlas.tsx:39`; canvas expects it `src/routes/canvas.tsx:198-215` |
| 24 | PNG export embeds fonts | **BROK** | `src/lib/exporter.ts:10-12` paths ≠ `public/fonts/noto-sans-devanagari-400.woff2`, `public/fonts/cinzel-latin.woff2` |
| 25 | Saved profiles persist | PART | read helpers exist, no save flow in `src/routes/profiles.tsx` |
| 26 | Toast notifications visible | PART | `ToastContainer` defined `src/components/ui/Toast.tsx:77` but mounted nowhere (grep: definition only) |
| 27 | Queue + DO + D1 bindings in Cloudflare | **BROK** | `wrangler.jsonc:16-29` declares only `JOBS_DO`; no D1, no queue; `src/server/env-sync.ts` never imported |
| 28 | Worker secrets reach `process.env` | **BROK** | `worker.ts:7-9,66` forwards neither bindings nor secrets |
| 29 | CI deploys successfully | **BROK** | `.github/workflows/deploy.yml:25,29,36,45` use `./GOGAJI/...` inside the repo root |
| 30 | Sentry observability active | MISS (unwired) | `src/lib/sentry.ts`, `src/lib/sentry.worker.ts` not initialized in `worker.ts` / `src/server.tsx` |
| 31 | CRM capture server-side | STUB | `src/lib/crm.ts:42-93` localStorage + console only; production TODO at `:85-90` |
| 32 | WASM engine | STUB | `src/lib/astro-wasm.ts:53-64` always throws; `isWasmAvailable()` hardcoded `false` |
| 33 | Internal report richness (aspects, conjunctions, transit impact, gemstones, regional new year) | PART/STUB | `src/lib/astrology-pipeline.ts:307-308` empty arrays, `:332-333` static text, `:358-359` empty arrays |

---

## 5. P0 — Build, security, and product blockers

### P0-1 The tree does not type-check (multiple confirmed errors)

Evidence (all re-read by the coordinator):

| Location | Defect |
|---|---|
| `src/server/session-worker.ts:6-15,98` | `verifySession` used but never imported (the import block has empty slots) |
| `src/server/ai.ts:174-176` | `currentUserId()` may be `null` but is passed to `premiumStatusFor(userId: string)`; result `.isPremium` read from a `Plan` **string** (`src/server/auth-core.server.ts:282-287`) |
| `src/routes/account.tsx:5` | imports `~/server/api-auth`, but the file is `src/server/api-auth.server.ts` |
| `src/lib/astrology-pipeline.ts:195-196` | duplicate `name:` property in one object literal, and the first is an escaped template (`\${p.key}`) that would print literally |
| `src/lib/astrology-pipeline.ts:282` | `LIFE_AREAS.find(la => la.id === problem)` — `LIFE_AREAS` is `readonly string[]` (`src/content/problems.ts:57-60`) |
| `src/lib/astrology-pipeline.ts:289,293` | `lifeArea.houses` and `p.house` — a string has no `houses`, `Placement` has no `house` (`src/lib/astro.ts:49-58`) |
| `src/lib/astrology-pipeline.ts:410` | `chart.sun.degreeInSign` — `Chart` has no `sun` (`src/lib/astro.ts:60-85`) |
| `src/components/ZodiacWheel.tsx:79,82,105,110` | `chart.GRAHAS.find(...)` — `GRAHAS` is `Record<PlanetKey, Graha>` **metadata** (`src/lib/astro.ts:61`), not a placement array |
| `src/components/RashiChart.tsx:45-46` | same `chart.GRAHAS.filter(...)` misuse; also `chart.lagna.signIndex` used as a `Graha` |
| `src/routes/canvas.tsx:232` | `chart.GRAHAS.find((p) => p.key === 'moon')!` — invalid on a `Record`, and semantically wrong (moon is `chart.moon`) |
| `src/routes/canvas.tsx:71` | `nakshatra.pada` — the `NAKSHATRAS` content entry has no `pada` (pada lives on the placement) |
| `src/routes/api/preview/-route.ts:1` | imports `createServerFileRoute` from `@tanstack/react-start/server` and uses a non-route filename (`-route.ts`) → unreachable legacy file |

**Impact:** no type-checked build, no safe CI gate, broken Canvas/Zodiac wheel/report surfaces at runtime.
**Acceptance:** `bunx tsc --noEmit` exits 0 with zero errors; `src/routes/api/preview/-route.ts` deleted or converted to a valid route.

### P0-2 Session token is disclosed in the login/response body

`src/server/auth-core.server.ts:154-155,190-191` returns the full `Set-Cookie` value as `cookieHeader` inside the JSON result; `src/routes/api/auth/login.ts:12-17` serializes that whole object into the HTTP response. The token therefore lands in `response.json()`, in browser devtools, and in any client-side log — contradicting the module's own contract in `src/server/api-auth.server.ts:4-7` ("HttpOnly cookie … readable only by server code").
**Acceptance:** response body contains no token material; only `Set-Cookie` carries it; add a regression test asserting the token string is absent from the JSON body.

### P0-3 BYOK per-request keys never take effect

`src/lib/env.ts:46-56`:
```ts
export function geminiKey(override?: string) { return requireKey("GEMINI_API_KEY") ?? override; }
```
`requireKey` throws when the env var is missing, so the `override` branch is unreachable; when the env var exists, the env key always wins. Same pattern for `nvidiaKey` and `openrouterKey`. This breaks the documented BYOK contract (`.kilo/skills/ai-wallpaper-composite/SKILL.md:16-31`) and the "premium BYOK with platform fallback" claim (`docs/API.md:229-245`).
**Acceptance:** override wins when non-empty; env key is the fallback; both paths covered by tests; no key value appears in logs or error strings.

### P0-4 Quota and rate limiting are bypassable by calling the API route directly

- `src/routes/api/generate.ts:31` calls `buildWallpaperResponse(payload)` directly.
- `src/server/ai.ts:161-167` hardcodes `const quotaAllowed = true;` with `userId: undefined`.
- The in-memory per-IP minute limiter lives only on the server-function path (`src/server/ai.ts:309-315`).
- The quota module is complete (`src/server/quota.server.ts:110`) but is only used to **record** generations (`src/server/ai.ts:273-285`), never to **check** them.

Net effect: unlimited AI generations per IP/device, contradicting `docs/API.md:226-228`, `README.md:173-175`, and the product skills.
**Acceptance:** `/api/generate` and `/api/preview` enforce one shared quota path (anonymous daily limit + signed-in credits) before any provider call, with the documented defaults; quota failures return a typed 429.

### P0-5 Deployment workflow points at a nonexistent directory

`.github/workflows/deploy.yml:25` (`working-directory: ./GOGAJI`), `:29`, `:36`, `:45` (`./GOGAJI/dist/client`) — but the repository root **is** `GOGAJI`. Install, build, and deploy steps cannot succeed as written. There is also no typecheck, test, or migration job.
**Acceptance:** CI runs install → typecheck → unit/probe → build → deploy from the repo root; a failing typecheck blocks deploy.

### P0-6 Worker runtime drops bindings and secrets

- `worker.ts:7-9,66` — `Env` declares only `ASSETS`; the handler receives `env` but forwards nothing to the Start handler, so `env.JOBS_DO` (`src/routes/api/job/$id.ts:14-15`) and D1 are unavailable.
- No Worker secret is bridged into `process.env`; `src/server/env-sync.ts` exists and would do it but is never imported (grep: only self-references). Therefore `src/lib/env.ts` (`process.env.GEMINI_API_KEY`, `NVIDIA_API_KEY`, `RAZORPAY_KEY_SECRET`, `SESSION_SECRET`, `DATABASE_URL`) reads `undefined` in production.
- `wrangler.jsonc:16-29` declares only the `JOBS_DO` binding — no `d1_databases`, no `queues`, no `vars`; `docs/DEPLOYMENT.md:142-148` documents a queue and D1 that do not exist.
- `src/server/db.ts:67-86` selects the D1 driver only when `globalThis.__D1_DB__` is set, which happens only in `env-sync.ts` — never called → the Worker falls back to Neon or the in-memory driver.

**Acceptance:** `worker.ts` forwards the full env to the Start handler, calls `syncEnvFromWorker(env)`, and `wrangler.jsonc` declares every binding the code uses (D1, queue, DO) with matching names.

---

## 6. P1 — Functional, data, and correctness gaps

### P1-1 Documented endpoints and pages do not exist
- `GET /api/wallpapers`, `GET /api/wallpapers/[id]`, `POST /api/credits/consume` (claimed in `.kilo/skills/problem-area-wallpaper/SKILL.md:60-66` and `docs/API.md`) — **no route files** under `src/routes/api`.
- `/dashboard` (claimed in `README.md`, `ARCHITECTURE.md`) — **no route file**.
- `GET /api/preview` (`docs/API.md:252-269`) is implemented as POST-only (`src/routes/api/preview.ts:7`), and that POST runs the **full AI pipeline**, while the actual no-AI preview lives at `src/routes/api/preview/lightweight.ts:21`.

### P1-2 Unauthenticated debug endpoint ships in the route tree
`src/routes/api/debug/db.ts:4-45` — GET performs DB **writes** (`insertUser`) and returns driver name, DB URL length, and row contents. `src/routes/api/test-body/route.ts:3-15` echoes arbitrary bodies. Neither is guarded by auth or environment checks.
**Acceptance:** removed, or gated behind a non-production build flag with an explicit 404 in production.

### P1-3 Payment flow defects
- `src/routes/api/payment/create-order.ts:110-137` — the wallpaper row insert is wrapped in a try/catch that only logs; the Razorpay order is still created, so a **paid wallpaper can have no database row**.
- `src/routes/api/payment/verify.ts:32-35` and `src/routes/api/payment/webhook.ts:46-49` — `crypto.timingSafeEqual` throws on unequal-length buffers, so a malformed signature produces a 500 instead of a clean 400.
- `src/routes/api/payment/verify.ts:118-119` — the return value of `setSessionCookie(...)` is discarded, so no `Set-Cookie` header is emitted and the session is never renewed.
- `src/routes/api/payment/verify.ts:76-83`, `webhook.ts:82-86` — raw SQL uses `$1` placeholders even in D1 mode, while the D1 driver expects `?` (`src/server/db.ts:686`).
- `src/routes/api/payment/verify.ts:2-4` imports `findUserById`, `insertUser`, `hashPassword` without using them (type/lint noise).

### P1-4 PII travels in URLs
`src/routes/api/events.ts:150-155` takes the **entire birth input** (name, place, latitude, longitude) as a JSON query parameter; `src/routes/canvas.tsx:198-215` and `src/routes/profiles.tsx:216-224` do the same for `search.chart`. URLs are logged by browsers, proxies, CDNs, and Cloudflare access logs.
**Acceptance:** PII delivered in POST bodies or short-lived server-side state; URLs carry only opaque ids.

### P1-5 Chart input validation silently substitutes Delhi
`src/routes/api/generate.ts:22-24` and `src/routes/api/preview.ts:18-20` default missing coordinates to `28.6139, 77.2090` / `Asia/Kolkata` with no warning — the user receives a chart for a place they did not choose. `src/lib/astro.ts:112-124` resolves DST gaps/ambiguous local times by iteration without flagging them.
**Acceptance:** missing/invalid coordinates rejected with 400; ambiguous local times flagged in `chart.notes`.

### P1-6 Internal report is mostly hardcoded and only partly domain-driven
- `src/lib/astrology-pipeline.ts:307-308` — `aspects: []`, `conjunctions: []` (never computed).
- `:332-333` — transit impact is a fixed sentence; dasha commentary is a fixed sentence.
- `:358-359` — empty gemstone/remedy arrays.
- `:435-441` — regional new-year metadata hardcoded as month/date strings, violating AGENTS.md ("do not hard-code chart-derived constants") and the regional skill's solar-vs-lunar rule.
- `:176-196` — yoga detection covers only a handful of combinations, with the escaped-literal name bug at `:195`.
- `:389-394` — uses the engine's Vimśottarī output, but then substitutes hardcoded sign lord tables (`GRAHA_LORDS`) instead of engine facts.
- `src/components/Generator.tsx:373` and `src/components/GenerateWallpaper.tsx:131` — report generated for `focusAreas[0]` only, so a 3-area selection produces a 1-area reading.

### P1-7 Daśā correctness
- `src/lib/astro.ts:640-646` — `NAKSHATRAS_DASHA` uses ASCII names, while `chart.moonNakshatra.name` comes from the diacritic content table (`docs/API.md:150` shows `Śatabhiṣā`). `indexOf` returns `-1`, so `startIndex = -1 % 9 = -1` (`astro.ts:713-715`, `:733-735`) → wrong sequence and wrong lord for the alternate systems.
- `astro.ts:657-677` — mahādaśā starts at birth with **no balance of the first nakṣatra** (the skill mandates the balance: `.kilo/skills/regional-panchanga/SKILL.md:47-57`).
- `astro.ts:692-711` — antardaśā sub-periods are given **full-year** durations instead of proportional sub-division, so all nine sub-periods span the entire mahādaśā.
- `src/routes/api/events.ts:60-96` — antardaśā is recomputed **outside** `astro.ts` (manual 9-way split), violating the "only source of planetary maths" rule in `AGENTS.md` and the regional skill.

### P1-8 Regional layer is label-only and the canonical table is orphaned
- `src/lib/regional-calculations.ts:117-222` — "regional adjustments" only assign `chart.regionalSystem` / `chart.regionalName` and a Malayalam name map. No ayanāṁśa, house, daśā, or reckoning differences.
- `src/content/regional.ts` — the rule-compliant 36-entry table with `traditionByState` alias matching (`:99-101`) is **never imported anywhere**; the skill's data contract is therefore unused.
- `scripts/validate-chart.ts:115-118` — prints "KP Cusps (Placidus): NOT IMPLEMENTED".

### P1-9 Pañchāṅga anchors are not enforced
`scripts/validate-chart.ts:57-60` computes `allOk` and prints a verdict, but **never** exits non-zero, and the mandated anchors (1992-08-14 → Śrāvaṇa, 2024-04-09 → Chaitra, Śukla paksha parity — `.kilo/skills/regional-panchanga/SKILL.md:40-44`) are not asserted at all. A regression in the month-naming rule would pass CI silently.
**Acceptance:** the validator asserts each anchor and exits 1 on failure; add it as a CI gate.

### P1-10 Kāla timings computed outside the engine and wrong for local time
`src/routes/api/events.ts:98-132` uses hardcoded Rāhu/Yamaganda/Gulika start-hour tables anchored to **UTC midnight**, ignoring the `timezone` parameter it receives and any sunrise boundary.
**Acceptance:** move to `astro.ts` with local-day/sunrise handling and a documented provenance note.

### P1-11 Chart-state handoff between pages is broken
`src/routes/canvas.tsx:198-215` requires `search.chart`; every cross-link from dasha/sky/rashifal/match/atlas omits it (`dasha.tsx:63`, `sky.tsx:70`, `rashifal.tsx:82,286`, `match.tsx:146`, `atlas.tsx:39`) → users land on "No chart data". Only `profiles.tsx:216-224` passes it.

### P1-12 Font export/embedding paths are wrong
`src/lib/exporter.ts:10-12` requests `/fonts/noto-sans-devanagari-vf.woff2` and `/fonts/cinzel-vf.woff2`; the repository ships `public/fonts/noto-sans-devanagari-400.woff2` and `public/fonts/cinzel-latin.woff2`. Live preview `@font-face` (`:42-45`) and PNG export (`:27-39`) therefore 404, risking tofu glyphs in the Devanagari mantra.

### P1-13 SSR API dispatch may never reach route handlers
`src/server.tsx:19-45` explicitly handles only `/api/auth/*` and `/api/preview` (`:39`); for every other path it looks up `router.routesById[pathname]` (`:43`) but **skips `router.load()`** on the API branch (`:21`), so the route map may be unpopulated. Dynamic routes (`/api/job/$id`) are keyed by pattern, not URL. `/api/generate`, `/api/events`, `/api/job/*`, `/api/payment/*` may therefore 404 in the deployed Worker.
**Acceptance:** a smoke test that exercises each API route through the built server.

### P1-14 Worker entry path must be confirmed
`vite.config.ts:47` declares `server.entry: "server.tsx"`, but the only server entry in the tree is `src/server.tsx` (no root `server.tsx` exists). `scripts/build-cloudflare.ts` consumes `dist/server/server.js`, so this must be proven by an actual build rather than assumed.

---

## 7. P2 / P3 — Quality, documentation, and hygiene

### P2
1. **Toast container never mounted** — `ToastContainer` exists (`src/components/ui/Toast.tsx:77`) but is rendered nowhere; account-page toasts never appear.
2. **Profiles have no save flow** — `src/routes/profiles.tsx` reads stored profiles; no UI writes them.
3. **CRM is dev-only** — `src/lib/crm.ts:42-93` writes PII (name, place) to `localStorage` and to the browser console; production capture is an explicit TODO (`:85-90`).
4. **WASM engine is a stub** — `src/lib/astro-wasm.ts:53-64` always throws; `isWasmAvailable()` hardcodes `false`; dead export surface.
5. **Sentry not initialized** — `src/lib/sentry.ts`, `src/lib/sentry.worker.ts` are never wired into `worker.ts` or `src/server.tsx`, so the observability claim in `docs/DEPLOYMENT.md:150-154` is unmet.
6. **No health endpoint / no dependency audit / no secret scanning** in CI, although `docs/DEPLOYMENT.md:150-154` lists them.
7. **Migration not automated** — `supabase/migrations/002_generation_usage_rls.sql` is untracked and, per the verification audit, permits anonymous inserts (`:6-7`); no CI step applies migrations.
8. **Playwright config is minimal** — `playwright.config.ts:1` has no `webServer`, no retries, no timeout policy, no mobile project; the suite cannot start the app itself.

### P3
1. **Doc drift** across `README.md`, `ARCHITECTURE.md`, `SITE.md`, `docs/API.md`, `docs/DEPLOYMENT.md` (routes that don't exist, endpoint methods that don't match, limits that aren't enforced, a queue/D1 that isn't configured, an `/dashboard` that isn't routed).
2. **Accessibility polish** — nested `<main>` landmarks, missing labels on some custom controls, mobile nav gaps (from the frontend audit; exact lines to be fixed during implementation).
3. **Duplicate implementations to retire** — `src/lib/astrology-pipeline.ts` vs `src/lib/astrology/pipeline.ts`; `src/server/ai.ts` vs `src/server/queue-consumer.ts`; `src/components/Generator.tsx` vs `src/components/GenerateWallpaper.tsx`; `src/lib/regional-calculations.ts` vs `src/content/regional.ts`; `src/routes/api/preview.ts` vs `preview/lightweight.ts` vs `preview/-route.ts`; three session implementations (`auth-core.server.ts`, `session-utils.server.ts`, `session-worker.ts`).
4. **Stray artifacts in source tree** — `src/lib/astro.ts.bak`, `src/lib/openrouter.b64`, `src/lib/openrouter_content.txt`, `src/lib/gen_b64.py`, `src/lib/fix_py.py`, `src/lib/fix.ps1`, `src/lib/write_ts.js`, `src/lib/write_file.js`, `src/lib/write_file.cjs` sit beside real modules.
5. **Encodings** — `src/lib/astro.ts:600-638` shows mojibake in the Devanagari strings (e.g. `à¤¸à¥‚à¤°à¥à¤¯`), which will render as broken glyphs in daśā labels.

---

## 8. Security and privacy register

| # | Issue | Severity | Evidence |
|---|---|---|---|
| S1 | Session token returned in JSON body | High | `src/server/auth-core.server.ts:154-155,190-191`; `src/routes/api/auth/login.ts:12-17` |
| S2 | Unauthenticated debug endpoint with DB writes | High | `src/routes/api/debug/db.ts:4-45` |
| S3 | Unlimited AI generation (quota bypass) | High | `src/server/ai.ts:161-167`; `src/routes/api/generate.ts:31` |
| S4 | Birth PII in query strings / SSE URL | Medium-High | `src/routes/api/events.ts:150-155`; `src/routes/canvas.tsx:198-215` |
| S5 | Timing-compare throws on malformed signature (500, noisy) | Medium | `src/routes/api/payment/verify.ts:32-35`; `webhook.ts:46-49` |
| S6 | Payment row insert failure swallowed → paid-but-unstored | Medium | `src/routes/api/payment/create-order.ts:110-137` |
| S7 | Payment/SSE auth posture unclear (no signature on SSE, order ownership not re-checked) | Medium | `src/routes/api/payment/verify.ts:72-94`; `src/routes/api/events.ts:160-200` |
| S8 | Lead PII in browser console + localStorage | Medium | `src/lib/crm.ts:59-83` |
| S9 | RLS permitting anonymous inserts (untracked migration) | Medium | `supabase/migrations/002_generation_usage_rls.sql:6-7` |
| S10 | Secrets never reach the Worker → silent degradation of key-gated paths | Medium | `worker.ts:7-9`; `src/server/env-sync.ts` (never imported) |
| S11 | Large untracked tree containing credential-like/base64 artifacts — accidental-commit risk | High | untracked `src/lib/openrouter.b64`, `src/lib/*.bak`, `.run/`, `dist/` |

No plaintext provider key, session secret, or payment secret was found committed in the tracked tree; `.env` is git-ignored.

---

## 9. Domain / astrology correctness register

| Rule (source) | Status | Evidence |
|---|---|---|
| `astro.ts` is the only source of planetary maths | **Violated** | antardaśā `src/routes/api/events.ts:60-96`; kāla `:98-132`; sign-lord tables `src/lib/astrology-pipeline.ts:389-394` |
| Daśā balance carried from nakṣatra fraction | Violated | `src/lib/astro.ts:657-677` |
| Antardaśā proportional to mahādaśā | Violated | `src/lib/astro.ts:692-711` |
| Nakṣatra identity must match the engine's names | Violated | `src/lib/astro.ts:640-646` vs `:714,734` |
| Amānta/Pūrṇimānta naming from the corrected rule | Engine implemented; **not asserted** | `scripts/validate-chart.ts:57-60` |
| Regional data = `src/content/regional.ts`, 36 entries, alias lookup | Orphaned | `src/content/regional.ts:58-103` (no importer) |
| Solar vs lunar new year distinction | Violated | `src/lib/astrology-pipeline.ts:435-441` |
| Focus areas weight the internal report | Partial | `src/components/Generator.tsx:373` |
| Focus areas produce visually distinct posters | Implemented (max 3, remainder counted) | `src/lib/wallpaper.ts:467-482,856-864` |
| 8 problem areas with distinct motifs/colors | Implemented | `src/content/life-areas.ts`; `src/lib/wallpaper.ts:466-478` |
| `NO_TEXT_CLAUSE` lives only in `src/lib/nvidia.ts` | Violated | hardcoded copy in `src/lib/astrology-pipeline.ts:478` |
| KP cusps / Placidus | Declared NOT IMPLEMENTED | `scripts/validate-chart.ts:115-118` |
| Sunrise-boundary vāra | Future work by design | `.kilo/skills/regional-panchanga/SKILL.md:63` |
| Kalachakra / Chāra / Ashtottari daśā | Not implemented | absent from `src/lib/astro.ts` |
| Exact saṅkrānti instants | Not implemented (mean-motion approximation) | `.kilo/skills/regional-panchanga/SKILL.md:66` |

---

## 10. Verification and delivery status

| Check | Status |
|---|---|
| `bunx tsc --noEmit` | **FAILS** (numerous errors; key instances listed in P0-1) |
| `bun run scripts/validate-chart.ts` | Runs and prints success, but **never fails** on regression (P1-9) |
| `bun run scripts/probe.ts` | Reported passing by the verification audit; not independently re-run here |
| `bun run scripts/horizons-compare.ts` | Present, not executed in this audit |
| `bunx playwright test` | **Not executed**; config has no `webServer` (P2.8) |
| `bun run build` | Not executed; server-entry path unconfirmed (P1-14) |
| CI | Deploy-only, broken paths, no quality gates (P0-5) |
| Migrations | Not executed by any pipeline |
| Test inventory | ~89 tests across ~28 files per audit, but only 4 spec files are tracked; many are debug/visual with weak assertions (e.g. an always-pass assertion in `tests/ui-ux-audit.spec.ts:306`); hard-coded deployed URLs, conditionals and sleeps reduce determinism |
| Repo hygiene | 9 tracked files modified; very large untracked tree (≈1.2k files per audit measurement) including build output, backups, and helper scripts |

---

## 11. Remediation plan (implementation-ready, not executed)

**Gate 0 — Decide the release scope.** Recommended: ship a chart-only release first (engine + deterministic wallpaper + export); keep auth/quota/payment/queue/regional behind explicit feature flags until their phases close. Record the decision in `README.md`/`docs/API.md` so the docs match reality.

**Phase 1 — Make the tree compile (P0-1).**
Tasks: fix imports (`session-worker`, `account`); fix `src/server/ai.ts` premium typing; repair or remove `src/lib/astrology-pipeline.ts` type errors; replace all `chart.GRAHAS.find/filter` usages with `chart.planets`/`chart.moon`; remove `src/routes/api/preview/-route.ts`; delete or move `src/lib/astro.ts.bak` and helper scripts.
Exit criteria: `bunx tsc --noEmit` = 0 errors; `bun run scripts/probe.ts` and `bun run scripts/validate-chart.ts` still pass; no behavior change in the deterministic output.

**Phase 2 — Close the security/cost blockers (P0-2, P0-3, P0-4, P1-2).**
Tasks: stop returning `cookieHeader` in JSON; fix key resolution order (override → env) in `src/lib/env.ts`; enforce quota on both `/api/generate` and `/api/preview` before any provider call; delete or gate `/api/debug/db` and `/api/test-body`.
Exit criteria: regression tests for token-absent-from-body, BYOK-without-env-key, and quota-429; no key material in logs.

**Phase 3 — Fix the deterministic core (P1-6, P1-7, P1-8, P1-9, P1-10).**
Tasks: align alternate-dasha nakṣatra lookup with engine names (or map by index); add nakṣatra balance; compute proportional antardaśā in `astro.ts`; move antardaśā/kāla out of `api/events.ts` into the engine; make `scripts/validate-chart.ts` assert the three mandated anchors and exit non-zero on failure; wire `src/content/regional.ts` as the single regional source; remove hardcoded new-year constants.
Exit criteria: validator fails on a deliberately broken anchor (proved by a temporary local edit during implementation); Horizons comparison run recorded.

**Phase 4 — Runtime integration (P0-6, P1-1, P1-3, P1-13, P1-14).**
Tasks: forward `env` and bridge secrets in `worker.ts`; declare D1/queue/DO bindings in `wrangler.jsonc`; confirm the Vite server entry with a real build; make the SSR API branch load the router before route lookup; harden payment (insert failure must abort, length-checked signature compare, emit `Set-Cookie`, correct placeholders per driver); implement or formally remove `GET /api/wallpapers`, `/api/wallpapers/[id]`, `/api/credits/consume`, `/dashboard`, `GET /api/preview`.
Exit criteria: an API smoke suite passes through the **built** server for every documented endpoint; a paid order produces exactly one stored wallpaper row.

**Phase 5 — Product surface (P1-4, P1-5, P1-11, P1-12, P2.1–P2.4).**
Tasks: introduce a shared chart-state handoff (server-side session or signed short-lived token) and update all cross-links; replace URL-embedded birth PII with POST bodies; reject missing coordinates instead of defaulting to Delhi; correct the font paths in `src/lib/exporter.ts`; mount `ToastContainer`; add the profiles save flow; make the internal report cover all selected focus areas; remove or finish the WASM stub; fix mojibake Devanagari strings in `src/lib/astro.ts:600-638`.
Exit criteria: manual journey works end-to-end on mobile and desktop; exported PNG contains embedded glyphs; report reflects every selected area.

**Phase 6 — Delivery and verification (P0-5, P1-9, P2.5–P2.8).**
Tasks: fix CI paths; add typecheck, probe/validator, Playwright and migration jobs; add `webServer` to `playwright.config.ts`; wire Sentry; add a health endpoint and dependency audit; add secret scanning; prune weak/always-passing tests.
Exit criteria: a green pipeline from a clean checkout deploys successfully; a deliberate type error fails CI.

**Phase 7 — Repo hygiene (P2.4, P3.4).**
Tasks: curate the untracked tree into a committed set or a documented ignore list; remove build output/backups/base64 blobs/helper scripts from the source tree; ensure `git status` shows only intended work.
Exit criteria: `git status --porcelain` is empty after a clean clone + documented setup.

**Deliberately deferred (document, do not fake):** Kalachakra/Chāra/Ashtottari daśā, sunrise-boundary vāra, minute-precise saṅkrānti, KP/Placidus cusps, full regional chart divergence.

---

## 12. Open decisions for the product owner

1. **Release scope** — chart-only now (recommended), or hold for the premium stack?
2. **Regional depth** — labels only (current), or genuinely different reckoning/new-year output per state?
3. **Quota policy** — which numbers are authoritative: 5/day (quota module), 10/day (skill), 5/min (API docs)?
4. **Legacy surfaces** — delete the duplicated pipelines/generators, or keep one and adapt the other?
5. **Payment storage** — Neon-only, D1-only, or driver-aware (current code mixes both placeholder styles)?

---

## 13. Audit coverage and limitations

**Covered:** app shell/routing, deterministic engine, chart content, internal report, AI providers and prompt layers, server orchestration, auth/session, quota/rate limiting, DB drivers, payments, queue/DO jobs, Worker/runtime, CI/deploy, migrations, tests, docs, and repo hygiene.
**Limitations:** no live provider calls, no live database, no deployed Worker, no browser run, and no mutating command was executed (the coordinator's `bun` invocations were blocked by the sandbox policy). Findings marked "verify" — chiefly P1-14 (server entry path) and P1-13 (API dispatch) — require one build plus one runtime smoke pass to settle definitively.
