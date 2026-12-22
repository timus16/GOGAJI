# GOGAJI � User Journeys (Phase 11 E2E Verification)

This document describes every end-to-end user journey covered by the Phase 11
test suites under `tests/e2e/journeys/`, plus expected outcomes, edge cases,
and accessibility considerations.

## Test suites

| File | Journey |
|------|---------|
| `complete-wallpaper.spec.ts` | Full wallpaper generation + download |
| `share-token.spec.ts` | Share token creation + public access + expiry |
| `gallery.spec.ts` | Profile wallpaper gallery + share |
| `auth-flow.spec.ts` | Sign up / session / sign out / sign in |
| `payment.spec.ts` | Razorpay order + webhook + paid status + download |
| `feedback.spec.ts` | Anonymous + signed-in feedback, reviews, SSE stream |
| `studios.spec.ts` | Face reading, palm reading, model-failure degradation |
| `regional-lang.spec.ts` | Regional system selection + native names |

Run all journeys: `bun run test:e2e:all`
Verify with dev server: `bun run scripts/e2e-verify.ts`

---

## 1. Complete wallpaper journey

**Steps**
1. Navigate to `/` (home).
2. Wait for the Generator to hydrate (`#full-name`).
3. Fill birth details: full name, birth month/day/year, time (hour, minute, AM/PM).
4. Optionally select a regional calculation system and focus areas.
5. Submit the form ("Create my wallpaper").
6. Verify the chart-accurate SVG wallpaper renders (`svg[viewBox="0 0 1170 2532"]`).
7. Verify chart data displays (Moon nakshatra, Lagna, Ruling planet, etc.).
8. Download phone PNG; assert a `.png` download fires.
9. Download desktop PNG; assert a `.png` download fires.

**Expected outcomes**
- SVG wallpaper and chart summary (nakshatra, pada, lagna, ruling planet, ayana?sa) render client-side from `src/lib/astro.ts`.
- Both PNG downloads complete with a `.png` suggested filename.

**Edge cases**
- Invalid date (Feb 30, year < 1900 or > current) ? inline date error, submit blocked.
- Empty name ? "Please add a name" error.
- AI step unavailable (no keys) ? chart wallpaper still renders; graceful degradation.

**Accessibility**
- Form inputs have associated labels (`htmlFor`/`aria-label`).
- AM/PM toggle is a `role="group"` with button inputs.
- Focus-area checkboxes are labelled; "All-in-one" toggle controls all.
- Downloads are button-activated (keyboard operable).

---

## 2. Share token journey

**Steps**
1. Sign in (email/password).
2. Generate a wallpaper (client-side chart).
3. Create a paid wallpaper record via `/api/payment/create-order` + simulate `payment.captured` webhook.
4. Create a share token via `POST /api/share/create` (authenticated).
5. Open the share URL (`/s/:token`) in a fresh, unauthenticated browser context.
6. Assert the shared payload contains no PII (no email/password).
7. Assert the `share_tokens` row expires roughly 7 days after creation.

**Expected outcomes**
- Share creation returns `ok: true`, `token`, and `url` starting with `/s/`.
- Public share URL returns `200` with wallpaper data (image, chart summary, focus areas).
- Public payload excludes the owner's email and password.
- `expires_at` � now + 7 days.

**Edge cases**
- Share creation without auth ? `401`.
- Share of a non-paid wallpaper ? `403` (`NOT_PAID`).
- Unknown/expired token ? `404`.
- Share token creation requires the wallpaper to be owned by the signed-in user and paid.

**Accessibility**
- Share flow is button-activated; share URL is presented in a read-only input with a copy button.
- "Expires in 7 days. No personal info is exposed in the shared link." is disclosed on the wallpaper page.

---

## 3. Profile wallpaper gallery journey

**Steps**
1. Sign in.
2. Open `/gallery`; verify empty state ("No wallpapers yet").
3. Generate and pay for wallpapers.
4. Re-open `/gallery`; verify wallpapers appear with prompt and "Purchased" status.
5. Share from gallery (click "Share"); assert a `/s/` share URL input appears.
6. Delete � not supported in this release (no delete action).

**Expected outcomes**
- Empty gallery renders the EmptyState component.
- Paid wallpapers appear with status badge "Purchased".
- Sharing creates a public token and reveals the share URL input.

**Edge cases**
- Unauthenticated access to `/gallery` ? `401`.
- Gallery shows only the signed-in user's wallpapers.
- Delete action does not exist (journey step marked N/A).

**Accessibility**
- Gallery is a link/button-navigable page; share buttons are keyboard operable.
- Status badges convey meaning via color + text.

---

## 4. Auth flow journey

**Steps**
1. Navigate to `/account`.
2. Sign up (email, password, confirm password).
3. Verify "Signed in as" + email and server session (`/api/auth/session` ? loggedIn).
4. Sign out; verify sign-in form returns.
5. Sign in again; verify session restored.

**Expected outcomes**
- Registration creates an account and establishes a session cookie.
- Session endpoint reflects `loggedIn: true`.
- Sign out clears the session; sign-in form reappears.
- Re-sign-in restores the session.

**Edge cases**
- Weak password (< 8 chars) ? rejected client-side ("Password must be at least 8 characters").
- Password mismatch / invalid email ? inline errors.
- Already-registered email ? registration conflict (generic message, no enumeration).

**Not implemented in this release**
- Forgot password, force password reset, and update password have no UI or API surface. These journeys degrade gracefully (no broken links); document as out-of-scope.

**Accessibility**
- Inputs labelled; password field has `minLength` and strength meter.
- Submit buttons disabled while loading.

---

## 5. Payment journey

**Steps**
1. Sign in and generate a wallpaper (client-side chart).
2. Create a Razorpay order via `POST /api/payment/create-order` (wallpaper record created with `pending_payment`).
3. Simulate a Razorpay `payment.captured` webhook with a valid HMAC signature.
4. Verify the webhook settles the wallpaper to `paid`.
5. Verify the paid wallpaper is retrievable (`GET /wallpaper/:token` ? `200` with image data).

**Expected outcomes**
- `create-order` returns `orderId`, `amount`, `currency`, `keyId`, `wallpaperToken`.
- Valid webhook signature transitions wallpaper status to `paid`.
- Paid wallpaper image is accessible via the token route (auth required).

**Edge cases**
- Razorpay not configured ? `503` (`PAYMENT_NOT_CONFIGURED`).
- Invalid webhook signature ? `400`.
- Webhook for a non-pending/unknown wallpaper ? no state change (`not_found`).
- Duplicate webhook events are idempotent (`duplicate`).

**Accessibility**
- Razorpay checkout is launched in a modal; the unlock button shows loading states ("Creating order�"/"Verifying�").

---

## 6. Feedback and reviews journey

**Steps**
1. Navigate to `/feedback`.
2. Submit feedback anonymously (type, subject, message, rating).
3. Sign in; submit feedback while signed in.
4. Submit a review via `POST /api/reviews/submit` (signed in).
5. View public reviews via `GET /api/reviews/list`.
6. Open the SSE stream `GET /api/feedback/stream`; assert a real-time event (`hello`).

**Expected outcomes**
- Anonymous and signed-in feedback submissions return `200`/`ok`.
- Review submission (signed in) returns `200`/`ok`.
- Public reviews list returns the submitted review.
- SSE stream emits `data: { type: "hello" }` (and heartbeats).

**Edge cases**
- Missing type/subject/message/rating ? `400` with a clear error.
- Review rating must be an integer 1�5.
- Review submission requires sign in (`401` otherwise).
- SSE stream degrades if the broker is unavailable (heartbeat only).

**Accessibility**
- Feedback form fields labelled; rating is a `role="radiogroup"` with radio buttons.
- Toasts use `role="alert"` with polite/assertive `aria-live`.

---

## 7. Studios (face / palm reading) journey

**Steps**
1. Navigate to `/face-reading` and `/palm-reading`.
2. Clear the adult gate (face reading: `#face-adult` checkbox).
3. Upload a photo (fixtures `face-e2e.jpg` / `palm-e2e.jpg`).
4. Wait for deterministic analysis (dominant sign/zone/traits or hand type/lines/mounts).
5. Click "Write my reading" to fetch a narrative from `/api/interpret`.
6. Confirm the studio degrades gracefully when the MediaPipe model cannot load (offline banner).

**Expected outcomes**
- Studio mounts and presents camera/upload controls.
- A successful upload yields a deterministic reading panel.
- "Write my reading" produces a narrative (or a graceful error if `/api/interpret` is down).
- When the MediaPipe CDN is unreachable, an "Offline mode" banner shows and the rest of the page works.

**Edge cases**
- Camera permission denied / no camera ? "upload a photo instead" guidance.
- No face/palm detected ? specific error, no crash.
- Model load failure ? offline mode, deterministic readings still available.
- Error boundary wraps each studio; a model failure surfaces the fallback UI, not an uncaught crash.

**Accessibility**
- Upload controls are labelled file inputs; camera buttons reflect disabled state when inappropriate.
- Reading panels use `aria-live="polite"` regions.

---

## 8. Regional + language journey

**Steps**
1. Navigate to `/` and open the regional calculation system select.
2. Confirm the default is `vedic` ("Lahiri ayana?sa").
3. Select `tamil` ? "Tamil reckoning" description; `bengali` ? "Bengali reckoning".
4. Generate a wallpaper with a non-default regional system (e.g. `south-indian`).
5. Verify the SVG renders and chart data / native names (Devanagari script) display.

**Expected outcomes**
- Regional system selection updates the description text without regenerating.
- Generating with a non-default system produces a valid chart-accurate SVG.
- Native names/script (e.g. Devanagari) appear in chart data.

**Edge cases**
- Regional new-year rules that are not computed are disclosed (`notComputed` notes).
- North Indian / South Indian variants note that KP cusp houses / Sputa dasa are not computed.

**Accessibility**
- Regional select is labelled (`aria-label="Regional calculation system"`).
- Regional descriptions are announced as live text near the select.

---

## Notes

- The deterministic chart engine (`src/lib/astro.ts`) is the only source of planetary maths; no journey computes positions, ayanamsa, nakshatra, pada, houses, or retrogression outside it.
- The AI layer degrades gracefully: a missing provider key or downed provider never fails the page; the deterministic SVG path always works.
- Share token creation and `getShareToken` were added to `src/server/db.ts` (they were imported by the share routes but undefined) so the share and gallery journeys can be verified end-to-end.
- Forgot password / force reset / update password are not implemented in this release and are documented as out-of-scope edge cases rather than failing tests.
