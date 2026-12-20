# Nakshatra Canvas - Implementation Plan

## Sprint 1: Critical Fixes & P17 Completion (Week 1)

### Day 1-2: Fix TypeScript Errors
- [ ] Fix `src/server/rate-limiter-do.ts`
  - Remove duplicate export, fix `expirationTtl`, remove unused `env`
- [ ] Fix `src/server/rate-limit.server.ts`
  - Make `checkRateLimit` async when DO available
  - Fix `DurableObjectNamespace` type with proper generic
  - Remove unused variables (`now`, `env`, `suffix`)
  - Export `checkRateLimitAsync`
- [ ] Fix `src/server/db.ts` exports
  - Add `recordLedgerEntry`, `updateUserPasswordHash`
  - Export `ensureD1Schema`, `ensureSchema`, `d1Runner`, `neonRunner`, `memoryStore`, `memoryPasswordResets`
- [ ] Fix `src/server/auth.ts` - ensure `getSessionSecret` exported
- [ ] Fix `src/server/quota.server.ts` - remove unused `checkRateLimitAsync` import
- [ ] Run `npx tsc --noEmit` → 0 errors

### Day 3-4: Complete P17
- [ ] Wire credit packs purchase flow (Razorpay)
- [ ] Update `src/routes/account.tsx` with balance, ledger, buy credits
- [ ] Document quota-vs-ledger rule in `docs/API.md`, `docs/FEATURES.md`
- [ ] Update `docs/PHASES.md` P17 status to SHIPPED

### Day 5: Deploy & Verify
- [ ] `npx tsc --noEmit` → 0 errors
- [ ] `npx -y --package bun bun run scripts/probe.ts` → PASS
- [ ] `npx -y --package bun bun run scripts/validate-chart.ts` → PASS
- [ ] `npx -y --package bun bun run build:cloudflare` → PASS
- [ ] Deploy to production
- [ ] Run full Playwright suite → 0 failures (except quota 429)

### Day 6-7: Commit & Push
- [ ] `git add -A`
- [ ] `git commit -m "feat: P17 account hardening + P17 fixes"`
- [ ] `git push origin main`

---

## Sprint 2: P18 Share Tokens & Gallery (Week 2)

### Day 1-2: Share Token System
- [ ] `src/server/share-tokens.server.ts` - HMAC-signed tokens with expiry
- [ ] `src/routes/api/share.ts` - POST mint, GET resolve
- [ ] `src/routes/api/share/[token].ts` - resolve endpoint
- [ ] Replace `?chart=` resolver in 7 feature routes with token resolver
- [ ] Legacy fallback for one release

### Day 3-4: Gallery & Purchase History
- [ ] `src/routes/api/wallpapers.ts` - paginated list with profile grouping
- [ ] `src/routes/api/wallpapers/[id].ts` - single wallpaper detail
- [ ] `src/components/WallpaperGrid.tsx` - gallery component
- [ ] Update `src/routes/account.tsx` with gallery + purchase history
- [ ] Update `src/routes/profiles.tsx` with gallery link

### Day 5: Deploy & Verify
- [ ] Build → deploy → Playwright suite
- [ ] Test share link on second device
- [ ] Test tampered token → 400
- [ ] Test gallery pagination

### Day 6-7: Commit & Push

---

## Sprint 3: P19 Release Gates + P20 Runtime (Week 3)

### Day 1-2: CI/CD Pipeline
- [ ] `.github/workflows/deploy.yml` - typecheck → lint → test → build → preview → smoke → deploy
- [ ] `scripts/measure-bundle.ts` - entry chunk + CSS measurement
- [ ] Vite config for bundle analysis
- [ ] Pre-render feTurbulence noise as static texture
- [ ] Move Reveal motion path out of entry chunk

### Day 3-4: Regional Anchors + P20 Runtime
- [ ] `scripts/validate-chart.ts` - 36-entry shape assertion, amānta/pūrṇimānta families, new pinned dates
- [ ] `src/lib/vision-runtime.ts` - CDN chain, integrity check, prefetch, typed failure states
- [ ] Confidence scores in `face-morphysm.ts`, `palmistry.ts`
- [ ] Narrative tier policy in `src/server/interpret.ts`

### Day 5: Deploy & Verify
- [ ] CI gate: 1kB regression fails workflow
- [ ] Deploy → Playwright suite
- [ ] Paint measurement recorded

### Day 6-7: Commit & Push

---

## Sprint 4: Phases 6-12 (Week 4)

### Phase 6: User Feedback System
- [ ] `src/server/feedback.server.ts` - ratings, text, bug reports, screenshots
- [ ] `src/routes/api/feedback.ts` - POST submit, GET admin list
- [ ] `src/components/FeedbackModal.tsx` - user-facing modal
- [ ] `src/routes/admin/feedback.tsx` - admin dashboard (auth-gated)
- [ ] Real-time updates via SSE/WebSocket
- [ ] Privacy: no birth data, deletion controls, permission for testimonials

### Phase 7: Open-Source Tools
- [ ] Lighthouse CI in CI workflow
- [ ] axe-core in Playwright tests
- [ ] Sentry evaluation (license, hosting, bundle impact)

### Phase 8: Security & Privacy Audit
- [ ] Birth data handling audit (logs, URLs, error reports)
- [ ] Children's data handling (COPPA/GDPR-K)
- [ ] Input validation review (all forms)
- [ ] XSS protection review (dangerouslySetInnerHTML usage)
- [ ] Log sanitization (no birth data in logs)
- [ ] Analytics privacy (no PII in analytics)

### Phase 9: UI/UX Improvements
- [ ] Mobile-first responsive audit (375px, 768px, 1024px, 1440px)
- [ ] Keyboard navigation audit (tab order, focus visible)
- [ ] Screen-reader labels (aria-labels, roles)
- [ ] Error message clarity (user-friendly, actionable)
- [ ] Loading states (skeleton, progress)
- [ ] Wallpaper preview-to-export consistency

### Phase 10: CI/CD Pipeline
- [ ] `.github/workflows/deploy.yml` complete
- [ ] Preview deployments for PRs
- [ ] Post-deploy smoke tests against preview URL
- [ ] Rollback capability (wrangler rollback)

### Phase 11: E2E Verification
- [ ] Journey A: First-time visitor → birth → chart → wallpaper → download
- [ ] Journey B: Returning user → profile → chart → new wallpaper
- [ ] Journey C: AI generation → consent → reading → wallpaper → export
- [ ] Journey D: Invalid input → error → correct → retry → complete
- [ ] Journey E: Feedback → submit → admin dashboard
- [ ] Devices: mobile (375px), tablet (768px), desktop (1440px)

### Phase 12: Final Report
- [ ] Architecture overview
- [ ] Feature inventory
- [ ] Working/partial/broken features
- [ ] Bugs fixed, outstanding problems
- [ ] Security findings, performance observations
- [ ] Automated test results
- [ ] Production deployment status
- [ ] Git commit references
- [ ] Recommended improvements
- [ ] Evidence for each task (PASS/FAIL/BLOCKED/NOT TESTED)

---

## Definition of Done per Sprint

| Criteria | Sprint 1 | Sprint 2 | Sprint 3 | Sprint 4 |
|----------|----------|----------|----------|----------|
| TypeScript clean | ✅ | ✅ | ✅ | ✅ |
| Build passes | ✅ | ✅ | ✅ | ✅ |
| Probe/Validate pass | ✅ | ✅ | ✅ | ✅ |
| Playwright suite green | ✅ | ✅ | ✅ | ✅ |
| Deployed to production | ✅ | ✅ | ✅ | ✅ |
| All journeys verified | ❌ | ❌ | ❌ | ✅ |
| Docs updated | ✅ | ✅ | ✅ | ✅ |
| Git committed | ✅ | ✅ | ✅ | ✅ |

---

## Risk Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| TypeScript errors block deploy | High | Fix incrementally, run tsc after each file |
| DO rate limiter fails in production | Medium | Fail-open to in-memory, monitor |
| Bundle budget exceeded | Medium | Move heavy imports to lazy chunks |
| Quota exhaustion in tests | Low | Separate chartless quota bucket |
| CSP breaks MediaPipe | Low | Already fixed, monitor |
| Razorpay webhook failures | Medium | Idempotent webhook, retry logic |

---

## Success Metrics

| Metric | Target |
|--------|--------|
| TypeScript errors | 0 |
| Build time | < 5 min |
| Entry chunk (gzip) | ≤ 74 KB |
| CSS (gzip) | ≤ 15 KB |
| Playwright tests | 100% pass (excl. quota) |
| Lighthouse Performance | ≥ 90 |
| Lighthouse Accessibility | ≥ 95 |
| Lighthouse Best Practices | ≥ 90 |
| Lighthouse SEO | ≥ 90 |
| Deployment frequency | Weekly |
| Rollback time | < 2 min |