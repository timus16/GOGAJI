import {
  FACE_FEATURE_SPECS,
  FACE_READING_CAVEAT,
  FACE_READING_DISCLAIMER,
  FACE_SIGN_PROFILES,
  FACE_SIGN_RULES,
} from "~/content/face-morphysm";
import type {
  FaceFeatureKey,
  FaceSign,
  FaceSignProfile,
} from "~/content/face-morphysm";

export interface FaceLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface FaceFeatureReading {
  key: FaceFeatureKey;
  label: string;
  value: number;
  reading: string;
  description: string;
}

export interface FaceSignScore {
  sign: FaceSign;
  score: number;
  zone: string;
  traits: string[];
  accent: string;
}

export interface FaceReading {
  features: FaceFeatureReading[];
  signs: FaceSignScore[];
  dominant: FaceSignScore;
  runnerUp: FaceSignScore | null;
  summary: string;
  disclaimer: string;
  caveat: string;
}

const LANDMARK = {
  FOREHEAD_TOP: 10,
  MID_BRIDGE: 168,
  NOSE_BRIDGE: 6,
  CHIN: 152,
  CHIN_UPPER: 175,
  CHIN_FALLBACK: 199,
  CHEEK_LEFT: 234,
  CHEEK_RIGHT: 454,
  CHEEK_LEFT_REAR: 425,
  CHEEK_RIGHT_REAR: 205,
  FOREHEAD_CORNER_LEFT: 127,
  FOREHEAD_CORNER_RIGHT: 356,
  INNER_BROW_RIGHT: 105,
  INNER_BROW_LEFT: 334,
  BROW_OUTER_RIGHT: 70,
  BROW_ARCH_RIGHT: 63,
  BROW_OUTER_LEFT: 293,
  EYE_OUTER_RIGHT: 33,
  EYE_INNER_RIGHT: 133,
  EYE_OUTER_LEFT: 362,
  EYE_INNER_LEFT: 263,
  NOSE_TIP: 1,
  NOSE_WING_RIGHT: 129,
  NOSE_WING_LEFT: 358,
  MOUTH_CORNER_RIGHT: 61,
  MOUTH_CORNER_LEFT: 291,
  UPPER_LIP: 13,
  LOWER_LIP: 14,
  JAW_RIGHT: 172,
  JAW_LEFT: 397,
} as const;

const LANDMARK_LABELS: Readonly<Record<number, string>> = {
  [LANDMARK.FOREHEAD_TOP]: "forehead top",
  [LANDMARK.NOSE_BRIDGE]: "nose bridge",
  [LANDMARK.CHIN]: "chin",
  [LANDMARK.CHEEK_LEFT]: "left cheek",
  [LANDMARK.CHEEK_RIGHT]: "right cheek",
  [LANDMARK.CHEEK_LEFT_REAR]: "left upper cheek",
  [LANDMARK.CHEEK_RIGHT_REAR]: "right upper cheek",
  [LANDMARK.FOREHEAD_CORNER_LEFT]: "left forehead corner",
  [LANDMARK.FOREHEAD_CORNER_RIGHT]: "right forehead corner",
  [LANDMARK.INNER_BROW_RIGHT]: "right inner brow",
  [LANDMARK.INNER_BROW_LEFT]: "left inner brow",
  [LANDMARK.BROW_OUTER_RIGHT]: "right outer brow",
  [LANDMARK.BROW_ARCH_RIGHT]: "right brow arch",
  [LANDMARK.BROW_OUTER_LEFT]: "left outer brow",
  [LANDMARK.EYE_OUTER_RIGHT]: "right outer eye",
  [LANDMARK.EYE_INNER_RIGHT]: "right inner eye",
  [LANDMARK.EYE_OUTER_LEFT]: "left outer eye",
  [LANDMARK.EYE_INNER_LEFT]: "left inner eye",
  [LANDMARK.NOSE_TIP]: "nose tip",
  [LANDMARK.NOSE_WING_RIGHT]: "right nose wing",
  [LANDMARK.NOSE_WING_LEFT]: "left nose wing",
  [LANDMARK.MOUTH_CORNER_RIGHT]: "right mouth corner",
  [LANDMARK.MOUTH_CORNER_LEFT]: "left mouth corner",
  [LANDMARK.UPPER_LIP]: "upper lip",
  [LANDMARK.LOWER_LIP]: "lower lip",
  [LANDMARK.JAW_RIGHT]: "right jaw",
  [LANDMARK.JAW_LEFT]: "left jaw",
};

const REQUIRED_LANDMARK_INDICES = [
  LANDMARK.FOREHEAD_TOP,
  LANDMARK.NOSE_BRIDGE,
  LANDMARK.CHIN,
  LANDMARK.CHEEK_LEFT,
  LANDMARK.CHEEK_RIGHT,
  LANDMARK.CHEEK_LEFT_REAR,
  LANDMARK.CHEEK_RIGHT_REAR,
  LANDMARK.FOREHEAD_CORNER_LEFT,
  LANDMARK.FOREHEAD_CORNER_RIGHT,
  LANDMARK.INNER_BROW_RIGHT,
  LANDMARK.INNER_BROW_LEFT,
  LANDMARK.BROW_OUTER_RIGHT,
  LANDMARK.BROW_ARCH_RIGHT,
  LANDMARK.BROW_OUTER_LEFT,
  LANDMARK.EYE_OUTER_RIGHT,
  LANDMARK.EYE_INNER_RIGHT,
  LANDMARK.EYE_OUTER_LEFT,
  LANDMARK.EYE_INNER_LEFT,
  LANDMARK.NOSE_TIP,
  LANDMARK.NOSE_WING_RIGHT,
  LANDMARK.NOSE_WING_LEFT,
  LANDMARK.MOUTH_CORNER_RIGHT,
  LANDMARK.MOUTH_CORNER_LEFT,
  LANDMARK.UPPER_LIP,
  LANDMARK.LOWER_LIP,
  LANDMARK.JAW_RIGHT,
  LANDMARK.JAW_LEFT,
] as const;

const MAX_BROW_TILT_DEGREES = 30;
const FACE_ROUNDNESS_RANGE = [0.45, 1.35] as const;
const FACE_LENGTH_RANGE = [
  1 / FACE_ROUNDNESS_RANGE[1],
  1 / FACE_ROUNDNESS_RANGE[0],
] as const;

export const FACE_FEATURE_RANGES: Record<
  FaceFeatureKey,
  readonly [number, number]
> = {
  faceLength: FACE_LENGTH_RANGE,
  foreheadHeight: [0.1, 0.45],
  foreheadWidth: [0.4, 0.85],
  browSpacing: [0.2, 0.65],
  browTilt: [-1, 1],
  eyeSize: [0.06, 0.28],
  eyeSpacing: [0.25, 0.62],
  noseLength: [0.1, 0.48],
  noseWidth: [0.1, 0.36],
  mouthWidth: [0.14, 0.52],
  lipFullness: [0.03, 0.3],
  jawWidth: [0.45, 1.05],
  chinLength: [0.03, 0.26],
  cheekProminence: [0.25, 0.8],
  faceRoundness: FACE_ROUNDNESS_RANGE,
};

function validatePoint(point: FaceLandmark, index: number): FaceLandmark {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) {
    throw new Error(
      `Face analysis landmark ${index} (${LANDMARK_LABELS[index] ?? "reference point"}) has invalid coordinates.`,
    );
  }
  return point;
}

function validateLandmarks(landmarks: readonly FaceLandmark[]): void {
  for (const index of REQUIRED_LANDMARK_INDICES) {
    const point = landmarks[index];
    if (!point) {
      throw new Error(
        `Face analysis requires landmark ${index} (${LANDMARK_LABELS[index] ?? "reference point"}); received ${landmarks.length} landmarks.`,
      );
    }
    validatePoint(point, index);
  }
}

function pointAt(
  landmarks: readonly FaceLandmark[],
  index: number,
): FaceLandmark {
  const point = landmarks[index];
  if (!point) {
    throw new Error(
      `Face analysis requires landmark ${index} (${LANDMARK_LABELS[index] ?? "reference point"}); received ${landmarks.length} landmarks.`,
    );
  }
  return validatePoint(point, index);
}

function optionalPointAt(
  landmarks: readonly FaceLandmark[],
  index: number,
): FaceLandmark | null {
  const point = landmarks[index];
  return point ? validatePoint(point, index) : null;
}

function distance(start: FaceLandmark, end: FaceLandmark): number {
  const value = Math.hypot(end.x - start.x, end.y - start.y);
  if (!Number.isFinite(value)) {
    throw new Error(
      "Face analysis encountered a non-finite landmark distance.",
    );
  }
  return value;
}

function ratio(numerator: number, denominator: number, label: string): number {
  if (
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator <= 0
  ) {
    throw new Error(
      `Face analysis cannot compute ${label} from an invalid distance.`,
    );
  }
  const value = numerator / denominator;
  if (!Number.isFinite(value)) {
    throw new Error(`Face analysis cannot compute ${label} as a finite ratio.`);
  }
  return value;
}

function mean(left: number, right: number): number {
  return (left + right) / 2;
}

function roundFeature(value: number): number {
  const rounded = Math.round(value * 10_000) / 10_000;
  if (!Number.isFinite(rounded)) {
    throw new Error("Face analysis cannot round a non-finite feature value.");
  }
  return Object.is(rounded, -0) ? 0 : rounded;
}

function segmentAngleDegrees(start: FaceLandmark, end: FaceLandmark): number {
  const horizontal = end.x - start.x;
  const vertical = end.y - start.y;
  if (horizontal === 0 && vertical === 0) {
    throw new Error("Face analysis cannot measure a zero-length brow segment.");
  }
  const angle = Math.atan2(vertical, horizontal) * (180 / Math.PI);
  if (angle > 90) {
    return angle - 180;
  }
  if (angle < -90) {
    return angle + 180;
  }
  return angle;
}

export function extractFaceFeatures(
  landmarks: readonly FaceLandmark[],
): Record<FaceFeatureKey, number> {
  validateLandmarks(landmarks);

  const foreheadTop = pointAt(landmarks, LANDMARK.FOREHEAD_TOP);
  const noseBridge = pointAt(landmarks, LANDMARK.NOSE_BRIDGE);
  const midBridge =
    optionalPointAt(landmarks, LANDMARK.MID_BRIDGE) ?? noseBridge;
  const chin = pointAt(landmarks, LANDMARK.CHIN);
  const cheekLeft = pointAt(landmarks, LANDMARK.CHEEK_LEFT);
  const cheekRight = pointAt(landmarks, LANDMARK.CHEEK_RIGHT);
  const cheekLeftRear = pointAt(landmarks, LANDMARK.CHEEK_LEFT_REAR);
  const cheekRightRear = pointAt(landmarks, LANDMARK.CHEEK_RIGHT_REAR);
  const foreheadCornerLeft = pointAt(landmarks, LANDMARK.FOREHEAD_CORNER_LEFT);
  const foreheadCornerRight = pointAt(
    landmarks,
    LANDMARK.FOREHEAD_CORNER_RIGHT,
  );
  const innerBrowRight = pointAt(landmarks, LANDMARK.INNER_BROW_RIGHT);
  const innerBrowLeft = pointAt(landmarks, LANDMARK.INNER_BROW_LEFT);
  const browOuterRight = pointAt(landmarks, LANDMARK.BROW_OUTER_RIGHT);
  const browOuterLeft = pointAt(landmarks, LANDMARK.BROW_OUTER_LEFT);
  const eyeOuterRight = pointAt(landmarks, LANDMARK.EYE_OUTER_RIGHT);
  const eyeInnerRight = pointAt(landmarks, LANDMARK.EYE_INNER_RIGHT);
  const eyeOuterLeft = pointAt(landmarks, LANDMARK.EYE_OUTER_LEFT);
  const eyeInnerLeft = pointAt(landmarks, LANDMARK.EYE_INNER_LEFT);
  const noseTip = pointAt(landmarks, LANDMARK.NOSE_TIP);
  const noseWingRight = pointAt(landmarks, LANDMARK.NOSE_WING_RIGHT);
  const noseWingLeft = pointAt(landmarks, LANDMARK.NOSE_WING_LEFT);
  const mouthCornerRight = pointAt(landmarks, LANDMARK.MOUTH_CORNER_RIGHT);
  const mouthCornerLeft = pointAt(landmarks, LANDMARK.MOUTH_CORNER_LEFT);
  const upperLip = pointAt(landmarks, LANDMARK.UPPER_LIP);
  const lowerLip = pointAt(landmarks, LANDMARK.LOWER_LIP);
  const jawRight = pointAt(landmarks, LANDMARK.JAW_RIGHT);
  const jawLeft = pointAt(landmarks, LANDMARK.JAW_LEFT);

  const faceWidth = distance(cheekLeft, cheekRight);
  const faceHeight = distance(foreheadTop, chin);
  const faceLength = ratio(faceHeight, faceWidth, "face length");
  const foreheadHeight = ratio(
    distance(foreheadTop, midBridge),
    faceHeight,
    "forehead height",
  );
  const foreheadWidth = ratio(
    distance(foreheadCornerLeft, foreheadCornerRight),
    faceWidth,
    "forehead width",
  );
  const browSpacing = ratio(
    distance(innerBrowRight, innerBrowLeft),
    faceWidth,
    "brow spacing",
  );
  const browTiltDifference =
    Math.abs(segmentAngleDegrees(browOuterRight, innerBrowRight)) -
    Math.abs(segmentAngleDegrees(browOuterLeft, innerBrowLeft));
  const browTilt = Math.min(
    1,
    Math.max(-1, browTiltDifference / MAX_BROW_TILT_DEGREES),
  );
  const eyeSize = ratio(
    mean(
      distance(eyeOuterRight, eyeInnerRight),
      distance(eyeOuterLeft, eyeInnerLeft),
    ),
    faceWidth,
    "eye size",
  );
  const eyeSpacing = ratio(
    distance(eyeInnerRight, eyeInnerLeft),
    faceWidth,
    "eye spacing",
  );
  const noseLength = ratio(
    distance(midBridge, noseTip),
    faceHeight,
    "nose length",
  );
  const noseWidth = ratio(
    distance(noseWingRight, noseWingLeft),
    faceWidth,
    "nose width",
  );
  const mouthWidth = ratio(
    distance(mouthCornerRight, mouthCornerLeft),
    faceWidth,
    "mouth width",
  );
  const lipFullness = ratio(
    distance(upperLip, lowerLip),
    faceWidth,
    "lip fullness",
  );
  const jawWidth = ratio(distance(jawRight, jawLeft), faceWidth, "jaw width");

  const chinAnchor =
    optionalPointAt(landmarks, LANDMARK.CHIN_UPPER) ??
    pointAt(landmarks, LANDMARK.CHIN_FALLBACK);
  const chinLength = ratio(
    distance(chin, chinAnchor),
    faceHeight,
    "chin length",
  );
  const cheekProminence = ratio(
    mean(
      distance(cheekLeft, cheekLeftRear),
      distance(cheekRight, cheekRightRear),
    ),
    faceWidth,
    "cheek prominence",
  );
  const faceRoundness = ratio(faceWidth, faceHeight, "face roundness");

  return {
    faceLength: roundFeature(faceLength),
    foreheadHeight: roundFeature(foreheadHeight),
    foreheadWidth: roundFeature(foreheadWidth),
    browSpacing: roundFeature(browSpacing),
    browTilt: roundFeature(browTilt),
    eyeSize: roundFeature(eyeSize),
    eyeSpacing: roundFeature(eyeSpacing),
    noseLength: roundFeature(noseLength),
    noseWidth: roundFeature(noseWidth),
    mouthWidth: roundFeature(mouthWidth),
    lipFullness: roundFeature(lipFullness),
    jawWidth: roundFeature(jawWidth),
    chinLength: roundFeature(chinLength),
    cheekProminence: roundFeature(cheekProminence),
    faceRoundness: roundFeature(faceRoundness),
  };
}

export function describeFaceFeature(
  key: FaceFeatureKey,
  value: number,
): string {
  if (!Number.isFinite(value)) {
    throw new Error(
      `Face analysis cannot describe ${key} with a non-finite value.`,
    );
  }
  const spec = FACE_FEATURE_SPECS.find((candidate) => candidate.key === key);
  if (!spec) {
    throw new Error(`Unknown face feature: ${key}.`);
  }
  const range = FACE_FEATURE_RANGES[key];
  if (!range) {
    throw new Error(`No plausible range is defined for face feature: ${key}.`);
  }
  const [minimum, maximum] = range;
  const position = Math.min(
    1,
    Math.max(0, (value - minimum) / (maximum - minimum)),
  );
  if (position <= 1 / 3) {
    return spec.lowLabel;
  }
  if (position >= 2 / 3) {
    return spec.highLabel;
  }
  return spec.middleLabel ?? `${spec.lowLabel} to ${spec.highLabel}`;
}

function buildSignScore(sign: FaceSign, score: number): FaceSignScore {
  const profile: FaceSignProfile = FACE_SIGN_PROFILES[sign];
  return {
    sign,
    score,
    zone: profile.zone,
    traits: [...profile.traits],
    accent: profile.accent,
  };
}

function signName(sign: FaceSign): string {
  return sign.charAt(0).toUpperCase() + sign.slice(1);
}

function buildSummary(
  dominant: FaceSignScore,
  runnerUp: FaceSignScore | null,
): string {
  if (!runnerUp) {
    return `Your proportions read closest to ${signName(dominant.sign)} (${dominant.zone}).`;
  }
  return `Your proportions read closest to ${signName(dominant.sign)} (${dominant.zone}), with ${signName(runnerUp.sign)} second (${runnerUp.zone}).`;
}

export function readFace(landmarks: readonly FaceLandmark[]): FaceReading {
  const features = extractFaceFeatures(landmarks);
  const featureReadings = FACE_FEATURE_SPECS.map((spec) => {
    const value = features[spec.key];
    return {
      key: spec.key,
      label: spec.label,
      value,
      reading: describeFaceFeature(spec.key, value),
      description: spec.description,
    };
  });

  const totals = new Map<FaceSign, number>();
  for (const rule of FACE_SIGN_RULES) {
    if (
      !Number.isFinite(rule.ideal) ||
      !Number.isFinite(rule.tolerance) ||
      rule.tolerance <= 0
    ) {
      throw new Error(
        `Face analysis contains an invalid scoring rule for ${rule.sign}.`,
      );
    }
    const value = features[rule.feature];
    const score =
      rule.weight *
      Math.max(0, 1 - Math.abs(value - rule.ideal) / rule.tolerance);
    totals.set(rule.sign, (totals.get(rule.sign) ?? 0) + score);
  }

  const profileOrder = Object.keys(FACE_SIGN_PROFILES) as FaceSign[];
  const signs = profileOrder.map((sign) =>
    buildSignScore(sign, totals.get(sign) ?? 0),
  );
  signs.sort((left, right) => {
    const scoreDifference = right.score - left.score;
    if (scoreDifference !== 0) {
      return scoreDifference;
    }
    return profileOrder.indexOf(left.sign) - profileOrder.indexOf(right.sign);
  });

  const dominant = signs[0];
  if (!dominant) {
    throw new Error("Face analysis could not determine a dominant sign.");
  }
  const runnerUp = signs[1] ?? null;

  return {
    features: featureReadings,
    signs,
    dominant,
    runnerUp,
    summary: buildSummary(dominant, runnerUp),
    disclaimer: FACE_READING_DISCLAIMER,
    caveat: FACE_READING_CAVEAT,
  };
}
