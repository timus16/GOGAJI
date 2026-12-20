# GOGAJI Privacy Assessment

**Project:** Nakshatra Canvas (GOGAJI)
**Phase:** 8 — Security and privacy audit

---

## 1. Data Collection

### What is collected

| Data | Collected | Stored | Transmitted | Purpose |
|------|-----------|--------|-------------|---------|
| Email address | Yes (sign-up/login) | Yes (hashed PBKDF2 password, email in users table) | Yes (to AI providers only if user supplies BYOK keys) | Account authentication |
| Password | Yes (at registration/login) | No (PBKDF2 hash only) | No | Authentication |
| Birth name | Yes (wallpaper generation) | Yes (in wallpapers table, chart_summary) | No (processed locally by deterministic engine) | Chart computation |
| Birth date/time/place | Yes (wallpaper generation) | Yes (in generations/wallpapers tables) | No | Chart computation |
| Client IP | Yes (hashed) | Yes (HMAC-hashed, 16-char hex) | No | Quota accounting, abuse prevention |
| Device ID | Yes (optional, client-generated) | Yes | No | Anonymous quota accounting |
| AI provider keys (BYOK) | Yes (optional, client-side) | No (never stored by GOGAJI) | Yes (sent by client directly to AI provider, not to GOGAJI servers) | AI reading/image generation |
| Payment reference IDs | Yes (Razorpay webhook) | Yes (order/payment IDs) | No (to Razorpay only) | Payment verification |
| Wallpaper image/prompt | Yes (generated) | Yes (image_data, wallpaper_prompt) | No | Wallpaper delivery |
| Share token | Yes (when user shares) | Yes (token, expiry, wallpaperId, userId) | Yes (in share URL, client-distributed) | Public sharing |
| Feedback message | Yes (optional) | Yes | No | Product improvement |
| Review (name, rating, body) | Yes (optional) | Yes | No (approved reviews displayed publicly) | Social proof |

### What is NOT collected
- No government ID, no biometric data, no health data beyond voluntary birth details.
- No full payment card numbers (handled by Razorpay).
- No tracking cookies, no analytics PII, no advertising identifiers.
- No location data beyond the user-provided birth place (used for chart coordinates).

---

## 2. Data Retention

| Data | Retention |
|------|-----------|
| Session cookie | 30 days, then expires; cleared on logout |
| Password reset token | 1 hour, single-use, deleted after reset |
| Share token | 7 days, then expired (wallpaper still accessible to owner) |
| Generations/wallpapers | Retained until account deletion; anonymous rows retained for quota window (24h) |
| Payment events | Retained indefinitely for audit/refund purposes |
| Feedback/reviews | Retained until deleted by admin or account deletion |
| IP hashes | Retained with generation rows; rolled over with the row |

No automatic deletion schedule is implemented for user wallpapers; data persists until the user
requests deletion or the account is deleted.

---

## 3. Data Sharing

### Third-party sharing
GOGAJI does not sell, rent, or share user data with third parties.

### AI providers (user-supplied keys only)
When a user opts into "Bring Your Own Key" (BYOK), their API key is sent by the client directly
to the AI provider (Google Gemini, NVIDIA). GOGAJI servers never see or store the key unless the
user also sets it as a server environment variable. The chart fact sheet (derived from birth data)
is sent to the AI provider for reading generation.

### Payment processor
Razorpay receives payment reference IDs and payment status for transaction processing. GOGAJI
does not handle card data.

---

## 4. User Rights

### Data deletion
Users may request deletion of their account and all associated data:
- Wallpapers, generations, payment events, feedback, reviews tied to the user ID.
- Email and password hash removed from the users table.
- Share tokens owned by the user are invalidated.
- Requests are processed out-of-band (contact the site operator); no self-service deletion
  endpoint exists yet (see recommendations).

### Data export
Users may request a copy of their data:
- Wallpapers (image data, prompt, chart summary, conditions, reading).
- Generations history.
- Payment history.
- Account details (email, plan, credits, created_at).
- Export provided in JSON format out-of-band.

---

## 5. Cookies

| Cookie | Purpose | HttpOnly | Secure | SameSite | Expiry |
|--------|---------|----------|--------|----------|--------|
| gogaji_session | Session authentication | Yes | Yes (HTTPS/prod) | Lax | 30 days |

- No tracking cookies. No analytics, advertising, or marketing cookies.
- No third-party cookies.
- Session cookie is set only on successful login/registration and cleared on logout.

---

## 6. BYOK Keys: Client-Side Only

- BYOK keys (Gemini, NVIDIA) entered by the user are stored in localStorage on the client
  only.
- Keys are never transmitted to GOGAJI servers.
- Keys are sent by the client directly to the AI provider's API when generating AI readings or
  images.
- Server-side keys (set as environment variables) are used only when no BYOK key is provided and
  the user is on a Premium plan.
- Keys are never logged by GOGAJI (src/lib/env.ts:9).

---

## 7. Recommendations

| # | Recommendation | Priority |
|---|----------------|----------|
| 1 | Add self-service account deletion endpoint | Medium |
| 2 | Add self-service data export endpoint | Medium |
| 3 | Implement data retention policy with scheduled cleanup of anonymous rows | Low |
| 4 | Add cookie consent banner (even though only session cookie is used) | Low |
| 5 | Document third-party subprocessors (Razorpay, AI providers) in a public privacy page | Low |
| 6 | Add Data Processing Agreement (DPA) for EU/UK users if applicable | Low |
