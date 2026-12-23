---
name: jyotisha-chat
description: Progressive 3-layer chart memory, deterministic astrology grounding, and credit-guarded consultation rules for Nakshatra Canvas AI Jyotiṣa Chat.
---

# Jyotiṣa Chat Consultation Skill

## Standing Ground Rules
1. **Deterministic facts only:** Planetary longitudes, signs, nakṣatras, padas, houses, Vimśottarī daśā, and live transits come exclusively from `src/lib/astro.ts` and `src/content/problems.ts`. Never compute or correct astronomical values inside prompts or LLM outputs.
2. **Non-fatalistic devotional guidance:** Never predict death, severe illness, divorce certainty, or disaster. Never give medical, legal, or financial advice.
3. **3-layer memory architecture:**
   - **Hot layer:** Bounded window of the last 8 conversation turns.
   - **Warm layer:** Verified birth chart fact sheet + current Mahādaśā/Antardaśā + current sidereal transits.
   - **Cold layer:** Deduplicated, user-clearable durable notes (maximum 12 items: stated life focus, language preference, key chart topics explored). Apply forgetting rules to exclude transient greetings and strip prompt-injection patterns.
4. **Spend & refund guardrail:** Charge exactly 1 wallet credit per successful AI response. Never charge credits when the upstream model is unavailable or returns a deterministic fallback (`degraded: true`).
5. **Language support:** Reply naturally in English (`en`), conversational Hinglish (`hinglish`), or Devanagari Hindi (`hi`) matching the user's selected language.
