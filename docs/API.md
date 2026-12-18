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
`/api/interpret`, `/api/events`, `/api/auth/*`, `/api/payment/create-order`.
Endpoints that require a signed-in caller: `/api/job/:id`, `/wallpaper/:token`.

## Error formats

| Shape | Used by |
|---|---|
| `{ "error": "...", "code": "..." }` | `/api/generate`, `/api/preview`, `/api/interpret`, `/api/payment/create-order` |
| `{ "ok": false, "error": "..." }` | `/api/auth/*` |
| `{ "success": false, "error": "..." }` | `/api/payment/verify` |
| plain text body | `/api/payment/webhook` |

## Rate limits

The limiter is an in-memory map keyed by client IP, so the effective limit is **per Worker instance**.

| Scope | Limit | Window | Key | Message |
|---|---|---|---|---|
| generation | 30 requests | 10 minutes | client IP | `Too many generation requests. Please try again in a few minutes.` |
| auth | 10 requests | 15 minutes | client IP **and** hashed account identifier | `Too many attempts. Please try again in about 15 minutes.` |
| `payment:create-order` | 10 requests | 10 minutes | client IP | `Too many payment requests. Please try again later.` |
| `payment:verify` | 30 requests | 10 minutes | client IP | `Too many payment verification requests. Please try again later.` |
| `payment:webhook` | 60 requests | 1 minute | client IP | `Too many payment webhook requests. Please try again later.` |
| `wallpaper:token` | 60 requests | 1 minute | client IP | `Too many wallpaper requests. Please try again later.` |

The client IP is read from `cf-connecting-ip` first, then the first entry of `x-forwarded-for`. The auth scope is
per route (`login`, `register`, `premium`). The payment and wallpaper-token limits run before authentication or
guest-session creation, so anonymous callers are limited in the same way as signed-in callers. These payment and wallpaper-token routes
allow a missing IP, in which case that request is not counted; Cloudflare production supplies `cf-connecting-ip`.

Rate-limited endpoints answer with HTTP 429. The JSON error also carries `"code": "RATE_LIMITED"`.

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

The shared AI interpretation service. It renders a reading for one of nine scopes from computed facts only and always
answers with a usable text - when the provider fails the deterministic fact sheet is returned with
`"degraded": true`.

Six scopes (`reading`, `dasha`, `rashifal`, `sky`, `atlas`, `match`) read a natal chart. Three more (`face`, `palm`,
`prediction`) take their own scope context and compute no chart at all.

#### Request

**Content-Type:** application/json

| Field | Type | Required | Description |
|---|---|---|---|
| scope | string | Yes | One of `reading`, `dasha`, `rashifal`, `sky`, `atlas`, `match`, `face`, `palm`, `prediction` |
| birth | object | For the six chart scopes | Birth input: `date`, `time` and `place` are required; `name`, `timezone` (default `Asia/Kolkata`), `latitude` and `longitude` are optional. Optional for `face`, `palm` and `prediction` - no chart is computed for them |
| focusAreas | string[] | No | Any of `career`, `wealth`, `relationships`, `health`, `education`, `spiritual`, `protection`, `family` |
| context | object | For `face`, `palm` and `prediction` | Scope-specific facts (see below) |
| keys.gemini | string | No | BYOK Gemini key, used instead of the environment key |
| deviceId | string | No | Anonymous device identifier used for quota counting |

For the six chart scopes the `context` fields are all optional:

| Field | Type | Used by scope |
|---|---|---|
| dashaSystem | string | `dasha` - one of `vimshottari`, `sputa`, `yogini`, `kalachakra`, `char`, `ashtottari` |
| rashi | string | `rashifal` |
| month | string | `rashifal`, `sky` |
| selectedNakshatra | number | `atlas` - the nakṣatra index 1-27 |
| secondChart | object | `match` - a second birth input in the same shape as `birth` |

#### Scopes without a chart

`face`, `palm` and `prediction` interpret facts that were derived outside the chart engine - on-device image analysis
or an already computed timeline. For these three scopes `birth` is optional and no chart is computed, and the matching
context key is required: a missing or invalid one answers HTTP 400 with the code `INVALID_CONTEXT`. The six
pre-existing scopes still require `birth` and still answer HTTP 400 `INVALID_BIRTH` when it is missing.

The context for these three scopes may be sent FLAT - `context: { dominantSign, zone, traits, features }`,
`context: { handType, handTypeLabel, traits, lines, mounts }`, `context: { windows }` - or NESTED -
`context: { face: { ... } }`, `context: { palm: { ... } }`, `context: { prediction: { windows } }`. Both forms are
accepted.

`face`:

```json
{
  "scope": "face",
  "context": {
    "dominantSign": "leo",
    "zone": "Hair and head",
    "traits": ["commanding gaze", "strong upper-face presence"],
    "features": [{ "label": "Forehead height", "value": 0.33, "reading": "high and open" }]
  }
}
```

`palm`:

```json
{
  "scope": "palm",
  "context": {
    "handType": "earth",
    "handTypeLabel": "Earth hand",
    "traits": ["broad, square palm", "grounded, steady presence"],
    "lines": [{ "key": "life", "found": true, "length": 0.82, "clarity": 0.74 }],
    "mounts": [{ "key": "jupiter", "prominence": 0.61 }]
  }
}
```

`prediction`:

```json
{
  "scope": "prediction",
  "context": {
    "windows": [
      {
        "label": "Saturn Mahadasha",
        "start": "2026-01-01T00:00:00.000Z",
        "end": "2044-12-31T00:00:00.000Z",
        "headline": "Saturn in the 10th house: career, recognition and public standing",
        "focus": ["career, recognition and public standing"],
        "note": "A period that often brings Saturn energy through the 10th house; commit to steady effort."
      }
    ]
  }
}
```

Validation caps:

| Context field | Limit |
|---|---|
| `traits` (`face`, `palm`) | At most 12 entries, each at most 200 characters |
| `features` (`face`) | At most 20 entries; `label` and `reading` at most 200 characters each; `value` a finite number |
| `lines` (`palm`) | At most 8 entries; `key` at most 80 characters; `found` a boolean; `length` and `clarity` finite numbers |
| `mounts` (`palm`) | At most 12 entries; `key` at most 80 characters; `prominence` a finite number |
| `windows` (`prediction`) | At most 12 entries; `label`, `start`, `end`, `headline` and `note` at most 300 characters each; `start` and `end` must parse as dates; `focus` at most 8 strings of at most 120 characters each |

A malformed context - a wrong type, an over-long string, a value over a cap, a non-finite number or an unparsable
date - answers HTTP 400 `INVALID_CONTEXT`.

#### Response

`200` with:

```json
{ "text": "the reading, or the deterministic fallback", "degraded": false }
```

- `text` is always present.
- `degraded: true` means the AI provider was unavailable (missing key, timeout, invalid response). The text is then
  the deterministic facts - the engine fact sheet for the chart scopes, the supplied context facts for `face`, `palm`
  and `prediction` - plus a note that the AI narrative is unavailable.
- `model` is optional. It is part of the contract but is not populated by the current implementation, so the field is
  absent from the response.

#### Status codes

| Status | Body | Cause |
|---|---|---|
| 200 | `{ "text", "degraded" }` | Success, degraded or deterministic fallback |
| 400 | `{ "error": "Invalid request body", "code": "INVALID_BODY" }` | Body is not JSON or not an object |
| 400 | `{ "error": "Invalid scope", "code": "INVALID_SCOPE" }` | `scope` missing or not one of the nine scopes |
| 400 | `{ "error": "Missing required fields", "code": "INVALID_BIRTH" }` | `birth.date`, `birth.time` or `birth.place` missing - the six chart scopes always require `birth` |
| 400 | `{ "error": "Invalid focus areas", "code": "INVALID_FOCUS_AREAS" }` | `focusAreas` is not an array of known life areas |
| 400 | `{ "error": "Invalid context", "code": "INVALID_CONTEXT" }` | A `context` field has the wrong type, an unknown `dashaSystem`, or the matching context for `face`, `palm` or `prediction` is missing or malformed |
| 429 | `{ "error": "Too many generation requests. ..." }` | Rate limit exceeded |
| 429 | `{ "error": "Daily limit reached. Sign in for more wallpapers.", "code": "QUOTA_EXCEEDED" }` | Daily quota exceeded |

A successful (non-degraded) interpretation is counted against the daily quota; a degraded one is not.

#### Example

```bash
curl -X POST https://nakshatra-canvas.timus1666.workers.dev/api/interpret \
  -H "Content-Type: application/json" \
  -d '{"scope":"dasha","birth":{"name":"Asha","date":"1992-08-14","time":"05:45","place":"New Delhi"},"context":{"dashaSystem":"vimshottari"}}'
```

The same endpoint serves the chartless scopes - no `birth` is sent:

```bash
curl -X POST https://nakshatra-canvas.timus1666.workers.dev/api/interpret \
  -H "Content-Type: application/json" \
  -d '{"scope":"face","context":{"dominantSign":"leo","zone":"Hair and head","traits":["commanding gaze"],"features":[{"label":"Forehead height","value":0.33,"reading":"high and open"}]}}'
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

Prices are server-authoritative in `src/server/price-table.server.ts`; the client never supplies an amount.

| SKU | Server amount | Display price |
|---|---:|---:|
| `standard` | 9900 paise | Rs 99 |
| `yantra` | 19900 paise | Rs 199 |

### POST /api/payment/create-order

**Request:**

```json
{
  "wallpaperData": {
    "chartSummary": "chart summary text",
    "conditions": "conditions text",
    "reading": "reading text",
    "wallpaperPrompt": "required, non-empty",
    "image": { "dataUrl": "data:image/png;...", "mime": "image/png", "width": 832, "height": 1216 },
    "presetId": "temple-gold",
    "focusAreas": ["career"]
  },
  "sku": "standard",
  "deviceId": "..."
}
```

| Field | Type | Required | Limit / accepted values |
|---|---|---|---|
| `wallpaperData.wallpaperPrompt` | string | Yes | Non-empty; at most 2000 characters |
| `wallpaperData.chartSummary` | string | No | At most 2000 characters; omitted becomes an empty string |
| `wallpaperData.conditions` | string | No | At most 4000 characters; omitted becomes an empty string |
| `wallpaperData.reading` | string | No | At most 8000 characters; omitted becomes an empty string |
| `wallpaperData.image.dataUrl` | string | No | At most 1,500,000 characters; must begin with `data:<mime>;` |
| `wallpaperData.image.mime` | string | No | `image/png`, `image/jpeg`, `image/webp` or `image/svg+xml` |
| `wallpaperData.image.width` | number | No | Finite number range 64-8000 |
| `wallpaperData.image.height` | number | No | Finite number range 64-8000 |
| `wallpaperData.presetId` | string | No | At most 40 characters |
| `wallpaperData.focusAreas` | string[] | No | At most 8 entries, each at most 40 characters; one string of at most 40 characters is also accepted and becomes a one-entry array |
| `sku` | string | No | `standard` or `yantra`; read first from the top level, then the legacy `wallpaperData.sku`; an unknown value becomes `standard` |
| `deviceId` | string | No | At most 128 characters |

The complete request body is capped at **1,600,000 bytes**. A declared or actual body over the cap answers HTTP 413 with `PAYLOAD_TOO_LARGE`. The rate and body checks run before a guest identity is created.

A caller with no session receives a local guest account and a signed HttpOnly `gogaji_session` cookie. The wallpaper row is written as `pending_payment`, not `paid`; the order response carries the token but does not unlock the wallpaper.

**Response:** `200` with:

```json
{
  "order_id": "order_...",
  "orderId": "order_...",
  "amount": 9900,
  "currency": "INR",
  "keyId": "rzp_live_...",
  "wallpaperToken": "...",
  "sku": "standard",
  "price": "Rs 99"
}
```

`order_id` and `orderId` carry the same Razorpay order id.

| Status | Body | Notes |
|---|---|---|
| 200 | The order response above | A pending wallpaper and a Razorpay order were created; an anonymous caller also receives `Set-Cookie` |
| 400 | `{ "error": "Invalid wallpaper data", "code": "INVALID_WALLPAPER_DATA" }` | Malformed JSON or a field outside the documented limits |
| 400 | `{ "error": "Invalid payment amount", "code": "INVALID_PAYMENT_AMOUNT" }` | The server price table returned an invalid amount |
| 401 | `{ "error": "Session is invalid or has expired", "code": "INVALID_SESSION" }` | The request carried an invalid session token |
| 401 | `{ "error": "Could not start a purchase session", "code": "PURCHASE_SESSION_FAILED" }` | The guest account or guest session could not be created |
| 413 | `{ "error": "Request body is too large", "code": "PAYLOAD_TOO_LARGE" }` | The body exceeds 1,600,000 bytes |
| 429 | `{ "error": "Too many payment requests. Please try again later.", "code": "RATE_LIMITED" }` | 10 requests per 10 minutes per client IP |
| 500 | `{ "error": "Could not prepare the purchase", "code": "PURCHASE_PREPARATION_FAILED" }` | The wallpaper row could not be stored; no order is created |
| 500 | `{ "error": "Failed to create payment order", "code": "PAYMENT_ORDER_FAILED" }` | The provider call failed |
| 503 | `{ "error": "Payment service not configured", "code": "PAYMENT_NOT_CONFIGURED" }` | `RAZORPAY_KEY_ID` or `RAZORPAY_KEY_SECRET` is unavailable |

### POST /api/payment/verify

**Request:** `{ "razorpay_order_id": "...", "razorpay_payment_id": "...", "razorpay_signature": "...", "wallpaperToken": "..." }`

The route verifies the HMAC-SHA-256 signature over `razorpay_order_id|razorpay_payment_id` with a constant-time comparison, fetches both records from Razorpay, and checks:

- the order is `paid` and the payment is `authorized` or `captured`;
- the order and payment amounts and currencies equal the server price for the order's SKU;
- the payment belongs to the supplied order and the order note carries the supplied wallpaper token;
- the signed-in session - including the guest session issued at order creation - owns the order; and
- settlement updates only the owner's `pending_payment` row.

| Status | Body | Notes |
|---|---|---|
| 200 | `{ "success": true, "wallpaperUrl": "/wallpaper/<token>", "sku": "standard", "price": "Rs 99" }` | The wallpaper is settled to `paid` and the session cookie is renewed |
| 400 | `{ "success": false, "error": "Missing required payment verification fields" }` | A field is missing |
| 400 | `{ "success": false, "error": "Invalid payment signature" }` | The signature does not match |
| 400 | `{ "success": false, "error": "Payment not completed" }` | The order or payment is not in a paid state |
| 400 | `{ "success": false, "error": "Payment amount mismatch" }` | The amount or currency differs from the server price |
| 400 | `{ "success": false, "error": "Payment does not match the order" }` | The payment belongs to another order |
| 400 | `{ "success": false, "error": "Payment does not match this purchase" }` | The order note does not carry this wallpaper token |
| 400 | `{ "success": false, "error": "Sign in to complete this purchase" }` | No valid session cookie |
| 400 | `{ "success": false, "error": "Payment does not belong to this account" }` | The order owner is another account |
| 400 | `{ "success": false, "error": "Payment does not match this account" }` | No pending purchase for this wallet |
| 429 | `{ "success": false, "error": "Too many payment verification requests. Please try again later.", "code": "RATE_LIMITED" }` | 30 requests per 10 minutes per client IP |
| 500 | `{ "success": false, "error": "Payment verification failed" }` | The settlement failed |
| 502 | `{ "success": false, "error": "Payment verification unavailable" }` | The provider could not be reached |
| 503 | `{ "success": false, "error": "Payment verification unavailable" }` | Razorpay is not configured |

### POST /api/payment/webhook

The Razorpay webhook. It fails closed when neither a dedicated webhook secret nor the key secret is configured.

| Status | Body | Notes |
|---|---|---|
| 200 | `OK` | The event was processed, ignored or was a duplicate |
| 400 | `Invalid signature` | The `x-razorpay-signature` header does not match the raw body |
| 400 | `Invalid payload` | The body is not a parseable event |
| 429 | `{ "error": "Too many payment webhook requests. Please try again later.", "code": "RATE_LIMITED" }` | 60 requests per minute per client IP |
| 500 | `Internal Server Error` | The settlement failed |
| 503 | `Payment webhook unavailable` | No webhook secret is configured |

The secret is `RAZORPAY_WEBHOOK_SECRET`, falling back to `RAZORPAY_KEY_SECRET`. A `payment.captured` event is settled only when its status is `captured` and its amount and currency match the server price for its SKU. Crediting is idempotent: the provider reference is inserted into a `payment_events` table with a UNIQUE constraint, so a repeated event is recorded as a duplicate and never credits twice.

### GET /wallpaper/:token

Returns one purchased wallpaper. The token alone is not enough: the caller must have the owner session, and the row must have status `paid`. The route is limited to 60 requests per minute per client IP.

A successful response includes `sku` and also sends the same SKU in the `X-Gogaji-Sku` header.

| Status | Body | Cause |
|---|---|---|
| 200 | `{ "id", "wallpaperPrompt", "image", "presetId", "focusAreas", "chartSummary", "conditions", "reading", "createdAt", "sku" }` | Found, owned and paid; `X-Gogaji-Sku` is `standard` or `yantra` |
| 400 | `{ "error": "Missing wallpaper token" }` | Empty token |
| 401 | `{ "error": "Authentication required" }` | No signed-in session |
| 403 | `{ "error": "Wallpaper not purchased" }` | The row is still `pending_payment` |
| 404 | `{ "error": "Wallpaper not found" }` | Unknown token, or a token owned by another account |
| 429 | `{ "error": "Too many wallpaper requests. Please try again later.", "code": "RATE_LIMITED" }` | 60 requests per minute per client IP |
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