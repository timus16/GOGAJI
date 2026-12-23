import { calculateDasha, type Chart } from "~/lib/astro";
import { assessChart, type LifeArea } from "~/content/problems";
import { GRAHAS, NAKSHATRAS, RASHIS, type PlanetKey } from "~/content/vedic-mapping";

export type DeityId =
  | "varuna"
  | "surya"
  | "chandra"
  | "mangala"
  | "budha"
  | "guru"
  | "shukra"
  | "shani"
  | "rahu"
  | "ketu"
  | "mahamrityunjaya"
  | "vishnu";

export type ProblemIntent = LifeArea | "peace" | "obstacles" | "sade_sati";

export interface DeityPalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  haloCore: string;
  haloOuter: string;
  waterOrBase: string;
  accent: string;
  gem: string;
  plaqueBg: string;
  goldLight: string;
  goldMid: string;
  goldDark: string;
}

export interface DeityProfile {
  id: DeityId;
  planet: PlanetKey;
  titleEn: string;
  titleDevanagari: string;
  mantraLabelDevanagari: string;
  mantraDevanagari: string;
  mantraRoman: string;
  vahana: string;
  emblem:
    | "conch"
    | "sunwheel"
    | "crescent"
    | "gada"
    | "lotus_ganesha"
    | "trident"
    | "lotus_lakshmi"
    | "bow_arrow"
    | "shield_durga"
    | "veena"
    | "kalasha"
    | "chakra";
  element: string;
  bestDay: string;
  idealJapa: string;
  themes: ProblemIntent[];
  summary: string;
  artImagePath?: string;
  palette: DeityPalette;
}

export interface ProblemIntentOption {
  id: ProblemIntent;
  label: string;
  hindiLabel: string;
  houseFocus: number;
  description: string;
}

export const PROBLEM_INTENT_OPTIONS: readonly ProblemIntentOption[] = [
  {
    id: "peace",
    label: "Mental Peace & Emotional Calm",
    hindiLabel: "मानसिक शांति",
    houseFocus: 4,
    description: "Steadies an active Moon, anxiety, sleep, and inner flow.",
  },
  {
    id: "career",
    label: "Career, Job & Recognition",
    hindiLabel: "करियर व प्रतिष्ठा",
    houseFocus: 10,
    description: "Supports leadership, promotions, authority, and work stability.",
  },
  {
    id: "wealth",
    label: "Wealth, Debt Relief & Prosperity",
    hindiLabel: "धन व समृद्धि",
    houseFocus: 2,
    description: "Aligns the 2nd & 11th houses for steady abundance.",
  },
  {
    id: "relationships",
    label: "Marriage & Relationship Harmony",
    hindiLabel: "विवाह व संबंध",
    houseFocus: 7,
    description: "Balances Venus, Mars (Maṅgal Doṣa), and the 7th house.",
  },
  {
    id: "health",
    label: "Health, Healing & Vitality",
    hindiLabel: "स्वास्थ्य व ऊर्जा",
    houseFocus: 1,
    description: "Strengthens the Lagna lord and restorative resilience.",
  },
  {
    id: "education",
    label: "Education, Exams & Focus",
    hindiLabel: "शिक्षा व बुद्धि",
    houseFocus: 5,
    description: "Sharpens Mercury, Jupiter, memory, and clarity.",
  },
  {
    id: "obstacles",
    label: "New Beginnings & Obstacle Removal",
    hindiLabel: "विघ्न निवारण",
    houseFocus: 1,
    description: "Clears delays before ventures, travel, or ceremonies.",
  },
  {
    id: "sade_sati",
    label: "Śani / Sāḍe Sātī & Karmic Relief",
    hindiLabel: "शनि / साढ़े साती",
    houseFocus: 8,
    description: "Grounds Saturn transits with discipline and calm patience.",
  },
  {
    id: "protection",
    label: "Protection & Rāhu/Ketu Balance",
    hindiLabel: "रक्षा व राहु-केतु शांति",
    houseFocus: 8,
    description: "Offers steadiness during sudden shifts or Rāhu-Ketu periods.",
  },
  {
    id: "family",
    label: "Family Peace & Children",
    hindiLabel: "परिवार व संतान सुख",
    houseFocus: 4,
    description: "Nurtures warmth, home harmony, and blessings for children.",
  },
  {
    id: "spiritual",
    label: "Spiritual Growth & Sādhanā",
    hindiLabel: "आध्यात्मिक उन्नति",
    houseFocus: 9,
    description: "Deepens meditation, intuition, and dharmic clarity.",
  },
];

const GOLD_FRAME = {
  goldLight: "#f6db85",
  goldMid: "#c9922a",
  goldDark: "#6a4107",
};

export const DEITY_PROFILES: Record<DeityId, DeityProfile> = {
  varuna: {
    id: "varuna",
    planet: "moon",
    titleEn: "Lord Varuṇa Dev",
    titleDevanagari: "वरुण देव",
    mantraLabelDevanagari: "वरुण देव बीज मंत्र",
    mantraDevanagari: "ॐ वं वरुणाय नमः",
    mantraRoman: "OM VAM VARUNĀYA NAMAHA",
    vahana: "Makara (cosmic sea guardian)",
    emblem: "conch",
    element: "Jala (Water)",
    bestDay: "Monday",
    idealJapa: "108 times at dusk facing West",
    themes: ["peace", "family", "health"],
    summary:
      "Vedic lord of cosmic waters and Ṛta (sacred order). Traditionally invoked for emotional serenity, soothing restlessness, and restoring harmony in home and mind.",
    artImagePath: "/images/deity/varuna-dev.jpg",
    palette: {
      skyTop: "#0e3b7a",
      skyMid: "#1e6fa8",
      skyBottom: "#08294a",
      haloCore: "#fff4c2",
      haloOuter: "#e6b44c",
      waterOrBase: "#0a426e",
      accent: "#7ed6f7",
      gem: "#2185c5",
      plaqueBg: "#0a1c36",
      ...GOLD_FRAME,
    },
  },
  shukra: {
    id: "shukra",
    planet: "venus",
    titleEn: "Mā Mahālakṣmī",
    titleDevanagari: "माँ महालक्ष्मी",
    mantraLabelDevanagari: "महालक्ष्मी बीज मंत्र",
    mantraDevanagari: "ॐ श्रीं ह्रीं श्रीं महालक्ष्म्यै नमः",
    mantraRoman: "OM ŚRĪM HRĪM ŚRĪM MAHĀLAKṢMYAI NAMAHA",
    vahana: "Sacred Padma (Lotus)",
    emblem: "lotus_lakshmi",
    element: "Jala & Pṛthvī (Abundance)",
    bestDay: "Friday",
    idealJapa: "108 times lighting a ghee lamp",
    themes: ["wealth", "relationships", "family"],
    summary:
      "Presiding grace of abundance, harmony, and beauty. Supports Venus, the 2nd/7th/11th houses, and balanced prosperity.",
    artImagePath: "/images/deity/lakshmi-dev.jpg",
    palette: {
      skyTop: "#2f0e2c",
      skyMid: "#7d2042",
      skyBottom: "#170b2b",
      haloCore: "#fff1c6",
      haloOuter: "#f0b44a",
      waterOrBase: "#162958",
      accent: "#f7a8be",
      gem: "#d63865",
      plaqueBg: "#1b0b20",
      ...GOLD_FRAME,
    },
  },
  budha: {
    id: "budha",
    planet: "mercury",
    titleEn: "Śrī Gaṇeśa",
    titleDevanagari: "श्री गणेश",
    mantraLabelDevanagari: "श्री गणेश बीज मंत्र",
    mantraDevanagari: "ॐ गं गणपतये नमः",
    mantraRoman: "OM GAM GAṆAPATAYE NAMAHA",
    vahana: "Mūṣaka (Lotus throne)",
    emblem: "lotus_ganesha",
    element: "Pṛthvī (Earth & Intellect)",
    bestDay: "Wednesday",
    idealJapa: "108 times before study or new work",
    themes: ["obstacles", "education", "career"],
    summary:
      "Remover of obstacles and lord of buddhi (discernment). Ideal for exams, business clarity, fresh ventures, and settling Mercury or Ketu periods.",
    artImagePath: "/images/deity/ganesha-dev.jpg",
    palette: {
      skyTop: "#1a2452",
      skyMid: "#8c3c19",
      skyBottom: "#18142f",
      haloCore: "#fff2c0",
      haloOuter: "#f2a93b",
      waterOrBase: "#2b1636",
      accent: "#f8c06e",
      gem: "#d95b2b",
      plaqueBg: "#141126",
      ...GOLD_FRAME,
    },
  },
  surya: {
    id: "surya",
    planet: "sun",
    titleEn: "Lord Sūrya Dev",
    titleDevanagari: "सूर्य देव",
    mantraLabelDevanagari: "सूर्य देव बीज मंत्र",
    mantraDevanagari: "ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः",
    mantraRoman: "OM HRĀM HRĪM HRAUM SAH SŪRYĀYA NAMAHA",
    vahana: "Seven-horse solar chariot",
    emblem: "sunwheel",
    element: "Agni (Fire)",
    bestDay: "Sunday",
    idealJapa: "108 times offering Arghya at sunrise",
    themes: ["career", "health", "protection"],
    summary:
      "Radiant source of vitality, leadership, and righteous authority. Invoked to uplift the Sun, 10th house career stature, and inner confidence.",
    artImagePath: "/images/deity/surya-dev.jpg",
    palette: {
      skyTop: "#4f1907",
      skyMid: "#bd4a0e",
      skyBottom: "#2a0c05",
      haloCore: "#fff7cc",
      haloOuter: "#ffae2e",
      waterOrBase: "#571b05",
      accent: "#ffd166",
      gem: "#e55812",
      plaqueBg: "#1f0a06",
      ...GOLD_FRAME,
    },
  },
  chandra: {
    id: "chandra",
    planet: "moon",
    titleEn: "Lord Chandra Dev",
    titleDevanagari: "चन्द्र देव",
    mantraLabelDevanagari: "चन्द्र देव बीज मंत्र",
    mantraDevanagari: "ॐ श्रां श्रीं श्रौं सः चन्द्राय नमः",
    mantraRoman: "OM ŚRĀM ŚRĪM ŚRAUM SAH CANDRĀYA NAMAHA",
    vahana: "Silver antelope chariot",
    emblem: "crescent",
    element: "Jala (Water)",
    bestDay: "Monday",
    idealJapa: "108 times under evening stillness",
    themes: ["peace", "family", "relationships"],
    summary:
      "Luminous keeper of manas (mind) and emotional steadiness. Invoked when the Moon sits in demanding houses or during delicate lunar phases.",
    palette: {
      skyTop: "#0a1738",
      skyMid: "#22467c",
      skyBottom: "#091124",
      haloCore: "#f5fbff",
      haloOuter: "#9dc6f5",
      waterOrBase: "#0f2c52",
      accent: "#d6ecff",
      gem: "#8cc2f2",
      plaqueBg: "#091224",
      ...GOLD_FRAME,
    },
  },
  mangala: {
    id: "mangala",
    planet: "mars",
    titleEn: "Śrī Hanumān / Maṅgal Dev",
    titleDevanagari: "श्री हनुमान",
    mantraLabelDevanagari: "मंगल शांति बीज मंत्र",
    mantraDevanagari: "ॐ क्रां क्रीं क्रौं सः भौमाय नमः",
    mantraRoman: "OM KRĀM KRĪM KRAUM SAH BHAUMĀYA NAMAHA",
    vahana: "Ram / Gadā emblem",
    emblem: "gada",
    element: "Agni (Courage)",
    bestDay: "Tuesday",
    idealJapa: "108 times with steady breath",
    themes: ["protection", "relationships", "career"],
    summary:
      "Channel for courageous, disciplined energy. Traditionally practiced to harmonize Maṅgal Doṣa, protect partnerships, and build fearless focus.",
    artImagePath: "/images/deity/hanuman-dev.jpg",
    palette: {
      skyTop: "#3b0d0a",
      skyMid: "#9c2817",
      skyBottom: "#240706",
      haloCore: "#ffeec2",
      haloOuter: "#f58a27",
      waterOrBase: "#47110d",
      accent: "#ffb366",
      gem: "#d62d20",
      plaqueBg: "#1f0807",
      ...GOLD_FRAME,
    },
  },
  guru: {
    id: "guru",
    planet: "jupiter",
    titleEn: "Lord Bṛhaspati / Dakṣiṇāmūrti",
    titleDevanagari: "बृहस्पति देव",
    mantraLabelDevanagari: "गुरु देव बीज मंत्र",
    mantraDevanagari: "ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः",
    mantraRoman: "OM GRĀM GRĪM GRAUM SAH GURAVE NAMAHA",
    vahana: "Golden lotus / Sacred scripture",
    emblem: "kalasha",
    element: "Ākāśa (Wisdom)",
    bestDay: "Thursday",
    idealJapa: "108 times in the morning",
    themes: ["spiritual", "education", "family", "wealth"],
    summary:
      "Celestial preceptor of wisdom, dharma, teachers, and grace. Supports Jupiter, marriage timing, higher learning, and children.",
    palette: {
      skyTop: "#2c2208",
      skyMid: "#7d5b10",
      skyBottom: "#1e1605",
      haloCore: "#fff9cf",
      haloOuter: "#f5c842",
      waterOrBase: "#3d2c0a",
      accent: "#ffe07d",
      gem: "#d99d1c",
      plaqueBg: "#1a1305",
      ...GOLD_FRAME,
    },
  },
  shani: {
    id: "shani",
    planet: "saturn",
    titleEn: "Lord Śani Dev",
    titleDevanagari: "शनि देव",
    mantraLabelDevanagari: "शनि देव बीज मंत्र",
    mantraDevanagari: "ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः",
    mantraRoman: "OM PRĀM PRĪM PRAUM SAH ŚANAIŚCARĀYA NAMAHA",
    vahana: "Kāka / Sacred bow",
    emblem: "bow_arrow",
    element: "Vāyu (Discipline)",
    bestDay: "Saturday",
    idealJapa: "108 times at twilight with sesame oil lamp",
    themes: ["sade_sati", "career", "protection"],
    summary:
      "Guardian of karma, patience, and honest effort. Supports Sāḍe Sātī phases, structural career growth, and grounded endurance.",
    palette: {
      skyTop: "#0a0d24",
      skyMid: "#1e2759",
      skyBottom: "#070917",
      haloCore: "#e2e9ff",
      haloOuter: "#6a80c9",
      waterOrBase: "#101638",
      accent: "#9bb2f5",
      gem: "#3755a6",
      plaqueBg: "#060814",
      ...GOLD_FRAME,
    },
  },
  rahu: {
    id: "rahu",
    planet: "rahu",
    titleEn: "Mā Durgā (Rāhu Śānti)",
    titleDevanagari: "माँ दुर्गा",
    mantraLabelDevanagari: "दुर्गा नवार्ण मंत्र",
    mantraDevanagari: "ॐ ऐं ह्रीं क्लीं चामुण्डायै विच्चे",
    mantraRoman: "OM AIM HRĪM KLĪM CĀMUṆḌĀYAI VICCE",
    vahana: "Simha (Sacred Lion)",
    emblem: "shield_durga",
    element: "Tejas (Protection)",
    bestDay: "Tuesday / Friday",
    idealJapa: "108 times facing East or North",
    themes: ["protection", "obstacles", "sade_sati"],
    summary:
      "Protective mother invoked traditionally to steady Rāhu transits, Kāl Sarp yoga, sudden upheaval, and unseen obstacles.",
    artImagePath: "/images/deity/durga-dev.jpg",
    palette: {
      skyTop: "#2b0920",
      skyMid: "#7a1439",
      skyBottom: "#170516",
      haloCore: "#fff0c4",
      haloOuter: "#ec6d45",
      waterOrBase: "#3b0d24",
      accent: "#ff9bb3",
      gem: "#c91e4a",
      plaqueBg: "#170614",
      ...GOLD_FRAME,
    },
  },
  ketu: {
    id: "ketu",
    planet: "ketu",
    titleEn: "Mā Saraswatī (Ketu Mukti)",
    titleDevanagari: "माँ सरस्वती",
    mantraLabelDevanagari: "सरस्वती बीज मंत्र",
    mantraDevanagari: "ॐ ऐं महासरस्वत्यै नमः",
    mantraRoman: "OM AIM MAHĀSARASVATYAI NAMAHA",
    vahana: "Haṃsa (Sacred Swan)",
    emblem: "veena",
    element: "Ākāśa (Pure Clarity)",
    bestDay: "Wednesday / Thursday",
    idealJapa: "108 times in quiet morning light",
    themes: ["education", "spiritual", "peace"],
    summary:
      "Grace of lucid wisdom, music, and serene discernment. Harmonizes Ketu periods, research, spiritual reflection, and academic focus.",
    artImagePath: "/images/deity/saraswati-dev.jpg",
    palette: {
      skyTop: "#13293d",
      skyMid: "#2c5f78",
      skyBottom: "#0e1d2b",
      haloCore: "#ffffff",
      haloOuter: "#d8e6f2",
      waterOrBase: "#16354d",
      accent: "#d5f0fa",
      gem: "#66b2cc",
      plaqueBg: "#0a1721",
      ...GOLD_FRAME,
    },
  },
  mahamrityunjaya: {
    id: "mahamrityunjaya",
    planet: "moon",
    titleEn: "Lord Śiva (Mahāmrityuñjaya)",
    titleDevanagari: "भगवान शिव",
    mantraLabelDevanagari: "महामृत्युंजय मंत्र",
    mantraDevanagari: "ॐ त्र्यम्बकं यजामहे सुगन्धिं पुष्टिवर्धनम्",
    mantraRoman: "OM TRYAMBAKAM YAJĀMAHE",
    vahana: "Nandī / Triśūla",
    emblem: "trident",
    element: "Ākāśa & Soma (Healing)",
    bestDay: "Monday",
    idealJapa: "11, 27, or 108 times calmly at dawn",
    themes: ["health", "protection", "peace", "sade_sati"],
    summary:
      "Ancient Vedic chant of restorative vitality, inner stillness, and steadfast courage through health or transformative periods.",
    artImagePath: "/images/deity/shiva-dev.jpg",
    palette: {
      skyTop: "#0e1c2f",
      skyMid: "#27476e",
      skyBottom: "#0a1221",
      haloCore: "#fff5cf",
      haloOuter: "#8db8f0",
      waterOrBase: "#132945",
      accent: "#c5deff",
      gem: "#3e7cc2",
      plaqueBg: "#08101c",
      ...GOLD_FRAME,
    },
  },
  vishnu: {
    id: "vishnu",
    planet: "jupiter",
    titleEn: "Śrī Viṣṇu / Nārāyaṇa",
    titleDevanagari: "श्री विष्णु",
    mantraLabelDevanagari: "विष्णु महामंत्र",
    mantraDevanagari: "ॐ नमो भगवते वासुदेवाय नमः",
    mantraRoman: "OM NAMO BHAGAVATE VĀSUDEVĀYA NAMAHA",
    vahana: "Garuḍa / Sudarśana",
    emblem: "chakra",
    element: "Sattva (Sustenance)",
    bestDay: "Thursday",
    idealJapa: "108 times with gratitude",
    themes: ["career", "wealth", "family", "spiritual"],
    summary:
      "Preserver of cosmic balance and sustained fortune. Ideal for steady career advancement, family protection, and dharmic purpose.",
    artImagePath: "/images/deity/vishnu-dev.jpg",
    palette: {
      skyTop: "#0a1d47",
      skyMid: "#1e4b8c",
      skyBottom: "#071430",
      haloCore: "#fff3ba",
      haloOuter: "#e8b941",
      waterOrBase: "#0c2b5e",
      accent: "#f7d47c",
      gem: "#2a6bd1",
      plaqueBg: "#061129",
      ...GOLD_FRAME,
    },
  },
};

export interface DeityRecommendation {
  deity: DeityProfile;
  alternates: DeityProfile[];
  intent: ProblemIntent;
  intentOption: ProblemIntentOption;
  problemSummary: string;
  reasons: string[];
  chartSnapshot: {
    lagnaName: string;
    moonRashi: string;
    moonNakshatra: string;
    moonPada: number;
    activeMahadasha: string;
    activeAntardasha: string;
    ayanamsa: string;
    detectedConditions: string[];
  };
}

function houseLord(chart: Chart, houseNumber: number): PlanetKey {
  const signIndex = (chart.lagna.signIndex + (houseNumber - 1)) % 12;
  return RASHIS[signIndex].lord;
}

function detectKeywordDeity(problemText: string): DeityId | null {
  const t = problemText.toLowerCase();
  if (/varuna|varun|water|jal|calm|sleep|anxiety|stress|peace|shanti|paani|मन/.test(t)) return "varuna";
  if (/sade\s*sati|shani|saturn|delay|karma|court|legal/.test(t)) return "shani";
  if (/mangal|mंगल|anger|aggression|hanuman|accident|blood/.test(t)) return "mangala";
  if (/health|sick|ill|disease|pain|recovery|swasth|beemar|बीमार/.test(t)) return "mahamrityunjaya";
  if (/money|wealth|debt|loan|dhan|karz|lakshmi|finance|income|paisa/.test(t)) return "shukra";
  if (/exam|study|education|college|focus|padhai|memory|saraswati/.test(t)) return "ketu";
  if (/marriage|shaadi|love|partner|relationship|wife|husband|divorce/.test(t)) return "shukra";
  if (/rahu|ketu|kal\s*sarp|fear|nazar|evil|enemy|durga|protection/.test(t)) return "rahu";
  if (/job|career|promotion|boss|business|vyapar|work|naukri|sun|surya/.test(t)) return "surya";
  if (/child|baby|santaan|family|home|ghar|guru/.test(t)) return "guru";
  if (/obstacle|new|start|launch|ganesh|vighna|ruka/.test(t)) return "budha";
  return null;
}

function planetToDeity(planet: PlanetKey): DeityId {
  switch (planet) {
    case "sun":
      return "surya";
    case "moon":
      return "varuna";
    case "mars":
      return "mangala";
    case "mercury":
      return "budha";
    case "jupiter":
      return "guru";
    case "venus":
      return "shukra";
    case "saturn":
      return "shani";
    case "rahu":
      return "rahu";
    case "ketu":
      return "ketu";
  }
}

export function recommendDeityMantra(
  chart: Chart,
  options: {
    intent: ProblemIntent;
    problemText?: string;
    overrideDeityId?: DeityId;
  },
): DeityRecommendation {
  const assessment = assessChart(chart);
  const dasha = calculateDasha(chart, "vimshottari");
  const toPlanetKey = (name?: string): PlanetKey | null => {
    const key = (name ?? "").toLowerCase();
    return key in GRAHAS ? (key as PlanetKey) : null;
  };
  const mahaKey = toPlanetKey(dasha.currentMahadasha?.planet);
  const antarKey = toPlanetKey(dasha.currentAntardasha?.planet);

  const intentOption =
    PROBLEM_INTENT_OPTIONS.find((item) => item.id === options.intent) ?? PROBLEM_INTENT_OPTIONS[0];
  const lagnaRashi = RASHIS[chart.lagna.signIndex];
  const moonRashi = RASHIS[chart.moonSign];
  const moonNak = NAKSHATRAS[chart.moon.nakshatraIndex];
  const focusLord = houseLord(chart, intentOption.houseFocus);
  const conditionKeys = new Set(assessment.conditions.map((c) => c.key));

  const reasons: string[] = [];
  let primaryId: DeityId | null = options.overrideDeityId ?? null;

  if (!primaryId && options.problemText?.trim()) {
    const fromText = detectKeywordDeity(options.problemText);
    if (fromText) {
      primaryId = fromText;
      reasons.push(`Matched directly to your stated concern: "${options.problemText.trim().slice(0, 72)}".`);
    }
  }

  if (!primaryId) {
    if (options.intent === "peace") {
      primaryId = conditionKeys.has("afflicted-moon") ? "varuna" : "chandra";
      reasons.push(
        conditionKeys.has("afflicted-moon")
          ? `Moon in ${moonRashi.name} (${moonNak.name}) carries heightened sensitivity — Varuṇa Dev cools restlessness.`
          : `Moon rests in ${moonRashi.name} (${moonNak.name}, pada ${chart.moonPada}) — lunar stillness grounds the mind.`,
      );
    } else if (options.intent === "sade_sati" || (conditionKeys.has("harsh-saturn") && options.intent === "protection")) {
      primaryId = "shani";
      reasons.push(`Saturn guidance balances karmic lessons and steady endurance in your ${lagnaRashi.name} lagna chart.`);
    } else if (options.intent === "health") {
      primaryId = "mahamrityunjaya";
      reasons.push(`Strengthens lagna lord ${GRAHAS[lagnaRashi.lord].name} and restorative vitality across the 1st house.`);
    } else if (options.intent === "wealth") {
      primaryId = "shukra";
      reasons.push(`Activates the 2nd & 11th house prosperity axis alongside ${GRAHAS[focusLord].name}.`);
    } else if (options.intent === "relationships") {
      primaryId = conditionKeys.has("mangal-dosha") ? "mangala" : "shukra";
      reasons.push(
        conditionKeys.has("mangal-dosha")
          ? "Maṅgala doṣa is detected in your chart — harmonizing Mars brings patience and warmth to relationships."
          : `Supports your 7th house lord ${GRAHAS[focusLord].name} for partnership balance.`,
      );
    } else if (options.intent === "obstacles") {
      primaryId = "budha";
      reasons.push(`Śrī Gaṇeśa clears beginnings tied to your lagna lord ${GRAHAS[lagnaRashi.lord].name}.`);
    } else if (options.intent === "education") {
      primaryId = conditionKeys.has("retrograde-mercury") ? "budha" : "ketu";
      reasons.push(`Sharpens the 5th house of intellect (${GRAHAS[focusLord].name}) and calm study focus.`);
    } else if (options.intent === "career") {
      primaryId = focusLord === "sun" ? "surya" : focusLord === "saturn" ? "shani" : "vishnu";
      reasons.push(`Your 10th house (karma) is ruled by ${GRAHAS[focusLord].name} in this ${lagnaRashi.name} lagna chart.`);
    } else if (options.intent === "protection") {
      primaryId = conditionKeys.has("rahu-ketu-emphasis") ? "rahu" : "mangala";
      reasons.push("Steady protective invocation recommended for active nodal or angular malefic placements.");
    } else if (options.intent === "family") {
      primaryId = "guru";
      reasons.push(`Nurtures the 4th house of home (${GRAHAS[focusLord].name}) and family blessings.`);
    } else if (options.intent === "spiritual") {
      primaryId = mahaKey ? planetToDeity(mahaKey) : "guru";
      reasons.push(`Aligns your 9th house (dharma) with your active ${mahaKey ? GRAHAS[mahaKey].name : "Guru"} cycle.`);
    }
  }

  const finalId: DeityId = primaryId ?? planetToDeity(chart.rulingPlanet);
  const deity = DEITY_PROFILES[finalId];

  if (reasons.length === 0) {
    reasons.push(
      `Chosen for ${deity.titleEn} to support your ${intentOption.label.toLowerCase()} with ${lagnaRashi.name} lagna.`,
    );
  }

  if (mahaKey) {
    const mahaName = GRAHAS[mahaKey].name;
    const antarName = antarKey ? GRAHAS[antarKey].name : null;
    reasons.push(
      antarName
        ? `Active Vimśottarī period: ${mahaName} Mahādaśā · ${antarName} Antardaśā.`
        : `Active Vimśottarī period: ${mahaName} Mahādaśā.`,
    );
  }

  if (assessment.conditions.length > 0) {
    reasons.push(`Chart note: ${assessment.conditions[0].label}.`);
  }

  const candidateIds: DeityId[] = [
    planetToDeity(focusLord),
    planetToDeity(chart.rulingPlanet),
    mahaKey ? planetToDeity(mahaKey) : "varuna",
    "varuna",
    "budha",
    "shukra",
  ];
  const alternateSet = new Set<DeityId>();
  for (const cid of candidateIds) {
    if (cid !== finalId && alternateSet.size < 2) alternateSet.add(cid);
  }

  return {
    deity,
    alternates: [...alternateSet].map((id) => DEITY_PROFILES[id]),
    intent: options.intent,
    intentOption,
    problemSummary: options.problemText?.trim() || intentOption.description,
    reasons: reasons.slice(0, 3),
    chartSnapshot: {
      lagnaName: lagnaRashi.name,
      moonRashi: moonRashi.name,
      moonNakshatra: moonNak.name,
      moonPada: chart.moonPada,
      activeMahadasha: mahaKey ? GRAHAS[mahaKey].name : GRAHAS[chart.rulingPlanet].name,
      activeAntardasha: antarKey ? GRAHAS[antarKey].name : "—",
      ayanamsa: `${chart.ayanamsa.toFixed(2)}° Lāhiri`,
      detectedConditions: assessment.conditions.slice(0, 3).map((c) => c.label),
    },
  };
}
