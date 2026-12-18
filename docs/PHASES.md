# Nakshatra Canvas - End-to-End Phase Plan

Single source of truth for what is shipped, what is blocked, and what comes next.
Recovered plan items from `PHASE_PLAN.md`, `IMPLEMENTATION_PLAN.md`, `FEATURE_DEVELOPMENT_GUIDE.md` and the
implementation gap audit are merged into the matching phases below; every merged item keeps its original ID and
acceptance criterion, and its source file is recorded in **Notes**.

Plan sources (read-only):

- `.kilo/plans/1795651443941-implementation-gap-audit.md` - gap audit (P0/P1/P2/P3 blockers, security and domain registers)
- `.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md` - recovered phases 1, 2, 2b, 3, 4, 5 and waves
- `.kilo/worktrees/picturesque-dahlia/IMPLEMENTATION_PLAN.md` - recovered phases 1-6 (GSAP / 21st.dev / mobile UX)
- `.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md` - recovered phases 1-4 (research, design, implementation, deploy)

**How to read this document.** The *Goal*, *Why now*, *Scope* and *Acceptance criteria* of each phase are the
original plan and are kept for traceability. The **Status** and **Notes** lines are the verified current state of
the shipped product. A planned file that never landed in the tree is called out explicitly instead of being
listed as if it existed.

## Status Board

| Phase | Goal | Owner discipline | Status | Blocked by |
|---|---|---|---|---|
| P0 Baseline and Deploy Integrity | Tree compiles, CI paths fixed, Worker forwards bindings and secrets | Build/Platform | DONE | - |
| P1 Chart Context Foundation | One chart handoff from URL -> store -> feature routes | Core/App | DONE | - (PII-free share tokens are a follow-up, not a blocker) |
| P2 Feature Shell and Shared States | Shared panel/empty/loading/error UI, mobile nav, breadcrumbs | Frontend | PARTIAL | The shared empty / loading / error components are still missing |
| P3 Chart and Wheel | Divisional charts, bhava overlay, share as image | Frontend + Engine | DONE (implemented scope) | Divisional charts need new varga maths in `src/lib/astro.ts` |
| P4 Dasa | Rich daśā systems in the engine only | Engine/Astrologer | DONE | - |
| P5 Rashital | Transits and pañchāṅga driven by the engine | Engine + Frontend | DONE | - |
| P6 Sky | Sky view from current chart | Frontend | DONE | - |
| P7 Nakshatra Atlas | Real 27-nakshatra dataset with deity/symbol/lord/padas | Content + Frontend | DONE | - |
| P8 Match | Ashtakoota 8-fold compatibility breakdown | Engine + Frontend | DONE | - |
| P9 Profiles | Saved profiles, deep links, export/import | Frontend | DONE | - |
| P10 Shared AI Interpretation Service | One Gemini-only interpretation API with deterministic fallback | Backend/AI | DONE | - |
| P11 Wallpaper Flagship Pipeline | BYOK -> AI art + deterministic SVG, gallery, PNG export | Backend/AI + Frontend | DONE (implemented scope) | Per-profile gallery/history and server-side PNG sizes are open |
| P12 Account, Quota, Payments | Secure session, enforced quota, payment integrity | Backend/Security | DONE (with caveats) | PBKDF2 -> scrypt, durable rate limiter, credits ledger |
| P13 Production QA, Perf, A11y | 0 tsc errors, green probe/validator, Playwright against deployed URL | QA | DONE (41/43 in production; the 2 failures are HTTP 429 quota responses, not defects) | - (the bundle budget and the CI gates are tracked in Known Remaining Gaps and Risks) |
| P14 Docs and Release | Docs match reality, commit + push, key rotation | Release | DONE (owner actions open) | Owner must rotate `GEMINI_API_KEY` + `NVIDIA_API_KEY` and set `RAZORPAY_WEBHOOK_SECRET` |
| Release d18e4964 | Child studio, premium yantra, motion controls and hardened guest purchases | Product / Docs | SHIPPED | Known gaps below |
| P15 On-device Studios and Predictions Timeline | Face morphysm, samudrika and a Vimśottarī predictions timeline, plus three chartless interpretation scopes | Frontend + Backend | SHIPPED - VERIFIED END TO END IN PRODUCTION (Worker d3d38519) | - |
| Release d3d38519 | On-device studios verified in the browser, CSP hardening, generator fixes, accessibility fixes | Product / Docs | SHIPPED | Known gaps below |
| P16 Engine varga charts and drishti | D1/D9/D10/D12 vargas and planetary aspects computed in the engine | Engine | PLANNED | - |
| P17 Account hardening, global limits and the credits ledger | A stronger password scheme, one shared rate limit, a spendable credits ledger | Backend/Security | PLANNED | Owner decision on the password KDF and on the quota-versus-ledger rule |
| P18 PII-free share tokens and the profile wallpaper gallery | Short signed share tokens, a server-backed gallery and purchase history | Backend + Frontend | PLANNED | Owner decision on the share PII policy |
| P19 Release gates: bundle, paint, CI and regional anchors | Enforced bundle budgets, a gated deploy, pinned regional truth | QA/Platform | PLANNED | P16, P18 |
| P20 On-device studios: runtime, accuracy and narrative tier | A reliable MediaPipe path, a measured accuracy contract, a stated narrative policy | Frontend + Backend | PARTIALLY DONE (runtime: the CDN path works with the CSP fixed; the accuracy contract and the narrative tier are open) | P16, P17, P19 |

## Phase 0 - Baseline and Deploy Integrity

**Goal.** Make the working tree type-check, make CI and the Cloudflare Worker build actually run, and give every
later phase a green baseline to land on.

**Why now.** The gap audit records that `bunx tsc --noEmit` fails with numerous errors (gap audit P0-1), the deploy
workflow points at `./GOGAJI/...` inside a repository that already *is* `GOGAJI` (P0-5), and the Worker entry drops
every binding and secret so key-gated paths silently degrade (P0-6). Nothing else can be verified until this closes.

**Scope.**

- `src/server/session-worker.ts` - import `verifySession` (gap audit P0-1).
- `src/server/ai.ts` - premium typing (`currentUserId()` may be null; `Plan` is a string).
- `src/routes/account.tsx` - import path `~/server/api-auth` -> `src/server/api-auth.server.ts`.
- `src/lib/astrology-pipeline.ts` - duplicate `name:` key, escaped template literal, `LIFE_AREAS`/Placement misuse.
- `src/routes/api/preview/-route.ts` - unreachable legacy route file; delete or convert.
- `src/components/ZodiacWheel.tsx`, `src/components/RashiChart.tsx`, `src/routes/canvas.tsx` - `chart.GRAHAS` misuse.
- `worker.ts`, `src/server/env-sync.ts`, `wrangler.jsonc` - forward `Env`, bridge secrets, declare D1/queue/DO.
- `.github/workflows/deploy.yml` - repo-root install -> typecheck -> probe/validator -> build -> deploy.
- `src/server.tsx` - SSR API dispatch must load the router before route lookup (gap audit P1-13).
- `vite.config.ts` - prove the server entry path with a real build (gap audit P1-14).
- `src/lib/astro.ts` - repair mojibake Devanagari strings (gap audit P3.5).

**Acceptance criteria.**

- `bunx tsc --noEmit` exits 0 with zero errors.
- `bun run scripts/probe.ts` exits 0 and deterministic SVG output is byte-identical to the pre-change output.
- `bun run scripts/validate-chart.ts` exits 0.
- `src/routes/api/preview/-route.ts` no longer exists, or is a valid route file reachable by the router.
- CI runs install -> typecheck -> unit/probe -> build -> deploy from the repository root.
- A deliberately introduced type error fails CI before the deploy step.
- `worker.ts` forwards the full `Env` to the Start handler and calls `syncEnvFromWorker(env)`.
- `wrangler.jsonc` declares every binding the code uses (D1, queue, DO) with matching names.
- An API smoke test reaches `/api/generate`, `/api/events`, `/api/job/$id` and `/api/payment/*` through the built server.
- The built Worker bundle contains the server entry declared in `vite.config.ts`.
- No `*.bak`, `*.b64` or ad-hoc helper scripts remain inside `src/lib/`.
- Devanagari strings in the daśā label block render without mojibake.

**Dependencies.** None - this phase gates everything.

**Status.** DONE - `bunx tsc --noEmit` reports 0 errors, the Cloudflare build is chunked and completes, and the
Worker is deployed and production-verified (see P13 for the production E2E evidence).

**Notes.** Evidence: `src/server/session-worker.ts`, `src/server/ai.ts`, `src/routes/account.tsx`,
`src/lib/astrology-pipeline.ts`, `src/components/ZodiacWheel.tsx`, `src/routes/canvas.tsx`, `worker.ts`,
`wrangler.jsonc`, `.github/workflows/deploy.yml`, `src/server.tsx`, `src/lib/astro.ts`, `scripts/probe.ts`,
`scripts/validate-chart.ts`. The unreachable `src/routes/api/preview/-route.ts` is gone; the live preview routes
are `src/routes/api/preview.ts` and `src/routes/api/preview/lightweight.ts`. The verification gate set that
actually exists is `bunx tsc --noEmit`,
`bun run scripts/probe.ts`, `bun run scripts/validate-chart.ts` and `bun run build:cloudflare`; the recovered
guide's `bun run lint`, `bun run typecheck`, `bun run test` and `bun run test:e2e` are **not** defined in
`package.json` and are not used. Residual: `.github/workflows/deploy.yml` still runs install -> build -> deploy
only; it does not run the type-check, probe or validator gates before deploying.

## Phase 1 - Chart Context Foundation

**Goal.** One shared chart context: birth input -> deterministic chart -> store -> every feature route resolves
URL -> store -> empty state, with no PII in URLs and consistent state across tabs.

**Why now.** This is the unblocker for every other feature phase. The gap audit found cross-links from
dasha/sky/rashifal/match/atlas omitting `search.chart` while canvas required it, so users landed on "No chart data"
(gap audit P1-11), and full birth input travelled in query strings and SSE URLs (P1-4).

**Scope.**

- `src/lib/chart-store.ts` - chart state store (created).
- `src/components/ChartProvider.tsx` - React context over the store (created).
- `src/routes/__root.tsx` - provider mount point.
- `src/components/Generator.tsx` - writes the computed chart into the store.
- `src/routes/rashifal.tsx`, `src/routes/sky.tsx`, `src/routes/atlas.tsx`, `src/routes/match.tsx`, `src/routes/profiles.tsx` - resolve chart from the store.
- `src/routes/canvas.tsx` - read from the store instead of `search.chart` (gap audit P1-11).
- `src/routes/api/events.ts:150-155` - stop sending birth PII in a query parameter.
- `src/lib/exporter.ts` - share/export payload without PII.
- `src/lib/chart-store.ts` - cross-tab synchronisation (BroadcastChannel / storage event).

**Acceptance criteria.**

- The 5 feature routes `src/routes/{rashifal,sky,atlas,match,profiles}.tsx` resolve URL -> store -> empty state with no runtime error.
- `src/lib/chart-store.ts`, `src/components/ChartProvider.tsx`, `src/routes/__root.tsx` and `src/components/Generator.tsx` exist and are wired together.
- Navigating from the generator to any feature route shows the same chart without re-entering birth data.
- A feature route opened without a chart renders the shared empty state, not a crash or a blank page.
- No birth name, place, latitude or longitude appears in any `?search=` parameter, route path or SSE URL.
- Share links carry an opaque token that resolves to a server-side or signed short-lived payload.
- Opening the app in a second tab reflects the chart set in the first tab within one interaction.
- Reloading a share link on a second device restores the same chart or the documented empty state.

**Dependencies.** P0 (shared UI primitives for the empty state come from P2; the store itself needs none).

**Status.** DONE - the store (`src/lib/chart-store.ts`, versioned key `gogaji.activeChart.v1`), the React provider
(`src/components/ChartProvider.tsx`), the provider mount (`src/routes/__root.tsx`), the writer
(`src/components/Generator.tsx`) and every feature route resolving URL -> store -> empty state are in place. The
legacy `?chart=` path was fixed: TanStack Router parses that parameter into an object, so each route now accepts
the parameter as a string **or** an object before reviving it into a chart. Remaining follow-up: short PII-free
share tokens instead of raw chart JSON in the URL.

**Notes.** Evidence: `src/lib/chart-store.ts` (versioned key, `saveActiveChart` / `loadActiveChart` /
`clearActiveChart`), `src/components/ChartProvider.tsx` (context plus a `storage` event listener for cross-tab
updates), `src/routes/__root.tsx` (provider mount), `src/components/Generator.tsx` (`setStoredChart` after the
chart is computed), and the string-or-object `?chart=` resolver in `src/routes/canvas.tsx`,
`src/routes/dasha.tsx`, `src/routes/sky.tsx`, `src/routes/rashifal.tsx`, `src/routes/match.tsx`,
`src/routes/atlas.tsx` and `src/routes/profiles.tsx`. `src/routes/api/events.ts` takes the birth input in the
POST body, so no birth PII travels in a query string or an SSE URL.

## Phase 2 - Feature Shell and Shared States

**Goal.** A single feature shell: shared panel / empty / loading / error primitives, mounted toasts, mobile nav,
breadcrumbs, and the GSAP + 21st.dev animation and gesture foundation.

**Why now.** Only `ClientOnly.tsx` and `Toast.tsx` survive in `src/components/ui/*`; `ToastContainer` is defined but
mounted nowhere, so account-page toasts never appear (gap audit P2.1). The recovered plans put animation primitives,
gestures, haptics and the mobile bottom sheet in the same wave, and the shared shell is the substrate for P3-P9.

**Scope.**

- `src/components/ui/` - add `Panel.tsx`, `EmptyState.tsx`, `Loading.tsx`, `ErrorState.tsx`, `Banner.tsx`, `BottomSheet.tsx`, `Breadcrumbs.tsx`.
- `src/components/ui/Toast.tsx` - mount `ToastContainer`.
- `src/routes/__root.tsx` - shell, mobile nav, toast container, breadcrumbs mount.
- `src/components/ui/button.tsx`, `src/components/ui/checkbox.tsx`, `src/components/ui/switch.tsx`, `src/components/ui/input.tsx` - micro-interactions (ripple, flip, focus transitions).
- `src/components/GeneratorForm.tsx`, `src/components/FocusAreaSelector.tsx`, `src/components/PresetSelector.tsx` - animated form, haptic chip group, snap carousel.
- `src/components/DateTimePicker.tsx`, `src/components/PlaceAutocomplete.tsx` - native-feeling inputs.
- `src/lib/animations/index.ts`, `src/lib/gestures/index.ts`, `src/lib/haptics/index.ts` - animation, gesture and haptics primitives.
- `src/app/global.css` - safe-area CSS variables (`env(safe-area-inset-*)`).

**Acceptance criteria.**

- `src/components/ui/` exposes panel, empty-state, loading and error primitives in addition to `ClientOnly.tsx` and `Toast.tsx`.
- `ToastContainer` is mounted once and account-page toasts are visible.
- A mobile viewport (< 640px) shows a nav bar exposing every primary route.
- Every feature route renders breadcrumbs above the page content.
- The same empty / loading / error component is used by all feature routes; no page defines a private duplicate.
- The generator opens as an animated bottom sheet below 640px and inline at 640px and above.
- Swiping from the left edge navigates back through `router.back()`.
- Pull-to-refresh triggers on the gallery surface and reloads the list.
- Safe-area variables are defined and no content is clipped on a notched viewport.
- Button ripple, checkbox flip and toggle flip animate on interaction.
- Haptic feedback fires on chip/toggle selection and respects the throttling wrapper.
- Every new primitive has a `RESEARCH.md` reference and a license note before implementation.

**Dependencies.** P1 (empty state needs a chart-empty contract); P0 for type-check parity.

**Status.** PARTIAL - `ToastContainer` is mounted in `src/routes/__root.tsx`, and `MotionProvider` now supplies
one shared motion preference with a manual footer control. Every feature route still has its own loading, error and
degraded state, and small viewports still hide the desktop navigation instead of receiving a dedicated mobile nav.

**Notes.** Evidence: `src/components/ui/Toast.tsx` and `src/routes/__root.tsx` (the toast container is mounted),
`src/components/MotionPreference.tsx` (reduced-motion default, saved manual choice and Play / Pause control),
`src/components/Chrome.tsx` (the footer motion toggle), and `src/styles/motion.css` (the paused-motion rules). The
planned `src/components/ui/Panel.tsx`, `EmptyState.tsx`, `Loading.tsx`, `ErrorState.tsx`, `Banner.tsx`,
`BottomSheet.tsx`, `Breadcrumbs.tsx`, `src/lib/animations/`, `src/lib/gestures/` and `src/lib/haptics/` are **not**
in the tree; per-feature states remain local to the routes.

## Phase 3 - Chart and Wheel

**Goal.** A correct rashi chart and zodiac wheel: divisional charts (D1/D9/D10/D12), bhava overlay, and share as
image.

**Why now.** The chart surfaces currently misread chart shape (`chart.GRAHAS` metadata used as placements in the
wheel, the rashi chart and canvas) and the PNG export requests font files that do not exist, risking tofu glyphs in
the Devanagari mantra (gap audit P1-12, P0-1).

**Scope.**

- `src/routes/canvas.tsx` - divisional chart selector D1/D9/D10/D12, bhava overlay toggle.
- `src/components/RashiChart.tsx` - placements from `chart.planets` / `chart.moon`, bhava boundaries.
- `src/components/ZodiacWheel.tsx` - placement-driven wheel, sign labels.
- `src/lib/exporter.ts` - font paths `public/fonts/noto-sans-devanagari-400.woff2` and `public/fonts/cinzel-latin.woff2`.
- `src/content/vedic-mapping.ts` - divisional chart and bhava labels.
- `src/lib/astro.ts` - divisional chart computation if not already exposed by the engine.

**Acceptance criteria.**

- Canvas renders D1, D9, D10 and D12 divisional charts from engine output only.
- A bhava overlay toggle draws house boundaries and house numbers over the rashi chart.
- `src/components/ZodiacWheel.tsx` reads placements from `chart.planets` / `chart.moon`, never from `chart.GRAHAS`.
- `src/components/RashiChart.tsx` labels each planet from its placement sign.
- Nakṣatra pada on the canvas is read from the placement, not from the `NAKSHATRAS` content entry.
- Share as image exports a PNG that embeds the shipped font files.
- The exported PNG shows no tofu glyphs for the Devanagari mantra.
- The exported PNG is downloadable from the mobile viewport without a layout break.

**Dependencies.** P1, P2.

**Status.** DONE for the implemented scope - clickable houses (sign, lord, occupants), dasha-aware planet detail,
cross-links to the Atlas and Match pages, a 2400x2400 PNG export with embedded fonts and keyboard-accessible SVG
glyphs are shipped. OPEN: divisional charts (D1/D9/D10/D12) require new varga maths in `src/lib/astro.ts`, the
single source of truth, and are not implemented; the drishti table is still private to
`src/components/ZodiacWheel.tsx` and should move into the engine.

**Notes.** Evidence: `src/routes/canvas.tsx` (houses rendered as real `<button>` elements with `aria-pressed` and
`aria-label`, the selected-house panel, `svgToPngBlob(markup, 2400, 2400)` with `fontDataUris()`),
`src/components/RashiChart.tsx` (north and south charts whose house and planet glyphs carry `role="button"`,
`tabIndex`, `aria-label` and a key handler), `src/components/ZodiacWheel.tsx` (placement-driven wheel with a
private `DRISHTI` table; its nakṣatra sectors are click-only and not individually focusable),
`src/lib/exporter.ts` (font paths `public/fonts/noto-sans-devanagari-400.woff2` and
`public/fonts/cinzel-latin.woff2`, embedded data-URI `@font-face`), `public/fonts/`. Not in the tree: any
D1/D9/D10/D12 selector or varga maths - `src/lib/astro.ts` exposes the rāśi chart only.

## Phase 4 - Dasa

**Goal.** One engine-owned daśā implementation: vimshottari, sputa, yogini, kalachakra, char and ashtottari, with
a rich `DashaResult` carrying antardasha and pratyantardasha.

**Why now.** `src/lib/astro.ts:843 calculateDasha` and `:780 calculateVimshottariDasha` exist but the audit found the
balance of the first nakṣatra is not carried, antardaśā sub-periods are given full-year durations, the alternate
systems index diacritic nakṣatra names with `indexOf` (returning -1), and daśā maths is duplicated outside the engine
in `src/routes/api/events.ts` (gap audit P1-7, P1-10).

**Scope.**

- `src/lib/astro.ts:780` - `calculateVimshottariDasha` rich `DashaResult` (antardasha, pratyantardasha).
- `src/lib/astro.ts:843` - `calculateDasha` dispatch for vimshottari / sputa / yogini / kalachakra / char / ashtottari.
- `src/lib/astro.ts:640-646,657-677,692-711,713-735` - nakṣatra index map, first-period balance, proportional antardaśā.
- `src/lib/astro.ts` - kāla timings (Rāhu / Yamaganda / Gulika) with local-day and sunrise handling.
- `src/routes/dasha.tsx` - render the rich result, regional system selector.
- `src/routes/api/events.ts:60-132` - delete the out-of-engine daśā and kāla maths.
- `src/lib/regional-calculations.ts` - KP cusps, sputa and yogini helpers that call into `astro.ts`.
- `src/content/regional.ts` - regional naming consumed by the daśā view.
- `scripts/validate-chart.ts` - regional daśā cases.

**Acceptance criteria.**

- `calculateDasha` returns vimshottari, sputa, yogini, kalachakra, char and ashtottari systems for one chart.
- `calculateVimshottariDasha` returns antardasha and pratyantardasha levels inside `DashaResult`.
- The legacy flat `vimshottariDasha` export is removed and no module imports it.
- The first mahādaśā starts with the balance of the birth nakṣatra, not at zero.
- Antardaśā durations are proportional to the parent mahādaśā and sum to it exactly.
- Alternate-system lookup never resolves a nakṣatra index of -1 for diacritic engine names.
- Kāla timings are produced by `src/lib/astro.ts` using the chart timezone and sunrise boundary.
- `src/routes/api/events.ts` contains no antardaśā or kāla arithmetic.
- `bun run scripts/validate-chart.ts --regional` passes for Tamil, Bengali and Malayalam cases.
- `/dasha` renders the rich result and shows an explicit empty state without a chart.

**Dependencies.** P0, P1, P2.

**Status.** DONE - `calculateDasha` dispatches six systems (vimshottari, sputa, yogini, kalachakra, char,
ashtottari), the page shows the current mahādaśā, the current antardaśā and the upcoming transitions, and the AI
interpretation is served by `POST /api/interpret` with scope `dasha`.

**Notes.** Evidence: `src/lib/astro.ts` (`calculateVimshottariDasha`, `calculateDasha` and the per-system
calculators), `src/routes/dasha.tsx` (system selector, current mahādaśā / antardaśā, upcoming transitions, the
`/api/interpret` call with scope `dasha`), `src/server/interpret.ts` (the `dasha` scope block),
`scripts/validate-chart.ts` (the script takes no flags - there is no `--regional` mode; the regional cases run as
part of the normal pass and are printed, not asserted). Residual: `src/routes/api/events.ts` still carries its own daśā arithmetic
(`getDashaInfo`) and kāla timings (`getKaalTimings`) instead of calling the engine, so the "no out-of-engine
daśā arithmetic" criterion is not yet met on that route.

## Phase 5 - Rashital

**Goal.** Transit and pañchāṅga views driven by `computeTransits` and `computePanchang`, with a domain-driven internal
report.

**Why now.** `computeTransits` (`src/lib/astro.ts:457`) and `computePanchang` (`src/lib/astro.ts:569`) are the sanctioned
engine entry points, while the report layer still emits empty aspect/conjunction arrays, fixed transit sentences and
hardcoded sign-lord tables (gap audit P1-6).

**Scope.**

- `src/lib/astro.ts:457` - `computeTransits`.
- `src/lib/astro.ts:569` - `computePanchang`.
- `src/routes/rashifal.tsx` - transit and pañchāṅga views, chart from the store.
- `src/lib/astrology-pipeline.ts` - aspects, conjunctions, transit impact, gemstones and remedies computed from engine facts.
- `src/lib/astrology-pipeline.ts:435-441` - remove hardcoded regional new-year month/date strings.
- `src/components/Generator.tsx:373`, `src/components/GenerateWallpaper.tsx:131` - report covers every selected focus area.
- `src/routes/api/generate.ts:22-24`, `src/routes/api/preview.ts:18-20` - reject missing coordinates instead of defaulting to Delhi.

**Acceptance criteria.**

- `src/routes/rashifal.tsx` lists transits from `computeTransits` with sign, degree and retrograde from the engine.
- `src/routes/rashifal.tsx` displays tithi, yoga and karana from `computePanchang`.
- The internal report returns non-empty aspects and conjunctions derived from placements.
- No fixed sentence stands in for transit impact or daśā commentary.
- No hardcoded sign-lord table is used where the engine already provides the lord.
- A 3-area focus selection produces a 3-area reading, not a single-area reading.
- Missing or invalid coordinates return HTTP 400; no chart is silently computed for Delhi.
- Ambiguous local times are flagged in `chart.notes`.

**Dependencies.** P1, P2, P4 (daśā commentary feeds the reading).

**Status.** DONE - the page offers month navigation, computes the pañchāṅga and the transits per rāśi from the
engine, renders twelve sign cards and a sign detail panel, and the AI interpretation is served by
`POST /api/interpret` with scope `rashifal`.

**Notes.** Evidence: `src/routes/rashifal.tsx` (month navigation, `computePanchang`, `computeTransits`, twelve
sign cards, the sign detail panel, the `/api/interpret` call with scope `rashifal`), `src/lib/astro.ts`
(`computeTransits`, `computePanchang`), `src/server/interpret.ts` (the `rashifal` scope block),
`src/lib/astrology-pipeline.ts` (internal report). `src/routes/api/generate.ts` and `src/routes/api/preview.ts`
reject invalid or half-supplied coordinates with HTTP 400 (`AstroInputError`); when both coordinates are absent
the response carries `approximateLocation: true` and the fallback location label instead of failing.

## Phase 6 - Sky

**Goal.** A sky view rendered from the current chart: visible positions, ascendant, and the day/night sky mood used by
the wallpaper pipeline.

**Why now.** `/sky` is one of the five routes already wired to the chart store, but it still needs engine-backed
content and the shared shell states before it is a shippable page.

**Scope.**

- `src/routes/sky.tsx` - sky view, chart from the store.
- `src/components/Starfield.tsx` - star layout and twinkle behaviour.
- `src/components/ui/EmptyState.tsx`, `src/components/ui/Loading.tsx` - shared states on this route.
- `src/lib/astro.ts` - ascendant, sun/moon altitude data used by the sky view.
- `src/content/vedic-mapping.ts` - sky glyph mapping.

**Acceptance criteria.**

- `/sky` renders the current chart's ascendant and planetary positions from engine output.
- The sky view animates without jank on a mid-range mobile viewport.
- Opening `/sky` without a chart shows the shared empty state.
- The sky view honours the P1 store contract (no `search.chart` dependency).
- A deep link to `/sky` with a valid chart token restores the same sky configuration.

**Dependencies.** P1, P2, P3.

**Status.** DONE - the page has a date scrubber, a transit map with retrograde markers, a transit detail panel and
the AI interpretation served by `POST /api/interpret` with scope `sky`.

**Notes.** Evidence: `src/routes/sky.tsx` (the date scrubber, `computeTransits`, retrograde markers, the transit
detail panel, the `/api/interpret` call with scope `sky`), `src/lib/astro.ts` (`computeTransits`),
`src/server/interpret.ts` (the `sky` scope block), `src/components/Starfield.tsx`. The shared
`src/components/ui/EmptyState.tsx` and `src/components/ui/Loading.tsx` are **not** in the tree; the route renders
its own empty and error states. Residual: the `sky` scope block in `src/server/interpret.ts` is built from
`computeTransits(new Date())`, not from the instant the user scrubbed to.

## Phase 7 - Nakshatra Atlas

**Goal.** A real 27-nakshatra dataset with deity, symbol, ruling planet and the four padas, browsable at `/atlas`.

**Why now.** The atlas route currently links away without chart state and has no dataset of its own, so it cannot
render a meaningful entry.

**Scope.**

- `src/routes/atlas.tsx` - atlas browser, chart from the store.
- `src/content/nakshatras.ts` - 27 entries: deity, symbol, ruling planet, pada lords.
- `src/content/vedic-mapping.ts` - nakṣatra -> rashi mapping reused from the engine tables.
- `src/lib/astro.ts` - placement -> nakṣatra lookup for the "your nakshatras" view.

**Acceptance criteria.**

- The atlas dataset contains exactly 27 nakṣatra entries.
- Every entry carries deity, symbol, ruling planet and all four padas.
- `/atlas` lists all 27 nakṣatras and opens a detail view for each.
- The detail view renders the chart's own nakṣatra with the current pada highlighted when a chart exists.
- Without a chart the atlas still lists and opens every nakṣatra.
- Nakṣatra names and pada lords match the engine's diacritic names (no ASCII/Unicode mismatch).

**Dependencies.** P1, P2.

**Status.** DONE - `src/content/nakshatras.ts` derives the 27 nakṣatras from `src/content/vedic-mapping.ts` with
code-derived pada lords, the atlas lists tiles with planet counts, each nakṣatra opens a detail panel, and the AI
interpretation is served by `POST /api/interpret` with scope `atlas`.

**Notes.** Evidence: `src/content/nakshatras.ts` (`NAKSHATRA_DETAILS` built from `NAKSHATRAS`, the pada lords
computed from `PLANET_ORDER`), `src/content/vedic-mapping.ts` (the 27-entry source table),
`src/routes/atlas.tsx` (tiles carrying the chart's planet counts, the detail panel, the `/api/interpret` call with
scope `atlas`), `src/server/interpret.ts` (the `atlas` scope block).

## Phase 8 - Match

**Goal.** Compatibility scoring with a transparent 8-fold Ashtakoota breakdown.

**Why now.** `calculateAshtakoota` exists as an engine function but the page exposes no per-fold reasoning, so a
match result cannot be audited by the user.

**Scope.**

- `src/routes/match.tsx` - match form, chart from the store.
- `src/lib/astro.ts` - `calculateAshtakoota` 8-fold breakdown (varna, vashya, yoni, gana, bhakut, nadi, manasa, compatibility).
- `src/components/ui/Panel.tsx` - per-fold result panels.
- `src/content/vedic-mapping.ts` - fold descriptions and remedy hints.

**Acceptance criteria.**

- `calculateAshtakoota` returns all 8 folds with score and a short reason for each.
- `/match` renders one row per fold with score and reason.
- A missing chart on either side shows the shared empty state.
- The overall score equals the documented aggregate of the 8 folds.
- Match results are reproducible for the same two birth inputs.
- No fold is scored from a hardcoded sign-lord table.

**Dependencies.** P1, P2, P4.

**Status.** DONE - the page shows a dual natal summary, the eight koṭas (Varṇa, Vāṣya, Tāra, Yoni, Graha Maitrī,
Gaṇa, Bhakūṭa, Nāḍī) on the existing `calculateAshtakoota` maths, a total score with a band, and the AI
interpretation served by `POST /api/interpret` with scope `match`.

**Notes.** Evidence: `src/routes/match.tsx` (`calculateAshtakoota`, the `KOOTAS` table, the band thresholds, the
second-chart form, the `/api/interpret` call with scope `match`), `src/server/interpret.ts` (the `match` scope
block). Residual: the koṭa maths still lives in the route rather than in `src/lib/astro.ts`, so it is not yet
behind the single-source-of-truth rule the phase planned; the planned `src/components/ui/Panel.tsx` is **not** in
the tree.
## Phase 9 - Profiles

**Goal.** Saved profiles with per-profile deep links, export and import.

**Why now.** Profiles are read but never written (gap audit P2.2), and the route still encodes birth data in the URL
(gap audit P1-4), which is the last PII leak in the feature routes.

**Scope.**

- `src/routes/profiles.tsx` - list, save, select, deep-link, export, import.
- `src/lib/chart-store.ts` - profile-scoped chart selection.
- `src/routes/api/profiles.ts` - profile CRUD with server-side validation.
- `src/lib/exporter.ts` - profile export/import payload format.
- `src/server/db.ts` - profile storage through the active driver.

**Acceptance criteria.**

- A profile can be created, edited and deleted from the UI.
- Each profile has a stable deep link that restores its chart.
- Deep links contain an opaque profile id and no birth PII.
- Export produces a portable file that re-imports into a fresh browser session.
- Import rejects a malformed payload with a typed error and does not partially write.
- The profiles route renders the shared empty state when no profiles exist.

**Dependencies.** P1, P2, P12 (a signed-in user owns stored profiles).

**Status.** DONE - saved profiles carry engine-computed summaries, each profile deep link publishes to the chart
context so no chart JSON travels in the URL, and JSON export/import validates every row and never silently
overwrites an existing profile.

**Notes.** Evidence: `src/routes/profiles.tsx` (profiles held in `localStorage` under `gogaji.profiles`, the
engine-computed summary per profile, `openFeature` publishing to the chart store and then navigating, the export
payload, the import validator that skips duplicates and invalid rows and caps the list at 50),
`src/lib/chart-store.ts` and `src/components/ChartProvider.tsx` (the published chart), `src/lib/exporter.ts`
(`downloadBlob`). The planned `src/routes/api/profiles.ts` (server-side CRUD) is **not** in the tree - profiles
are browser-local.

## Phase 10 - Shared AI Interpretation Service

**Goal.** One server-only interpretation endpoint that renders readings for the reading / daśā / rashifal / sky /
atlas / match scopes using Gemini only, with a deterministic fallback, BYOK support and rate limiting.

**Why now.** Interpretation logic is currently spread across the generator pipeline, and the BYOK contract is broken:
`requireKey` throws before the `?? override` branch, so a per-request key can never take effect and the env key always
wins (gap audit P0-3). A shared service is also the only way to apply one rate limit and one BYOK rule everywhere.

**Scope.**

- `src/server/interpret.ts` - scope registry (reading, dasha, rashifal, sky, atlas, match), prompt assembly, provider call.
- `src/routes/api/interpret.ts` - HTTP boundary: validation, rate limit, quota check, typed errors.
- `src/lib/gemini.ts` - Gemini client with bounded timeout.
- `src/lib/env.ts:46-56` - key resolution order override -> env.
- `src/server/ai.ts:309-315` - shared per-IP limiter reused by the interpretation route.
- `src/lib/astrology-pipeline.ts` - interpretation input restricted to engine facts.
- `src/content/life-areas.ts`, `src/content/problems.ts` - scope content tables.

**Acceptance criteria.**

- `POST /api/interpret` accepts a scope from {reading, dasha, rashifal, sky, atlas, match} and rejects anything else with 400.
- Only Gemini is called; no other provider key is read on the interpretation path.
- A missing or failing Gemini key returns the deterministic fallback text and still renders the page.
- A non-empty per-request BYOK key overrides the environment key.
- With no environment key set, a supplied BYOK key still succeeds.
- No key value appears in logs, error strings or response bodies.
- The route enforces a per-IP rate limit and returns HTTP 429 when exceeded.
- Interpretation text contains only facts present in the engine chart payload.

**Dependencies.** P1 (chart facts), P12 (quota check).

**Status.** DONE - `src/server/interpret.ts` plus `POST /api/interpret` serve the scopes reading, dasha, rashifal,
sky, atlas and match; the provider is Gemini only; the prompt is the canonical `buildReadingPrompt` plus a
separated scope block; `degraded: true` means a provider failure only and the deterministic engine-fact fallback
is returned instead; a per-request BYOK key overrides the environment key; and the route sits behind both the
rate limiter and the per-user / anonymous quota gate. The service now also serves the `face`, `palm` and `prediction`
scopes: they take a scope-specific context instead of a birth chart, `birth` is optional for them, no chart is
computed, and a missing or malformed context answers HTTP 400 `INVALID_CONTEXT`; the six chart scopes still require
`birth` and still answer HTTP 400 `INVALID_BIRTH`.

**Notes.** Evidence: `src/server/interpret.ts` (the scope registry, `scopeFacts`, the separated
`--- SCOPE FOCUS ---` block, the 60s timeout and the deterministic fallback),
`src/routes/api/interpret.ts` (body validation, the 400 codes, the rate-limit and quota gates, the
`{ text, degraded, model }` response), `src/lib/gemini.ts` (`buildReadingPrompt`, `ReadingProvider = "gemini"` -
no other reading provider is called), `src/lib/env.ts` (`getKey`: override > Workers binding > `process.env`),
`src/server/rate-limit.server.ts` (the generation scope), `src/server/quota.server.ts` (`enforceQuota`). The three
chartless scopes are validated in `src/routes/api/interpret.ts` (`parseFaceContext`, `parsePalmContext`,
`parsePredictionContext`) and rendered by the standalone fact blocks in `src/server/interpret.ts`; the caps are 12
traits of 120 characters, 20 features, 8 lines, 12 mounts and 12 prediction windows with 8 focus entries each.

## Phase 11 - Wallpaper Flagship Pipeline

**Goal.** The flagship path end to end: BYOK -> Gemini -> NVIDIA -> deterministic SVG fallback, the
problem-area content tables, the `/wallpaper/$token` gallery and PNG export.

**Why now.** The deterministic SVG path already always renders (the only coherent part of the system per the audit),
but the AI path is broken in wiring: BYOK overrides are unreachable, quota is bypassed by `/api/generate`, and the
Worker never receives secrets, so a "premium" request silently degrades.

**Scope.**

- `src/routes/api/generate.ts` - shared quota + rate-limit gate before any provider call.
- `src/server/ai.ts` - provider orchestration, quota enforcement, deterministic fallback.
- `src/lib/wallpaper.ts` - deterministic SVG composition, 8 problem areas with distinct motifs and colours.
- `src/lib/nvidia.ts` - NVIDIA image call, `NO_TEXT_CLAUSE`, focus-area mood.
- `src/content/problems.ts`, `src/content/life-areas.ts` - problem areas, houses, planets, motifs, remedies.
- `src/routes/wallpaper/$token.tsx` - shareable gallery entry with PNG export.
- `src/routes/api/wallpapers.ts`, `src/routes/api/wallpapers/$id.ts` - gallery CRUD and pagination.
- `src/components/Generator.tsx`, `src/components/GenerateWallpaper.tsx` - generator shell, focus-area selection, skeleton -> content flip.
- `src/lib/exporter.ts` - font paths for PNG export.
- `src/components/WallpaperGrid.tsx`, `src/components/WallpaperDetail.tsx`, `src/components/CreditWallet.tsx` - gallery surfaces.
- `src/components/ui/Banner.tsx` - calm amber, dismissible error banner.

**Acceptance criteria.**

- A request with a valid BYOK key and a downed provider still returns a deterministic SVG wallpaper.
- `/api/generate` and `/api/preview` share one quota path and return HTTP 429 when the limit is hit.
- Focus areas reach both the prompt and the art mood, and each of the 8 problem areas renders a visually distinct poster.
- The internal report covers every selected focus area, not only the first.
- `/wallpaper/$token` renders the stored wallpaper without exposing birth PII.
- PNG export downloads from the gallery with embedded fonts and no tofu glyphs.
- The gallery lists the user's wallpapers with pagination and pull-to-refresh.
- The AI error banner appears on provider failure and auto-dismisses after 8 seconds.
- No provider key value is persisted server-side or written to logs.
- `src/routes/api/debug/db.ts` and `src/routes/api/test-body/route.ts` are removed or gated to non-production builds.

**Dependencies.** P0, P2, P10, P12.

**Status.** DONE for the implemented scope - `/api/generate` gates quota and rate limit before any provider call, the
deterministic SVG art always renders, the Gemini reading degrades gracefully, BYOK is honoured for Premium
accounts, the selected focus areas reach both the prompt and the art mood, and the regional pañchāṅga anchors the
chart. Release d18e4964 adds the browser-only Child Wallpaper studio, the two-tier Premium Yantra product and the
shared reduced-motion / manual-pause controls. OPEN: a per-profile gallery/history and server-side PNG sizes beyond
the client 2400x2400 export.

**Generator fixes.** The 2026-12-15 production run found and fixed two generator defects: the hero hand-off
(`/?name=...`) did not fill the name field, because the state was initialised once, and the selected focus area was
dropped before the deterministic SVG was rendered, so the focus band never appeared.

**Notes.** Evidence: `src/routes/api/generate.ts` (the rate-limit and quota gates, `parseWallpaperRequest`),
`src/server/ai.ts` (the Premium-only BYOK check, the parallel reading and image budgets, the deterministic SVG
fallback), `src/lib/wallpaper.ts` (the SVG composition and the focus-area motifs), `src/lib/nvidia.ts` (the image
call and the focus-area mood), `src/content/problems.ts` and `src/content/life-areas.ts` (the content tables),
`src/components/Generator.tsx` (the focus-area checklist and the regional-system selector),
`src/lib/astrology-pipeline.ts` (`generateInternalReport` anchored on `computeRegionalPanchanga`),
`src/lib/exporter.ts` and `src/routes/canvas.tsx` (the client 2400x2400 export). Release evidence also includes
`src/components/ChildWallpaper.tsx`, `src/routes/child-wallpaper.tsx`, `src/lib/yantra-selection.ts`,
`src/lib/yantra-art.ts`, `src/content/yantras.ts`, `src/components/MotionPreference.tsx` and
`src/styles/motion.css`. The focus-area checklist and the preset picker are rendered inline in `src/components/Generator.tsx` rather than in the planned
`src/components/FocusAreaSelector.tsx`, `src/components/PresetSelector.tsx` and `src/components/GeneratorForm.tsx`.
The planned
`src/routes/api/wallpapers.ts`, `src/routes/api/wallpapers/$id.ts`, `src/components/WallpaperGrid.tsx`,
`src/components/WallpaperDetail.tsx`, `src/components/CreditWallet.tsx` and `src/components/ui/Banner.tsx` are
**not** in the tree; `src/routes/wallpaper/$token.tsx` serves one purchased wallpaper by token. The debug and
test-body routes (`src/routes/api/debug/db.ts`, `src/routes/api/test-body/route.ts`) are gone. Generator evidence for
the two fixes above: `src/components/Generator.tsx` (the `initialName` effect that refills the name field and the
`focusAreas` passed to the deterministic SVG render).

## Phase 12 - Account, Quota, Payments

**Goal.** A secure account surface: HttpOnly session cookies, enforced quotas, and payment verification that either
stores the wallpaper or aborts.

**Why now.** The login response currently returns the full `Set-Cookie` value inside the JSON body (gap audit P0-2),
the quota module records but never checks generations (P0-4), and the payment flow can create a paid order with no
stored row while `timingSafeEqual` throws on malformed signatures (P1-3).

**Scope.**

- `src/routes/api/auth/login.ts`, `src/routes/api/auth/register.ts`, `src/routes/api/auth/logout.ts` - auth boundaries.
- `src/server/auth-core.server.ts:154-155,190-191` - never serialise the cookie header into the body.
- `src/server/api-auth.server.ts`, `src/server/session-helpers.ts`, `src/server/session-utils.server.ts`, `src/server/session-worker.ts` - one session implementation.
- `src/server/quota.server.ts:110` - enforce the documented limits.
- `src/routes/api/payment/create-order.ts:110-137`, `src/routes/api/payment/verify.ts:32-35,76-83,118-119`, `src/routes/api/payment/webhook.ts:46-49,82-86` - payment integrity.
- `src/routes/account.tsx` - account page, quota usage, premium status.
- `src/components/AccountPanel.tsx` - activation code entry, credit wallet.
- `src/components/CreditWallet.tsx` - spend/earn feedback.
- `src/server/db.ts` - driver-aware placeholders.

**Acceptance criteria.**

- The login and register response bodies contain no token material; only `Set-Cookie` carries it.
- A regression test asserts the token string is absent from the JSON body.
- Quota is checked (not only recorded) before any provider call, with the documented defaults.
- A quota-exceeded request returns a typed HTTP 429.
- A failed wallpaper insert during order creation aborts the order instead of swallowing the error.
- Signature comparison length-checks both buffers and returns HTTP 400 on a malformed signature.
- `verify` emits the renewed `Set-Cookie` header.
- SQL placeholders match the active driver (`?` for D1, `$n` for Neon).
- 5 free credits are granted on signup and Rs 21 per AI wallpaper generation is deducted server-side only.
- Exactly one wallpaper row exists for a paid order.
- Only one session implementation remains; the three parallel implementations are retired.

**Dependencies.** P0 (env/bindings), P1 (quota identity).

**Status.** DONE with caveats - quota is now enforced (`FREE_ANON_LIMIT` 5/day anonymous, `AUTH_DAILY_LIMIT`
25/day signed-in) on `/api/generate` and `/api/interpret`; the auth endpoints return enumeration-safe generic
errors with equalised timing (a dummy KDF run when the account is unknown); the premium code is compared in
constant time; the session cookie is cleared with `Secure`; prices live in a server-side SKU table; payment is
server-verified and matched to the order owner session; and crediting is idempotent through a unique payment-events
row. An anonymous create-order request intentionally receives a guest account and signed session, but its wallpaper
stays `pending_payment` until a real Razorpay payment passes the signature, provider-state, amount, owner and
settlement checks. OPEN: PBKDF2 -> scrypt migration, the in-memory rate limiter is per instance behind a load
balancer, the dedicated `RAZORPAY_WEBHOOK_SECRET` is not provisioned (the route currently falls back to
`RAZORPAY_KEY_SECRET`), and the credits ledger is still unused.

**Notes.** Evidence: `src/server/quota.server.ts` (`FREE_ANON_LIMIT_DEFAULT = 5`, `AUTH_DAILY_LIMIT_DEFAULT = 25`,
`enforceQuota`), `src/routes/api/generate.ts` and `src/routes/api/interpret.ts` (the enforced gate, HTTP 429),
`src/server/auth-core.server.ts` (`GENERIC_AUTH_ERROR`, the dummy KDF on every unknown-account path, the
constant-time `safeEqual` premium check), `src/server/auth.ts` (PBKDF2-HMAC-SHA-256, 100 000 iterations, the
versioned hash format), `src/server/rate-limit.server.ts` (`cf-connecting-ip` first, the auth scope keyed by IP
and by a hashed account identifier), `src/server/session-worker.ts` (`Secure` on the clearing cookie),
`src/server/price-table.server.ts` (`standard` = 9900 paise = INR 99; `yantra` = 19900 paise = INR 199),
`src/routes/api/payment/create-order.ts` (the pending wallpaper row is written before the order),
`src/routes/api/payment/verify.ts` (constant-time signature check, amount and currency check, the order-owner
session match, the renewed `Set-Cookie`), `src/routes/api/payment/webhook.ts` (fail-closed when neither `RAZORPAY_WEBHOOK_SECRET`
nor `RAZORPAY_KEY_SECRET` is available), `src/server/db.ts` (the unique `payment_events.provider_ref` that makes
crediting idempotent, 5 credits granted at signup). The planned `src/components/CreditWallet.tsx` is **not** in the
tree. Residual: `deductGenerationCredit` is exported but never called, so the credit balance is granted and never
spent.

## Phase 13 - Production QA, Perf, A11y

**Goal.** A measurable production bar: zero TypeScript errors, green probe and validator, Playwright against the
deployed Worker, the recorded bundle budgets and a WCAG AA pass.

**Why now.** The audit found Playwright never executed because `playwright.config.ts` has no `webServer`, the tree does
not type-check, and the validator prints a verdict but never exits non-zero, so regressions pass silently.

**Scope.**

- `playwright.config.ts` - `webServer`, retries, timeout policy, mobile project.
- `tests/generator.spec.ts`, `tests/dashboard.spec.ts`, `tests/mobile.spec.ts`, `tests/premium.spec.ts`, `tests/accessibility.spec.ts` - E2E specs.
- `scripts/probe.ts` - chart + wallpaper smoke test.
- `scripts/validate-chart.ts` - assert the mandated anchors and exit non-zero on failure.
- `scripts/horizons-compare.ts` - ephemeris comparison record.
- `src/components/ui/*` - accessibility polish (labels, landmarks, focus order).
- `src/lib/sentry.ts`, `src/lib/sentry.worker.ts` - observability init in `worker.ts` / `src/server.tsx`.
- `.github/workflows/deploy.yml` - quality gates.

**Acceptance criteria.**

- `bunx tsc --noEmit` reports 0 errors.
- `bun run scripts/probe.ts` exits 0.
- `bun run scripts/validate-chart.ts` exits 0 and exits 1 when an anchor is deliberately broken.
- The validator asserts 1992-08-14 -> Śrāvaṇa, 2024-04-09 -> Chaitra and Śukla paksha pūrṇimānta name == amānta name.
- `bunx playwright test` runs against https://nakshatra-canvas.timus1666.workers.dev only, with no local-server dependency.
- The client entry bundle is <= 230.20 kB (gzip <= 74.40 kB).
- The CSS bundle is <= 80.83 kB (gzip <= 14.98 kB).
- An `axe-core` scan reports no WCAG AA violations on the generator, dashboard and account pages.
- Keyboard-only navigation reaches every primary route and every form control.
- A deliberate type error fails CI before deploy.
- Sentry is initialised in the Worker and in the SSR server.

**Dependencies.** P0, P2.

**Status.** DONE - the production Playwright suite runs against
`https://nakshatra-canvas.timus1666.workers.dev` and covers every feature: chart-context hydration, the legacy
share link, atlas `?nak=` preselection, the 12-house interaction, the north and south charts, the eight koṭas,
match AI, the daśā / rashifal / sky / atlas AI interpretation and the profiles deep links. The whole run passes
with 0 console, page, network and HTTP errors; `npx tsc --noEmit` reports 0 errors and the probe and the
validator are green. The repo's Playwright baseURL points at production, never at localhost. Residual: the
measured bundles exceed the recorded budgets (entry client chunk 292.35 kB / gzip 89.49 kB against a 230.20 kB /
74.40 kB target; CSS `app` 88.74 kB against the 80.83 kB target), the CI workflow still runs build and
deploy only, and the planned `tests/dashboard.spec.ts`, `tests/mobile.spec.ts` and `tests/premium.spec.ts` are
**not** in the tree.

**Production run, 2026-12-15.** The suite was re-run against Worker `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb`:
**41 of 43 tests pass**. The only 2 failures are HTTP 429 RATE-LIMITED responses caused by the daily anonymous
quota during repeated test runs, not defects.

**Content-Security-Policy.** The policy was extended so the on-device studios can run in production
(`worker.ts`): `script-src` gains `'wasm-unsafe-eval'` and `https://cdn.jsdelivr.net`; `img-src` gains
`blob:`; `connect-src` gains `https://cdn.jsdelivr.net` and `https://storage.googleapis.com`; `worker-src
'self' blob:` and `media-src 'self' blob:` were added. No wildcards were introduced and the rest of the policy
is unchanged.

**Defects found by the end-to-end run and fixed.**

1. The CSP `img-src` blocked the `blob:` image URL the studios used for the uploaded file.
2. The CSP `script-src` blocked the MediaPipe loader script, so the wasm and the models never loaded.
3. The PNG export failed with an `EncodingError` because it rasterised through a `blob:` URL. It now uses a
   `data:` URL and no longer depends on the CSP.

**Accessibility fixes.** Every `<select>` now has an accessible name, and the footer meta lines no longer use
the failing `text-mute/60` colour.

The same run also surfaced the two generator defects recorded under Phase 11 - the hero hand-off name field and
the dropped focus area.

**Notes.** Evidence: `playwright.config.ts` (`baseURL: "https://nakshatra-canvas.timus1666.workers.dev"`, no
`webServer`), `tests/generator.spec.ts`, `tests/comprehensive-qa.spec.ts`, `tests/qa-comprehensive.spec.ts`,
`tests/saas-e2e.spec.ts`, `tests/accessibility.spec.ts`, `tests/place-label-fix.spec.ts`, `scripts/probe.ts`,
`scripts/validate-chart.ts`. Production smoke on the deployed Worker: 20/20 PASS - a route sweep over 9 pages,
`/atlas?nak=5`, the entry JS marker `gogaji.activeChart.v1`, the CSS and both woff2 fonts with the correct
content-type, `/api/debug/db` answering 404, `POST /api/auth/session` answering 200 JSON with `ok`, `loggedIn`,
`isPremium`, `plan` and `error` and no token, a malformed login answered with a generic 400, `POST /api/events`
answering with the engine-derived `currentMahadasha` / `currentAntardasha`, and `POST /api/interpret` with scope
`sky` answering with a non-empty text. Not in the tree: `src/lib/sentry.ts` and `src/lib/sentry.worker.ts` -
Sentry is a declared dependency but has no init module in the repo.

**Release evidence.** `worker.ts` (the extended CSP), `src/lib/exporter.ts` (the `data:` URL PNG export),
`src/components/Chrome.tsx` (the footer meta colour), `src/components/Generator.tsx` (the accessible `<select>`
names), `tests/production-face-palm-e2e.spec.ts` and `tests/production-ai-features.spec.ts`.

**Bundle impact.** The new routes are code-split: `predictions` 9.38 kB, `face-reading` 23.41 kB and `palm-reading`
30.71 kB are lazy chunks, and `vision_bundle` 154.30 kB (MediaPipe) is loaded only by the face and palm routes. The
MediaPipe wasm (14.75 MB) and the landmarker models are fetched from the CDN at runtime, and only when the user starts
an analysis.

## Phase 14 - Docs and Release

**Goal.** Documentation that matches the shipped product, a clean commit and push, and rotated provider keys.

**Why now.** The audit found doc drift across `README.md`, `ARCHITECTURE.md`, `SITE.md`, `docs/API.md` and
`docs/DEPLOYMENT.md` (routes that do not exist, unenforced limits, an unconfigured queue/D1, an unrouted
`/dashboard`), a large untracked tree with base64 artifacts, and provider keys pasted in plaintext in chat that must
be rotated before release. These are the audit findings that motivated the phase; the documentation has since been
rewritten against the shipped code.

**Scope.**

- `README.md` - product scope, local setup, verified commands.
- `docs/API.md` - endpoint list, methods, limits matching the implementation.
- `docs/DEPLOYMENT.md` - Cloudflare bindings, secrets, migrations, rollback plan.
- `docs/FEATURES.md` - feature inventory and per-feature status.
- `docs/PHASES.md` - this plan.
- `.github/workflows/deploy.yml` - release pipeline with gates.
- `src/db.ts`, `src/server/db.ts` - Neon (`src/db.ts`) and D1 quota/auth storage; the schema is created at runtime and the quota is served by `POST /api/auth/quota`.
- `.gitignore` - ignore build output, backups, base64 blobs and helper scripts.
- `wasm/` - duplicate WASM chart engine deleted; `src/lib/astro.ts` is the only engine (single-engine rule).
- Cloudflare Worker secrets - rotate `GEMINI_API_KEY` and `NVIDIA_API_KEY`.

**Acceptance criteria.**

- `README.md`, `docs/API.md`, `docs/DEPLOYMENT.md` and `docs/FEATURES.md` list only endpoints and pages that exist.
- Every documented limit matches the enforced limit in code.
- `docs/DEPLOYMENT.md` documents the actual bindings in `wrangler.jsonc` and the rollback procedure.
- `docs/FEATURES.md` records per-feature status using the same DONE / IN PROGRESS / TODO vocabulary as this document.
- A health endpoint is documented and reachable on the deployed Worker.
- The quota/auth schema is created at runtime by the D1/Neon repository and `POST /api/auth/quota` is reachable.
- Secret scanning and a dependency audit run in CI.
- `git status --porcelain` is empty after a clean clone plus the documented setup.
- `GEMINI_API_KEY` and `NVIDIA_API_KEY` are rotated in the Worker secret store, and the old values are revoked.
- The release is committed and pushed with a conventional message; no secret, `.env` or base64 artifact is included.

**Dependencies.** P13 (release only ships what QA signed off).

**Status.** DONE, except for owner actions - the documentation now matches release d18e4964, and the release is
deployed and production-verified. The owner still has to rotate `GEMINI_API_KEY` and `NVIDIA_API_KEY` (both were
pasted in plaintext in chat) and provision a dedicated `RAZORPAY_WEBHOOK_SECRET`; until then the webhook route uses
the key secret as its fallback.

**Notes.** Evidence: `README.md`, `docs/API.md`, `docs/FEATURES.md`, `docs/DEPLOYMENT.md`, `docs/PHASES.md`,
`.github/workflows/deploy.yml`, `src/server/db.ts`, `src/routes/api/auth/quota.ts`. Current deployed Worker version:
`d3d38519-3c8a-423f-8cf3-af77bd0bbdcb` (production-verified on 2026-12-15) at
https://nakshatra-canvas.timus1666.workers.dev. The release adds the Child Wallpaper studio, Premium Yantra and
motion controls, and hardens the guest purchase path with SKU-aware pricing, request bounds and payment rate limits.
Residual: the planned health endpoint is **not** in the tree - there is no `/api/health`; and secret scanning and a
dependency audit are **not** wired into CI.

## Phase 15 - On-device Studios and Predictions Timeline

**Goal.** Three new surfaces - an on-device face morphysm studio, an on-device samudrika studio and a Vimśottarī
predictions timeline - plus the interpretation scopes that narrate them.

**Why now.** The product had no path that used a camera, and the predictions timeline needed a compact,
forward-looking view of the daśā sequence that `/dasha` does not present.

**Scope.**

- `src/routes/face-reading.tsx`, `src/components/FaceReadingStudio.tsx` - the face morphysm studio.
- `src/lib/face-analysis.ts`, `src/content/face-morphysm.ts` - the deterministic face reading and its content table.
- `src/routes/palm-reading.tsx`, `src/components/PalmReadingStudio.tsx` - the samudrika studio.
- `src/lib/palm-analysis.ts`, `src/content/palmistry.ts` - the deterministic palm reading and its content table.
- `src/routes/predictions.tsx`, `src/components/PredictionTimeline.tsx`, `src/lib/predictions.ts` - the timeline.
- `src/server/interpret.ts`, `src/routes/api/interpret.ts` - the `face`, `palm` and `prediction` scopes.

**Acceptance criteria.**

- The face and palm studios analyse the image in the browser; no image is uploaded or persisted.
- The face studio requires the 18+ confirmation before the camera or the analyser can be used.
- The deterministic face reading names the closest sign, its zone and its traits, and measures every feature.
- The deterministic palm reading names the hand type, the four palm lines and the mounts.
- The predictions timeline shows the running period plus the next four mahādaśā periods, each with themes and
  guidance.
- The timeline is computed from `calculateDasha` in `src/lib/astro.ts` and never depends on the AI.
- `POST /api/interpret` accepts the `face`, `palm` and `prediction` scopes with a bounded context and no birth chart.
- The AI layer receives only derived numbers and trait text.

**Dependencies.** P10 (the interpretation service), P13 (bundle measurement).

**Status.** SHIPPED AND VERIFIED END TO END IN PRODUCTION - the three routes ship, MediaPipe is loaded as a lazy
chunk only on the face and palm routes, the three chartless scopes are served with a deterministic fallback, and
every reading carries an interpretive disclaimer. The 2026-12-15 production run against Worker
`d3d38519-3c8a-423f-8cf3-af77bd0bbdcb` confirmed the full browser flow:

- `/face-reading`: the MediaPipe wasm (14,754,812 bytes) and the face landmarker model (3,758,596 bytes) load
  from the CDN, the deterministic reading renders, and the AI narrative returns a non-degraded text.
- `/palm-reading`: the hand landmarker model loads, the palm lines and the mounts are detected, and a "Fire hand"
  reading renders from the USDA public-domain fixture.
- The privacy check passes: the only outbound requests are the app assets, the MediaPipe wasm / loader / models and
  a text-only `/api/interpret` call. No image data is ever sent - no `data:image` body and no `/api/generate` call.
- `/predictions` ships with the same release, computed from `calculateDasha` in the engine.

**Notes.** Evidence: `src/components/FaceReadingStudio.tsx` (the camera, the analyser, the 18+ gate and the `face`
scope call), `src/components/PalmReadingStudio.tsx` (the same for the palm studio and the `palm` scope),
`src/components/PredictionTimeline.tsx` (the timeline and the `prediction` scope call), `src/lib/face-analysis.ts`,
`src/lib/palm-analysis.ts` and `src/lib/predictions.ts` (the deterministic readings and the timeline),
`src/content/face-morphysm.ts` and `src/content/palmistry.ts` (the content tables), `src/server/interpret.ts` (the
standalone fact blocks) and `src/routes/api/interpret.ts` (the context validators and the caps).

**Production evidence.** `tests/production-face-palm-e2e.spec.ts` (the face flow, the palm flow and the "never
upload images or call wallpaper generation" check), `tests/production-ai-features.spec.ts` (the 18+ gate and the
on-device privacy copy, the palm capture controls, the predictions timeline and the readings-group links),
`tests/fixtures/README.md` (the public-domain face and palm fixtures) and `src/lib/exporter.ts` (the `data:` URL
PNG export).

## Critical Path

| Wave | Phases | Rationale |
|---|---|---|
| A | P1 + P2 + P10 | Chart context, shared shell and the interpretation service are the substrate every feature reads from |
| B | P3 + P4 + P5 | Chart/wheel, daśā and rashital are engine- and chart-dependent |
| C | P6 + P7 + P8 + P9 | Sky, atlas, match and profiles consume the chart context from wave A |
| D | P11 + P12 | Wallpaper pipeline and account/quota/payments need the interpretation service and a secure session |
| E | P13 + P14 | Production QA gates the release; docs and release follow QA sign-off |

P1 gates every other feature phase: no feature route can be verified until a chart reaches the store without PII in
the URL. Within each wave the phases are parallel; across waves the dependency is strictly A -> B -> C -> D -> E.
P0 is not a wave: it runs continuously from the start and is a precondition for verifying any phase.

## Known Remaining Gaps and Risks

- Varga charts (D1 / D9 / D10 / D12) are still absent. They require new divisional maths in `src/lib/astro.ts`, the
  single source of truth.
- The drishti table is still private to `src/components/ZodiacWheel.tsx`; it has not moved into the engine or a shared
  content table.
- Short, PII-free share tokens are still open. The legacy `?chart=` path still carries chart JSON.
- There is no per-profile wallpaper gallery or purchase history; a paid wallpaper is reachable only through its own
  token at `/wallpaper/:token`.
- Regional validation now asserts the pinned 1992-08-14, 2024-04-09 and 1992-09-15 cases, but additional regional
  anchors and broader amānta / pūrṇimānta coverage are not yet enforced.
- Password hashing is still PBKDF2-HMAC-SHA-256 (100,000 iterations); the migration to scrypt has not been done.
- The rate limiter is an in-memory map. The 10/10-minute create-order, 30/10-minute verify, 60/minute webhook and
  60/minute wallpaper-token limits are therefore per Worker instance rather than global per IP.
- The credits ledger is granted but never spent: 5 credits are written to the user row at signup, but
  `deductGenerationCredit` is not called on a request path.
- The client entry chunk is slightly above the recorded comfort budget. The deploy workflow still runs build and deploy
  without the type-check, probe and validator gates.
- A dedicated `RAZORPAY_WEBHOOK_SECRET` is still unset. The route currently falls back to `RAZORPAY_KEY_SECRET`.
- `GEMINI_API_KEY` and `NVIDIA_API_KEY` were pasted in plaintext in chat and must be rotated. No key is committed to
  the repository, but the pasted values remain live until revocation.
- The unused D1 database `nakshatra-canvas-db` still has an old schema and no Worker binding. It should be removed or
  deliberately migrated after its data is checked.

- The MediaPipe runtime is fetched from a third-party CDN at analysis time (the wasm is ~14.75 MB plus the models).
  The CDN runtime itself works end to end in production since the CSP was fixed (2026-12-15), but the `nosimd`
  fallback path still 404s and there is still no integrity check, size preflight or retry.
- The production Playwright suite is 41/43: the 2 failures are HTTP 429 RATE-LIMITED responses from the daily
  anonymous quota during repeated test runs, so the suite needs a quota-aware budget or a separate test identity.
- The face and palm readings carry no confidence score and no labelled calibration set, so the stated accuracy limits
  live only in the page disclaimers.
- The three chartless scopes have no narrative policy: no tier rule, no quota rule and no per-scope prompt boundary
  beyond the one-line scope instruction in `src/server/interpret.ts`.
- The predictions timeline reads only `calculateDasha(chart, "vimshottari")`; no other daśā system and no deeper
  sub-period chain is used.
- A varga house system is not chosen; whole-sign houses are the only house rule the engine has.
- The share-link PII policy (birth name, date and place inside a shared link) is undecided.
## Phase plan P16-P20 - remaining features

Research was done against the shipped tree, not against the recovered plans. The findings below are the evidence base
for the five phases; every phase row names the file that proves the current state.

### Research findings

- **Varga charts (D1 / D9 / D10 / D12).** Exists: `src/lib/astro.ts` exposes one rāśi chart only - `Chart`
  (`src/lib/astro.ts:95`) and `computeChartSync` (`src/lib/astro.ts:354`); no varga or divisional symbol exists in
  `src/lib` or `src/content`, and `/canvas` (`src/routes/canvas.tsx`) renders the rāśi chart alone. Missing: the
  divisional sign mapping, per-varga placements and a varga selector. Constraint: engine-only maths - `src/lib/astro.ts`
  is the only source of positions, houses, padas and retrogression (`AGENTS.md`,
  `.kilo/skills/kundli-engine/SKILL.md`).
- **Drishti (planetary aspects).** Exists: a private `DRISHTI` table inside the wheel
  (`src/components/ZodiacWheel.tsx:32` - Mars 4/7/8, Jupiter 5/7/9, Saturn 3/7/10, Rāhu and Ketu 5/7/9) with the
  aspect lines drawn at `src/components/ZodiacWheel.tsx:102`; the pipeline still emits empty `aspects: []` and
  `conjunctions: []` (`src/lib/astrology-pipeline.ts:330`, `src/lib/astrology-pipeline.ts:378`). Missing: an
  engine-owned aspect table and a result that reaches the chart, the report and the fact sheet. Constraint: no
  chart-derived constant outside the engine or the content tables, and an unverifiable rule is marked PROVISIONAL
  in-file rather than asserted (`.kilo/skills/astrology-premium-service/SKILL.md`).
- **Share tokens and PII-free sharing.** Exists: the legacy `?chart=` parameter still carries raw chart JSON on seven
  routes (`src/routes/canvas.tsx:222`, `src/routes/dasha.tsx:66`, `src/routes/rashifal.tsx:94`, `src/routes/sky.tsx:74`,
  `src/routes/atlas.tsx:58`, `src/routes/match.tsx:278`, `src/routes/profiles.tsx:125`); the browser store is
  `src/lib/chart-store.ts`; a purchased wallpaper is reachable only through its own id and only for its owner
  (`src/routes/wallpaper/$token.tsx:44` → `getWallpaperForOwner`, `src/server/db.ts:845`). Missing: a short signed
  PII-free chart token with an expiry and a share path for a wallpaper. Constraint: no birth PII in a URL, a signed
  short-lived token, and the owner check may only be relaxed by an explicit owner decision.
- **Profile wallpaper gallery and purchase history.** Exists: profiles are browser-local
  (`src/routes/profiles.tsx`, `localStorage` key `gogaji.profiles`), the server already stores wallpapers per user
  (`src/server/db.ts:120` schema, `insertWallpaper` at `src/server/db.ts:781`, `getWallpaperForOwner` at
  `src/server/db.ts:845`), and the account page shows quota and Premium (`src/routes/account.tsx`). Missing: a list
  endpoint, the gallery surface and any link between a profile and its wallpapers. Constraint: the server is the store
  of a purchase; the browser cannot own a purchase history.
- **Regional anchors.** Exists: 36 state and UT traditions with reckoning, era, new-year, 12 rāśis and 27 nakṣatras
  (`src/content/regional.ts:71`, alias matching at `src/content/regional.ts:242`), and the validator pins 1992-08-14,
  2024-04-09 and 1992-09-15 with a non-zero exit on failure (`scripts/validate-chart.ts:134` to
  `scripts/validate-chart.ts:200`). Missing: per-state anchors, a shape assertion on every entry, and an assertion that
  the solar new-years stay solar. Constraint: the engine computes every value, the reckoning assignment is published
  practice and stays PROVISIONAL pending Jyotiṣa review (`.kilo/skills/regional-panchanga/SKILL.md`).
- **Credential hardening (PBKDF2 to scrypt).** Exists: `src/server/auth.ts` hashes with PBKDF2-HMAC-SHA-256 at
  100 000 iterations in a versioned `pbkdf2-sha256$v1$…` format and still verifies the legacy `pbkdf2$…` form
  (`src/server/auth.ts:15`, `src/server/auth.ts:157` to `src/server/auth.ts:200`); an unknown account runs a dummy KDF
  (`src/server/auth-core.server.ts`). Missing: the new scheme, a rehash-on-login upgrade and a path for accounts that
  never sign in. Constraint: the deployed runtime is a Cloudflare Worker and its `SubtleCrypto` surface exposes PBKDF2,
  not scrypt - the KDF and its cost budget have to be confirmed on the runtime before the migration is designed.
- **Per-instance rate limiting.** Exists: an in-memory fixed-window map keyed by `cf-connecting-ip` and then
  `x-forwarded-for` (`src/server/rate-limit.server.ts:29`, `src/server/rate-limit.server.ts:12` to
  `src/server/rate-limit.server.ts:22`) with the generation, auth, payment and wallpaper scopes. Missing: a store
  shared by every Worker instance, so the documented limits are global per IP. Constraint: Durable Objects are already
  in use for jobs (`src/server/jobs-do.ts`), so the limiter can be a singleton DO with a local fallback that fails open.
- **Credits ledger.** Exists: `users.credits` in the schema (`src/server/db.ts:114`), 5 credits granted at signup
  (`src/server/db.ts:464`), `getCredits` (`src/server/db.ts:532`), `deductCredits` (`src/server/db.ts:565`) and
  `deductGenerationCredit` (`src/server/quota.server.ts:206`) - exported but never called; credit packs are defined in
  `src/lib/payments/credit-packs.ts`. Missing: an append-only earn and spend ledger, the spend on the paid path and
  the balance UI. Constraint: the daily quota and the credit ledger would both gate a generation - one of them has to
  be the named source of truth for a paid run.
- **Bundle budget and paint cost.** Exists: the recorded budget - entry ≤ 230.20 kB (gzip ≤ 74.40 kB) and CSS
  ≤ 80.83 kB (gzip ≤ 14.98 kB) - against the measured entry 292.35 kB / gzip 89.49 kB and CSS `app` 88.74 kB
  (P13 status), and the client build groups react, framer-motion, gsap, lucide and tanstack (`vite.config.ts:40` to
  `vite.config.ts:52`). Missing: a measured gate in CI and a paint budget - `Reveal` mounts a framer-motion
  `whileInView` observer on every section (`src/lib/ui.tsx:12` to `src/lib/ui.tsx:48`) and the noise is a live
  `feTurbulence` filter (`src/styles/app.css:195`, `src/lib/wallpaper.ts:952`, `src/lib/yantra-art.ts:371`).
  Constraint: the entry-chunk budget, the reduced-motion default and the visual identity of the noise texture.
- **New-release follow-ups (face, palm, predictions).** Exists: the three routes and their deterministic readers
  (`src/lib/face-analysis.ts`, `src/lib/palm-analysis.ts`, `src/lib/predictions.ts`) with the `face`, `palm` and
  `prediction` scopes served by `src/server/interpret.ts` (standalone fact blocks, scope instructions at
  `src/server/interpret.ts:63`) and validated in `src/routes/api/interpret.ts`; MediaPipe is a lazy chunk
  (`vision_bundle` 154.30 kB) whose wasm (~14.75 MB) and models are fetched from `cdn.jsdelivr.net` and
  `storage.googleapis.com` at analysis time (`src/components/FaceReadingStudio.tsx:7`,
  `src/components/PalmReadingStudio.tsx:13`) with a GPU-to-CPU delegate fallback
  (`src/components/FaceReadingStudio.tsx:46`). Missing: a controlled runtime path (no 404 `nosimd` fallback, no
  integrity check, no size preflight, no retry), a confidence and accuracy contract, a narrative policy for the three
  chartless scopes and any daśā source beyond Vimśottarī in the timeline (`src/lib/predictions.ts:146` calls
  `calculateDasha(chart, "vimshottari")` only). Constraint: the photo never leaves the device, the AI only ever
  receives derived numbers, and a downed provider degrades to the deterministic fact sheet. Status 2026-12-15: the
  CDN runtime works end to end in production with the CSP fixed, so what is still missing is the controlled runtime
  path - the integrity check, the size preflight, the retry and the 404 `nosimd` fallback - together with the
  accuracy contract and the narrative policy.
### Phases

The five phases are planned; P20 has started on its runtime-resilience bullet only. The Status Board above carries the
same five rows.

| id | name | goal | why now | scope | key files | dependencies | acceptance criteria | risks + mitigations | size |
|---|---|---|---|---|---|---|---|---|---|
| P16 | Engine varga charts and drishti | The engine owns the D1/D9/D10/D12 vargas and the planetary aspects, and every chart surface reads them from engine output. | P3 and P5 shipped with the drishti table private to one component and the varga maths absent; the aspect arrays are still empty, so no reading can state an aspect. | 1. `computeVargaChart(chart, varga)` with the Parāśara sign division and a varga lagna; 2. `computeAspects(chart)` returning aspects and conjunctions; 3. the drishti table moves to `src/content/vedic-mapping.ts` with the nodal rules marked PROVISIONAL; 4. a D1/D9/D10/D12 selector on `/canvas`; 5. the pipeline fills `aspects` and `conjunctions`; 6. varga and aspect anchors in the validator. | `src/lib/astro.ts`, `src/content/vedic-mapping.ts`, `src/lib/astrology-pipeline.ts`, `src/routes/canvas.tsx`, `src/components/RashiChart.tsx`, `src/components/ZodiacWheel.tsx`, `scripts/validate-chart.ts` | None - P16 is the base of wave B and of P19 and P20. | 1. `computeVargaChart` returns a placement set for D1, D9, D10 and D12 for the pinned 1992-08-14 input; 2. the D1 result equals the existing `Chart` placements; 3. `/canvas` renders all four vargas from engine output; 4. the wheel's aspect lines come from the engine table, not a component constant; 5. the report carries a non-empty `aspects` array and real conjunctions; 6. the validator pins the varga and aspect anchors and exits 1 when one is broken; 7. the deterministic D1 SVG is byte-identical to today's output. | The varga boundary rules have published variants → follow the Parāśara division, mark the variant PROVISIONAL in-file and pin it with an anchor. Whole-sign houses do not transfer to a varga → a varga carries signs first and its house system is an owner decision. Nodal aspects are disputed → table-driven with a PROVISIONAL flag and no claim in a reading. | L |
| P17 | Account hardening: credentials, global limits, credits ledger | Harder credentials, one rate limit shared by every instance, and credits that are actually spent and shown. | P12 closed with three open caveats on the live paid path: a PBKDF2-only store, a per-instance limiter and credits that are granted but never spent. | 1. A new password scheme with a rehash-on-login upgrade and a forced reset path for accounts that never sign in; 2. a Durable-Object-backed limiter (one singleton per key) with a local fail-open fallback; 3. an append-only `credit_ledger` table and the spend on the paid generation path; 4. the account page shows the balance, the ledger history and the credit-pack purchase; 5. the documented quota-versus-ledger rule. | `src/server/auth.ts`, `src/server/auth-core.server.ts`, `src/server/rate-limit.server.ts`, `src/server/quota.server.ts`, `src/server/db.ts`, `src/server/jobs-do.ts`, `src/routes/account.tsx`, `src/lib/payments/credit-packs.ts`, `wrangler.jsonc` | None in code; P17 owns the first `src/server/db.ts` schema edit in wave B. | 1. A password stored under the new scheme verifies, and a legacy PBKDF2 hash verifies and is rewritten on the next successful sign-in; 2. two Worker instances share one counter and the request over the limit is refused with HTTP 429 on both; 3. a paid AI generation writes exactly one ledger row and decrements the balance once, and a retry does not double-spend; 4. the account page shows the balance and the last ledger entries; 5. a request over either the daily quota or the balance is refused with a typed 429 before any provider call. | The Worker runtime's `SubtleCrypto` exposes PBKDF2, not scrypt → confirm the KDF and its cost budget on the runtime before the migration is designed, and a WASM scrypt costs bundle and CPU. Accounts that never sign in keep the old hash → a forced-reset path for them. A DO-backed limiter is a new failure mode → fail open to the in-memory limiter with a warning. Two gates could double-charge → one named source of truth for a paid run. | L |
| P18 | PII-free share tokens and the profile wallpaper gallery | Replace the raw chart in the URL with a short signed PII-free token, and give every profile and account a server-backed gallery and purchase history. | Two of the three "still in progress" items in `docs/FEATURES.md` sit here, and both are hit right after a purchase: `?chart=` still carries chart JSON and a paid wallpaper is reachable only through its owner-gated token. | 1. `src/server/share-tokens.server.ts`: an HMAC-signed short token with an expiry and a typed resolve; 2. `POST /api/share` to mint and `GET /api/share/$token` to resolve; 3. the `?chart=` resolver in the seven feature routes is replaced by the token, with a one-release read-only legacy fallback; 4. `/api/wallpapers` and `/api/wallpapers/$id` list endpoints with pagination and a per-profile grouping column on the wallpaper row; 5. the gallery surface and the account purchase history; 6. the wallpaper owner check stays unless the owner opts into a public share. | `src/server/share-tokens.server.ts` (new), `src/routes/api/share.ts` (new), `src/routes/api/wallpapers.ts` (new), `src/routes/api/wallpapers/$id.ts` (new), `src/server/db.ts`, `src/routes/canvas.tsx`, `src/routes/dasha.tsx`, `src/routes/rashifal.tsx`, `src/routes/sky.tsx`, `src/routes/atlas.tsx`, `src/routes/match.tsx`, `src/routes/profiles.tsx`, `src/routes/account.tsx`, `src/components/WallpaperGrid.tsx` (new) | P12 (account identity); P18's `src/server/db.ts` schema edit merges after P17's. | 1. A share URL carries only an opaque token - no name, date, place, latitude or longitude; 2. the token restores the same chart on a second device, or the documented empty state; 3. a tampered or expired token answers a typed 400 and never a chart; 4. a legacy `?chart=` link still resolves for one release and then mints a token; 5. the gallery lists the user's wallpapers with pagination and a per-profile grouping; 6. a wallpaper is still refused to a non-owner by default; 7. no key or PII value appears in a response body or a log. | A share link is a new PII surface → expiry by default, no PII in the token payload, the mint and resolve routes rate limited. Migrating the legacy parameter breaks old shared links → one-release read-only fallback. A public wallpaper share weakens the owner check → only with the owner decision recorded below. Two phases touch `src/server/db.ts` → merge order P17 then P18. | L |
| P19 | Release gates: bundle budget, paint cost, CI and regional anchors | The recorded budgets and the regional truth become enforceable gates, and the entry chunk and paint cost of the shipped surface come down. | P13 recorded the entry chunk at 292.35 kB against a 230.20 kB budget and the deploy workflow still skips the type-check, probe and validator; the same release added three routes and a runtime vision dependency that the budget has never seen. | 1. `scripts/measure-bundle.ts` plus a CI gate that fails on an entry-chunk or CSS regression; 2. the remaining heavy imports move out of the entry (the `Reveal` motion path in `src/lib/ui.tsx`, the chart surface) and the bundle is re-measured; 3. the live `feTurbulence` noise becomes a pre-rendered static texture; 4. the deploy workflow runs typecheck → probe → validator → build → deploy; 5. regional anchors: a 12 + 27 shape assertion on all 36 entries, the amānta and pūrṇimānta families, the solar-versus-lunar new-year distinction and new pinned dates. | `scripts/measure-bundle.ts` (new), `scripts/validate-chart.ts`, `.github/workflows/deploy.yml`, `vite.config.ts`, `src/lib/ui.tsx`, `src/styles/app.css`, `src/lib/wallpaper.ts`, `src/lib/yantra-art.ts`, `src/content/regional.ts`, `docs/API.md`, `docs/FEATURES.md` | P16 (the engine grows) and P18 (new routes) - P19 measures the final surface. | 1. The entry client chunk is ≤ 230.20 kB (gzip ≤ 74.40 kB) and the CSS bundle ≤ 80.83 kB (gzip ≤ 14.98 kB), or the budget is re-baselined in this document with the measured numbers and the reason; 2. a deliberate 1 kB entry regression fails the CI gate before the deploy step; 3. the workflow runs `tsc --noEmit`, `scripts/probe.ts` and `scripts/validate-chart.ts` before the build; 4. the validator asserts the shape and the reckoning family for all 36 entries and pins the new-year dates; 5. a recorded paint measurement for the generator and the canvas on a mid-range mobile profile; 6. the reduced-motion default still pauses every decorative loop. | The budget may be unreachable without a framework split → re-baseline with the measured evidence instead of silently widening the target. The noise is part of the visual identity → pre-render it, do not delete it. A stricter validator can fail on a data error → fix `src/content/regional.ts`, never the checker. | M |
| P20 | On-device studios: runtime resilience, accuracy contract, narrative tier | A reliable MediaPipe path, a measured accuracy contract for the on-device readings and a stated AI narrative and paid-tier policy for the three chartless scopes. | P15 shipped the three surfaces with a 14.75 MB wasm download from a third-party CDN, a known `nosimd` 404 fallback, no confidence score and a narrative with no tier policy; the timeline also reads Vimśottarī only. | 1. One `src/lib/vision-runtime.ts` loader: the CDN chain with the `nosimd` path fixed, an integrity and size check, a prefetch and a typed failure state that keeps the page usable; 2. a confidence score and a labelled calibration set for the face and palm readings, with the accuracy limits as data in `src/content/face-morphysm.ts` and `src/content/palmistry.ts`; 3. the `face`, `palm` and `prediction` narrative policy - the confidence in the fact block, the per-scope prompt rule and the paid-tier rule; 4. the predictions timeline extended beyond `calculateDasha(chart, "vimshottari")`, with the deterministic path still primary. | `src/lib/vision-runtime.ts` (new), `src/components/FaceReadingStudio.tsx`, `src/components/PalmReadingStudio.tsx`, `src/lib/face-analysis.ts`, `src/lib/palm-analysis.ts`, `src/content/face-morphysm.ts`, `src/content/palmistry.ts`, `src/lib/predictions.ts`, `src/routes/predictions.tsx`, `src/components/PredictionTimeline.tsx`, `src/server/interpret.ts`, `src/routes/api/interpret.ts`, `src/server/quota.server.ts` | P19 (the budget gate must cover the runtime path), P16 (varga-aware windows), P17 (the tier and quota decision). | 1. The analyser shows a load progress and one typed failure message (network blocked, model missing, no SIMD) and the page stays usable; 2. the `nosimd` path resolves without a 404 against the shipped CDN version; 3. every face and palm reading carries a confidence band and the stated accuracy limit; 4. the labelled calibration set reproduces the recorded accuracy numbers; 5. the `prediction` scope names the daśā system it uses and the timeline shows the extended windows; 6. an unreachable provider answers `degraded: true` with the deterministic fact sheet; 7. the image and the landmarks never reach the server. | Self-hosting the wasm costs hosting and bundle size → measure and let the owner decide. A confidence score without a labelled set is decoration → ship the set with the numbers recorded in the docs. Extending the timeline widens the interpretation surface → the deterministic windows stay primary and the AI stays reflective. A larger runtime chunk can break the entry budget → P19's gate runs first. | L |
**P20 progress.** The runtime-resilience bullet is PARTIALLY DONE: the CDN runtime works end to end in production
with the Content-Security-Policy fixed (`script-src` allows the MediaPipe loader and `'wasm-unsafe-eval'`,
`connect-src` allows `cdn.jsdelivr.net` and `storage.googleapis.com`, `img-src` allows `blob:`), and the wasm and
the landmarker models load from the CDN. The rest of P20 is untouched - there is no `src/lib/vision-runtime.ts`
loader, no integrity check, no size preflight, no retry, no confidence band or calibration set, no narrative tier
rule, and the timeline still reads Vimśottarī only.

### Execution order and gates

- **Wave A - P16 alone.** The engine is the single source of truth, so the varga and aspect work lands first and every
  later phase reads it. It touches no schema and no route contract.
- **Wave B - P17 and P18 in parallel.** They share no source file except `src/server/db.ts`, whose schema edits are
  merged in the order P17 then P18. P18 may also start inside wave A, provided P16 adds varga output as a new API and
  never changes the serialised D1 fields, and P18 pins an explicit share-payload version.
- **Wave C - P19 after P16 and P18,** because the bundle baseline and the CI gate have to cover the final surface.
- **Wave D - P20 after P19, P16 and P17** - the runtime path changes the bundle, the windows need the engine and the tier
  needs the ledger.

Each phase clears the same gate chain - build → deploy → production QA → docs → commit - before the next wave starts.

| phase | can run in parallel with | gate before the next wave starts |
|---|---|---|
| P16 | P17, P18 (P18 under the payload-version rule above) | **Build:** `npx tsc --noEmit` is clean, `bun run scripts/probe.ts` exits 0, `bun run scripts/validate-chart.ts` exits 0 and exits 1 when a varga anchor is broken, and the deterministic D1 SVG is byte-identical to today's output. **Deploy:** the Worker is redeployed and `/canvas` serves all four vargas. **Production QA:** the Playwright suite passes against the deployed URL with 0 console, page, network and HTTP errors, and a D9/D10/D12 render is captured. **Docs:** `docs/FEATURES.md` and `docs/PHASES.md` record the varga and aspect status and the bundle numbers are re-measured. **Commit:** one conventional commit; no secret or `.env` in the tree. |
| P17 | P18 (schema merge order P17 then P18) | **Build:** `npx tsc --noEmit` is clean and the probe and validator pass. **Deploy:** the new Durable Object binding and the ledger schema are live on the Worker. **Production QA:** a legacy PBKDF2 account signs in and is rewritten; two instances refuse the request over the limit with one 429; a paid generation shows exactly one ledger spend in the account page. **Docs:** the rate-limit table in `docs/API.md` states that the limits are global per IP, and the quota-versus-ledger rule is written down. **Commit:** one conventional commit; no ledger row is hand-written. |
| P18 | P17 (schema merge order P17 then P18) | **Build:** `npx tsc --noEmit` is clean and the probe and validator pass. **Deploy:** the share and gallery routes answer on the deployed Worker. **Production QA:** a share link opened on a second device restores the chart, a tampered token is refused with a typed 400, the gallery paginates, and a non-owner is still refused the wallpaper. **Docs:** `docs/API.md` documents the new endpoints, `docs/FEATURES.md` moves the share and gallery rows off TODO, and `docs/PHASES.md` records the token format and the expiry. **Commit:** one conventional commit. |
| P19 | - (runs after P16 and P18) | **Build:** the three gates run in CI before the build and a deliberate 1 kB entry regression fails the workflow on a branch. **Deploy:** the gated workflow deploys the Worker and Pages. **Production QA:** the measured entry and CSS numbers are recorded in this document, the paint measurement for the generator and the canvas is recorded, and the Playwright suite is green. **Docs:** the bundle baseline in this document carries the new numbers, or the re-baseline and its reason. **Commit:** one conventional commit for the gate work. |
| P20 | - (runs after P19, P16 and P17) | **Build:** `npx tsc --noEmit` is clean and the entry chunk still meets the P19 budget. **Deploy:** the runtime path is live on the deployed Worker. **Production QA:** the analyser failure states are exercised with the network blocked, the calibration numbers are reproduced, the extended timeline renders, and a downed provider returns `degraded: true` with the deterministic fact sheet. **Docs:** `docs/FEATURES.md` and `docs/API.md` record the confidence contract, the runtime path and the narrative tier. **Commit:** one conventional commit. |

A phase does not start until the previous wave's gate is green on the deployed Worker. A gate that cannot be met is
reported as blocked, not waived.
### Out of scope and owner decisions

- **Paid tier for the new readings.** Whether the `face`, `palm` and `prediction` narratives are free under the daily
  quota, Premium-only, or credit-metered - and the price of a credit pack. P17 builds the ledger; P20 wires the rule
  once the owner has decided it.
- **Whether a share link is PII-free by default.** Does a shared chart reveal the birth name, date and place, or only
  the derived chart? May a purchased wallpaper be shared publicly, or does it stay owner-gated? The P18 default is the
  conservative one: a chart token carries no PII and a wallpaper stays owner-gated.
- **Key rotation.** `GEMINI_API_KEY`, `NVIDIA_API_KEY` and a dedicated `RAZORPAY_WEBHOOK_SECRET` are still to be
  rotated, and a `SESSION_SECRET` rotation policy has to be decided - rotating it invalidates every live session.
- **The password KDF and the migration window.** Scrypt (native or WASM) versus a PBKDF2 iteration raise, the cost
  budget on the Worker runtime, and what happens to accounts that never sign in.
- **The quota versus ledger rule.** Which gate blocks a paid generation, and whether a provider failure refunds the
  credit.
- **The varga house system.** Whole-sign only, or bhava drishti - and whether nodal (Rāhu and Ketu) aspects may ever be
  asserted in a user-facing reading.
- **The predictions timeline depth.** Which daśā systems may be shown beyond Vimśottarī and how deep the sub-period
  chain goes.
- **The regional reckoning assignments** stay PROVISIONAL until a Jyotiṣa reviewer signs them off; the engineering wave
  pins anchors and never supplies the astronomical value.
- **The unused D1 database `nakshatra-canvas-db`** - remove it or deliberately migrate its schema.
- **MediaPipe hosting** - keep the CDN or self-host the wasm and models, with the first-run bandwidth and latency budget.
