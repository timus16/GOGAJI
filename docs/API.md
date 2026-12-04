# API Documentation

Every endpoint below is implemented in `src/routes/api/` and is reachable on the deployed Worker.

## Base URL

- Development: http://localhost:3000
- Production: https://nakshatra-canvas.timus1666.workers.dev

There is no `/api/health` endpoint; the liveness check is a plain `GET /` on the static site.

## Authentication

The session is an HttpOnly, SameSite=Lax cookie named `gogaji_session`. The raw token is **never** returned in
a response body - it travels only in the `Set-Cookie` header. Signed-in identity is used for the daily quota, for
the Premium BYOK gate, for reading a purchased wallpaper and for reading a job.

Endpoints that accept an anonymous caller: `/api/generate`, `/api/preview`, `/api/preview/lightweight`,
`/api/interpret`, `/api/events`, `/api/auth/*`.
Endpoints that require a signed-in caller: `/api/job/:id`, `/wallpaper/:token`.

## Error formats

| Shape | Used by |
|---|---|
| `{ "error": "...", "code": "..." }` | `/api/generate`, `/api/preview`, `/api/interpret` |
| `{ "ok": false, "error": "..." }` | `/api/auth/*` |
| `{ "success": false, "error": "..." }` | `/api/payment/verify` |
| plain text body | `/api/payment/webhook` |

## Rate limits

The limiter is an in-memory map keyed by client IP, so the effective limit is **per Worker instance**.

| Scope | Limit | Window | Key | Message |
|---|---|---|---|---|
| generation | 30 requests | 10 minutes | client IP | `Too many generation requests. Please try again in a few minutes.` |
| auth | 10 requests | 15 minutes | client IP **and** hashed account identifier | `Too many attempts. Please try again in about 15 minutes.` |

The client IP is read from `cf-connecting-ip` first, then the first entry of `x-forwarded-for`. The auth scope is
per route (`login`, `register`, `premium`).

Rate-limited endpoints answer with HTTP 429.

## Daily quota

| Tier | Default | Env override | Counted against |
|---|---|---|---|
| Anonymous | 5 / day | `FREE_ANON_LIMIT` | the client device id and/or the hashed client IP |
| Signed in | 25 / day | `AUTH_DAILY_LIMIT` | the signed-in account |

Both are daily allowances counted since UTC midnight and both are read from the environment on every call.
The quota is **enforced** on `POST /api/generate` and `POST /api/interpret`; a request over the limit is refused
before any provider call with HTTP 429 and the body
`{ "error": "Daily limit reached. Sign in for more wallpapers." }` (`/api/interpret` adds
`"code": "QUOTA_EXCEEDED"`). `POST /api/preview` and `POST /api/preview/lightweight` are **not** quota-gated.

On a database error the quota fails safe: `authRequired` becomes true and the request is refused rather than
allowed.

## Endpoints

### POST /api/generate

Generates the chart summary, the deterministic condition assessment, the optional Gemini reading and the optional
NVIDIA artwork. A downed provider never fails the request - the deterministic SVG wallpaper is returned instead.

#### Request

**Content-Type:** application/json

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| name | string | Yes | - | Person's name |
| date | string | Yes | - | Birth date `YYYY-MM-DD` (`birthDate` is also accepted) |
| time | string | Yes | - | Birth time `HH:MM` (`birthTime` is also accepted) |
| place | string | Yes | - | Birth place (`birthPlace` is also accepted) |
| latitude | number | No | - | Latitude; must be supplied together with longitude |
| longitude | number | No | - | Longitude; must be supplied together with latitude |
| timezone | string | No | `Asia/Kolkata` | IANA timezone identifier |
| presetId | string | No | `temple-gold` | Wallpaper style preset |
| focusAreas | string[] | No | `["all"]` | Life areas to focus on |
| regionalSystem | string | No | `vedic` | Regional calendar system |
| subject | string | No | `child` | `self` or `child` |
| keys.gemini | string | No | - | BYOK Gemini key (Premium accounts only) |
| keys.nvidia | string | No | - | BYOK NVIDIA key (Premium accounts only) |
| deviceId | string | No | - | Anonymous device identifier used for quota counting |

Presets: `temple-gold`, `indigo-midnight`, `minimal-line`, `dense-mandala`.
Regional systems: `vedic`, `tamil`, `bengali`, `malayalam`, `north-indian`, `south-indian`.

#### Response

`200` with:

```json
{
  "chartSummary": {
    "facts": {
      "nakshatra": "Śatabhiṣā",
      "nakshatraDevanagari": "शतभिषा",
      "pada": "3",
      "deity": "Varuṇa",
      "deityRoman": "Varuna",
      "symbol": "Empty circle",
      "gana": "Manushya",
      "syllableRoman": "Sha",
      "syllableDevanagari": "शा",
      "lagna": "Siṃha",
      "lagnaEnglish": "Leo",
      "lagnaLord": "Sūrya",
      "rulingPlanet": "Sūrya",
      "rulingPlanetEnglish": "Sun",
      "rulingColour": "#e0a23c #3a2010 #ffd9a0",
      "rulingMantraDevanagari": "ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः",
      "rulingMantraRoman": "Oṃ hrāṃ hrīṃ hrauṃ saḥ sūryāya namaḥ",
      "moonRashi": "Kumbha",
      "sunRashi": "Siṃha",
      "houses": "1(lagna):- 2(dhana):...",
      "planets": "Sūrya Siṃha H10; Candra Kumbha H8",
      "conditions": "the detected conditions, as labels",
      "positives": "the detected strengths, as labels"
    },
    "text": "the flat fact sheet that is given to the model"
  },
  "conditions": {
    "conditions": [
      { "key": "mangal-dosha", "label": "...", "description": "...", "indicators": ["..."] }
    ],
    "positives": [
      { "key": "strong-lagna-lord", "label": "...", "description": "...", "indicators": ["..."] }
    ]
  },
  "reading": {
    "condition": "...",
    "primary": ["career"],
    "reading": "...",
    "remedies": [
      { "title": "", "detail": "", "mantraDevanagari": "", "mantraRoman": "", "deity": "", "day": "" }
    ],
    "affirmation": "...",
    "wallpaperBrief": { "mood": "", "palette": "", "motifs": "", "inscription": "" }
  },
  "image": { "dataUrl": "data:image/...", "mime": "image/png", "width": 832, "height": 1216 },
  "wallpaperPrompt": "...",
  "provider": "gemini"
}
```

Every value in `facts` is a string. `provider` is a sibling of `reading`, not a field inside it.

- `reading` is `null` when the Gemini call failed; `error` then explains why.
- `image` is the NVIDIA PNG when the image provider answered, otherwise the deterministic SVG fallback with
  `"mime": "image/svg+xml"`. Both are 832 x 1216.
- `provider` is `"gemini"` - Gemini is the only reading provider.
- `approximateLocation: true` and `approximateLocationPlace` are added when no coordinates were supplied; the
  chart is then computed for the fallback location and the response says so.

#### Status codes

| Status | Body | Cause |
|---|---|---|
| 200 | wallpaper response | Success (possibly degraded) |
| 400 | `{ "error": "Missing required fields" }` | `name`, `date`, `time` or `place` missing |
| 400 | `{ "error": "...", "code": "INVALID_COORDINATES", "field": "latitude" \| "longitude" }` | Invalid or half-supplied coordinates |
| 429 | `{ "error": "Too many generation requests. ..." }` | Rate limit exceeded |
| 429 | `{ "error": "Daily limit reached. Sign in for more wallpapers." }` | Daily quota exceeded |
| 500 | `{ "error": "Generation failed: ..." }` | Unhandled server error |

#### Example

```bash
curl -X POST https://nakshatra-canvas.timus1666.workers.dev/api/generate \
  -H "Content-Type: application/json" \
  -d '{"name":"Asha","date":"1992-08-14","time":"05:45","place":"New Delhi","latitude":28.6139,"longitude":77.2090,"timezone":"Asia/Kolkata","presetId":"temple-gold","focusAreas":["career","wealth"]}'
```

### POST /api/preview

Same request and response shape as `/api/generate`, without the quota gate. It is rate limited (30 requests per
10 minutes) and answers HTTP 400 / 429 / 500 the same way.

### POST /api/preview/lightweight

Chart computation plus a deterministic SVG only - no AI call, no rate limit, no quota.

#### Request

`name`, `birthDate`, `birthTime` and `birthPlace` are required - anything else answers HTTP 400. `latitude`,
`longitude`, `timezone`, `presetId`, `focusAreas`, `regionalSystem` and `subject` are accepted but not validated, so a
request without coordinates is computed for the New Delhi fallback location.

#### Response

```json
{
  "svg": "<svg ...>",
  "chartFacts": {
    "nakshatra": "Śatabhiṣā",
    "nakshatraDevanagari": "शतभिषा",
    "rulingPlanet": "sun",
    "namingSyllable": "Sha",
    "namingSyllableDevanagari": "शा"
  },
  "chart": { "lagna": 0, "moonSign": 10, "sunSign": 4, "moonNakshatra": 16, "moonPada": 3, "rulingPlanet": "sun" }
}
```

The `svg` is a 480 x 640 preview render, not the 832 x 1216 wallpaper size. `rulingPlanet` is a planet key
(`sun`, `moon`, ...), not a display name.

Status codes: 400 `{ "error": "Missing required fields" }`, 500 `{ "error": "Preview generation failed: ..." }`.

### POST /api/interpret

The shared AI interpretation service. It renders a reading for one of six scopes from engine facts only and always
answers with a usable text - when the provider fails the deterministic fact sheet is returned with
`"degraded": true`.

#### Request

**Content-Type:** application/json

| Field | Type | Required | Description |
|---|---|---|---|
| scope | string | Yes | One of `reading`, `dasha`, `rashifal`, `sky`, `atlas`, `match` |
| birth | object | Yes | Birth input: `date`, `time` and `place` are required; `name`, `timezone` (default `Asia/Kolkata`), `latitude` and `longitude` are optional |
| focusAreas | string[] | No | Any of `career`, `wealth`, `relationships`, `health`, `education`, `spiritual`, `protection`, `family` |
| context | object | No | Scope-specific facts (see below) |
| keys.gemini | string | No | BYOK Gemini key, used instead of the environment key |
| deviceId | string | No | Anonymous device identifier used for quota counting |

`context` fields, all optional:

| Field | Type | Used by scope |
|---|---|---|
| dashaSystem | string | `dasha` - one of `vimshottari`, `sputa`, `yogini`, `kalachakra`, `char`, `ashtottari` |
| rashi | string | `rashifal` |
| month | string | `rashifal`, `sky` |
| selectedNakshatra | number | `atlas` - the nakṣatra index 1-27 |
| secondChart | object | `match` - a second birth input in the same shape as `birth` |

#### Response

`200` with:

```json
{ "text": "the reading, or the deterministic fallback", "degraded": false }
```

- `text` is always present.
- `degraded: true` means the Gemini call or the fact assembly failed (missing key, timeout, invalid response). The
  text is then the deterministic engine fact sheet plus a note that the AI narrative is unavailable.
- `model` is part of the contract but is not populated by the current implementation, so the field is absent from
  the response.

#### Status codes

| Status | Body | Cause |
|---|---|---|
| 200 | `{ "text", "degraded" }` | Success, degraded or deterministic fallback |
| 400 | `{ "error": "Invalid request body", "code": "INVALID_BODY" }` | Body is not JSON or not an object |
| 400 | `{ "error": "Invalid scope", "code": "INVALID_SCOPE" }` | `scope` missing or not one of the six scopes |
| 400 | `{ "error": "Missing required fields", "code": "INVALID_BIRTH" }` | `birth.date`, `birth.time` or `birth.place` missing |
| 400 | `{ "error": "Invalid focus areas", "code": "INVALID_FOCUS_AREAS" }` | `focusAreas` is not an array of known life areas |
| 400 | `{ "error": "Invalid context", "code": "INVALID_CONTEXT" }` | A `context` field has the wrong type or an unknown `dashaSystem` |
| 429 | `{ "error": "Too many generation requests. ..." }` | Rate limit exceeded |
| 429 | `{ "error": "Daily limit reached. Sign in for more wallpapers.", "code": "QUOTA_EXCEEDED" }` | Daily quota exceeded |

A successful (non-degraded) interpretation is counted against the daily quota; a degraded one is not.

#### Example

```bash
curl -X POST https://nakshatra-canvas.timus1666.workers.dev/api/interpret \
  -H "Content-Type: application/json" \
  -d '{"scope":"dasha","birth":{"name":"Asha","date":"1992-08-14","time":"05:45","place":"New Delhi"},"context":{"dashaSystem":"vimshottari"}}'
```

### POST /api/events

A Server-Sent Events stream of the live sky for the supplied chart: transits, the current daśā, the pañchāṅga and
the kāla timings.

#### Request

The birth input is the JSON **body**. `?interval=<ms>` is optional (minimum 1000, default 30000).

#### Response

`200` with `Content-Type: text/event-stream`. Each message is `data: {json}\n\n`:

```json
{
  "timestamp": "2026-12-04T00:00:00.000Z",
  "transits": [{ "planet": "sun", "longitude": 252.1, "signIndex": 8, "degreeInSign": 12.1, "nakshatraIndex": 20, "pada": 3, "retrograde": false }],
  "dasha": { "currentMahadasha": {}, "currentAntardasha": {}, "balance": {} },
  "panchang": {},
  "kaalTimings": [{ "name": "Rahu Kaal", "start": "", "end": "", "weekday": 5 }]
}
```

`kaalTimings` holds the three windows the route computes - Rahu Kaal, Yamaganda and Gulika Kaal. The stream also
sends `Cache-Control: no-cache` and `X-Accel-Buffering: no`.

Status codes: 400 `{ "error": "Invalid or missing chart parameter" }`.

### GET /api/job/:id

Reads the state of an asynchronous wallpaper job from the Jobs Durable Object.

| Status | Body | Cause |
|---|---|---|
| 200 | `{ "jobId", "status", "result", "error", "createdAt", "updatedAt" }` | Found |
| 400 | `{ "error": "Missing job ID" }` | Empty `:id` |
| 401 | `{ "error": "Authentication required" }` | No signed-in session |
| 404 | `{ "error": "Job not found" }` | Unknown job, or a job owned by another user |
| 500 | `{ "error": "Status check failed" }` | Durable Object error |

## Authentication endpoints

### POST /api/auth/login

**Request:** `{ "email": "a@b.com", "password": "..." }`

| Status | Body | Notes |
|---|---|---|
| 200 | `{ "ok": true }` | The session token is returned only in the `Set-Cookie` header |
| 400 | `{ "ok": false, "error": "Invalid email or password" }` | The same message for an unknown email and a wrong password |
| 400 | `{ "ok": false, "error": "Too many attempts. Please try again in about 15 minutes." }` | Auth rate limit exceeded |
| 500 | `{ "ok": false, "error": "Login failed" }` | Unexpected failure |

### POST /api/auth/register

**Request:** `{ "email": "a@b.com", "password": "..." }`

| Status | Body | Notes |
|---|---|---|
| 200 | `{ "ok": true }` | Session token only in `Set-Cookie`; 5 credits are granted |
| 400 | `{ "ok": false, "error": "Invalid email or password" }` | Generic error, including for an email that is already registered - the account is never confirmed to exist |
| 400 | `{ "ok": false, "error": "Password must be between 8 and 200 characters" }` | Length validation |
| 400 | `{ "ok": false, "error": "Too many attempts. Please try again in about 15 minutes." }` | Auth rate limit exceeded |
| 500 | `{ "ok": false, "error": "Registration failed" }` | Unexpected failure |

Login and register run a dummy key derivation when the account is unknown, so the response time does not reveal
whether an email is registered.

### POST /api/auth/logout

**Request:** no body. **Response:** `200 { "ok": true }` with a `Set-Cookie` that clears the session
(`HttpOnly`, `SameSite=Lax`, `Max-Age=0`, `Secure` when the request is HTTPS or the deployment is production).

### POST /api/auth/session

**Request:** `{ "token": "..." }` (optional - the cookie is used when absent).

**Response:** `200`

```json
{
  "ok": true,
  "loggedIn": true,
  "email": "a@b.com",
  "isPremium": false,
  "plan": "free",
  "user": { "id": "...", "email": "a@b.com", "plan": "free", "credits": 5, "created_at": "..." },
  "quota": { "used": 0, "limit": 5, "remaining": 5, "authRequired": false }
}
```

Not signed in: `200 { "ok": false, "loggedIn": false, "isPremium": false, "plan": "free", "error": "Not authenticated" }`.
A failure returns HTTP 500 with the same shape plus `"error": "Session check failed"`.

### POST /api/auth/quota

**Request:** `{ "userId": "..." }` (optional).

**Response:** `200 { "used": 0, "limit": 5, "remaining": 5, "authRequired": false }`. A failure returns HTTP 500 with
`{ "used": 0, "limit": 0, "remaining": 0, "authRequired": true, "error": "Quota check failed" }`.

### POST /api/auth/premium

**Request:** `{ "code": "..." }`

| Status | Body | Notes |
|---|---|---|
| 200 | `{ "ok": true }` | The plan is set to `premium` in the database |
| 400 | `{ "ok": false, "error": "Invalid premium code" }` | The code is compared in constant time; the comparison result is never leaked by timing |
| 400 | `{ "ok": false, "error": "Not authenticated" }` | No signed-in session |
| 400 | `{ "ok": false, "error": "Too many attempts. Please try again in about 15 minutes." }` | Auth rate limit exceeded |
| 500 | `{ "ok": false, "error": "Premium activation failed" }` | Unexpected failure |

## Payment endpoints

The price is never taken from the client: `src/server/price-table.server.ts` holds the single server-side price
(9900 paise = INR 99) and both the order creation and the verification read it.

### POST /api/payment/create-order

**Request:**

```json
{
  "wallpaperData": {
    "chartSummary": {},
    "conditions": {},
    "reading": {},
    "wallpaperPrompt": "required, non-empty",
    "image": { "dataUrl": "...", "mime": "image/png", "width": 832, "height": 1216 },
    "presetId": "temple-gold",
    "focusAreas": ["career"]
  },
  "deviceId": "..."
}
```

| Status | Body | Notes |
|---|---|---|
| 200 | `{ "orderId", "amount", "currency", "keyId", "wallpaperToken" }` | The wallpaper row is written as `pending_payment` **before** the order is created; a guest session is issued through `Set-Cookie` when the caller is anonymous |
| 400 | `{ "error": "Invalid wallpaper data" }` | Body is not JSON, or `wallpaperPrompt` is missing |
| 500 | `{ "error": "Could not prepare the purchase" }` | The wallpaper row could not be stored - the order is aborted |
| 500 | `{ "error": "Could not create user session" }` | No account could be attached to the order |
| 500 | `{ "error": "Failed to create payment order" }` | The provider call failed |
| 503 | `{ "error": "Payment service not configured" }` | `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are not set |

### POST /api/payment/verify

**Request:** `{ "razorpay_order_id", "razorpay_payment_id", "razorpay_signature", "wallpaperToken" }`

The signature is verified with HMAC-SHA-256 and a constant-time comparison, the order and the payment are fetched
from the provider, and the amount and currency are checked against the server-side price. The order's
`wallpaper_token` note must match `wallpaperToken`, and the order's `user_id` note must match the signed-in
session - a payment cannot be claimed by another account.

| Status | Body | Notes |
|---|---|---|
| 200 | `{ "success": true, "wallpaperUrl": "/wallpaper/<token>" }` | The wallpaper is settled to `paid` and the session cookie is renewed |
| 400 | `{ "success": false, "error": "Missing required payment verification fields" }` | A field is missing |
| 400 | `{ "success": false, "error": "Invalid payment signature" }` | The signature does not match |
| 400 | `{ "success": false, "error": "Payment not completed" }` | The order or the payment is not paid / captured |
| 400 | `{ "success": false, "error": "Payment amount mismatch" }` | The amount or currency differs from the price table |
| 400 | `{ "success": false, "error": "Payment does not match the order" }` | The payment belongs to another order |
| 400 | `{ "success": false, "error": "Payment does not match this purchase" }` | The order note does not carry this wallpaper token |
| 400 | `{ "success": false, "error": "Sign in to complete this purchase" }` | No signed-in session |
| 400 | `{ "success": false, "error": "Payment does not belong to this account" }` | The order owner is another account |
| 400 | `{ "success": false, "error": "Payment does not match this account" }` | No pending purchase for this wallet |
| 500 | `{ "success": false, "error": "Payment verification failed" }` | The settlement failed |
| 502 | `{ "success": false, "error": "Payment verification unavailable" }` | The provider could not be reached |
| 503 | `{ "success": false, "error": "Payment verification unavailable" }` | Razorpay is not configured |

### POST /api/payment/webhook

The Razorpay webhook. It **fails closed**: without a configured secret it answers HTTP 503 and settles nothing.

| Status | Body | Notes |
|---|---|---|
| 200 | `OK` | The event was processed, ignored or was a duplicate |
| 400 | `Invalid signature` | The `x-razorpay-signature` header does not match the raw body |
| 400 | `Invalid payload` | The body is not a parseable event |
| 500 | `Internal Server Error` | The settlement failed |
| 503 | `Payment webhook unavailable` | No webhook secret is configured |

The secret is `RAZORPAY_WEBHOOK_SECRET`, falling back to `RAZORPAY_KEY_SECRET`. A `payment.captured` event is
settled only when its status is `captured` and its amount and currency match the price table. Crediting is
idempotent: the provider reference is inserted into a `payment_events` table with a UNIQUE constraint, so a
repeated event is recorded as a duplicate and never credits twice.

### GET /wallpaper/:token

Returns one purchased wallpaper. The token alone is not enough - the caller must be signed in as the owner.

| Status | Body | Cause |
|---|---|---|
| 200 | `{ "id", "wallpaperPrompt", "image", "presetId", "focusAreas", "chartSummary", "conditions", "reading", "createdAt" }` | Found and paid |
| 400 | `{ "error": "Missing wallpaper token" }` | Empty token |
| 401 | `{ "error": "Authentication required" }` | No signed-in session |
| 403 | `{ "error": "Wallpaper not purchased" }` | The row is still `pending_payment` |
| 404 | `{ "error": "Wallpaper not found" }` | Unknown token, or a token owned by another account |
| 500 | `{ "error": "Failed to retrieve wallpaper" }` | Database error |

## BYOK (Bring Your Own Keys)

A caller may pass its own provider keys per request:

```json
{ "keys": { "gemini": "your-gemini-api-key", "nvidia": "your-nvidia-api-key" } }
```

- `POST /api/generate` honours BYOK for **Premium accounts only**. For any other account the supplied keys are
  dropped, the platform keys are used, and the response carries a Premium-feature error. The account plan is read
  from the database on every request.
- `POST /api/interpret` accepts `keys.gemini` and uses it in preference to the environment key. This route does not
  apply the Premium check.
- The key resolution order is per-request override -> Workers binding -> `process.env` (`src/lib/env.ts`).
- A key value is never written to a log, an error message or a response body, and it is never persisted.

## CORS

`OPTIONS` requests answer HTTP 204. CORS headers are added to every `/api/*` route and to any response whose
origin contains `nakshatra-canvas`:

- `Access-Control-Allow-Origin: <request origin>`
- `Access-Control-Allow-Methods: GET, POST, OPTIONS`
- `Access-Control-Allow-Headers: Content-Type, Authorization`
- `Access-Control-Allow-Credentials: true`
- `Access-Control-Max-Age: 86400`

## Security headers

Every response from the Worker carries:

- `Content-Security-Policy` - a restrictive policy that allows the app's own assets, data URIs, Google Fonts and
  the provider and geocoding origins.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`

HTML responses additionally carry `Cache-Control: no-cache, no-store, must-revalidate`, `Pragma: no-cache` and
`Expires: 0`.

## Verification

```bash
# Chart + wallpaper smoke test
bun run scripts/probe.ts

# Engine + magic-square validator
bun run scripts/validate-chart.ts

# End-to-end browser tests against the deployed Worker
bunx playwright test
```

`playwright.config.ts` points `baseURL` at https://nakshatra-canvas.timus1666.workers.dev, so the E2E suite never
depends on a local server.