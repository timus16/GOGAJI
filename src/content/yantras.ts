import { GRAHAS, getProblemAreaMantra } from "~/content/vedic-mapping";
import type { LifeArea } from "~/content/problems";

export type YantraId =
  | "navagraha"
  | "sri-yantra"
  | "shani"
  | "hanuman"
  | "mangal"
  | "mahakaleshwar"
  | "kubera"
  | "guru"
  | "shukra";

export type DeityIconId =
  | "sun"
  | "crescent"
  | "mace"
  | "trident"
  | "lotus"
  | "scales"
  | "spear"
  | "shield"
  | "none";

export interface YantraCell {
  row: number;
  col: number;
  graha: string;
}

export interface YantraDefinition {
  id: YantraId;
  title: string;
  sanskritTitle: string;
  sourceNote: string;
  mantraDevanagari: string;
  mantraRoman: string;
  accent: string;
  deity: {
    name: string;
    epithet: string;
    icon: DeityIconId;
  };
  cells: YantraCell[];
}

export const NAVAGRAHA_GRAHAS = [
  "sun",
  "moon",
  "mars",
  "mercury",
  "jupiter",
  "venus",
  "saturn",
  "rahu",
  "ketu",
] as const;

const NAVAGRAHA_CELLS: YantraCell[] = [
  { row: 0, col: 0, graha: "moon" },
  { row: 0, col: 1, graha: "mercury" },
  { row: 0, col: 2, graha: "jupiter" },
  { row: 1, col: 0, graha: "saturn" },
  { row: 1, col: 1, graha: "sun" },
  { row: 1, col: 2, graha: "venus" },
  { row: 2, col: 0, graha: "rahu" },
  { row: 2, col: 1, graha: "mars" },
  { row: 2, col: 2, graha: "ketu" },
];

export const YANTRAS: Record<YantraId, YantraDefinition> = {
  "navagraha": {
    id: "navagraha",
    title: "Navagraha Yantra",
    sanskritTitle: "नवग्रह यन्त्र",
    sourceNote:
      "Traditional 3x3 Navagraha directional arrangement (Sūrya central, the eight grahas in the eight directions); mantra reuses the repository's Sūrya bīja mantra for the central graha. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.sun.mantra.devanagari,
    mantraRoman: GRAHAS.sun.mantra.roman,
    accent: GRAHAS.sun.colour.accent,
    deity: {
      name: GRAHAS.sun.devanagari,
      epithet: "Sūrya, the central graha",
      icon: "sun",
    },
    cells: NAVAGRAHA_CELLS,
  },
  "sri-yantra": {
    id: "sri-yantra",
    title: "Shri Yantra",
    sanskritTitle: "श्री यन्त्र",
    sourceNote:
      "Traditional Śrī Yantra (śrī-cakra) geometry; it is not a graha yantra, so the mantra reuses the repository's spiritual-area mantra (getProblemAreaMantra) and the accent is the repository's Guru accent. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: getProblemAreaMantra("spiritual").devanagari,
    mantraRoman: getProblemAreaMantra("spiritual").roman,
    accent: GRAHAS.jupiter.colour.accent,
    deity: {
      name: "श्री",
      epithet: "Śrī, the auspicious one",
      icon: "none",
    },
    cells: [],
  },
  "shani": {
    id: "shani",
    title: "Shani Yantra",
    sanskritTitle: "शनि यन्त्र",
    sourceNote:
      "Traditional Śani yantra built on the repository's 3x3 Śani magic square; mantra reuses the repository's Śani bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.saturn.mantra.devanagari,
    mantraRoman: GRAHAS.saturn.mantra.roman,
    accent: GRAHAS.saturn.colour.accent,
    deity: {
      name: GRAHAS.saturn.devanagari,
      epithet: "Śani, the slow-moving graha",
      icon: "trident",
    },
    cells: [],
  },
  "hanuman": {
    id: "hanuman",
    title: "Hanuman Yantra",
    sanskritTitle: "हनुमान यन्त्र",
    sourceNote:
      "Traditional Bālā-Hanumān protective yantra; Hanumān is traditionally associated with Rāhu (and with Maṅgala), so the mantra reuses the repository's Rāhu bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.rahu.mantra.devanagari,
    mantraRoman: GRAHAS.rahu.mantra.roman,
    accent: GRAHAS.rahu.colour.accent,
    deity: {
      name: "हनुमान",
      epithet: "Hanumān, the vanara hero",
      icon: "mace",
    },
    cells: [],
  },
  "mangal": {
    id: "mangal",
    title: "Mangal Yantra",
    sanskritTitle: "मंगल यन्त्र",
    sourceNote:
      "Traditional Maṅgala yantra built on the repository's 5x5 Maṅgala magic square; mantra reuses the repository's Maṅgala bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.mars.mantra.devanagari,
    mantraRoman: GRAHAS.mars.mantra.roman,
    accent: GRAHAS.mars.colour.accent,
    deity: {
      name: "भौम",
      epithet: "Bhauma, the warrior",
      icon: "spear",
    },
    cells: [],
  },
  "mahakaleshwar": {
    id: "mahakaleshwar",
    title: "Mahakaleshwar Yantra",
    sanskritTitle: "महाकालेश्वर यन्त्र",
    sourceNote:
      "Traditional Mahākāleśvara yantra, traditionally associated with Śani; mantra reuses the repository's Śani bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.saturn.mantra.devanagari,
    mantraRoman: GRAHAS.saturn.mantra.roman,
    accent: GRAHAS.saturn.colour.accent,
    deity: {
      name: "महाकालेश्वर",
      epithet: "Mahākāleśvara, lord of time",
      icon: "trident",
    },
    cells: [],
  },
  "kubera": {
    id: "kubera",
    title: "Kubera Yantra",
    sanskritTitle: "कुबेर यन्त्र",
    sourceNote:
      "Traditional Kubera yantra of the treasury, traditionally associated with Śukra; mantra reuses the repository's Śukra bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.venus.mantra.devanagari,
    mantraRoman: GRAHAS.venus.mantra.roman,
    accent: GRAHAS.venus.colour.accent,
    deity: {
      name: "कुबेर",
      epithet: "Kubera, lord of the treasury",
      icon: "scales",
    },
    cells: [],
  },
  "guru": {
    id: "guru",
    title: "Guru Yantra",
    sanskritTitle: "गुरु यन्त्र",
    sourceNote:
      "Traditional Guru (Bṛhaspati) yantra built on the repository's 4x4 Guru magic square; mantra reuses the repository's Guru bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.jupiter.mantra.devanagari,
    mantraRoman: GRAHAS.jupiter.mantra.roman,
    accent: GRAHAS.jupiter.colour.accent,
    deity: {
      name: GRAHAS.jupiter.devanagari,
      epithet: "Bṛhaspati, teacher of the devas",
      icon: "lotus",
    },
    cells: [],
  },
  "shukra": {
    id: "shukra",
    title: "Shukra Yantra",
    sanskritTitle: "शुक्र यन्त्र",
    sourceNote:
      "Traditional Śukra yantra built on the repository's 7x7 Śukra magic square; mantra reuses the repository's Śukra bīja mantra. Symbolic diagram, no remedy or reading claims.",
    mantraDevanagari: GRAHAS.venus.mantra.devanagari,
    mantraRoman: GRAHAS.venus.mantra.roman,
    accent: GRAHAS.venus.colour.accent,
    deity: {
      name: GRAHAS.venus.devanagari,
      epithet: "Śukra, the bright graha",
      icon: "scales",
    },
    cells: [],
  },
};

const AREA_YANTRA_BY_LIFE_AREA: Record<LifeArea, YantraId> = {
  career: "guru",
  wealth: "kubera",
  relationships: "shukra",
  health: "mahakaleshwar",
  education: "guru",
  spiritual: "sri-yantra",
  protection: "hanuman",
  family: "navagraha",
};

export const AREA_YANTRA: Record<string, YantraId> = AREA_YANTRA_BY_LIFE_AREA;

export function yantraForArea(area: string): YantraId {
  return AREA_YANTRA[area] ?? "navagraha";
}

export const YANTRA_SOURCE_NOTES: Record<YantraId, string> = {
  "navagraha":
    "Traditional 3x3 Navagraha directional arrangement (Sūrya central, eight grahas in the eight directions). Decorative symbolic diagram, no reading and no remedy claims.",
  "sri-yantra":
    "Traditional Śrī Yantra (śrī-cakra) geometry. Decorative symbolic diagram, no reading and no remedy claims.",
  "shani":
    "Traditional Śani yantra built on the repository's 3x3 Śani magic square. Decorative symbolic diagram, no reading and no remedy claims.",
  "hanuman":
    "Traditional Bālā-Hanumān protective yantra, traditionally associated with Rāhu. Decorative symbolic diagram, no reading and no remedy claims.",
  "mangal":
    "Traditional Maṅgala yantra built on the repository's 5x5 Maṅgala magic square. Decorative symbolic diagram, no reading and no remedy claims.",
  "mahakaleshwar":
    "Traditional Mahākāleśvara yantra, traditionally associated with Śani. Decorative symbolic diagram, no reading and no remedy claims.",
  "kubera":
    "Traditional Kubera yantra of the treasury, traditionally associated with Śukra. Decorative symbolic diagram, no reading and no remedy claims.",
  "guru":
    "Traditional Guru (Bṛhaspati) yantra built on the repository's 4x4 Guru magic square. Decorative symbolic diagram, no reading and no remedy claims.",
  "shukra":
    "Traditional Śukra yantra built on the repository's 7x7 Śukra magic square. Decorative symbolic diagram, no reading and no remedy claims.",
};