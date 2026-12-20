# Nakshatra Canvas - Complete Audit Report

## Executive Summary

**Application**: Nakshatra Canvas - Vedic Astrology Wallpaper Generator
**Production URL**: https://nakshatra-canvas.timus1666.workers.dev
**Repository**: https://github.com/timus16/GOGAJI
**Current Deployed Version**: `ac04af64-5663-4cc7-8acb-f2c9be4ae541`
**Tech Stack**: React 19, TanStack Start, Cloudflare Workers, TypeScript

---

## ✅ PHASES COMPLETED

### P15: On-Device Studios & Predictions Timeline (SHIPPED)
- **Face Reading Studio** (`/face-reading`): On-device MediaPipe face analysis with deterministic morphysm reading
- **Palm Reading Studio** (`/palm-reading`): On-device MediaPipe hand analysis with samudrika reading
- **Predictions Timeline** (`/predictions`): Vimśottarī daśā-based predictions from engine
- **Privacy**: Zero image upload, on-device processing only
- **Adult gate**: 18+ consent required

### P16: Engine Vargas & Drishti (ENGINE COMPLETE)
- **Varga Charts**: D1 (Rāśi), D9 (Navāṁśa), D10 (Daśāṁśa), D12 (Dvādaśāṁśa)
- **Aspect Engine**: Parāśara drishti (Mars 4/7/8, Jupiter 5/7/9, Saturn 3/7/10, Rahu/Ketu 5/7/9 provisional)
- **Pipeline Integration**: Aspects & conjunctions flow to internal report
- **Canvas UI**: Varga selector (D1/D9/D10/D12) + AspectTable with provisional markers
- **Validator**: Anchors for D1/D9/D10/D12 + aspect anchors verified

### Core Features (SHIPPED)
- **Canvas**: Birth chart → personalized wallpaper (4 styles: temple-gold, indigo-midnight, minimal-line, dense-mandala)
- **Birth Chart**: Full Vedic chart with planetary positions, nakshatra, pada
- **Chart Wheel**: Interactive north/south style wheel with aspect lines
- **Daśā**: Vimśottarī daśā with balance and period navigation
- **Rashifal**: Daily/monthly transit readings
- **Sky Match**: Real-time transit visualization
- **Atlas**: Birthplace search with timezone resolution
- **Profiles**: User accounts with saved charts
- **Premium**: ₹99 standard / ₹199 yantra tier with Razorpay checkout
- **Child Wallpaper**: Dedicated studio for children's charts

### Infrastructure (SHIPPED)
- **CSP Hardening**: `script-src` allows jsDelivr for MediaPipe, `img-src` allows blob:, `connect-src` allows CDN hosts
- **Rate Limiting**: In-memory + Durable Object (DO) with fail-open fallback
- **Auth**: PBKDF2-SHA256 v1 with rehash-on-login, forced reset tokens
- **Payments**: Razorpay integration with webhook verification, sku-aware pricing
- **Quota**: Anonymous (5/day) + Signed-in (25/day) with credit ledger for signed-in users
- **CSP Single Source**: `scripts/csp.ts` shared by worker.ts and build script

---

## 🔧 IN PROGRESS / NEEDS FIXES

### P17: Account Hardening (PARTIAL)
| Component | Status | Notes |
|-----------|--------|-------|
| Password rehash on login | ✅ | verifyPassword returns needsRehash |
| Forced reset tokens | ✅ | POST /api/auth/force-reset, GET /api/auth/reset-password |
| Password resets table | ✅ | D1/Neon/memory schemas |
| Credit ledger table | ✅ | D1/Neon/memory schemas + recordLedgerEntry |
| Deduct credits + ledger on spend | ✅ | enforceQuota calls deductCredits + recordLedgerEntry |
| **Durable Object Rate Limiter** | 🔧 **PARTIAL** | DO class exists, binding in wrangler.jsonc, but rate-limit.server.ts needs async fix |
| **Credit packs + Razorpay** | ❌ | credit-packs.ts exists but purchase flow not wired |
| **Account page UI** | ❌ | Balance, ledger history, buy credits button |
| **Quota-vs-ledger rule doc** | ❌ | docs/API.md, FEATURES.md |

### TypeScript Errors to Fix
| File | Error | Fix Needed |
|------|-------|------------|
| `src/server/rate-limiter-do.ts` | Duplicate export, `expiration` vs `expirationTtl`, unused `env` | Fix exports, use `expirationTtl`, remove unused param |
| `src/server/rate-limit.server.ts` | Sync/async mismatch, DO type, unused vars | Make checkRateLimit async, fix DO namespace type, remove unused vars |
| `src/server/quota.server.ts` | Missing `recordLedgerEntry` export, unused import | Export from db.ts, remove unused import |
| `src/server/auth.ts` | `sessionSecret` not exported | Export `getSessionSecret` (already done) |
| `src/server/db.ts` | Missing exports: `ensureD1Schema`, `ensureSchema`, `d1Runner`, `neonRunner`, `memoryStore`, `memoryPasswordResets`, `recordLedgerEntry`, `updateUserPasswordHash` | Add exports at end of file |

---

## 📋 REMAINING PHASES

### P18: PII-Free Share Tokens & Profile Wallpaper Gallery (PLANNED)
- **Share Tokens**: HMAC-signed short tokens (`POST /api/share`, `GET /api/share/$token`)
- **Legacy Fallback**: `?chart=` resolver with one-release read-only fallback
- **Gallery**: `/api/wallpapers` pagination, per-profile grouping
- **Account Page**: Purchase history + gallery
- **Privacy**: Token carries no PII; wallpaper stays owner-gated by default

### P19: Release Gates (PLANNED)
- **CI/CD**: GitHub Actions workflow (typecheck → probe → validate-chart → build → deploy)
- **Bundle Budget**: Entry chunk ≤ 230KB gzip, CSS ≤ 80KB gzip (currently 297KB/91KB)
- **Paint Cost**: feTurbulence → static texture, Reveal motion path out of entry chunk
- **Regional Anchors**: 36-entry shape assertion, amānta/pūrṇimānta families, new pinned dates
- **CI Gate**: 1kB regression fails workflow

### P20: On-Device Studios Runtime Resilience (PARTIAL)
- **Runtime Loader**: `src/lib/vision-runtime.ts` with CDN chain, integrity check, prefetch, typed failure states
- **Confidence Score**: Calibration set for face/palm readings in content tables
- **Narrative Tier**: Confidence bands, per-scope prompt rules, paid-tier policy
- **Predictions Extension**: Beyond Vimśottarī only

---

## 🎯 PHASES 6-12: END-TO-END QUALITY

### Phase 6: Real-Time User Feedback (NOT STARTED)
- User ratings, written feedback, bug reports, feature suggestions
- Optional screenshots, moderation, categorization, admin dashboard
- Real-time updates via Workers WebSockets or SSE
- Privacy: No birth data in feedback, deletion controls

### Phase 7: Open-Source Tools Integration
- ✅ **Playwright**: Already in use for E2E tests
- ❌ **Lighthouse CI**: Performance/accessibility/SEO regression
- ❌ **axe-core**: Automated accessibility testing
- ❌ **Sentry**: Evaluate for error tracking (license/hosting)

### Phase 8: Security & Privacy Audit (PARTIAL)
- ✅ CSP hardening, rate limiting, input validation
- ❌ Birth data handling audit, XSS protection review
- ❌ Children's data (COPPA/GDPR-K) special handling
- ❌ Log sanitization, analytics privacy

### Phase 9: UI/UX Improvements
- Mobile-first responsive checks
- Keyboard navigation, screen-reader labels
- Error message clarity, loading states
- Wallpaper preview-to-export consistency

### Phase 10: CI/CD Pipeline
- GitHub Actions workflow (typecheck → lint → test → build → preview → smoke → deploy)
- Cloudflare Workers preview deployments
- Rollback capability, post-deploy smoke tests

### Phase 11: Complete E2E Verification
- **Journey A**: First-time visitor → birth details → chart → wallpaper → download
- **Journey B**: Returning user → profile → chart → new wallpaper
- **Journey C**: AI generation → privacy consent → reading → wallpaper → export
- **Journey D**: Invalid input → error → correct → retry → complete
- **Journey E**: Feedback → server submission → admin dashboard
- **Devices**: Mobile (375px), tablet, desktop

### Phase 12: Final Report
- Architecture overview, feature inventory, working/partial/broken features
- Bugs fixed, outstanding problems, security findings
- Performance, accessibility, automated test results
- Production deployment status, Git commit references
- Evidence for each task (PASS/FAIL/BLOCKED/NOT TESTED)

---

## 📊 CURRENT PRODUCTION STATUS

| Metric | Value |
|--------|-------|
| Worker Version | `ac04af64-5663-4cc7-8acb-f2c9be4ae541` |
| Upload Size | 3893.97 KiB / gzip 787.05 KiB |
| Entry Chunk | 297 KB (gzip 91 KB) |
| CSS | 89 KB (gzip 16 KB) |
| Lazy Chunks | canvas, wallpaper, face-reading, palm-reading, predictions, child-wallpaper, vision_bundle |
| Playwright Tests | 43 tests, 41 pass, 2 RATE-LIMITED (quota exhaustion) |
| HTTP Endpoints | All 8 routes return 200, `/api/debug/db` 404 |
| CSP | `img-src` has bare `https:` wildcard (known) |

---

## 🚀 IMMEDIATE NEXT STEPS

### Priority 1: Fix TypeScript Errors (Blocking Deploy)
1. Fix `src/server/rate-limiter-do.ts` - duplicate export, `expirationTtl`, unused params
2. Fix `src/server/rate-limit.server.ts` - async DO call, proper DO namespace type
3. Export missing functions from `src/server/db.ts` (`recordLedgerEntry`, `updateUserPasswordHash`, `ensureD1Schema`, `ensureSchema`, `d1Runner`, `neonRunner`, `memoryStore`, `memoryPasswordResets`, `recordLedgerEntry`, `updateUserPasswordHash`)
4. Export `checkRateLimitAsync` from `src/server/rate-limit.server.ts`
3. Remove unused imports in `quota.server.ts`
4. Fix `DurableObjectNamespace` type in rate-limit.server.ts

### Priority 2: Complete P17
- Wire credit packs purchase flow (Razorpay)
- Update account page UI (balance, ledger, buy credits)
- Document quota-vs-ledger rule in docs

### Priority 3: Deploy & Verify
- Build → typecheck → probe → validate → deploy
- Run full Playwright suite
- Verify all 5 user journeys on mobile + desktop

### Priority 4: P18-P20 + Phases 6-12
- Implement P18 share tokens + gallery
- P19 CI/CD + bundle budgets
- P20 vision runtime + confidence + narrative tier
- Phase 6 feedback system
- Phase 7 Lighthouse CI + axe-core
- Phase 8 security audit
- Phase 9 UI/UX polish
- Phase 10 CI/CD pipeline
- Phase 11 E2E verification
- Phase 12 final report

---

## 📝 GIT STATUS

**Committed**: `e578fc2` (P16 UI), `e8b14e5` (P15+P16 engine)
**Uncommitted Changes**:
```
M src/server/auth-core.server.ts
M src/server/auth.ts
M src/server/quota.server.ts
M src/server/rate-limit.server.ts
M wrangler.jsonc
?? src/server/rate-limiter-do.ts
```

---

## 🎯 RECOMMENDATION

**Immediate**: Fix TypeScript errors (4-6 hours) → deploy → verify → commit
**Week 1**: Complete P17 + P18 + deploy
**Week 2**: P19 CI/CD + P20 vision runtime
**Week 3**: Phases 6-12 + final report

The application is **functionally complete** for core features. The remaining work is **engineering polish, infrastructure hardening, and process automation**.