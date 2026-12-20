# Nakshatra Canvas - Feature Inventory

## Core Vedic Astrology Engine

| Feature | Route | Status | Description |
|---------|-------|--------|-------------|
| **Birth Chart Calculation** | `/` (Generator) | ✅ PASS | Planetary positions, nakshatra, pada, whole-sign houses, Lāhiri ayanāṃśa |
| **Chart Wheel** | `/canvas` | ✅ PASS | Interactive north/south wheel, planet positioning, aspect lines |
| **Vimśottarī Daśā** | `/dasha` | ✅ PASS | Balance, current period, period navigation, years remaining |
| **Rashifal** | `/rashifal` | ✅ PASS | Daily/monthly transit readings |
| **Sky Match** | `/sky` | ✅ PASS | Real-time transit visualization |
| **Atlas** | `/atlas` | ✅ PASS | Birthplace search, coordinates, timezone resolution |
| **Match** | `/match` | ✅ PASS | Compatibility analysis |
| **Profiles** | `/profiles` | ✅ PASS | User accounts, saved charts |

---

## On-Device Studios (P15)

| Feature | Route | Status | Description |
|---------|-------|--------|-------------|
| **Face Reading** | `/face-reading` | ✅ PASS | MediaPipe face landmarks → morphysm reading (dominant sign, traits, features) |
| **Palm Reading** | `/palm-reading` | ✅ PASS | MediaPipe hand landmarks → samudrika (hand type, lines, mounts) |
| **Predictions Timeline** | `/predictions` | ✅ PASS | Vimśottarī daśā-based timeline with focus themes |

**Privacy**: All processing on-device, zero image upload, 18+ gate, deterministic fallback

---

## Wallpaper Generation

| Feature | Route | Status | Description |
|---------|-------|--------|-------------|
| **Canvas/Generator** | `/` | ✅ PASS | Birth input → chart → wallpaper (4 presets) |
| **Child Wallpaper** | `/child-wallpaper` | ✅ PASS | Child-specific studio with sample marking |
| **Premium Tiers** | `/` (GenerateWallpaper) | ✅ PASS | ₹99 standard / ₹199 yantra tier |
| **Payment** | `/api/payment/*` | ✅ PASS | Razorpay checkout, webhook verification, sku-aware |

---

## On-Device Studios (P15)

| Feature | Route | Status | Description |
|---------|-------|--------|-------------|
| **Face Reading** | `/face-reading` | ✅ PASS | MediaPipe face landmarks → morphysm reading (dominant sign, traits, features) |
| **Palm Reading** | `/palm-reading` | ✅ PASS | MediaPipe hand landmarks → samudrika (hand type, lines, mounts) |
| **Predictions Timeline** | `/predictions` | ✅ PASS | Vimśottarī daśā-based timeline with focus themes |

**Privacy**: All processing on-device, zero image upload, 18+ gate, deterministic fallback

---

## Engine Extensions (P16)

| Feature | Status | Description |
|---------|--------|-------------|
| **Varga Charts** | ✅ ENGINE | D1 (Rāśi), D9 (Navāṁśa), D10 (Daśāṁśa), D12 (Dvādaśāṁśa) |
| **Aspect Engine** | ✅ ENGINE | Parāśara drishti with provisional nodal rules |
| **Canvas UI** | ✅ UI | Varga selector (D1/D9/D10/D12), AspectTable with provisional markers |
| **Pipeline** | ✅ PIPELINE | Aspects & conjunctions in internal report |

---

## Account & Payments (P17 Partial)

| Feature | Status | Description |
|---------|--------|-------------|
| **Auth** | ✅ | PBKDF2-SHA256 v1, rehash-on-login, 310k iterations |
| **Forced Reset** | ✅ | POST `/api/auth/force-reset`, GET `/api/auth/reset-password` |
| **Password Resets Table** | ✅ | D1/Neon/memory schemas |
| **Credit Ledger Table** | ✅ | D1/Neon/memory schemas + recordLedgerEntry |
| **Deduct Credits + Ledger** | ✅ | enforceQuota calls deductCredits + recordLedgerEntry |
| **Durable Object Rate Limiter** | 🔧 PARTIAL | DO class exists, binding in wrangler.jsonc |
| Credit Packs + Razorpay | ❌ | credit-packs.ts exists but purchase flow not wired |
| Account Page UI | ❌ | Balance, ledger history, buy credits button |
| Quota-vs-Ledger Rule Doc | ❌ | docs/API.md, FEATURES.md |

---

## Planned Features

### P18: Share Tokens & Gallery
- [ ] HMAC-signed short share tokens
- [ ] Legacy `?chart=` fallback
- [ ] Gallery pagination + profile grouping
- [ ] Purchase history in account page

### P19: Release Gates
- [ ] GitHub Actions CI/CD workflow
- [ ] Bundle budget enforcement (entry ≤ 230KB gzip)
- [ ] Paint cost optimization (feTurbulence → static texture)
- [ ] Regional anchors validation (36 entries)

### P20: Studio Runtime Resilience
- [ ] `vision-runtime.ts` loader with integrity check
- [ ] Confidence scores + calibration sets
- [ ] Narrative tier policy (confidence bands, paid-tier rules)
- [ ] Predictions beyond Vimśottarī

### Phase 6: User Feedback
- [ ] Ratings, written feedback, bug reports
- [ ] Optional screenshots, moderation, admin dashboard
- [ ] Real-time updates via WebSockets/SSE

### Phase 7: Open-Source Tools
- [ ] Playwright (✅ already in use)
- [ ] Lighthouse CI (performance/accessibility/SEO)
- [ ] axe-core (automated accessibility)
- [ ] Sentry (evaluate for error tracking)

### Phase 8: Security & Privacy
- [ ] Birth data handling audit
- [ ] Children's data (COPPA/GDPR-K) handling
- [ ] Log sanitization, analytics privacy

### Phase 10: CI/CD Pipeline
- [ ] GitHub Actions workflow (typecheck → lint → test → build → preview → smoke → deploy)
- [ ] Cloudflare preview deployments
- [ ] Rollback capability, post-deploy smoke tests

### Phase 11: E2E Verification
- [ ] Journey A: First-time visitor → birth details → chart → wallpaper → download
- [ ] Journey B: Returning user → profile → chart → new wallpaper
- [ ] Journey C: AI generation → privacy consent → reading → wallpaper → export
- [ ] Journey D: Invalid input → error → correct → retry → complete
- [ ] Journey E: Feedback → server submission → admin dashboard

### Phase 12: Final Report
- [ ] Architecture overview
- [ ] Feature inventory
- [ ] Working/partial/broken features
- [ ] Bugs fixed, outstanding problems
- [ ] Security findings, performance observations
- [ ] Automated test results
- [ ] Production deployment status
- [ ] Git commit references
- [ ] Evidence for each task (PASS/FAIL/BLOCKED/NOT TESTED)