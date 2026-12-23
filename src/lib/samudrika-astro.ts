import type { Chart } from "~/lib/astro";
import { GRAHAS, RASHIS, type PlanetKey } from "~/content/vedic-mapping";
import type { FaceReading } from "~/lib/face-analysis";
import type { PalmReading } from "~/lib/palm-analysis";

export type HandSide = "right" | "left";

export interface AstroCorrelation {
  dominantPlanet: PlanetKey;
  planetName: string;
  planetDevanagari: string;
  harmonyScore: number;
  alignmentLabel: "Strong Alignment" | "Balanced" | "Growth Opportunity";
  chartNotes: string[];
  remedy: {
    deity: string;
    mantraDevanagari: string;
    mantraRoman: string;
    day: string;
    focus: string;
  };
  deityLinkId: string;
  disclaimer: string;
}

const PLANET_REMEDIES: Record<
  PlanetKey,
  { deity: string; mantraDevanagari: string; mantraRoman: string; day: string; focus: string; deityLinkId: string }
> = {
  sun: {
    deity: "Sūrya Dev",
    mantraDevanagari: "ॐ घृणिः सूर्याय नमः",
    mantraRoman: "Oṃ ghṛṇiḥ sūryāya namaḥ",
    day: "Sunday",
    focus: "Vitality, leadership, confidence & fatherly blessings.",
    deityLinkId: "surya",
  },
  moon: {
    deity: "Candra / Varuṇa Dev",
    mantraDevanagari: "ॐ वं वरुणाय नमः",
    mantraRoman: "Oṃ vaṃ varuṇāya namaḥ",
    day: "Monday",
    focus: "Emotional calm, intuitive clarity & restful sleep.",
    deityLinkId: "varuna",
  },
  mars: {
    deity: "Śrī Hanumān",
    mantraDevanagari: "ॐ हं हनुमते नमः",
    mantraRoman: "Oṃ haṃ hanumate namaḥ",
    day: "Tuesday",
    focus: "Courage, discipline, decisive action & stamina.",
    deityLinkId: "mangala",
  },
  mercury: {
    deity: "Śrī Gaṇeśa / Budha",
    mantraDevanagari: "ॐ गं गणपतये नमः",
    mantraRoman: "Oṃ gaṃ gaṇapataye namaḥ",
    day: "Wednesday",
    focus: "Communication, intellect, business acumen & focus.",
    deityLinkId: "budha",
  },
  jupiter: {
    deity: "Guru / Śrī Viṣṇu",
    mantraDevanagari: "ॐ नमो भगवते वासुदेवाय नमः",
    mantraRoman: "Oṃ namo bhagavate vāsudevāya namaḥ",
    day: "Thursday",
    focus: "Wisdom, dharma, prosperity & long-term growth.",
    deityLinkId: "vishnu",
  },
  venus: {
    deity: "Mā Mahālakṣmī",
    mantraDevanagari: "ॐ श्रीं ह्रीं श्रीं कमले कमलालये प्रसीद प्रसीद",
    mantraRoman: "Oṃ śrīṃ hrīṃ śrīṃ kamale kamalālaye prasīda prasīda",
    day: "Friday",
    focus: "Harmony, creativity, grace, relationships & abundance.",
    deityLinkId: "shukra",
  },
  saturn: {
    deity: "Bhagavān Śiva",
    mantraDevanagari: "ॐ नमः शिवाय",
    mantraRoman: "Oṃ namaḥ śivāya",
    day: "Saturday",
    focus: "Patience, karmic steadiness, structure & endurance.",
    deityLinkId: "mahamrityunjaya",
  },
  rahu: {
    deity: "Mā Durgā",
    mantraDevanagari: "ॐ ऐं ह्रीं क्लीं चामुण्डायै विच्चे",
    mantraRoman: "Oṃ aiṃ hrīṃ klīṃ cāmuṇḍāyai vicce",
    day: "Saturday",
    focus: "Protection, grounding & clear discernment amidst change.",
    deityLinkId: "rahu",
  },
  ketu: {
    deity: "Śrī Gaṇeśa",
    mantraDevanagari: "ॐ गं गणपतये नमः",
    mantraRoman: "Oṃ gaṃ gaṇapataye namaḥ",
    day: "Tuesday",
    focus: "Inner peace, detachment, intuition & spiritual focus.",
    deityLinkId: "ketu",
  },
};

const MOUNT_TO_PLANET: Record<string, PlanetKey> = {
  jupiter: "jupiter",
  saturn: "saturn",
  apollo: "sun",
  mercury: "mercury",
  mars: "mars",
  moon: "moon",
  venus: "venus",
};

const ELEMENT_BY_SIGN: Record<string, "fire" | "earth" | "air" | "water"> = {
  aries: "fire", leo: "fire", sagittarius: "fire",
  taurus: "earth", virgo: "earth", capricorn: "earth",
  gemini: "air", libra: "air", aquarius: "air",
  cancer: "water", scorpio: "water", pisces: "water",
};

const ELEMENT_BY_LORD: Record<PlanetKey, "fire" | "earth" | "air" | "water"> = {
  sun: "fire", mars: "fire", ketu: "fire",
  mercury: "earth", saturn: "air",
  venus: "water", moon: "water",
  jupiter: "fire", rahu: "air",
};

function computeHarmony(dominantPlanet: PlanetKey, chart: Chart | null, dominantSignEnglish?: string): AstroCorrelation {
  const graha = GRAHAS[dominantPlanet];
  const remedy = PLANET_REMEDIES[dominantPlanet];
  const notes: string[] = [];
  let score = 62;

  if (chart) {
    const lagnaRashi = RASHIS[chart.lagna.signIndex];
    const moonRashi = RASHIS[chart.moonSign];
    const sunRashi = RASHIS[chart.planets.find((p) => p.key === "sun")?.signIndex ?? 0];
    const lagnaLord = lagnaRashi?.lord;
    const moonLord = moonRashi?.lord;

    if (lagnaLord === dominantPlanet) {
      score += 24;
      notes.push(`Direct Lagna Lord match: ${graha.name} rules your ${lagnaRashi.name} Lagna — strong physical & chart alignment.`);
    } else if (moonLord === dominantPlanet) {
      score += 18;
      notes.push(`Moon Lord resonance: ${graha.name} rules your ${moonRashi.name} Janma Rāśi (${chart.moonNakshatra.name}).`);
    }

    if (dominantSignEnglish) {
      const target = dominantSignEnglish.toLowerCase();
      if (lagnaRashi?.english.toLowerCase() === target) {
        score += 12;
        notes.push(`Sāmudrika sign mirrors your exact Lagna (${lagnaRashi.name} / ${lagnaRashi.english}).`);
      } else if (moonRashi?.english.toLowerCase() === target) {
        score += 10;
        notes.push(`Sāmudrika sign mirrors your Moon Rāśi (${moonRashi.name} / ${moonRashi.english}).`);
      } else if (sunRashi?.english.toLowerCase() === target) {
        score += 6;
        notes.push(`Matches your sidereal Sun sign (${sunRashi.name}).`);
      } else {
        const dEl = ELEMENT_BY_SIGN[target];
        const lEl = ELEMENT_BY_SIGN[lagnaRashi.english.toLowerCase()];
        if (dEl && lEl && dEl === lEl) {
          score += 6;
          notes.push(`Same Tattva (element: ${dEl}) as your ${lagnaRashi.name} Lagna.`);
        }
      }
    }

    const planetPlacement = chart.planets.find((p) => p.key === dominantPlanet);
    if (planetPlacement) {
      const houseNum = ((planetPlacement.signIndex - chart.lagna.signIndex + 12) % 12) + 1;
      notes.push(
        `Natal ${graha.name} occupies House ${houseNum} (${RASHIS[planetPlacement.signIndex]?.name})${planetPlacement.retrograde ? " · Retrograde" : ""}.`,
      );
      if ([1, 4, 5, 7, 9, 10, 11].includes(houseNum)) {
        score += 8;
        notes.push(`Kendra / Trikoṇa / Lābha placement amplifies ${graha.name}'s classical strength.`);
      } else {
        notes.push(`Dusthāna / transitional house — consistent ${remedy.day} mantra japa brings steadier balance.`);
      }
    }

    const lordEl = ELEMENT_BY_LORD[dominantPlanet];
    if (notes.length < 3 && lordEl) {
      notes.push(`${graha.name} carries ${lordEl} tattva energy alongside your ${chart.moonNakshatra.name} Nakṣatra (Pada ${chart.moonPada}).`);
    }
  } else {
    notes.push("Create or save a birth chart on /chart to unlock Lagna, Moon Rāśi & House cross-verification.");
    notes.push(`Classical Sāmudrika links this reading primarily with ${graha.name} (${graha.devanagari}).`);
    notes.push(`Traditional balance day: ${remedy.day} · Suggested focus: ${remedy.focus}`);
  }

  const clamped = Math.max(38, Math.min(98, Math.round(score)));
  const alignmentLabel: AstroCorrelation["alignmentLabel"] =
    clamped >= 80 ? "Strong Alignment" : clamped >= 62 ? "Balanced" : "Growth Opportunity";

  return {
    dominantPlanet,
    planetName: graha.name,
    planetDevanagari: graha.devanagari,
    harmonyScore: clamped,
    alignmentLabel,
    chartNotes: notes,
    remedy,
    deityLinkId: remedy.deityLinkId,
    disclaimer: "Traditional Sāmudrika Śāstra & Vedic interpretive guidance — not medical, legal, or financial advice.",
  };
}

export function correlateFaceWithChart(reading: FaceReading, chart: Chart | null): AstroCorrelation {
  const matchedRashi = RASHIS.find((r) => r.english.toLowerCase() === reading.dominant.sign.toLowerCase());
  const lord: PlanetKey = matchedRashi?.lord ?? "jupiter";
  return computeHarmony(lord, chart, reading.dominant.sign);
}

export function correlatePalmWithChart(reading: PalmReading, chart: Chart | null): AstroCorrelation {
  const sortedMounts = [...reading.mounts].sort((a, b) => b.prominence - a.prominence);
  const topMount = sortedMounts[0];
  const planet: PlanetKey = MOUNT_TO_PLANET[topMount?.key ?? "jupiter"] ?? "jupiter";
  return computeHarmony(planet, chart);
}

/* ------------------------------------------- Offline Guided Face Calculator */

export interface GuidedFaceInput {
  faceShape: "oval" | "round" | "square" | "long" | "heart";
  forehead: "broad" | "balanced" | "compact";
  eyes: "large" | "almond" | "deep";
  nose: "prominent" | "straight" | "soft";
  jaw: "defined" | "balanced" | "tapered";
}

export function buildGuidedFaceReading(input: GuidedFaceInput): FaceReading {
  const signByShape: Record<GuidedFaceInput["faceShape"], { sign: FaceReading["dominant"]["sign"]; zone: string; accent: string; traits: string[] }> = {
    oval: {
      sign: "libra",
      zone: "Balanced classical oval",
      accent: "#e8c06a",
      traits: ["Natural poise & diplomacy", "Strong aesthetic discernment", "Measured emotional expression"],
    },
    round: {
      sign: "cancer",
      zone: "Lunar fullness & warmth",
      accent: "#cbd5e1",
      traits: ["Empathetic & nurturing presence", "Strong memory & family bond", "Adaptable creative intuition"],
    },
    square: {
      sign: "capricorn",
      zone: "Structured brow & jawline",
      accent: "#c8a96e",
      traits: ["Decisive executive stamina", "Grounded practical judgement", "Enduring willpower under pressure"],
    },
    long: {
      sign: "virgo",
      zone: "Refined vertical proportion",
      accent: "#7fb08a",
      traits: ["Analytical precision & curiosity", "Clear communication rhythm", "Methodical long-range planning"],
    },
    heart: {
      sign: "leo",
      zone: "Luminous upper-face dominance",
      accent: "#e0a23c",
      traits: ["Expressive solar charisma", "Quick inventive enthusiasm", "Warm leadership instinct"],
    },
  };

  const primary = signByShape[input.faceShape];
  const secondarySign: FaceReading["dominant"]["sign"] =
    input.forehead === "broad" ? "sagittarius" : input.jaw === "defined" ? "aries" : "pisces";

  const dominant: FaceReading["dominant"] = {
    sign: primary.sign,
    score: 8.6,
    zone: primary.zone,
    traits: primary.traits,
    accent: primary.accent,
  };
  const runnerUp: FaceReading["dominant"] = {
    sign: secondarySign,
    score: 6.9,
    zone: input.forehead === "broad" ? "Broad contemplative forehead" : input.jaw === "defined" ? "Resolute jaw axis" : "Soft intuitive contours",
    traits: ["Supports secondary expression", "Balanced with primary Rāśi traits"],
    accent: "#b98a3c",
  };

  return {
    features: [
      { key: "faceRoundness", label: "Face shape", value: input.faceShape === "round" ? 1.05 : input.faceShape === "square" ? 0.96 : input.faceShape === "long" ? 0.72 : 0.84, reading: input.faceShape, description: "Primary Sāmudrika facial contour." },
      { key: "foreheadWidth", label: "Forehead (Lalāṭa)", value: input.forehead === "broad" ? 0.78 : input.forehead === "balanced" ? 0.65 : 0.52, reading: input.forehead, description: "Classical indicator of buddhi & foresight." },
      { key: "eyeSize", label: "Eyes (Netra)", value: input.eyes === "large" ? 0.22 : input.eyes === "almond" ? 0.16 : 0.11, reading: input.eyes, description: "Reflects Candra/Sūrya expressiveness." },
      { key: "noseLength", label: "Nose (Nāsikā)", value: input.nose === "prominent" ? 0.36 : input.nose === "straight" ? 0.29 : 0.22, reading: input.nose, description: "Associated with willpower & financial steadiness." },
      { key: "jawWidth", label: "Jawline (Hanu)", value: input.jaw === "defined" ? 0.86 : input.jaw === "balanced" ? 0.72 : 0.58, reading: input.jaw, description: "Linked with perseverance & Śani/Maṅgala grit." },
    ],
    signs: [dominant, runnerUp],
    dominant,
    runnerUp,
    summary: `Guided Samudrika Śāstra profile reads closest to ${primary.sign.charAt(0).toUpperCase() + primary.sign.slice(1)} (${primary.zone}), complemented by ${input.forehead} forehead and ${input.jaw} jawline.`,
    disclaimer: "Based on classical Samudrika Śāstra archetypes for self-reflection and entertainment.",
    caveat: "Generated from your guided observations (100% offline, zero photo needed).",
  };
}

/* ------------------------------------------- Offline Guided Palm Calculator */

export interface GuidedPalmInput {
  handSide: HandSide;
  palmShape: "earth" | "air" | "fire" | "water";
  dominantMount: "jupiter" | "saturn" | "apollo" | "mercury" | "mars" | "moon" | "venus";
  lifeLine: "deep" | "medium" | "faint";
  headLine: "straight" | "curved" | "short";
  heartLine: "curved" | "straight" | "faint";
  fateLine: "strong" | "partial" | "subtle";
}

export function buildGuidedPalmReading(input: GuidedPalmInput): PalmReading {
  const handMeta: Record<GuidedPalmInput["palmShape"], { label: string; traits: string[] }> = {
    earth: { label: "Earth Hand (Pṛthvī)", traits: ["Grounded, dependable & hands-on", "Practical builder temperament", "Values loyalty & tangible results"] },
    air: { label: "Air Hand (Vāyu)", traits: ["Articulate, curious & analytical", "Thrives on ideas & dialogue", "Adaptable across fast-changing roles"] },
    fire: { label: "Fire Hand (Agni)", traits: ["Bold, inspiring & decisive", "Natural initiative & leadership", "High creative energy & enthusiasm"] },
    water: { label: "Water Hand (Jala)", traits: ["Intuitive, empathetic & imaginative", "Deep emotional intelligence", "Creative & healing sensibilities"] },
  };
  const mountLabels: Record<GuidedPalmInput["dominantMount"], { label: string; meaning: string }> = {
    jupiter: { label: "Jupiter", meaning: "Guru Parvata — wisdom, leadership, dharma & ambition." },
    saturn: { label: "Saturn", meaning: "Śani Parvata — discipline, solitude, karmic focus & endurance." },
    apollo: { label: "Sun", meaning: "Sūrya Parvata — creativity, charisma, recognition & radiance." },
    mercury: { label: "Mercury", meaning: "Budha Parvata — commerce, eloquence, wit & quick learning." },
    mars: { label: "Mars", meaning: "Maṅgala Parvata — courage, resilience & steady drive." },
    moon: { label: "Moon", meaning: "Candra Parvata — imagination, travel, intuition & mood." },
    venus: { label: "Venus", meaning: "Śukra Parvata — warmth, vitality, beauty & affection." },
  };

  const meta = handMeta[input.palmShape];
  const lineReading = (key: "life" | "head" | "heart" | "fate", state: string) => {
    const map: Record<string, { len: number; curv: number; clar: number; short: string; meaning: string }> = {
      "life:deep": { len: 0.76, curv: 0.42, clar: 0.88, short: "Long and deep", meaning: "Strong vitality, steady recovery & grounded life rhythm." },
      "life:medium": { len: 0.56, curv: 0.34, clar: 0.62, short: "Balanced curve", meaning: "Adaptive energy that thrives with consistent routine." },
      "life:faint": { len: 0.42, curv: 0.25, clar: 0.38, short: "Fine & sensitive", meaning: "Heightened sensitivity; benefits from rest and restorative practices." },
      "head:straight": { len: 0.72, curv: 0.12, clar: 0.84, short: "Straight & clear", meaning: "Structured logic, practical problem-solving & direct focus." },
      "head:curved": { len: 0.68, curv: 0.44, clar: 0.78, short: "Gently curved", meaning: "Imaginative, expressive thinking bridging logic and intuition." },
      "head:short": { len: 0.44, curv: 0.16, clar: 0.65, short: "Compact & brisk", meaning: "Fast instinctual decision-making and action bias." },
      "heart:curved": { len: 0.74, curv: 0.46, clar: 0.82, short: "Openly curved", meaning: "Warm emotional expression, loyalty & empathy in bonds." },
      "heart:straight": { len: 0.64, curv: 0.11, clar: 0.76, short: "Measured & level", meaning: "Balanced emotional discernment and calm commitment." },
      "heart:faint": { len: 0.48, curv: 0.22, clar: 0.42, short: "Delicate & private", meaning: "Deep inner feelings shared selectively with trusted circles." },
      "fate:strong": { len: 0.72, curv: 0.08, clar: 0.86, short: "Clear central path", meaning: "Strong sense of vocation, purpose & steady career milestones." },
      "fate:partial": { len: 0.48, curv: 0.16, clar: 0.58, short: "Evolving path", meaning: "Self-directed pivots and multi-phase career growth." },
      "fate:subtle": { len: 0.3, curv: 0.14, clar: 0.36, short: "Independent path", meaning: "Freedom to shape purpose beyond rigid expectations." },
    };
    const item = map[`${key}:${state}`] ?? map[`${key}:medium`] ?? { len: 0.55, curv: 0.25, clar: 0.6, short: "Balanced", meaning: "Classical Hasta Sāmudrika indication." };
    return { key, found: true, length: item.len, curvature: item.curv, clarity: item.clar, short: item.short, meaning: item.meaning };
  };

  const mounts = (Object.keys(mountLabels) as GuidedPalmInput["dominantMount"][]).map((k) => ({
    key: k,
    label: mountLabels[k].label,
    prominence: k === input.dominantMount ? 0.86 : 0.48,
    meaning: mountLabels[k].meaning,
  }));

  const sideNote = input.handSide === "right" ? "Right hand (Karma / active path)" : "Left hand (Prārabdha / innate tendencies)";

  return {
    handType: input.palmShape,
    handTypeLabel: meta.label,
    handTypeTraits: [sideNote, ...meta.traits],
    features: [
      { key: "palmAspect", label: "Hand element", value: input.palmShape === "earth" ? 0.98 : input.palmShape === "fire" ? 0.82 : input.palmShape === "air" ? 0.92 : 0.74, reading: meta.label },
      { key: "dominantMount", label: "Dominant Parvata", value: 0.86, reading: mountLabels[input.dominantMount].label },
      { key: "handSide", label: "Reading side", value: input.handSide === "right" ? 1 : 0, reading: sideNote },
    ],
    lines: [
      lineReading("life", input.lifeLine),
      lineReading("head", input.headLine),
      lineReading("heart", input.heartLine),
      lineReading("fate", input.fateLine),
    ],
    mounts,
    summary: `${meta.label} (${sideNote}) with prominent ${mountLabels[input.dominantMount].label} Parvata and ${input.fateLine} Bhāgya Rekhā.`,
    disclaimer: "Classical Hasta Sāmudrika reading intended for cultural study and self-reflection.",
    caveat: "Generated from your guided palm observations (100% offline, zero photo needed).",
  };
}
