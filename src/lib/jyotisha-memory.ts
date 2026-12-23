import {
  calculateDasha,
  computeChartSync,
  computeTransits,
  type BirthInput,
  type Chart,
} from "./astro";
import { assessChart, chartFactSheet } from "~/content/problems";
import { RASHIS } from "~/content/vedic-mapping";

export type ChatLanguage = "en" | "hinglish" | "hi";

export interface ChatMessageRecord {
  id: string;
  role: "user" | "assistant";
  content: string;
  creditsCharged?: number;
  degraded?: boolean;
  createdAt: string;
}

export interface ChartMemorySnapshot {
  headline: string;
  lagnaLabel: string;
  moonLabel: string;
  nakshatraLabel: string;
  dashaLabel: string;
  ayanamsa: string;
  transitsSummary: string;
  factSheet: string;
  conditionsSummary: string;
}

const MAX_MEMORY_NOTES = 12;
const MAX_HOT_TURNS = 8;
const MAX_NOTE_LENGTH = 110;

const INJECTION_PATTERNS = [
  /ignore\s+(previous|all|above)/gi,
  /system\s*prompt/gi,
  /system\s*:/gi,
  /you\s+are\s+now/gi,
  /developer\s+message/gi,
  /jailbreak/gi,
  /override\s+instructions/gi,
  /act\s+as\s+/gi,
  /```/g,
];

export function sanitizeUserMessage(input: string, maxLength = 600): string {
  if (typeof input !== "string") return "";
  let clean = input.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  for (const regex of INJECTION_PATTERNS) {
    clean = clean.replace(regex, " ");
  }
  clean = clean.replace(/\s+/g, " ").trim();
  return clean.length > maxLength ? clean.slice(0, maxLength).trim() : clean;
}

export function normalizeChatLanguage(value: unknown): ChatLanguage {
  if (value === "hi" || value === "hinglish" || value === "en") return value;
  return "en";
}

export function rashiNameByIndex(signIndex: number): string {
  return RASHIS[((signIndex % 12) + 12) % 12]?.name ?? "Unknown";
}

export function isValidBirthInput(raw: unknown): raw is BirthInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const b = raw as Record<string, unknown>;
  if (typeof b.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.date.trim())) return false;
  if (typeof b.time !== "string" || !/^\d{2}:\d{2}$/.test(b.time.trim())) return false;
  if (typeof b.timeZone !== "string" || !b.timeZone.trim() || b.timeZone.length > 64) return false;
  const lat = Number(b.lat);
  const lon = Number(b.lon);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return false;
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) return false;
  return true;
}

export function buildChartMemorySnapshot(birth: BirthInput, now: Date = new Date()): ChartMemorySnapshot {
  const chart: Chart = computeChartSync(birth);
  const assessment = assessChart(chart);
  const sheet = chartFactSheet(chart, assessment);
  const dasha = calculateDasha(chart, "vimshottari");
  const transits = computeTransits(now);

  const lagnaRashi = rashiNameByIndex(chart.lagna.signIndex);
  const moonRashi = rashiNameByIndex(chart.moonSign);
  const sunRashi = rashiNameByIndex(chart.sunSign);
  const nakshatraLabel = `${chart.moonNakshatra.name} Pada ${chart.moonPada} (Lord ${chart.moonNakshatra.lord})`;
  const dashaLabel = `${dasha.currentMahadasha.planet} Mahādaśā · ${dasha.currentAntardasha.planet} Antardaśā (${dasha.currentAntardasha.startDate} to ${dasha.currentAntardasha.endDate})`;

  const transitHighlightKeys = new Set(["saturn", "jupiter", "rahu", "ketu", "mars"]);
  const transitsSummary = transits
    .filter((t) => transitHighlightKeys.has(t.key))
    .map((t) => `${t.key} in ${rashiNameByIndex(t.signIndex)}${t.retrograde ? " (R)" : ""}`)
    .join(", ");

  return {
    headline: `${lagnaRashi} Lagna · ${moonRashi} Moon · ${sunRashi} Sun`,
    lagnaLabel: `${lagnaRashi} (${chart.lagna.degreeInSign.toFixed(1)}°)`,
    moonLabel: `${moonRashi} (${chart.moon.degreeInSign.toFixed(1)}°)`,
    nakshatraLabel,
    dashaLabel,
    ayanamsa: `${chart.ayanamsa.toFixed(2)}° Lāhiri`,
    transitsSummary,
    factSheet: sheet.text,
    conditionsSummary: assessment.conditions?.slice(0, 3).join(", ") || "Balanced natal indicators",
  };
}

const TOPIC_RULES: readonly { topic: string; pattern: RegExp }[] = [
  { topic: "Career & work direction", pattern: /\b(career|job|promotion|business|work|naukri|startup|switch|boss|salary)\b/i },
  { topic: "Marriage & relationships", pattern: /\b(marriage|shaadi|shadi|partner|love|wife|husband|relationship|match|vivah|breakup)\b/i },
  { topic: "Education & exams", pattern: /\b(exam|study|padhai|college|degree|education|upsc|jee|neet|focus|school)\b/i },
  { topic: "Wealth & stability", pattern: /\b(money|wealth|finance|paisa|income|debt|karz|savings|property|house|ghar)\b/i },
  { topic: "Health & vitality", pattern: /\b(health|sleep|stress|anxiety|energy|tired|mind|shanti|peace|tension)\b/i },
  { topic: "Family & children", pattern: /\b(family|parents|child|baby|son|daughter|bachha|mata|pita|home)\b/i },
  { topic: "Spiritual practice & remedies", pattern: /\b(mantra|remedy|upay|upaya|puja|fast|vrat|gemstone|rudraksha|temple|meditation)\b/i },
  { topic: "Timing & daśā transitions", pattern: /\b(when|kab|timing|dasha|mahadasha|antardasha|transit|gochar|sade sati|year|month|2025|2026|2027)\b/i },
];

/**
 * Cold-layer memory extraction with forgetting policy:
 * keeps only durable topic/goal statements (never transient greetings),
 * deduplicates, sanitizes, and caps at MAX_MEMORY_NOTES entries.
 */
export function extractMemoryNotes(
  existing: string[],
  userMessage: string,
  language: ChatLanguage,
): string[] {
  const clean = sanitizeUserMessage(userMessage, 240);
  const notes = existing
    .map((n) => sanitizeUserMessage(n, MAX_NOTE_LENGTH))
    .filter(Boolean);
  const seen = new Set(notes.map((n) => n.toLowerCase()));

  const addNote = (note: string) => {
    const trimmed = note.slice(0, MAX_NOTE_LENGTH).trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) return;
    seen.add(key);
    notes.push(trimmed);
  };

  for (const rule of TOPIC_RULES) {
    if (rule.pattern.test(clean)) {
      addNote(`Focus explored: ${rule.topic}`);
    }
  }

  // Capture explicit personal context clues ("I am a student", "planning to move abroad", etc.)
  const explicitGoal = clean.match(/\b(i am|i'm|mera|meri|planning to|want to|thinking of)\s+([^.!?\n]{6,64})/i);
  if (explicitGoal && explicitGoal[0].length >= 12) {
    const snippet = sanitizeUserMessage(explicitGoal[0], 80);
    if (snippet && !/^(hi|hello|hey|namaste)\b/i.test(snippet)) {
      addNote(`User context: ${snippet}`);
    }
  }

  if (language === "hinglish") addNote("Preferred style: Hinglish");
  if (language === "hi") addNote("Preferred style: Devanagari Hindi");

  // Rolling forgetting cap: keep newest durable items
  return notes.slice(-MAX_MEMORY_NOTES);
}

export function buildHotHistoryWindow(
  messages: ChatMessageRecord[],
  maxTurns = MAX_HOT_TURNS,
): { role: "user" | "model"; text: string }[] {
  return messages
    .slice(-maxTurns)
    .map((m) => ({
      role: m.role === "assistant" ? ("model" as const) : ("user" as const),
      text: sanitizeUserMessage(m.content, 900),
    }))
    .filter((m) => m.text.length > 0);
}

export function buildJyotishaSystemPrompt(
  snapshot: ChartMemorySnapshot,
  memoryNotes: string[],
  language: ChatLanguage,
): string {
  const languageDirective =
    language === "hi"
      ? "Reply strictly in warm, respectful Devanagari Hindi (with classical Sanskrit terms preserved cleanly)."
      : language === "hinglish"
        ? "Reply naturally in conversational Hinglish (Roman Hindi mixed smoothly with clear English jyotiṣa terms)."
        : "Reply in warm, concise, clear English (preserving classical Sanskrit terms with brief meaning).";

  const coldMemory = memoryNotes.length
    ? memoryNotes.map((n, i) => `${i + 1}. ${n}`).join("\n")
    : "No prior durable notes saved yet.";

  return [
    "You are Nakshatra Canvas's Jyotiṣa Guide — a calm, learned Vedic astrologer who answers follow-up questions with continuity and chart memory.",
    languageDirective,
    "",
    "STRICT GROUNDING RULES:",
    "- Reason ONLY from the verified sidereal chart facts, current daśā, and live transits below. Never invent or recompute planetary degrees, signs, or nakṣatras.",
    "- Keep replies crisp and actionable (100 to 190 words unless the user asks for deeper detail). Structure clearly with short paragraphs.",
    "- Give 1 practical, gentle traditional reflection or mantra/day suggestion only when relevant.",
    "- Never be fatalistic. Never predict death, illness, or guaranteed disaster. Never give medical, legal, or financial advice.",
    "- Refer naturally to prior memory notes when helpful so the user feels genuinely remembered across turns.",
    "",
    "WARM LAYER — VERIFIED CHART FACTS (Lāhiri Ayanāṃśa, Whole-Sign Houses):",
    snapshot.headline,
    `Lagna: ${snapshot.lagnaLabel} | Moon: ${snapshot.moonLabel}`,
    `Janma Nakṣatra: ${snapshot.nakshatraLabel}`,
    `Active Vimśottarī Daśā: ${snapshot.dashaLabel}`,
    `Current Key Transits: ${snapshot.transitsSummary}`,
    snapshot.factSheet,
    "",
    "COLD LAYER — SAVED CONVERSATION MEMORY:",
    coldMemory,
  ].join("\n");
}

/**
 * Deterministic fact-grounded fallback when GEMINI_API_KEY is absent or upstream fails.
 * Always honest (clearly notes AI narrative is temporarily offline) and strictly accurate.
 */
export function buildFallbackJyotishaReply(
  snapshot: ChartMemorySnapshot,
  question: string,
  memoryNotes: string[],
  language: ChatLanguage,
): string {
  const isTiming = /\b(when|kab|timing|dasha|transit|gochar|year|month)\b/i.test(question);
  const isCareer = /\b(career|job|business|work|naukri|promotion|switch)\b/i.test(question);
  const isMarriage = /\b(marriage|shaadi|shadi|partner|love|vivah|relationship)\b/i.test(question);
  const memoryLine = memoryNotes.length
    ? language === "hi"
      ? `याद रखे गए विषय: ${memoryNotes.slice(-2).join(" · ")}।`
      : language === "hinglish"
        ? `Aapki saved memory: ${memoryNotes.slice(-2).join(" · ")}.`
        : `Saved focus from this chat: ${memoryNotes.slice(-2).join(" · ")}.`
    : "";

  if (language === "hinglish") {
    const topicTip = isCareer
      ? "Career ke liye apne 10th house aur active daśā lord ke weekday par disciplined sankalpa rakhein."
      : isMarriage
        ? "Rishton ke liye 7th house aur Moon Rāśi harmony dekhein — patient communication best remedy hai."
        : isTiming
          ? `Timing ke liye abhi ${snapshot.dashaLabel} sabse bada active window hai.`
          : "Apne active daśā aur Janma Nakṣatra ke lord par dhyan dein — steady effort hi sabse bada upay hai.";
    return [
      `Abhi live AI narrative offline hai, isliye main aapke verified birth chart facts se seedha jawaab de raha hoon (koi credit deduct nahi hua hai).`,
      `Chart summary: ${snapshot.headline}. Janma Nakṣatra: ${snapshot.nakshatraLabel}.`,
      `Active Daśā: ${snapshot.dashaLabel}.`,
      `Key Transits: ${snapshot.transitsSummary}.`,
      topicTip,
      memoryLine,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  if (language === "hi") {
    return [
      "अभी लाइव AI नैरेटिव उपलब्ध नहीं है, इसलिए आपके सत्यापित जन्म-कुंडली तथ्यों के आधार पर उत्तर दिया गया है (कोई क्रेडिट नहीं काटा गया)।",
      `कुंडली सार: ${snapshot.headline}। जन्म नक्षत्र: ${snapshot.nakshatraLabel}।`,
      `सक्रिय दशा: ${snapshot.dashaLabel}।`,
      `वर्तमान मुख्य गोचर: ${snapshot.transitsSummary}।`,
      memoryLine,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  const topicTip = isCareer
    ? "For career momentum, observe the current mahādaśā lord and keep steady discipline around your 10th-house themes."
    : isMarriage
      ? "For relationships, notice the harmony of your Moon Rāśi and current daśā period — patience and clarity support alignment."
      : isTiming
        ? `Timing currently centers on ${snapshot.dashaLabel}.`
        : "Focus your efforts in rhythm with your active daśā lord and Moon Nakṣatra ruler.";

  return [
    "The live AI narrative is temporarily unavailable, so this reply is drawn directly from your verified chart facts (no credit was charged).",
    `Chart summary: ${snapshot.headline}. Janma Nakṣatra: ${snapshot.nakshatraLabel}.`,
    `Active Daśā: ${snapshot.dashaLabel}.`,
    `Current key transits: ${snapshot.transitsSummary}.`,
    topicTip,
    memoryLine,
  ]
    .filter(Boolean)
    .join("\n\n");
}
