# GOGAJI - Nakshatra Canvas

A Vedic astrology platform that turns a birth chart into a wallpaper. The chart maths is deterministic and runs in
the browser; the AI layer only adds a reading and an artwork on top and never breaks the page.

**Production:** https://nakshatra-canvas.timus1666.workers.dev - the current build is deployed and production-verified
(Worker `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb`, verified on 2026-12-15).

## Features

| Route | Page | What it does | Status |
|---|---|---|---|
| `/` | Home / Generator | Birth input, on-device chart and wallpaper preview, optional AI reading and artwork | DONE |
| `/chart` | Create Your Chart | The generator on its own route | DONE |
| `/canvas` | Chart and Wheel | Rāśi chart, zodiac wheel, clickable houses and planets, 2400 x 2400 PNG export | DONE |
| `/child-wallpaper` | Child Wallpaper | A child-specific kundli studio with deterministic SVG, focus motifs and PNG/SVG downloads | DONE |
| `/dasha` | Daśā | Six daśā systems, current periods, upcoming transitions, AI reading | DONE |
| `/rashifal` | Rashifal | Month navigation, pañchāṅga, transits per rāśi, sign detail, AI reading | DONE |
| `/sky` | Sky | Date scrubber, transit map with retrograde markers, transit detail, AI reading | DONE |
| `/atlas` | Nakshatra Atlas | All 27 nakṣatras, planet counts, detail panel, AI reading | DONE |
| `/match` | Match | Two natal charts, eight koṭas, total score and band, AI reading | DONE |
| `/face-reading` | Face Reading | On-device face morphysm studio - the photo never leaves the device, optional AI narrative | DONE |
| `/palm-reading` | Palm Reading | On-device samudrika studio - the photo never leaves the device, optional AI narrative | DONE |
| `/predictions` | Predictions Timeline | Vimśottarī predictions timeline with themes and guidance, optional AI narrative | DONE |
| `/profiles` | Profiles | Saved profiles, summaries, deep links, JSON export and import | DONE |
| `/account` | Account | Sign in, sign up, quota, Premium activation | DONE |
| `/wallpaper/:token` | Purchased wallpaper | The stored wallpaper for its owner, after payment | DONE |

The AI interpretation service (`POST /api/interpret`) serves nine scopes: `reading`, `dasha`, `rashifal`, `sky`,
`atlas`, `match`, `face`, `palm` and `prediction`. The last three take their own scope context and need no birth
chart, and the face and palm photos never leave the device.

Three pages ship with this release: `/face-reading`, `/palm-reading` and `/predictions`. The face and palm photos
are analysed on the device - MediaPipe runs in the browser, and the photo is never uploaded, never stored and never
sent to the server. Only the derived numbers and the trait text ever reach `POST /api/interpret`. The predictions
timeline is computed from the engine (`calculateDasha`) and never depends on the AI. All three were verified end to
end in production on 2026-12-15.

Still in progress: divisional charts (D1/D9/D10/D12), short PII-free share tokens, a per-profile gallery,
server-side PNG sizes and additional regional anchors. See `docs/FEATURES.md` for the full list and
`docs/PHASES.md` for the phase status.

## Premium tiers

- Standard wallpaper: **Rs 99**.
- Premium Yantra wallpaper: **Rs 199**, with a focus-area yantra, the nakshatra-lord cell highlighted, a deity
  medallion used as iconography only and its mantra.

Prices are authoritative in `src/server/price-table.server.ts`; the browser cannot set an amount. The Yantra is a
symbolic diagram with no reading or remedy claims.

## Motion & accessibility

Reduced-motion preferences are honoured by default, and the footer Play / Pause control stores a manual choice in the
browser. The paused state disables decorative motion; static PNG exports never animate.

## Quick start

```bash
# Install dependencies
bun install

# Start the development server (port 3000)
bun run dev

# Chart + wallpaper smoke test
bun run scripts/probe.ts

# Engine, magic-square, regional and pañchāṅga-anchor validator
bun run scripts/validate-chart.ts
```

If Bun is not installed, run the scripts through it with `npx -y --package bun bun run scripts/<name>.ts`.

## Architecture

```
Browser
  Generator / Chart / Wheel / Child Wallpaper / Face / Palm / Predictions / Dasa / Rashifal / Sky / Atlas /
  Match / Profiles / Account
        |
        v
  Chart context  (src/lib/chart-store.ts -> src/components/ChartProvider.tsx)
        |
        v
TanStack Router  (src/routes/*)
        |
        +--> Deterministic engine  src/lib/astro.ts
        |      + src/content/vedic-mapping.ts, nakshatras.ts, problems.ts, life-areas.ts, regional.ts
        |
        +--> Server endpoints  src/routes/api/*
               |  /api/generate  /api/preview  /api/preview/lightweight  /api/interpret
               |  /api/events  /api/job/:id
               |  /api/auth/*  /api/payment/*
               v
             AI layer (optional)
               reading : Gemini
               artwork : NVIDIA flux.1-dev
               fallback: deterministic SVG (src/lib/wallpaper.ts)
```

### Key principles

1. **Deterministic first** - `src/lib/astro.ts` is the only source of planetary maths. The AI layer interprets
   computed facts and never computes a position.
2. **Graceful degradation** - a missing key or a downed provider never fails the page; the deterministic SVG
   wallpaper always works.
3. **No hard-coded chart constants** - every chart-derived value comes from the engine or from the content tables.
4. **Gemini only for readings** - there is no second reading provider in the chain.

## API

The full reference lives in `docs/API.md`. The endpoints that exist today:

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/generate` | Chart summary, conditions, reading, artwork (quota + rate limited) |
| POST | `/api/preview` | Same shape as `/api/generate` without the quota gate |
| POST | `/api/preview/lightweight` | Deterministic chart and SVG only, no AI |
| POST | `/api/interpret` | AI reading for one of nine scopes |
| POST | `/api/events` | Server-Sent Events stream of the live sky |
| GET | `/api/job/:id` | Async job status |
| POST | `/api/auth/login` `/register` `/logout` `/session` `/quota` `/premium` | Account surface |
| POST | `/api/payment/create-order` `/verify` `/webhook` | Payments |
| GET | `/wallpaper/:token` | A purchased wallpaper, for its owner |

Quotas: 5 generations per day anonymous (`FREE_ANON_LIMIT`) and 25 per day signed in (`AUTH_DAILY_LIMIT`), enforced
on `/api/generate` and `/api/interpret`.

## Environment variables

### Secrets (set with `wrangler secret put`)

| Variable | Description | Required |
|---|---|---|
| `GEMINI_API_KEY` | Gemini API key for the readings | Yes for AI readings |
| `NVIDIA_API_KEY` | NVIDIA API key for the flux.1-dev artwork | Yes for AI artwork |
| `SESSION_SECRET` | Session signing secret - production fails closed without it | Yes |
| `PREMIUM_BYPASS_CODE` | Premium activation code | No |
| `DATABASE_URL` | Neon / PostgreSQL connection string. Without it the app falls back to an in-memory store | No |
| `BAIDU_API_KEY` | Baidu Qianfan key. Not part of the active chain | No |
| `RAZORPAY_KEY_ID` | Razorpay key id | No |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret | No |
| `RAZORPAY_WEBHOOK_SECRET` | Dedicated Razorpay webhook secret. The route falls back to `RAZORPAY_KEY_SECRET` when it is unset | No |

### Configuration

| Variable | Description | Default |
|---|---|---|
| `FREE_ANON_LIMIT` | Anonymous generations per day | `5` |
| `AUTH_DAILY_LIMIT` | Signed-in generations per day | `25` |
| `AI_RATE_LIMIT_PER_MIN` | Per-minute rate limit for the in-process server function path | `5` |
| `PUBLIC_SITE_URL` | Public site URL (`wrangler.jsonc` `vars`) | `https://nakshatra-canvas.pages.dev` |

### Local development (`.env`, never deployed)

```env
GEMINI_API_KEY=your-key
NVIDIA_API_KEY=your-key
SESSION_SECRET=your-secret
PREMIUM_BYPASS_CODE=your-code
DATABASE_URL=postgresql://...
```

## Scripts

These are the scripts defined in `package.json`:

| Script | Command | Purpose |
|---|---|---|
| `dev` | `vite dev` | Development server on port 3000 |
| `build` | `bun run build:cloudflare` | Production build (client + SSR + Worker bundle) |
| `build:client` | `vite build` | Client-only build |
| `build:cloudflare` | `bun run scripts/build-cloudflare.ts` | Cloudflare Workers build |
| `deploy` | `bun run build:cloudflare && wrangler deploy` | Build and deploy to Cloudflare Workers |
| `start` | `bun run serve.ts` | Production preview server on port 3000 |
| `format` | `prettier --write .` | Format the tree |
| `prebuild` | `bun run .kilo/scripts/enforce-skills.ts` | Runs automatically before a build |

### Verification

```bash
# Type check
bunx tsc --noEmit

# Chart + wallpaper smoke test
bun run scripts/probe.ts

# Engine, magic-square, regional and pañchāṅga-anchor validator
bun run scripts/validate-chart.ts

# End-to-end browser tests against production
bunx playwright test

# Face and palm production end-to-end run
npx playwright test tests/production-face-palm-e2e.spec.ts

# AI features: the face gate, the palm controls, the predictions timeline
npx playwright test tests/production-ai-features.spec.ts

# Production smoke
curl -s -o /dev/null -w "%{http_code}\n" https://nakshatra-canvas.timus1666.workers.dev/
```

`playwright.config.ts` points `baseURL` at https://nakshatra-canvas.timus1666.workers.dev, so the E2E suite and
the smoke check run against the deployed Worker and never against localhost. The production build was
production-verified on 2026-12-04 (Worker `ffc9f284`, commit `2bbfbfe`). The current release was production-verified
on 2026-12-15 (Worker `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb`): the full Playwright suite is 41/43, and the only 2
failures are HTTP 429 RATE-LIMITED responses from the daily anonymous quota during repeated test runs, not defects.

### Deployment

```bash
# 1. Build the Cloudflare Worker bundle
npx -y --package bun bun run build:cloudflare

# 2. Deploy to Cloudflare Workers
npx wrangler deploy
```

See `docs/DEPLOYMENT.md` for the bindings, secrets, verification and rollback procedure.

## Project structure

```
src/
  components/          ChartProvider, Generator, GenerateWallpaper, ChildWallpaper, MotionPreference,
                       ZodiacWheel, RashiChart, Starfield, AiReading, AccountPanel, Chrome,
                       FaceReadingStudio, PalmReadingStudio, PredictionTimeline,
                       ui/ (ClientOnly, Toast)
  content/             vedic-mapping.ts, nakshatras.ts, problems.ts, life-areas.ts, regional.ts,
                       yantras.ts, face-morphysm.ts, palmistry.ts
  hooks/               React hooks
  lib/                 astro.ts (the only engine), chart-store.ts, exporter.ts, wallpaper.ts,
                       gemini.ts, nvidia.ts, env.ts, astrology-pipeline.ts,
                       regional-calculations.ts, yantra-selection.ts, yantra-art.ts, ui.tsx,
                       face-analysis.ts, palm-analysis.ts, predictions.ts
  routes/              index, chart, canvas, child-wallpaper, face-reading, palm-reading,
                       predictions, dasha, rashifal, sky, atlas, match, profiles, account,
                       wallpaper/$token, api/*
  server/              ai.ts, interpret.ts, auth*.ts, session-*.ts, quota.server.ts,
                       rate-limit.server.ts, db.ts, price-table.server.ts, jobs-do.ts
  styles/              app.css, motion.css
scripts/               build-cloudflare.ts, probe.ts, validate-chart.ts, horizons-compare.ts
tests/                 Playwright specs
public/fonts/          The two webfonts embedded in the PNG export
docs/                  PHASES.md, API.md, FEATURES.md, DEPLOYMENT.md, CLOUDFLARE-DEPLOY.md
```

## Presets

`temple-gold`, `indigo-midnight`, `minimal-line`, `dense-mandala` (from `src/content/vedic-mapping.ts`).

## Focus areas

| Focus area | Houses | Planet |
|---|---|---|
| career | 10th | Saturn |
| wealth | 2nd, 11th | Jupiter |
| relationships | 7th | Venus |
| health | 6th, 8th | Mars |
| education | 5th, 9th | Mercury, Jupiter |
| spiritual | 9th, 12th | Ketu |
| protection | 8th | Rahu |
| family | 4th | Moon |

The selection reaches both the reading prompt and the art mood, so each area produces a visually distinct poster.

## Tech stack

- Framework: TanStack Start (React 19, TanStack Router)
- Styling: Tailwind CSS 4
- Language: TypeScript
- Runtime: Bun for development and builds, Cloudflare Workers for production
- Database: Neon (PostgreSQL) through `@neondatabase/serverless`, with an in-memory fallback
- AI providers: Gemini for readings, NVIDIA flux.1-dev for artwork
- State: Cloudflare Durable Objects (`JobsDurableObject`) for job state
- Testing: Playwright