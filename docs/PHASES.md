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

## Status Board

| Phase | Goal | Owner discipline | Status | Blocked by |
|---|---|---|---|---|
| P0 Baseline and Deploy Integrity | Tree compiles, CI paths fixed, Worker forwards bindings and secrets | Build/Platform | IN PROGRESS | - |
| P1 Chart Context Foundation | One chart handoff from URL -> store -> feature routes | Core/App | IN PROGRESS | PII-free share tokens, cross-tab hardening |
| P2 Feature Shell and Shared States | Shared panel/empty/loading/error UI, mobile nav, breadcrumbs | Frontend | IN PROGRESS | - |
| P3 Chart and Wheel | Divisional charts, bhava overlay, share as image | Frontend + Engine | TODO | P1, P2 |
| P4 Dasa | Rich daśā systems in the engine only | Engine/Astrologer | IN PROGRESS | P0 |
| P5 Rashital | Transits and pañchāṅga driven by the engine | Engine + Frontend | TODO | P1, P2, P4 |
| P6 Sky | Sky view from current chart | Frontend | TODO | P1, P2, P3 |
| P7 Nakshatra Atlas | Real 27-nakshatra dataset with deity/symbol/lord/padas | Content + Frontend | TODO | P1, P2 |
| P8 Match | Ashtakoota 8-fold compatibility breakdown | Engine + Frontend | TODO | P1, P2 |
| P9 Profiles | Saved profiles, deep links, export/import | Frontend | TODO | P1, P2 |
| P10 Shared AI Interpretation Service | One Gemini-only interpretation API with deterministic fallback | Backend/AI | TODO | P1 |
| P11 Wallpaper Flagship Pipeline | BYOK -> AI art + deterministic SVG, gallery, PNG export | Backend/AI + Frontend | IN PROGRESS | P0, P10 |
| P12 Account, Quota, Payments | Secure session, enforced quota, payment integrity | Backend/Security | IN PROGRESS | P0 |
| P13 Production QA, Perf, A11y | 0 tsc errors, green probe/validator, Playwright against deployed URL | QA | TODO | P0, P2 |
| P14 Docs and Release | Docs match reality, commit + push, key rotation | Release | TODO | P13 |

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

**Status.** IN PROGRESS.

**Notes.** Source: gap audit P0-1, P0-5, P0-6, P1-13, P1-14, P3.4, P3.5
(`.kilo/plans/1795651443941-implementation-gap-audit.md:106-126`, `:152-164`, `:228-233`, `:249-254`); remediation
Phase 1 and Phase 4 of the audit (`:321-323`, `:333-335`). Evidence: `src/server/session-worker.ts:6-15`,
`src/server/ai.ts:174-176`, `src/routes/account.tsx:5`, `src/lib/astrology-pipeline.ts:195-196`,
`src/components/ZodiacWheel.tsx:79-110`, `src/routes/canvas.tsx:232`, `worker.ts:7-9`,
`wrangler.jsonc:16-29`, `.github/workflows/deploy.yml:25-45`, `src/server.tsx:19-45`, `src/lib/astro.ts:600-638`.
`FEATURE_DEVELOPMENT_GUIDE.md` verification commands (`bun run lint`, `bun run typecheck`, `bun run test`,
`bun run test:e2e`, `bun run build:cloudflare`) are the gate set
(`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:98-110`).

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

**Status.** IN PROGRESS - the URL -> store -> empty state path is DONE; remaining work is PII-free share tokens and
cross-tab hardening.

**Notes.** Recovered from the gap audit P1-11 and P1-4
(`.kilo/plans/1795651443941-implementation-gap-audit.md:186-188`, `:222-223`) and remediation Phase 5
(`:337-339`). Evidence: `src/routes/canvas.tsx:198-215`, `src/routes/dasha.tsx:63`, `src/routes/sky.tsx:70`,
`src/routes/rashifal.tsx:82,286`, `src/routes/match.tsx:146`, `src/routes/atlas.tsx:39`,
`src/routes/profiles.tsx:216-224`, `src/routes/api/events.ts:150-155`.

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

**Status.** IN PROGRESS - the animation/gesture/haptics foundation is reported deployed (recovered Phase 2); the
shared-state primitives, mobile nav and breadcrumbs are not yet in the tree.

**Notes.** Source: `PHASE_PLAN.md` Phase 2, Phase 2b, Phase 3
(`.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md:37-104`); `IMPLEMENTATION_PLAN.md` Phase 1-4
(`.kilo/worktrees/picturesque-dahlia/IMPLEMENTATION_PLAN.md:35-63`); `FEATURE_DEVELOPMENT_GUIDE.md` Phase 1-3
(`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:8-110`); gap audit P2.1
(`.kilo/plans/1795651443941-implementation-gap-audit.md:240`). Evidence: `src/components/ui/Toast.tsx:77`,
`src/lib/animations/index.ts`, `src/lib/gestures/index.ts`, `src/lib/haptics/index.ts`,
`src/components/ui/BottomSheet.tsx`, `src/app/global.css`, `src/components/GeneratorForm.tsx`.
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

**Status.** TODO.

**Notes.** Source: gap audit P0-1 and P1-12
(`.kilo/plans/1795651443941-implementation-gap-audit.md:119-121`, `:225-226`); `FEATURE_DEVELOPMENT_GUIDE.md` Phase 2
design/ADR gate (`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:55-80`). Evidence:
`src/components/ZodiacWheel.tsx:79-110`, `src/components/RashiChart.tsx:45-46`, `src/routes/canvas.tsx:71,232`,
`src/lib/exporter.ts:10-12`.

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

**Status.** IN PROGRESS - engine entry points exist; correctness defects from the audit remain open.

**Notes.** Source: gap audit P1-7, P1-10 and the domain register
(`.kilo/plans/1795651443941-implementation-gap-audit.md:203-207`, `:219-220`, `:282-296`); remediation Phase 3
(`:329-331`); `PHASE_PLAN.md` Phase 4 Wave 4.1-4.2
(`.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md:108-127`). Evidence: `src/lib/astro.ts:843`,
`src/lib/astro.ts:780`, `src/lib/astro.ts:640-646`, `src/lib/astro.ts:657-677`, `src/lib/astro.ts:692-711`,
`src/lib/astro.ts:713-735`, `src/routes/api/events.ts:60-132`, `scripts/validate-chart.ts:115-118`.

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

**Status.** TODO.

**Notes.** Source: gap audit P1-5, P1-6 and remediation Phase 5
(`.kilo/plans/1795651443941-implementation-gap-audit.md:190-201`, `:337-339`). Evidence: `src/lib/astro.ts:457`,
`src/lib/astro.ts:569`, `src/lib/astrology-pipeline.ts:307-308`, `src/lib/astrology-pipeline.ts:332-333`,
`src/lib/astrology-pipeline.ts:358-359`, `src/lib/astrology-pipeline.ts:389-394`,
`src/lib/astrology-pipeline.ts:435-441`, `src/components/Generator.tsx:373`, `src/routes/api/generate.ts:22-24`.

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

**Status.** TODO.

**Notes.** Source: gap audit P1-11 and remediation Phase 5
(`.kilo/plans/1795651443941-implementation-gap-audit.md:222-223`, `:337-339`). Evidence: `src/routes/sky.tsx:70`,
`src/components/Starfield.tsx`, `src/content/vedic-mapping.ts`.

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

**Status.** TODO.

**Notes.** Source: gap audit P1-11
(`.kilo/plans/1795651443941-implementation-gap-audit.md:222-223`); `PHASE_PLAN.md` Wave 4.2 regional-name work
(`.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md:120-127`). Evidence: `src/routes/atlas.tsx:39`,
`src/lib/astro.ts:640-646`, `src/content/vedic-mapping.ts`.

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

**Status.** TODO.

**Notes.** Source: gap audit P1-11 and the "only source of planetary maths" rule
(`.kilo/plans/1795651443941-implementation-gap-audit.md:222-223`, `:282`); `FEATURE_DEVELOPMENT_GUIDE.md` astrology
engine rules (`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:133-137`). Evidence:
`src/routes/match.tsx:146`, `src/lib/astro.ts` (`calculateAshtakoota`).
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

**Status.** TODO.

**Notes.** Source: gap audit P2.2 and P1-4
(`.kilo/plans/1795651443941-implementation-gap-audit.md:186-188`, `:241`); `FEATURE_DEVELOPMENT_GUIDE.md` server-boundary
validation rule (`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:151-155`). Evidence:
`src/routes/profiles.tsx:216-224`, `src/server/db.ts:67-86`.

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

**Status.** TODO.

**Notes.** Source: gap audit P0-3 and the BYOK contract
(`.kilo/plans/1795651443941-implementation-gap-audit.md:133-140`); `FEATURE_DEVELOPMENT_GUIDE.md` AI-layer and security
rules (`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:133-137`, `:151-155`); `ai-wallpaper-composite`
BYOK contract. Evidence: `src/lib/env.ts:46-56`, `src/lib/gemini.ts`, `src/server/ai.ts:309-315`,
`src/server/ai.ts:143-306`.

## Phase 11 - Wallpaper Flagship Pipeline

**Goal.** The flagship path end to end: BYOK -> Gemini/OpenRouter -> NVIDIA -> deterministic SVG fallback, the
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

**Status.** IN PROGRESS - deterministic core and content tables are implemented; BYOK and quota enforcement are broken.

**Notes.** Source: gap audit P0-3, P0-4, P1-2, P1-12, P1-6 and remediation Phases 2 and 5
(`.kilo/plans/1795651443941-implementation-gap-audit.md:133-150`, `:175-177`, `:225-226`, `:325-327`);
`PHASE_PLAN.md` Phase 1 (gallery) and Phase 2b/3 (skeleton flip, micro-interactions)
(`.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md:21-33`, `:62-81`); `IMPLEMENTATION_PLAN.md` Phase 2, Phase 3, Phase 5
(`.kilo/worktrees/picturesque-dahlia/IMPLEMENTATION_PLAN.md:42-55`, `:66-70`); `FEATURE_DEVELOPMENT_GUIDE.md` UI/UX and
credit rules (`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:139-149`). Evidence:
`src/lib/wallpaper.ts:464-482`, `src/lib/wallpaper.ts:856-864`, `src/lib/nvidia.ts:360-373`,
`src/content/life-areas.ts`, `src/content/problems.ts:633-658`, `src/routes/api/generate.ts:31`,
`src/server/ai.ts:161-167`, `src/lib/env.ts:46-56`, `src/routes/api/debug/db.ts:4-45`,
`src/lib/exporter.ts:10-12`.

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

**Status.** IN PROGRESS - endpoints exist but the security and integrity gaps above are open.

**Notes.** Source: gap audit P0-2, P0-4, P1-3, security register S1/S3/S5/S6 and remediation Phase 2
(`.kilo/plans/1795651443941-implementation-gap-audit.md:128-131`, `:142-150`, `:179-184`, `:258-274`, `:325-327`);
`FEATURE_DEVELOPMENT_GUIDE.md` credit-system and security rules
(`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:139-155`); `PHASE_PLAN.md` Phase 5.3 premium polish
(`.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md:151-159`). Evidence: `src/server/auth-core.server.ts:154-155,190-191`,
`src/routes/api/auth/login.ts:12-17`, `src/server/quota.server.ts:110`, `src/server/ai.ts:161-167`,
`src/routes/api/payment/create-order.ts:110-137`, `src/routes/api/payment/verify.ts:32-35,118-119`,
`src/routes/api/payment/webhook.ts:46-49`, `src/server/db.ts:686`.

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

**Status.** TODO - budgets and deployed URL are recorded above; the suite cannot pass while P0 is open.

**Notes.** Source: gap audit P0-1, P1-9, P2.5-P2.8, verification status and remediation Phase 6
(`.kilo/plans/1795651443941-implementation-gap-audit.md:104-126`, `:214-216`, `:244-247`, `:300-313`, `:341-343`);
`PHASE_PLAN.md` Phase 5.1-5.3
(`.kilo/worktrees/picturesque-dahlia/PHASE_PLAN.md:135-159`); `IMPLEMENTATION_PLAN.md` Phase 6
(`.kilo/worktrees/picturesque-dahlia/IMPLEMENTATION_PLAN.md:72-76`); `FEATURE_DEVELOPMENT_GUIDE.md` Phase 4
post-deploy verification (`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:114-129`). Evidence:
`playwright.config.ts:1`, `scripts/validate-chart.ts:57-60`, `scripts/probe.ts`, `src/lib/sentry.ts`,
`src/lib/sentry.worker.ts`.

## Phase 14 - Docs and Release

**Goal.** Documentation that matches the shipped product, a clean commit and push, and rotated provider keys.

**Why now.** The audit found doc drift across `README.md`, `ARCHITECTURE.md`, `SITE.md`, `docs/API.md` and
`docs/DEPLOYMENT.md` (routes that do not exist, unenforced limits, an unconfigured queue/D1, an unrouted
`/dashboard`), a large untracked tree with base64 artifacts, and provider keys pasted in plaintext in chat that must
be rotated before release.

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

**Status.** TODO.

**Notes.** Source: gap audit P3.1, P3.4, P2.6, P2.7, remediation Phase 6 and Phase 7
(`.kilo/plans/1795651443941-implementation-gap-audit.md:237-247`, `:249-254`, `:341-347`);
`FEATURE_DEVELOPMENT_GUIDE.md` Phase 4 deployment checklist and enforcement
(`.kilo/worktrees/picturesque-dahlia/FEATURE_DEVELOPMENT_GUIDE.md:114-129`, `:191-195`). Evidence: `README.md`,
`docs/API.md`, `docs/DEPLOYMENT.md`, `.github/workflows/deploy.yml:25-45`,
`src/server/db.ts:4-12`, `src/routes/api/auth/quota.ts:4-20`.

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

## Known Risks

- Task agents hitting step limits and HTTP 429 during long audit or implementation runs; mitigate by batching reads
  and keeping each phase scoped to the file list in its Scope section.
- The NVIDIA API key currently has no image-generation entitlement, so the AI art path degrades to the deterministic
  SVG wallpaper; the pipeline must stay usable in that state and entitlement must be confirmed before promising AI art.
- Regional anchors are not yet enforced in `scripts/validate-chart.ts`: 1992-08-14 -> Śrāvaṇa, 2024-04-09 -> Chaitra,
  and Śukla paksha pūrṇimānta name == amānta name are printed but never asserted, so a month-naming regression passes
  CI silently.
- Provider keys pasted in plaintext in chat must be rotated (`GEMINI_API_KEY`, `NVIDIA_API_KEY`) before any release;
  committed secrets are also an active risk while the tree holds a large untracked set with base64 artifacts.
- The IP rate limit is 30 requests per 10 minutes; burst traffic and Playwright runs against the deployed Worker can
  trip it, so the QA suite must pace requests.