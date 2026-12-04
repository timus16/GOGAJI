# Cloudflare Workers Deployment Guide

The app is a TanStack Start application bundled into a single Cloudflare Worker.

- Worker name: `nakshatra-canvas`
- Worker entry: `./dist/cloudflare-worker/worker.js` (see `wrangler.jsonc`)
- Production URL: https://nakshatra-canvas.timus1666.workers.dev

## Prerequisites

- A Cloudflare account with Workers enabled.
- Wrangler (`wrangler` is a devDependency, so `npx wrangler` works without a global install).
- Bun 1.0+ or Node.js 20+.

## Bindings

`wrangler.jsonc` declares exactly these bindings:

| Binding | Kind | Notes |
|---|---|---|
| `ASSETS` | Assets | `./dist/client`, `not_found_handling: none`, `run_worker_first: true` |
| `JOBS_DO` | Durable Object | `JobsDurableObject`, SQLite storage - job state for `/api/job/:id` |

There is **no** queue producer, D1 binding or `limits.cpu_ms` in `wrangler.jsonc`. The generated Worker entry
(`scripts/build-cloudflare.ts`) declares a `WALLPAPER_QUEUE` handler and a `DB` D1 interface in its `Env` type, but
no such binding is configured, so those paths are inert in the deployed Worker. Persistence runs through Neon
(`DATABASE_URL`) or the in-memory store.

Non-secret configuration in `wrangler.jsonc`:

| Variable | Value in the repo |
|---|---|
| `PUBLIC_SITE_URL` | `https://nakshatra-canvas.pages.dev` |

## Secrets

Set with `npx wrangler secret put <NAME>`:

| Secret | Purpose | Required |
|---|---|---|
| `GEMINI_API_KEY` | Gemini API key for the AI readings | For AI readings |
| `NVIDIA_API_KEY` | NVIDIA API key for the flux.1-dev artwork | For AI artwork |
| `SESSION_SECRET` | Session signing secret - production fails closed without it | Yes |
| `PREMIUM_BYPASS_CODE` | Premium activation code | No |
| `DATABASE_URL` | Neon / PostgreSQL connection string. Without it the app falls back to an in-memory store | No |
| `BAIDU_API_KEY` | Baidu Qianfan key. Not part of the active chain | No |
| `RAZORPAY_KEY_ID` | Razorpay key id | For payments |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret | For payments |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook secret. Without it the webhook answers 503 and settles nothing | For payments |

`.env` files are **not** deployed. Use them for local development only.

## Build

```bash
# Install dependencies
bun install

# Build the client, the SSR bundle and the Worker entry
npx -y --package bun bun run build:cloudflare
```

`bun run build:cloudflare` runs `scripts/build-cloudflare.ts`, which builds with Vite, post-processes
`dist/server/server.js`, copies the SSR output into `dist/cloudflare-worker/` and compiles the Worker entry with
esbuild.

Expected output:

| Path | What it is |
|---|---|
| `dist/client/` | Static assets, uploaded through the `ASSETS` binding |
| `dist/server/server.js` | The SSR handler |
| `dist/cloudflare-worker/server.js` | The SSR handler, copied for the Worker bundle |
| `dist/cloudflare-worker/worker.js` | The compiled Worker entry - this is what `wrangler.jsonc` points at |
| `dist/cloudflare-worker/polyfill.ts` | The Worker polyfill import |

## Deploy

```bash
# 1. Build the Cloudflare Worker bundle
npx -y --package bun bun run build:cloudflare

# 2. Deploy to Cloudflare Workers
npx wrangler deploy

# 3. (Optional) Dry run - validate without deploying
npx wrangler deploy --dry-run
```

`package.json` also ships a combined script: `bun run deploy` (`bun run build:cloudflare && wrangler deploy`).

## Verification

### Before deploying

```bash
# Type check
bunx tsc --noEmit

# Chart + wallpaper smoke test
bun run scripts/probe.ts

# Engine + magic-square validator
bun run scripts/validate-chart.ts
```

### After deploying

```bash
# List the deployments
npx wrangler deployments list

# Tail the live logs
npx wrangler tail

# Liveness check (the site root; there is no /api/health endpoint)
curl https://nakshatra-canvas.timus1666.workers.dev/

# The interpretation service
curl -X POST https://nakshatra-canvas.timus1666.workers.dev/api/interpret \
  -H "Content-Type: application/json" \
  -d '{"scope":"reading","birth":{"date":"1992-08-14","time":"05:45","place":"New Delhi"}}'

# The account quota endpoint
curl -X POST https://nakshatra-canvas.timus1666.workers.dev/api/auth/quota \
  -H "Content-Type: application/json" -d "{}"
```

### Browser tests

```bash
bunx playwright test
```

`playwright.config.ts` sets `baseURL` to https://nakshatra-canvas.timus1666.workers.dev, so the suite always runs
against the deployed Worker.

## Rollback

```bash
# 1. Find the deployment version to roll back to
npx wrangler deployments list

# 2. Roll back
npx wrangler rollback <version>
```

A rollback restores the previous Worker bundle. Secrets and bindings are unchanged by a rollback, so rotate a
compromised secret with `npx wrangler secret put <NAME>` and deploy again rather than relying on a rollback.

## Troubleshooting

### Build fails

- Run `bun run build:client` to see the Vite errors without the Worker step.
- Check that `dist/server/server.js` exists after the Vite build; the Worker step fails when it does not.

### Secrets do not reach the Worker

- Verify with `npx wrangler secret list`.
- Secret names are case-sensitive.
- The `prebuild` hook (`bun run .kilo/scripts/enforce-skills.ts`) runs before every build and can fail the build.

### Assets are missing

- Confirm `assets.directory` still points at `./dist/client` and `assets.run_worker_first` is `true`.
- Confirm `dist/client/` was produced by the build before deploying.

### Sessions fail in production

- `SESSION_SECRET` must be set. Production refuses to fall back to a random secret, so a missing value fails the
  session layer instead of signing sessions nobody can verify.

### Payments fail

- `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` must both be set, otherwise `/api/payment/create-order` and
  `/api/payment/verify` answer HTTP 503.
- `RAZORPAY_WEBHOOK_SECRET` must be set for `/api/payment/webhook` to accept an event; without it the webhook
  answers HTTP 503 and settles nothing.

## Monitoring

- **Observability** is enabled in `wrangler.jsonc`.
- **Logs**: `npx wrangler tail` for the live Worker logs.
- There is no Sentry init module in the repo today; `SENTRY_DSN` is only declared in the generated Worker `Env`
  type.