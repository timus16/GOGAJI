import { GRAHAS, RASHIS } from "./vedic-mapping";

export type FaceSign =
  | "aries"
  | "taurus"
  | "gemini"
  | "cancer"
  | "leo"
  | "virgo"
  | "libra"
  | "scorpio"
  | "sagittarius"
  | "capricorn"
  | "aquarius"
  | "pisces";

export type FaceFeatureKey =
  | "faceLength"
  | "foreheadHeight"
  | "foreheadWidth"
  | "browSpacing"
  | "browTilt"
  | "eyeSize"
  | "eyeSpacing"
  | "noseLength"
  | "noseWidth"
  | "mouthWidth"
  | "lipFullness"
  | "jawWidth"
  | "chinLength"
  | "cheekProminence"
  | "faceRoundness";

export interface FaceFeatureSpec {
  key: FaceFeatureKey;
  label: string;
  description: string;
  lowLabel: string;
  highLabel: string;
  middleLabel?: string;
}

export interface FaceSignRule {
  sign: FaceSign;
  feature: FaceFeatureKey;
  ideal: number;
  tolerance: number;
  weight: number;
}

export interface FaceSignProfile {
  sign: FaceSign;
  zone: string;
  traits: string[];
  accent: string;
  sourceNote: string;
}

export const FACE_FEATURE_SPECS: FaceFeatureSpec[] = [
  {
    key: "faceLength",
    label: "Face length",
    description: "The vertical proportion from the forehead to the chin.",
    lowLabel: "rounded",
    highLabel: "long and tapered",
  },
  {
    key: "foreheadHeight",
    label: "Forehead height",
    description: "The vertical space between the hairline and the brow.",
    lowLabel: "low",
    highLabel: "high and open",
  },
  {
    key: "foreheadWidth",
    label: "Forehead width",
    description: "The horizontal span of the forehead between the temples.",
    lowLabel: "narrow",
    highLabel: "broad",
  },
  {
    key: "browSpacing",
    label: "Brow spacing",
    description: "The distance between the inner ends of the eyebrows.",
    lowLabel: "close-set",
    highLabel: "wide-set",
  },
  {
    key: "browTilt",
    label: "Brow tilt",
    description: "The average inclination angle of the eyebrows from inner corner to outer tail.",
    lowLabel: "downward-sloping",
    highLabel: "upturned",
    middleLabel: "level brows",
  },
  {
    key: "eyeSize",
    label: "Eye size",
    description: "The visible area and openness of the eyes.",
    lowLabel: "small and narrow",
    highLabel: "large and open",
  },
  {
    key: "eyeSpacing",
    label: "Eye spacing",
    description: "The distance between the centres of the eyes.",
    lowLabel: "close-set",
    highLabel: "wide-set",
  },
  {
    key: "noseLength",
    label: "Nose length",
    description: "The vertical proportion of the nose from bridge to base.",
    lowLabel: "short",
    highLabel: "long and prominent",
  },
  {
    key: "noseWidth",
    label: "Nose width",
    description: "The breadth of the nose across its base.",
    lowLabel: "narrow",
    highLabel: "broad",
  },
  {
    key: "mouthWidth",
    label: "Mouth width",
    description: "The horizontal span of the mouth.",
    lowLabel: "narrow",
    highLabel: "broad",
  },
  {
    key: "lipFullness",
    label: "Lip fullness",
    description: "The visible volume of the upper and lower lips.",
    lowLabel: "thin",
    highLabel: "full",
  },
  {
    key: "jawWidth",
    label: "Jaw width",
    description: "The breadth of the jaw at its lower corners.",
    lowLabel: "narrow",
    highLabel: "square and broad",
  },
  {
    key: "chinLength",
    label: "Chin length",
    description: "The vertical projection of the chin below the mouth.",
    lowLabel: "short",
    highLabel: "long and defined",
  },
  {
    key: "cheekProminence",
    label: "Cheek prominence",
    description: "The forward projection of the cheekbones and upper cheeks.",
    lowLabel: "subtle",
    highLabel: "high and prominent",
  },
  {
    key: "faceRoundness",
    label: "Face roundness",
    description: "The relative softness and curvature of the facial outline.",
    lowLabel: "angular",
    highLabel: "rounded",
  },
];

export const FACE_SIGN_RULES: FaceSignRule[] = [
  {
    sign: "aries",
    feature: "foreheadWidth",
    ideal: 0.62,
    tolerance: 0.16,
    weight: 3,
  },
  {
    sign: "aries",
    feature: "foreheadHeight",
    ideal: 0.3,
    tolerance: 0.1,
    weight: 2,
  },
  {
    sign: "aries",
    feature: "browTilt",
    ideal: -0.12,
    tolerance: 0.12,
    weight: 1,
  },
  {
    sign: "taurus",
    feature: "jawWidth",
    ideal: 0.8,
    tolerance: 0.14,
    weight: 3,
  },
  {
    sign: "taurus",
    feature: "chinLength",
    ideal: 0.14,
    tolerance: 0.05,
    weight: 2,
  },
  {
    sign: "gemini",
    feature: "eyeSize",
    ideal: 0.16,
    tolerance: 0.06,
    weight: 3,
  },
  {
    sign: "gemini",
    feature: "eyeSpacing",
    ideal: 0.42,
    tolerance: 0.08,
    weight: 2,
  },
  {
    sign: "cancer",
    feature: "cheekProminence",
    ideal: 0.56,
    tolerance: 0.1,
    weight: 3,
  },
  {
    sign: "cancer",
    feature: "faceRoundness",
    ideal: 1.15,
    tolerance: 0.25,
    weight: 2,
  },
  {
    sign: "leo",
    feature: "foreheadHeight",
    ideal: 0.33,
    tolerance: 0.09,
    weight: 3,
  },
  {
    sign: "leo",
    feature: "faceLength",
    ideal: 1.75,
    tolerance: 0.3,
    weight: 2,
  },
  {
    sign: "virgo",
    feature: "mouthWidth",
    ideal: 0.3,
    tolerance: 0.08,
    weight: 2,
  },
  {
    sign: "virgo",
    feature: "noseLength",
    ideal: 0.3,
    tolerance: 0.07,
    weight: 2,
  },
  {
    sign: "libra",
    feature: "chinLength",
    ideal: 0.1,
    tolerance: 0.05,
    weight: 3,
  },
  {
    sign: "libra",
    feature: "faceRoundness",
    ideal: 0.9,
    tolerance: 0.3,
    weight: 2,
  },
  {
    sign: "scorpio",
    feature: "browTilt",
    ideal: 0.14,
    tolerance: 0.1,
    weight: 3,
  },
  {
    sign: "scorpio",
    feature: "cheekProminence",
    ideal: 0.52,
    tolerance: 0.1,
    weight: 2,
  },
  {
    sign: "sagittarius",
    feature: "noseLength",
    ideal: 0.34,
    tolerance: 0.08,
    weight: 3,
  },
  {
    sign: "sagittarius",
    feature: "noseWidth",
    ideal: 0.22,
    tolerance: 0.07,
    weight: 2,
  },
  {
    sign: "capricorn",
    feature: "jawWidth",
    ideal: 0.78,
    tolerance: 0.14,
    weight: 3,
  },
  {
    sign: "capricorn",
    feature: "faceLength",
    ideal: 1.6,
    tolerance: 0.3,
    weight: 2,
  },
  {
    sign: "aquarius",
    feature: "browSpacing",
    ideal: 0.44,
    tolerance: 0.08,
    weight: 2,
  },
  {
    sign: "aquarius",
    feature: "faceLength",
    ideal: 1.4,
    tolerance: 0.35,
    weight: 2,
  },
  {
    sign: "pisces",
    feature: "eyeSize",
    ideal: 0.17,
    tolerance: 0.06,
    weight: 2,
  },
  {
    sign: "pisces",
    feature: "mouthWidth",
    ideal: 0.38,
    tolerance: 0.1,
    weight: 2,
  },
];

export const FACE_SIGN_PROFILES: Record<FaceSign, FaceSignProfile> = {
  aries: {
    sign: "aries",
    zone: "Forehead and eyebrows",
    traits: [
      "direct gaze",
      "quick to initiate",
      "forward-leaning energy",
      "angular definition",
    ],
    accent: GRAHAS[RASHIS[0].lord].colour.accent,
    sourceNote:
      "Modern reference for Aries facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/aries",
  },
  taurus: {
    sign: "taurus",
    zone: "Neck and lower jaw",
    traits: [
      "steady gaze",
      "patient bearing",
      "firm lower face",
      "grounded presence",
    ],
    accent: GRAHAS[RASHIS[1].lord].colour.accent,
    sourceNote:
      "Modern reference for Taurus facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/taurus",
  },
  gemini: {
    sign: "gemini",
    zone: "Eyes",
    traits: [
      "quick, mobile eyes",
      "expressive brows",
      "alert expression",
      "restless attention",
    ],
    accent: GRAHAS[RASHIS[2].lord].colour.accent,
    sourceNote:
      "Modern reference for Gemini facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/gemini",
  },
  cancer: {
    sign: "cancer",
    zone: "Cheeks and nose",
    traits: [
      "soft, receptive features",
      "rounded midface",
      "expressive cheeks",
      "tender expression",
    ],
    accent: GRAHAS[RASHIS[3].lord].colour.accent,
    sourceNote:
      "Modern reference for Cancer facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/cancer",
  },
  leo: {
    sign: "leo",
    zone: "Hair and head",
    traits: [
      "full or lifted hairline",
      "commanding gaze",
      "strong upper-face presence",
      "dignified bearing",
    ],
    accent: GRAHAS[RASHIS[4].lord].colour.accent,
    sourceNote:
      "Modern reference for Leo facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/leo",
  },
  virgo: {
    sign: "virgo",
    zone: "Nose and mouth",
    traits: [
      "fine detail around the nose",
      "neat mouth",
      "reserved expression",
      "composed features",
    ],
    accent: GRAHAS[RASHIS[5].lord].colour.accent,
    sourceNote:
      "Modern reference for Virgo facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/virgo",
  },
  libra: {
    sign: "libra",
    zone: "Chin",
    traits: [
      "balanced lower face",
      "refined chin",
      "symmetrical expression",
      "gentle poise",
    ],
    accent: GRAHAS[RASHIS[6].lord].colour.accent,
    sourceNote:
      "Modern reference for Libra facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/libra",
  },
  scorpio: {
    sign: "scorpio",
    zone: "Facial bones and brow ridge",
    traits: [
      "pronounced brow ridge",
      "intense gaze",
      "strong cheek structure",
      "guarded expression",
    ],
    accent: GRAHAS[RASHIS[7].lord].colour.accent,
    sourceNote:
      "Modern reference for Scorpio facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/scorpio",
  },
  sagittarius: {
    sign: "sagittarius",
    zone: "Nose",
    traits: [
      "prominent nose",
      "open expression",
      "lengthened midface",
      "searching gaze",
    ],
    accent: GRAHAS[RASHIS[8].lord].colour.accent,
    sourceNote:
      "Modern reference for Sagittarius facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/sagittarius",
  },
  capricorn: {
    sign: "capricorn",
    zone: "Jaw and bones",
    traits: [
      "firm jaw",
      "defined cheekbones",
      "structured lower face",
      "reserved bearing",
    ],
    accent: GRAHAS[RASHIS[9].lord].colour.accent,
    sourceNote:
      "Modern reference for Capricorn facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/capricorn",
  },
  aquarius: {
    sign: "aquarius",
    zone: "Ears and cheeks",
    traits: [
      "open ears",
      "distinctive midface",
      "observant gaze",
      "individual bearing",
    ],
    accent: GRAHAS[RASHIS[10].lord].colour.accent,
    sourceNote:
      "Modern reference for Aquarius facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/aquarius",
  },
  pisces: {
    sign: "pisces",
    zone: "Eyes and mouth",
    traits: [
      "large, soft eyes",
      "full lips",
      "gentle expression",
      "receptive presence",
    ],
    accent: GRAHAS[RASHIS[11].lord].colour.accent,
    sourceNote:
      "Modern reference for Pisces facial traits; the Cubberly-style zone labels are an interpretive taxonomy, not science — https://physiognomyapp.com/zodiac/pisces",
  },
};

export const FACE_READING_DISCLAIMER: string =
  "Face morphysm is a traditional, interpretive system - for reflection and entertainment, not science, diagnosis or prediction.";

export const FACE_READING_CAVEAT: string =
  "Lighting, camera angle and expression change the proportions this reading is based on; treat the result as one interpretation among many.";
