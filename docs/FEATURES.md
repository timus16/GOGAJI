# Features

What the shipped product does today, page by page. The vocabulary is the same as `docs/PHASES.md`:
**DONE**, **PARTIAL**, **TODO**.

Production: https://nakshatra-canvas.timus1666.workers.dev

## The pages

| Route | Page | What it does | Status |
|---|---|---|---|
| `/` | Home / Generator | Landing page with the birth-input form, the wallpaper preview and the optional AI step | DONE |
| `/chart` | Create Your Chart | The same generator on its own route, used as the entry point from every "Create Chart" link | DONE |
| `/canvas` | Chart and Wheel | Rāśi chart, zodiac wheel, house and planet detail, PNG export | DONE (see *Still in progress*) |
| `/child-wallpaper` | Child Wallpaper | A child-specific kundli studio with deterministic SVG, focus-area motifs and PNG/SVG downloads | DONE |
| `/dasha` | Daśā | Six daśā systems, current periods, upcoming transitions, AI reading | DONE |
| `/rashifal` | Rashifal | Month navigation, pañchāṅga, transits per rāśi, sign detail, AI reading | DONE |
| `/sky` | Sky | Date scrubber, live transit map, retrograde markers, transit detail, AI reading | DONE |
| `/atlas` | Nakshatra Atlas | All 27 nakṣatras, planet counts, detail panel, AI reading | DONE |
| `/match` | Match | Two natal charts, eight koṭas, total score and band, AI reading | DONE |
| `/face-reading` | Face Reading | On-device face morphysm studio - MediaPipe landmarks, a deterministic sign and feature reading, optional AI narrative | DONE (verified end to end in production) |
| `/palm-reading` | Palm Reading | On-device samudrika studio - hand type, the four palm lines, the mounts, optional AI narrative | DONE (verified end to end in production) |
| `/predictions` | Predictions Timeline | Vimśottarī predictions timeline from the engine, with themes, guidance and an optional AI narrative | DONE (verified end to end in production) |
| `/profiles` | Profiles | Saved profiles, summaries, deep links, JSON export and import | DONE |
| `/account` | Account | Sign in, sign up, quota, Premium activation | DONE |
| `/wallpaper/:token` | Purchased wallpaper | The stored wallpaper for its owner, after payment | DONE |

## Home / Generator (`/`, `/chart`)

- The birth form takes name, date, time and place (with a place lookup and timezone).
- The chart is computed **in the browser** by the deterministic engine (`src/lib/astro.ts`) and the chart-accurate
  SVG wallpaper is drawn immediately - no network call, no AI, no waiting.
- The computed chart is published to the chart context (`src/lib/chart-store.ts`, key `gogaji.activeChart.v1`), so
  every other page reads the same chart without re-entering the birth data.
- A deterministic internal astrology report is produced for the selected focus areas and the selected regional
  system.
- Style presets: `temple-gold`, `indigo-midnight`, `minimal-line`, `dense-mandala`.
- Focus areas (multi-select): career, wealth, relationships, health, education, spiritual, protection, family.
  The selection reaches both the reading prompt and the art mood, so each area produces a visually distinct poster.
- Regional systems: `vedic`, `tamil`, `bengali`, `malayalam`, `north-indian`, `south-indian`.
- The optional AI step adds the Gemini reading and the NVIDIA artwork. It is strictly additive: if the provider
  fails, the deterministic wallpaper stays on screen and the reason is shown in a calm amber banner.
- BYOK keys can be entered in the form. They are stored in the browser only and are sent with the request.

## Child Wallpaper studio (`/child-wallpaper`)

- A browser-only studio for a child's own kundli wallpaper. It computes the chart with the deterministic engine and
  draws the `temple-gold` SVG immediately; it does not require an account or an AI provider.
- The form accepts the child's name, birth date, time, place and optional coordinates, and shows lagna, Moon
  nakshatra and pada, Sun rāśi and every planetary placement.
- Formats are Phone, Android, Desktop and Square. The page exports PNG, SVG and a phone lock-screen PNG with the
  fonts embedded.
- The optional focus areas are education, health, family, spiritual and protection. Each selected area adds its
  mantra and focus motif. A local Play / Pause motion control is included.

## Premium wallpaper tiers

- **Standard - Rs 99.** The chart-accurate deterministic wallpaper with the selected preset and focus areas.
- **Premium Yantra - Rs 199.** The selected focus area selects a yantra from the content tables. The Moon nakshatra's
  lord is located in that yantra and its cell is highlighted; a deterministic deity medallion is drawn as iconography
  only, with the associated mantra in Devanagari and Roman script.
- Both prices come from `src/server/price-table.server.ts` and are authoritative on the server. The browser cannot
  choose or change the amount.
- The product is described as a **symbolic diagram, no reading or remedy claims**. It does not turn the yantra into a
  prediction or prescribe a remedy.

Guest checkout is supported: an anonymous purchase request receives a signed guest session, while the wallpaper stays
`pending_payment` until Razorpay verification settles it to `paid`.

## Motion and accessibility

- The root app provides one motion preference. When no saved choice exists, `prefers-reduced-motion: reduce` defaults
  to paused; a footer Play / Pause control stores the manual choice in `localStorage` and updates the document's motion
  state.
- Reduced-motion CSS and the paused state disable decorative loops, pulses, drifts and reveal transitions. Static PNG
  exports are always rendered without motion.

## Chart and Wheel (`/canvas`)

- Two views: the zodiac wheel and the north / south rāśi chart.
- Every house is clickable and shows its sign, its lord and its occupants.
- Every planet opens a detail panel that includes its current mahādaśā, its nakṣatra and its pada, and the Lord's
  bija mantra.
- The wheel draws the drishti (aspect) lines from a table that currently lives inside the wheel component.
- In the north / south charts the house and planet glyphs are keyboard reachable (`role="button"`, `tabIndex`,
  an `aria-label` and a key handler).
- **PNG export**: the chart is rasterised to a 2400 x 2400 PNG in the browser, with the Devanagari and display
  fonts embedded as data URIs, so the exported file never shows tofu glyphs.
- Cross-links to the Nakshatra Atlas and the Match page. The planet panel's "Open in Nakshatra Atlas" link carries
  a `?nak=` parameter, and the atlas reads it to preselect the nakṣatra.

## Daśā (`/dasha`)

- Six systems, all computed by `calculateDasha` in the engine: Vimśottarī, Sputa, Yoginī, Kālacakra, Chara and
  Aṣṭottarī.
- The page shows the current mahādaśā, the current antardaśā and the upcoming transitions.
- An AI reading for the current periods, served by `POST /api/interpret` with the `dasha` scope.

## Rashifal (`/rashifal`)

- Month navigation over the year.
- The pañchāṅga and the transits are computed by the engine for the selected month.
- Twelve sign cards, each with the natal and transit placements for that rāśi, and a sign detail panel.
- An AI reading for the month and for the selected rāśi, served by `POST /api/interpret` with the `rashifal` scope.

## Sky (`/sky`)

- A date scrubber over the timeline.
- A transit map with retrograde markers.
- A detail panel for the selected planet: longitude, sign, degree, nakṣatra, pada and retrograde state.
- An AI reading for the current transits, served by `POST /api/interpret` with the `sky` scope.

## Nakshatra Atlas (`/atlas`)

- All 27 nakṣatras, derived in code from `src/content/vedic-mapping.ts` with the pada lords computed from the
  planet order - no hand-typed table to drift.
- Each tile shows how many of the chart's planets fall in that nakṣatra.
- A detail panel per nakṣatra: deity, symbol, ruling planet, gaṇa, naming syllables and the four padas.
- An AI reading for the selected nakṣatra, served by `POST /api/interpret` with the `atlas` scope.

## Match (`/match`)

- A natal summary for each side (lagna, Sun, Moon rāśi, Moon nakṣatra, current mahādaśā).
- The eight koṭas: Varṇa, Vāṣya, Tāra, Yoni, Graha Maitrī, Gaṇa, Bhakūṭa and Nāḍī, each with its score and the
  reason behind it.
- A total score out of 36 and a band: Excellent (28-36), Good (21-27), Average (18-20), Challenging (below 18).
- An AI reading for the pair, served by `POST /api/interpret` with the `match` scope.

## Face reading studio (`/face-reading`)

- The photo is analysed in the browser with MediaPipe (`@mediapipe/tasks-vision`, loaded as a lazy chunk). The image
  is never uploaded, never stored and never sent to the servers.
- An 18+ confirmation is required before the camera or the analyser can be used.
- The deterministic reading comes from `src/lib/face-analysis.ts` and `src/content/face-morphysm.ts`: fifteen measured
  features, the closest-matching sign with its zone and traits, and the runner-up sign.
- The optional AI narrative (`POST /api/interpret` with the `face` scope) receives only the derived numbers and the
  trait text - never the photo and never the landmarks.
- Face morphysm is a traditional, interpretive system for reflection and entertainment - not science, diagnosis or
  prediction. The page carries that disclaimer and a caveat about lighting, camera angle and expression.
- **Verified end to end in production** (2026-12-15, Worker `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb`): the MediaPipe
  wasm (14,754,812 bytes) and the face landmarker model (3,758,596 bytes) load from the CDN, the deterministic reading
  renders and the AI narrative returns a non-degraded text. Covered by `tests/production-face-palm-e2e.spec.ts` and
  `tests/production-ai-features.spec.ts`.

## Palm reading studio (`/palm-reading`)

- The same privacy model as the face studio: the palm photo is analysed on the device, never uploaded, never stored.
- MediaPipe hand landmarks plus a deterministic line detector give the hand type, the four palm lines (life, head,
  heart, fate) and the mounts, from `src/lib/palm-analysis.ts` and `src/content/palmistry.ts`.
- The optional AI narrative (`POST /api/interpret` with the `palm` scope) receives only the derived numbers and the
  trait text.
- Samudrika is a traditional, interpretive system - not science, diagnosis or prediction - and the page carries that
  disclaimer and a caveat about camera angle, hand position, lighting and contrast.
- **Verified end to end in production** (2026-12-15, Worker `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb`): the hand
  landmarker model loads, the palm lines and the mounts are detected, and a "Fire hand" reading renders from the USDA
  public-domain fixture. Covered by `tests/production-face-palm-e2e.spec.ts` and `tests/production-ai-features.spec.ts`.

## Predictions timeline (`/predictions`)

- The timeline is computed by `src/lib/predictions.ts` from `src/lib/astro.ts` (`calculateDasha`, Vimśottarī). It
  shows the running period plus the next four mahādaśā periods.
- Every window carries its dates, a headline theme, the focus areas it touches and a practical guidance note.
- The deterministic timeline never depends on the AI. The optional narrative (`POST /api/interpret` with the
  `prediction` scope) is a reflective layer over the same windows.
- Without a chart the page shows an empty state and links to `/chart`.
- The timeline is an indicative reading - not certainty and not a promise of events - and the disclaimer is shown above
  the windows.
- **Verified end to end in production** (2026-12-15, Worker `d3d38519-3c8a-423f-8cf3-af77bd0bbdcb`): the page renders
  the timeline, or the chart-empty state, with no console, page or network errors. Covered by
  `tests/production-ai-features.spec.ts`.

## Profiles (`/profiles`)

- Profiles are saved in the browser and each one carries an engine-computed summary (lagna, Moon and nakṣatra,
  Sun).
- Opening a profile publishes it to the chart context and then navigates to the feature, so no chart JSON is put
  in the URL.
- Export writes a JSON file; import validates every row, skips duplicates and invalid entries, never overwrites an
  existing profile and reports what was imported.

## Account (`/account`)

- Sign in and sign up with an email and a password. The session is an HttpOnly cookie; the token is never in a
  response body.
- The quota is shown for the current day: how many generations are used out of the allowance.
- Premium can be activated with the activation code. Premium unlocks BYOK.
- Sign in, sign up and Premium activation report their result through the toast API. `ToastContainer` is mounted
  in the root route, so that feedback reaches the screen.

## AI interpretation scopes

`POST /api/interpret` serves nine scopes. Every scope reasons only from the facts the deterministic engine or the
on-device analysis produced.

| Scope | Page | What the reading covers |
|---|---|---|
| `reading` | Generator | The whole chart and the querent in general |
| `dasha` | `/dasha` | The current mahādaśā, the antardaśā and the upcoming transitions |
| `rashifal` | `/rashifal` | The selected rāśi and the selected month |
| `sky` | `/sky` | The current transits |
| `atlas` | `/atlas` | The selected nakṣatra, its lord, deity and gaṇa |
| `match` | `/match` | The relationship between the two charts and their Moon signs |
| `face` | `/face-reading` | The derived face-morphysm facts - dominant sign, zone, traits and measured features |
| `palm` | `/palm-reading` | The derived samudrika facts - hand type, the four palm lines and the mounts |
| `prediction` | `/predictions` | The deterministic Vimśottarī windows, their themes and guidance |

The six chart scopes still require `birth` and compute a chart. `face`, `palm` and `prediction` take their own scope
context instead and compute no chart - `birth` is optional for them and the matching context is required.

Gemini is the only reading provider. When the provider fails, the response is marked `degraded: true` and the
deterministic fact sheet is returned instead, so the page always renders something.

## Privacy and safety

- The camera stream and the chosen photo stay on the device. The image is analysed in the browser and is never
  uploaded and never persisted.
- The AI layer only ever receives derived features - measured numbers and trait text - never an image and never the
  raw landmarks.
- The face, palm and predictions readings are interpretive, not scientific. Each page carries a disclaimer, and the
  predictions timeline states that its windows are indicative rather than certain.
- **Verified in production** (2026-12-15): the only outbound requests from the face and palm flows are the app
  assets, the MediaPipe wasm / loader / models and a text-only `/api/interpret` call. No image data is ever sent -
  there is no `data:image` body and no `/api/generate` call. Asserted by `tests/production-face-palm-e2e.spec.ts`.

## Production verification

The Playwright suite runs against https://nakshatra-canvas.timus1666.workers.dev. The 2026-12-15 run against Worker
`d3d38519-3c8a-423f-8cf3-af77bd0bbdcb` is 41/43 - the only 2 failures are HTTP 429 RATE-LIMITED responses from the
daily anonymous quota during repeated test runs, not defects.

| Spec | Covers |
|---|---|
| `tests/production-face-palm-e2e.spec.ts` | The face and palm flows end to end: the MediaPipe wasm and the landmarker models load, the deterministic reading renders, the AI narrative returns, and no image is uploaded |
| `tests/production-ai-features.spec.ts` | The face 18+ gate and the on-device privacy copy, the palm capture controls, the predictions timeline and the readings-group links |

## Still in progress

| Item | State | What it needs |
|---|---|---|
| Divisional charts (D1 / D9 / D10 / D12) | TODO | New varga maths in `src/lib/astro.ts`, the single source of truth. The rāśi chart is what ships today. |
| Short share tokens | TODO | The chart still travels through the legacy `?chart=` parameter. A short, PII-free, signed token would replace the raw chart JSON in the URL. |
| Per-profile gallery and history | TODO | There is no wallpaper list per profile. A purchased wallpaper is reachable only through its own token at `/wallpaper/:token`. |
| Server-side PNG sizes | TODO | The only PNG export is the 2400 x 2400 client-side export from `/canvas`. |
| Shared shell states | PARTIAL | Each route renders its own loading, error and degraded state. There is no shared `<EmptyState>` / `<LoadingState>` / `<ErrorState>` set yet. |
| Mobile navigation | PARTIAL | Small viewports hide the desktop nav instead of getting a dedicated one. |
| Toast notifications | PARTIAL | `src/components/ui/Toast.tsx` defines `ToastContainer`, but it is never mounted, so the account page's toast messages are queued and never displayed. |