export type PalmHandType = "earth" | "air" | "fire" | "water";
export type PalmLineKey = "life" | "head" | "heart" | "fate";
export type PalmMountKey = "jupiter" | "saturn" | "apollo" | "mercury" | "mars" | "moon" | "venus";

export interface PalmHandTypeProfile {
  type: PalmHandType;
  label: string;
  element: string;
  traits: string[];
  sourceNote: string;
}

export interface PalmLineMeaning {
  key: PalmLineKey;
  label: string;
  short: string;
  meaning: string;
  sourceNote: string;
}

export interface PalmMountMeaning {
  key: PalmMountKey;
  label: string;
  planet: string;
  meaning: string;
  sourceNote: string;
}

export interface PalmTypeRule {
  type: PalmHandType;
  feature: "palmAspect" | "fingerSlenderness" | "fingerSpread" | "thumbAngle";
  ideal: number;
  tolerance: number;
  weight: number;
}

export const PALM_HAND_TYPE_PROFILES: Record<PalmHandType, PalmHandTypeProfile> = {
  earth: {
    type: "earth",
    label: "Earth hand",
    element: "Earth",
    traits: ["broad, square palm", "short, sturdy fingers", "grounded, steady presence", "practical, methodical attention"],
    sourceNote: "Modern elemental naming for a classical square or elementary hand shape; descriptive tradition, not science — https://www.gutenberg.org/ebooks/20480",
  },
  air: {
    type: "air",
    label: "Air hand",
    element: "Air",
    traits: ["long, slender fingers", "square-to-tapered palm", "light, animated presence", "quick, social attention"],
    sourceNote: "Modern elemental naming for a classical square or philosophic hand shape; descriptive tradition, not science — https://www.gutenberg.org/ebooks/20480",
  },
  fire: {
    type: "fire",
    label: "Fire hand",
    element: "Fire",
    traits: ["wide, angular palm", "strong, defined fingertips", "bold, energetic presence", "direct, action-oriented attention"],
    sourceNote: "Modern elemental naming for a classical spatulate hand shape; descriptive tradition, not science — https://www.gutenberg.org/ebooks/20480",
  },
  water: {
    type: "water",
    label: "Water hand",
    element: "Water",
    traits: ["broad, rounded palm", "long, soft fingers", "fluid, receptive presence", "impressionistic, feeling-led attention"],
    sourceNote: "Modern elemental naming for a classical conic or mixed hand shape; descriptive tradition, not science — https://www.gutenberg.org/ebooks/20480",
  },
};

export const PALM_LINE_MEANINGS: Record<PalmLineKey, PalmLineMeaning> = {
  life: {
    key: "life",
    label: "Life line",
    short: "deep and clear",
    meaning: "The tradition associates a long, clear, well-curved line near the thumb with steady vitality and sustained engagement; a short, faint or deeply curved line is associated with a more inward or changeable rhythm, never with a medical prognosis.",
    sourceNote: "Classical cheiromantic description of the Life line's depth, curve and length; descriptive tradition, not a health claim — https://www.gutenberg.org/ebooks/20480",
  },
  head: {
    key: "head",
    label: "Head line",
    short: "level and forward",
    meaning: "The tradition associates a clear, nearly level line across the upper palm with practical, directed thought; a downward slope is associated with imagination, while a broken or chained line indicates changing concentration rather than a fixed ability.",
    sourceNote: "Classical cheiromantic description of the Head line's position, slope and clarity; descriptive tradition, not a psychological diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  heart: {
    key: "heart",
    label: "Heart line",
    short: "curved and open",
    meaning: "The tradition associates a clear line beneath the fingers with an open, expressive emotional style; a short or shallow line is associated with reserve, while a longer, curved line is associated with warmth and feeling.",
    sourceNote: "Classical cheiromantic description of the Heart line's length, curvature and position; descriptive tradition, not a psychological diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  fate: {
    key: "fate",
    label: "Fate line",
    short: "straight and central",
    meaning: "The tradition associates a straight central line with a sense of direction and purpose; a curved line is associated with adaptability, while a faint or absent line is associated with emphasis on self-directed paths rather than a predetermined future.",
    sourceNote: "Classical cheiromantic description of the Fate line's position, direction and clarity; descriptive tradition, not a prediction — https://www.gutenberg.org/ebooks/20480",
  },
};

export const PALM_MOUNT_MEANINGS: Record<PalmMountKey, PalmMountMeaning> = {
  jupiter: {
    key: "jupiter",
    label: "Mount of Jupiter",
    planet: "Jupiter",
    meaning: "A prominent mount at the base of the index finger is traditionally associated with confidence, generosity and expansive ambition; a flat mount is associated with a more reserved use of that quality.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  saturn: {
    key: "saturn",
    label: "Mount of Saturn",
    planet: "Saturn",
    meaning: "A prominent mount at the base of the middle finger is traditionally associated with patience, discipline and seriousness; a flat mount is associated with self-reliance and reserve.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  apollo: {
    key: "apollo",
    label: "Mount of Apollo",
    planet: "Sun (Apollo)",
    meaning: "A prominent mount at the base of the ring finger is traditionally associated with creativity, recognition and warmth; a flat mount is associated with understated self-expression.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  mercury: {
    key: "mercury",
    label: "Mount of Mercury",
    planet: "Mercury",
    meaning: "A prominent mount at the base of the little finger is traditionally associated with communication, learning and dexterity; a flat mount is associated with more deliberate expression.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  mars: {
    key: "mars",
    label: "Mount of Mars",
    planet: "Mars",
    meaning: "A prominent mount below the outer thumb is traditionally associated with drive, courage and physical energy; a flat mount is associated with less openly assertive action.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  moon: {
    key: "moon",
    label: "Mount of the Moon",
    planet: "Moon",
    meaning: "A prominent mount below the outer little finger is traditionally associated with imagination, sensitivity and receptivity; a flat mount is associated with inwardness or guarded feeling.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
  venus: {
    key: "venus",
    label: "Mount of Venus",
    planet: "Venus",
    meaning: "A prominent mount at the base of the thumb is traditionally associated with affection, sensuality and ease; a flat mount is associated with reserved affection or self-possession.",
    sourceNote: "Classical mount nomenclature and planet associations; descriptive tradition, not a personality diagnosis — https://www.gutenberg.org/ebooks/20480",
  },
};

export const PALM_TYPE_RULES: PalmTypeRule[] = [
  { type: "earth", feature: "palmAspect", ideal: 1.05, tolerance: 0.25, weight: 3 },
  { type: "earth", feature: "fingerSlenderness", ideal: 0.80, tolerance: 0.12, weight: 2 },
  { type: "air", feature: "fingerSlenderness", ideal: 1.05, tolerance: 0.14, weight: 3 },
  { type: "air", feature: "palmAspect", ideal: 1.00, tolerance: 0.22, weight: 1 },
  { type: "fire", feature: "fingerSlenderness", ideal: 1.00, tolerance: 0.12, weight: 2 },
  { type: "fire", feature: "palmAspect", ideal: 0.85, tolerance: 0.18, weight: 3 },
  { type: "water", feature: "fingerSlenderness", ideal: 0.95, tolerance: 0.12, weight: 2 },
  { type: "water", feature: "palmAspect", ideal: 1.10, tolerance: 0.22, weight: 2 },
  { type: "water", feature: "fingerSpread", ideal: 0.55, tolerance: 0.15, weight: 1 },
];

export const PALM_READING_DISCLAIMER: string =
  "Samudrika is a traditional, interpretive system - for reflection and entertainment, not science, diagnosis or prediction.";

export const PALM_READING_CAVEAT: string =
  "Camera angle, hand position, lighting and photo contrast change how clearly the lines are detected; treat this as one interpretation among many.";

export const PALM_LINE_SHAPES: Record<PalmLineKey, { label: string; description: string }> = {
  life: {
    label: "Curving arc around the thumb",
    description: "A descending arc that begins near the thumb and curves around the ball of the hand; its depth, length, clarity and spacing are noted descriptively.",
  },
  head: {
    label: "Across the upper palm",
    description: "A generally horizontal line across the upper palm, often slanting downward toward the little-finger side; its start, slope, curve and breaks are noted.",
  },
  heart: {
    label: "Upper horizontal crease",
    description: "A horizontal or gently curved line beneath the fingers across the upper palm; its length, curvature, clarity and position are noted.",
  },
  fate: {
    label: "Central vertical line",
    description: "A vertical line rising through the center of the palm, sometimes bending toward the ring finger; its clarity, start point and direction are noted.",
  },
};