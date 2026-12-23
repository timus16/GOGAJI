import {
  PALM_HAND_TYPE_PROFILES,
  PALM_LINE_MEANINGS,
  PALM_MOUNT_MEANINGS,
  PALM_READING_CAVEAT,
  PALM_READING_DISCLAIMER,
  PALM_TYPE_RULES,
} from "~/content/palmistry";
import type {
  PalmHandType,
  PalmLineKey,
  PalmMountKey,
} from "~/content/palmistry";

export interface PalmLandmark {
  x: number;
  y: number;
  z: number;
}

export interface PalmRoi {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PalmFeatureReading {
  key: string;
  label: string;
  value: number;
  reading: string;
}

export interface PalmLineFinding {
  key: PalmLineKey;
  found: boolean;
  length: number;
  curvature: number;
  clarity: number;
  short: string;
  meaning: string;
}

export interface PalmMountReading {
  key: PalmMountKey;
  label: string;
  prominence: number;
  meaning: string;
}

export interface PalmReading {
  handType: PalmHandType;
  handTypeLabel: string;
  handTypeTraits: string[];
  features: PalmFeatureReading[];
  lines: PalmLineFinding[];
  mounts: PalmMountReading[];
  summary: string;
  disclaimer: string;
  caveat: string;
}

interface PalmFeatures {
  palmAspect: number;
  fingerSlenderness: number;
  fingerSpread: number;
  thumbAngle: number;
}

interface NearPixel {
  x: number;
  y: number;
  t: number;
  offset: number;
}

interface PalmSegment {
  length: number;
  curvature: number;
  clarity: number;
  angle: number;
  centroidX: number;
  centroidY: number;
  minY: number;
  maxY: number;
  votes: number;
}

interface HoughPeak {
  rho: number;
  votes: number;
  angleIndex: number;
}

interface LineShortPhrases {
  long: string;
  short: string;
  clear: string;
  broken: string;
  curved: string;
  straight: string;
}

const REQUIRED_LANDMARK_INDICES = [
  0, 2, 5, 6, 8, 9, 10, 12, 13, 14, 16, 17,
] as const;
const MAX_ANALYSIS_SIZE = 200;
const ANGLE_BINS = 180;
const RHO_BINS = 120;
const MAX_HOUGH_PEAKS = 32;
const MIN_LINE_LENGTH = 0.12;
const MIN_LINE_CLARITY = 0.22;
const EPSILON = 1e-9;
const HAND_TYPES: PalmHandType[] = ["earth", "air", "fire", "water"];
const LINE_KEYS: PalmLineKey[] = ["life", "head", "heart", "fate"];
const MOUNT_KEYS: PalmMountKey[] = [
  "jupiter",
  "saturn",
  "apollo",
  "mercury",
  "mars",
  "moon",
  "venus",
];
const LINE_SHORT_PHRASES: Record<PalmLineKey, LineShortPhrases> = {
  life: {
    long: "long and deep",
    short: "short and deep",
    clear: "clear and deep",
    broken: "broken and faint",
    curved: "deeply curved",
    straight: "straight and deep",
  },
  head: {
    long: "long and level",
    short: "short and level",
    clear: "clear and level",
    broken: "broken and faint",
    curved: "gently curved",
    straight: "straight and level",
  },
  heart: {
    long: "long and curved",
    short: "short and shallow",
    clear: "clear and open",
    broken: "broken and faint",
    curved: "openly curved",
    straight: "straight and open",
  },
  fate: {
    long: "long and central",
    short: "short and central",
    clear: "clear and central",
    broken: "broken and faint",
    curved: "gently curved",
    straight: "straight and central",
  },
};

function clamp(value: number, minimum = 0, maximum = 1): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function mean(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function round(value: number, digits = 3): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function distance(first: PalmLandmark, second: PalmLandmark): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function angleDegrees(
  first: PalmLandmark,
  second: PalmLandmark,
  third: PalmLandmark,
): number {
  const firstX = first.x - second.x;
  const firstY = first.y - second.y;
  const secondX = third.x - second.x;
  const secondY = third.y - second.y;
  const firstLength = Math.hypot(firstX, firstY);
  const secondLength = Math.hypot(secondX, secondY);
  if (firstLength <= EPSILON || secondLength <= EPSILON) {
    throw new Error(
      "Palm analysis cannot measure an angle between coincident landmarks.",
    );
  }
  const cosine = clamp(
    (firstX * secondX + firstY * secondY) / (firstLength * secondLength),
    -1,
    1,
  );
  return (Math.acos(cosine) * 180) / Math.PI;
}

function validateLandmarks(landmarks: readonly PalmLandmark[]): void {
  for (const index of REQUIRED_LANDMARK_INDICES) {
    const landmark = landmarks[index];
    if (
      !landmark ||
      !Number.isFinite(landmark.x) ||
      !Number.isFinite(landmark.y)
    ) {
      throw new Error(
        `Palm analysis requires finite coordinates for landmark ${index}.`,
      );
    }
  }
}

export function extractPalmFeatures(landmarks: readonly PalmLandmark[]): {
  palmAspect: number;
  fingerSlenderness: number;
  fingerSpread: number;
  thumbAngle: number;
} {
  validateLandmarks(landmarks);
  const palmWidth = distance(landmarks[5], landmarks[17]);
  const palmHeight = distance(landmarks[0], landmarks[9]);
  if (palmWidth <= EPSILON || palmHeight <= EPSILON) {
    throw new Error(
      "Palm analysis cannot measure coincident palm-width or palm-height landmarks.",
    );
  }
  const fingerTriples: Array<[number, number, number]> = [
    [5, 6, 8],
    [9, 10, 12],
    [13, 14, 16],
  ];
  const fingerRatios = fingerTriples.map(([mcp, pip, tip]) => {
    const denominator = distance(landmarks[mcp], landmarks[pip]);
    if (denominator <= EPSILON) {
      throw new Error(
        `Palm analysis cannot measure finger slenderness at landmark ${mcp}.`,
      );
    }
    return distance(landmarks[mcp], landmarks[tip]) / denominator;
  });
  const palmAspect = palmWidth / palmHeight;
  // Classical palm ratio: middle-finger length (9->12) relative to palm height (0->9), scale-invariant
  const middleFingerLen = distance(landmarks[9], landmarks[12]);
  const fingerSlenderness = middleFingerLen / palmHeight;
  // Fan spread angles measured with wrist (landmark 0) as the vertex
  const fingerSpread = mean([
    angleDegrees(landmarks[5], landmarks[0], landmarks[9]),
    angleDegrees(landmarks[9], landmarks[0], landmarks[13]),
    angleDegrees(landmarks[13], landmarks[0], landmarks[17]),
  ]);
  // Thumb opening angle relative to index knuckle, measured from wrist (landmark 0)
  const thumbAngle = angleDegrees(landmarks[2], landmarks[0], landmarks[5]);
  // Keep fingerRatios sanity-checked so malformed joints still throw
  void fingerRatios;
  const result = { palmAspect, fingerSlenderness, fingerSpread, thumbAngle };
  for (const value of Object.values(result)) {
    if (!Number.isFinite(value)) {
      throw new Error(
        "Palm analysis could not produce finite hand-shape features.",
      );
    }
  }
  return result;
}
function otsuThreshold(grayscale: Float32Array): number {
  const histogram = new Uint32Array(256);
  for (const value of grayscale) {
    histogram[Math.min(255, Math.max(0, Math.round(value)))] += 1;
  }
  const total = grayscale.length;
  let totalSum = 0;
  for (let value = 0; value < 256; value += 1) {
    totalSum += value * histogram[value];
  }
  let backgroundWeight = 0;
  let backgroundSum = 0;
  let bestVariance = -1;
  let threshold = 0;
  for (let value = 0; value < 256; value += 1) {
    backgroundWeight += histogram[value];
    backgroundSum += value * histogram[value];
    const foregroundWeight = total - backgroundWeight;
    if (backgroundWeight === 0 || foregroundWeight === 0) {
      continue;
    }
    const backgroundMean = backgroundSum / backgroundWeight;
    const foregroundMean = (totalSum - backgroundSum) / foregroundWeight;
    const variance =
      backgroundWeight *
      foregroundWeight *
      (backgroundMean - foregroundMean) ** 2;
    if (variance > bestVariance) {
      bestVariance = variance;
      threshold = value;
    }
  }
  return threshold;
}

function boxBlur(
  source: Float32Array,
  width: number,
  height: number,
  radius: number,
): Float32Array {
  const horizontal = new Float32Array(source.length);
  const blurred = new Float32Array(source.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let count = 0;
      for (let offset = -radius; offset <= radius; offset += 1) {
        const sampleX = Math.min(width - 1, Math.max(0, x + offset));
        sum += source[y * width + sampleX];
        count += 1;
      }
      horizontal[y * width + x] = sum / count;
    }
  }
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      let count = 0;
      for (let offset = -radius; offset <= radius; offset += 1) {
        const sampleY = Math.min(height - 1, Math.max(0, y + offset));
        sum += horizontal[sampleY * width + x];
        count += 1;
      }
      blurred[y * width + x] = sum / count;
    }
  }
  return blurred;
}

function cropAndDownscale(
  image: ImageData,
  roi: PalmRoi,
): { grayscale: Float32Array; width: number; height: number } {
  const x0 = Math.max(0, Math.floor(roi.x));
  const y0 = Math.max(0, Math.floor(roi.y));
  const x1 = Math.min(image.width, Math.ceil(roi.x + roi.width));
  const y1 = Math.min(image.height, Math.ceil(roi.y + roi.height));
  const cropWidth = x1 - x0;
  const cropHeight = y1 - y0;
  if (cropWidth <= 0 || cropHeight <= 0) {
    return { grayscale: new Float32Array(0), width: 0, height: 0 };
  }
  const scale = Math.min(
    1,
    MAX_ANALYSIS_SIZE / cropWidth,
    MAX_ANALYSIS_SIZE / cropHeight,
  );
  const width = Math.max(1, Math.floor(cropWidth * scale));
  const height = Math.max(1, Math.floor(cropHeight * scale));
  const grayscale = new Float32Array(width * height);
  for (let targetY = 0; targetY < height; targetY += 1) {
    const sourceY0 = y0 + Math.floor((targetY * cropHeight) / height);
    const sourceY1 =
      y0 +
      Math.max(
        sourceY0 - y0 + 1,
        Math.ceil(((targetY + 1) * cropHeight) / height),
      );
    for (let targetX = 0; targetX < width; targetX += 1) {
      const sourceX0 = x0 + Math.floor((targetX * cropWidth) / width);
      const sourceX1 =
        x0 +
        Math.max(
          sourceX0 - x0 + 1,
          Math.ceil(((targetX + 1) * cropWidth) / width),
        );
      let sum = 0;
      let count = 0;
      for (let sourceY = sourceY0; sourceY < sourceY1; sourceY += 1) {
        for (let sourceX = sourceX0; sourceX < sourceX1; sourceX += 1) {
          const offset = (sourceY * image.width + sourceX) * 4;
          sum +=
            0.299 * image.data[offset] +
            0.587 * image.data[offset + 1] +
            0.114 * image.data[offset + 2];
          count += 1;
        }
      }
      grayscale[targetY * width + targetX] = count > 0 ? sum / count : 255;
    }
  }
  return { grayscale, width, height };
}

function lineBounds(
  centerX: number,
  centerY: number,
  directionX: number,
  directionY: number,
  width: number,
  height: number,
): { minimum: number; maximum: number } | null {
  let minimum = -Infinity;
  let maximum = Infinity;
  const maxX = Math.max(0, width - 1);
  const maxY = Math.max(0, height - 1);
  if (Math.abs(directionX) <= EPSILON) {
    if (centerX < 0 || centerX > maxX) {
      return null;
    }
  } else {
    const first = (0 - centerX) / directionX;
    const second = (maxX - centerX) / directionX;
    minimum = Math.max(minimum, Math.min(first, second));
    maximum = Math.min(maximum, Math.max(first, second));
  }
  if (Math.abs(directionY) <= EPSILON) {
    if (centerY < 0 || centerY > maxY) {
      return null;
    }
  } else {
    const first = (0 - centerY) / directionY;
    const second = (maxY - centerY) / directionY;
    minimum = Math.max(minimum, Math.min(first, second));
    maximum = Math.min(maximum, Math.max(first, second));
  }
  if (
    !Number.isFinite(minimum) ||
    !Number.isFinite(maximum) ||
    maximum < minimum
  ) {
    return null;
  }
  return { minimum, maximum };
}

function nearLinePixels(
  mask: Uint8Array,
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  directionX: number,
  directionY: number,
  normalX: number,
  normalY: number,
  band: number,
): { pixels: NearPixel[]; minimum: number; maximum: number } | null {
  const bounds = lineBounds(
    centerX,
    centerY,
    directionX,
    directionY,
    width,
    height,
  );
  if (!bounds) {
    return null;
  }
  const pixels: NearPixel[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x] === 0) {
        continue;
      }
      const offsetX = x - centerX;
      const offsetY = y - centerY;
      const t = offsetX * directionX + offsetY * directionY;
      const offset = offsetX * normalX + offsetY * normalY;
      if (
        t >= bounds.minimum &&
        t <= bounds.maximum &&
        Math.abs(offset) <= band
      ) {
        pixels.push({ x, y, t, offset });
      }
    }
  }
  return { pixels, minimum: bounds.minimum, maximum: bounds.maximum };
}

function longestOccupiedRun(
  occupied: Uint8Array,
  maximumGap: number,
): { start: number; end: number; count: number } {
  let bestStart = 0;
  let bestEnd = -1;
  let bestCount = 0;
  let runStart = -1;
  let runEnd = -1;
  let runCount = 0;
  for (let index = 0; index < occupied.length; index += 1) {
    if (occupied[index] === 0) {
      continue;
    }
    if (runStart < 0) {
      runStart = index;
      runEnd = index;
      runCount = 1;
    } else if (index - runEnd <= maximumGap + 1) {
      runEnd = index;
      runCount += 1;
    } else {
      if (runCount > bestCount) {
        bestStart = runStart;
        bestEnd = runEnd;
        bestCount = runCount;
      }
      runStart = index;
      runEnd = index;
      runCount = 1;
    }
  }
  if (runCount > bestCount) {
    bestStart = runStart;
    bestEnd = runEnd;
    bestCount = runCount;
  }
  return { start: bestStart, end: bestEnd, count: bestCount };
}

function buildSegment(
  mask: Uint8Array,
  width: number,
  height: number,
  peak: HoughPeak,
  theta: number,
): PalmSegment | null {
  const normalX = Math.cos(theta);
  const normalY = Math.sin(theta);
  const directionX = -normalY;
  const directionY = normalX;
  const baseX = peak.rho * normalX;
  const baseY = peak.rho * normalY;
  const band = Math.max(2, Math.round(Math.min(width, height) * 0.03));
  const initial = nearLinePixels(
    mask,
    width,
    height,
    baseX,
    baseY,
    directionX,
    directionY,
    normalX,
    normalY,
    band,
  );
  if (!initial || initial.pixels.length < 3) {
    return null;
  }
  let centerX = 0;
  let centerY = 0;
  for (const pixel of initial.pixels) {
    centerX += pixel.x;
    centerY += pixel.y;
  }
  centerX /= initial.pixels.length;
  centerY /= initial.pixels.length;
  let covarianceXX = 0;
  let covarianceYY = 0;
  let covarianceXY = 0;
  for (const pixel of initial.pixels) {
    const offsetX = pixel.x - centerX;
    const offsetY = pixel.y - centerY;
    covarianceXX += offsetX * offsetX;
    covarianceYY += offsetY * offsetY;
    covarianceXY += offsetX * offsetY;
  }
  const refinedAngle =
    0.5 * Math.atan2(2 * covarianceXY, covarianceXX - covarianceYY);
  const refinedDirectionX = Math.cos(refinedAngle);
  const refinedDirectionY = Math.sin(refinedAngle);
  const refinedNormalX = -refinedDirectionY;
  const refinedNormalY = refinedDirectionX;
  const refined = nearLinePixels(
    mask,
    width,
    height,
    centerX,
    centerY,
    refinedDirectionX,
    refinedDirectionY,
    refinedNormalX,
    refinedNormalY,
    band,
  );
  if (!refined || refined.pixels.length < 3) {
    return null;
  }
  const span = refined.maximum - refined.minimum;
  if (span <= EPSILON) {
    return null;
  }
  const binCount = Math.max(1, Math.ceil(span / Math.max(1, band * 0.75)));
  const occupied = new Uint8Array(binCount);
  for (const pixel of refined.pixels) {
    const bin = Math.min(
      binCount - 1,
      Math.max(0, Math.floor(((pixel.t - refined.minimum) / span) * binCount)),
    );
    occupied[bin] = 1;
  }
  const run = longestOccupiedRun(occupied, 1);
  if (run.end < run.start || run.count === 0) {
    return null;
  }
  const runStart = refined.minimum + (run.start / binCount) * span;
  const runEnd = refined.minimum + ((run.end + 1) / binCount) * span;
  const trimmed = refined.pixels.filter(
    (pixel) => pixel.t >= runStart && pixel.t <= runEnd,
  );
  if (trimmed.length < 3) {
    return null;
  }
  const lineAngle =
    ((Math.atan2(refinedDirectionY, refinedDirectionX) * 180) / Math.PI + 180) %
    180;
  const diagonal = Math.hypot(width, height);
  const length = clamp((runEnd - runStart) / diagonal);
  const clarity = clamp(run.count / (run.end - run.start + 1));
  const meanOffset = mean(trimmed.map((pixel) => Math.abs(pixel.offset)));
  const curvature = clamp(meanOffset / band);
  let centroidX = 0;
  let centroidY = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pixel of trimmed) {
    centroidX += pixel.x;
    centroidY += pixel.y;
    minY = Math.min(minY, pixel.y);
    maxY = Math.max(maxY, pixel.y);
  }
  centroidX /= trimmed.length;
  centroidY /= trimmed.length;
  return {
    length,
    curvature,
    clarity,
    angle: lineAngle,
    centroidX: clamp(centroidX / Math.max(1, width - 1)),
    centroidY: clamp(centroidY / Math.max(1, height - 1)),
    minY: clamp(minY / Math.max(1, height - 1)),
    maxY: clamp(maxY / Math.max(1, height - 1)),
    votes: peak.votes,
  };
}
function houghPeaks(
  mask: Uint8Array,
  width: number,
  height: number,
): HoughPeak[] {
  const diagonal = Math.hypot(width, height);
  const accumulator = new Uint32Array(ANGLE_BINS * RHO_BINS);
  const normals = Array.from({ length: ANGLE_BINS }, (_, index) => {
    const theta = (index * Math.PI) / ANGLE_BINS;
    return { x: Math.cos(theta), y: Math.sin(theta) };
  });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (mask[y * width + x] === 0) {
        continue;
      }
      for (let angleIndex = 0; angleIndex < ANGLE_BINS; angleIndex += 1) {
        const normal = normals[angleIndex];
        const rho = x * normal.x + y * normal.y;
        const rhoIndex = Math.min(
          RHO_BINS - 1,
          Math.max(
            0,
            Math.floor(((rho + diagonal) / (2 * diagonal)) * RHO_BINS),
          ),
        );
        accumulator[angleIndex * RHO_BINS + rhoIndex] += 1;
      }
    }
  }
  const suppressed = new Uint8Array(accumulator.length);
  const peaks: HoughPeak[] = [];
  for (let peakIndex = 0; peakIndex < MAX_HOUGH_PEAKS; peakIndex += 1) {
    let bestValue = 0;
    let bestIndex = -1;
    for (let index = 0; index < accumulator.length; index += 1) {
      if (suppressed[index] === 0 && accumulator[index] > bestValue) {
        bestValue = accumulator[index];
        bestIndex = index;
      }
    }
    if (bestIndex < 0 || bestValue < 2) {
      break;
    }
    const angleIndex = Math.floor(bestIndex / RHO_BINS);
    const rhoIndex = bestIndex % RHO_BINS;
    const diagonalRho = ((rhoIndex + 0.5) / RHO_BINS) * 2 * diagonal - diagonal;
    peaks.push({ rho: diagonalRho, votes: bestValue, angleIndex });
    for (
      let candidateAngle = Math.max(0, angleIndex - 7);
      candidateAngle <= Math.min(ANGLE_BINS - 1, angleIndex + 7);
      candidateAngle += 1
    ) {
      for (
        let candidateRho = Math.max(0, rhoIndex - 5);
        candidateRho <= Math.min(RHO_BINS - 1, rhoIndex + 5);
        candidateRho += 1
      ) {
        suppressed[candidateAngle * RHO_BINS + candidateRho] = 1;
      }
    }
  }
  return peaks;
}

function classifySegment(segment: PalmSegment, thumbOnRight = false): PalmLineKey | null {
  const horizontalDistance = Math.min(segment.angle, 180 - segment.angle);
  const verticalDistance = Math.abs(segment.angle - 90);
  const nearVertical = verticalDistance <= 25;
  const thumbSide = thumbOnRight ? segment.centroidX >= 0.68 : segment.centroidX <= 0.32;
  const verticalSpan = segment.maxY - segment.minY;
  const stronglyCurved =
    segment.curvature >= 0.5 &&
    segment.minY >= 0.2 &&
    segment.minY <= 0.45 &&
    segment.maxY >= 0.65 &&
    segment.maxY <= 0.9 &&
    verticalSpan >= 0.25;
  if ((nearVertical && thumbSide) || stronglyCurved) {
    return "life";
  }
  if (nearVertical && Math.abs(segment.centroidX - 0.5) <= 0.2) {
    return "fate";
  }
  if (horizontalDistance <= 25) {
    const inHeart = segment.centroidY >= 0.1 && segment.centroidY <= 0.32;
    const inHead = segment.centroidY >= 0.28 && segment.centroidY <= 0.52;
    if (inHeart && inHead) {
      return Math.abs(segment.centroidY - 0.21) <=
        Math.abs(segment.centroidY - 0.4)
        ? "heart"
        : "head";
    }
    if (inHeart) {
      return "heart";
    }
    if (inHead) {
      return "head";
    }
  }
  return null;
}

function lineShortPhrase(
  key: PalmLineKey,
  length: number,
  curvature: number,
  clarity: number,
): string {
  const phrases = LINE_SHORT_PHRASES[key];
  if (clarity < 0.4) {
    return phrases.broken;
  }
  if (curvature >= 0.38) {
    return phrases.curved;
  }
  if (curvature <= 0.1) {
    return phrases.straight;
  }
  if (length >= 0.6) {
    return phrases.long;
  }
  if (length <= 0.28) {
    return phrases.short;
  }
  if (clarity >= 0.7) {
    return phrases.clear;
  }
  return PALM_LINE_MEANINGS[key].short;
}

function emptyLineFinding(key: PalmLineKey): PalmLineFinding {
  return {
    key,
    found: false,
    length: 0,
    curvature: 0,
    clarity: 0,
    short: PALM_LINE_MEANINGS[key].short,
    meaning: PALM_LINE_MEANINGS[key].meaning,
  };
}

export function detectPalmLines(
  image: ImageData,
  roi: PalmRoi,
  thumbOnRight = false,
): PalmLineFinding[] {
  if (
    !Number.isFinite(image.width) ||
    !Number.isFinite(image.height) ||
    image.width <= 0 ||
    image.height <= 0
  ) {
    throw new Error("Palm line detection requires a non-empty image.");
  }
  if (image.data.length < image.width * image.height * 4) {
    throw new Error("Palm line detection requires complete RGBA image data.");
  }
  if (![roi.x, roi.y, roi.width, roi.height].every(Number.isFinite)) {
    throw new Error("Palm line detection requires a finite ROI.");
  }
  if (roi.width < 0 || roi.height < 0) {
    throw new Error("Palm line detection requires a non-negative ROI.");
  }
  const crop = cropAndDownscale(image, roi);
  if (crop.width === 0 || crop.height === 0) {
    return LINE_KEYS.map(emptyLineFinding);
  }
  const { grayscale, width, height } = crop;
  const threshold = otsuThreshold(grayscale);
  const darkMap = new Uint8Array(grayscale.length);
  let minimumGray = 255;
  let maximumGray = 0;
  for (let index = 0; index < grayscale.length; index += 1) {
    minimumGray = Math.min(minimumGray, grayscale[index]);
    maximumGray = Math.max(maximumGray, grayscale[index]);
    darkMap[index] = grayscale[index] <= threshold ? 1 : 0;
  }
  const blurred = boxBlur(grayscale, width, height, 4);
  const responseThreshold = Math.max(4, (maximumGray - minimumGray) * 0.1);
  const mask = new Uint8Array(grayscale.length);
  let maskPixels = 0;
  for (let index = 0; index < grayscale.length; index += 1) {
    if (
      darkMap[index] === 1 &&
      blurred[index] - grayscale[index] >= responseThreshold
    ) {
      mask[index] = 1;
      maskPixels += 1;
    }
  }
  if (maskPixels === 0) {
    return LINE_KEYS.map(emptyLineFinding);
  }
  const peaks = houghPeaks(mask, width, height);
  const matches: Record<PalmLineKey, PalmSegment[]> = {
    life: [],
    head: [],
    heart: [],
    fate: [],
  };
  let maximumVotes = 1;
  for (const peak of peaks) {
    maximumVotes = Math.max(maximumVotes, peak.votes);
  }
  for (const peak of peaks) {
    const theta = (peak.angleIndex * Math.PI) / ANGLE_BINS;
    const segment = buildSegment(mask, width, height, peak, theta);
    if (!segment) {
      continue;
    }
    const key = classifySegment(segment, thumbOnRight);
    if (key) {
      matches[key].push(segment);
    }
  }
  return LINE_KEYS.map((key) => {
    const segments = matches[key];
    if (segments.length === 0) {
      return emptyLineFinding(key);
    }
    const best = segments.reduce((selected, segment) => {
      const selectedScore =
        selected.length * selected.clarity +
        (selected.votes / maximumVotes) * 0.15;
      const segmentScore =
        segment.length * segment.clarity +
        (segment.votes / maximumVotes) * 0.15;
      return segmentScore > selectedScore ? segment : selected;
    });
    if (best.length < MIN_LINE_LENGTH || best.clarity < MIN_LINE_CLARITY) {
      return emptyLineFinding(key);
    }
    return {
      key,
      found: true,
      length: round(best.length),
      curvature: round(best.curvature),
      clarity: round(best.clarity),
      short: lineShortPhrase(key, best.length, best.curvature, best.clarity),
      meaning: PALM_LINE_MEANINGS[key].meaning,
    };
  });
}

function scoreHandType(features: PalmFeatures): PalmHandType {
  const scores: Record<PalmHandType, number> = {
    earth: 0,
    air: 0,
    fire: 0,
    water: 0,
  };
  for (const rule of PALM_TYPE_RULES) {
    const value = features[rule.feature];
    const score =
      rule.weight *
      Math.max(0, 1 - Math.abs(value - rule.ideal) / rule.tolerance);
    scores[rule.type] += score;
  }
  let selected: PalmHandType = HAND_TYPES[0];
  for (const type of HAND_TYPES) {
    if (scores[type] > scores[selected]) {
      selected = type;
    }
  }
  return selected;
}

function featureReadings(features: PalmFeatures): PalmFeatureReading[] {
  const aspectReading =
    features.palmAspect < 0.95
      ? "The palm is proportionally narrow."
      : features.palmAspect <= 1.15
        ? "The palm is proportionally balanced."
        : "The palm is proportionally broad.";
  const slendernessReading =
    features.fingerSlenderness < 0.85
      ? "The fingers are comparatively compact."
      : features.fingerSlenderness <= 1.15
        ? "The fingers have moderate length and slenderness."
        : "The fingers are comparatively long and slender.";
  const spreadReading =
    features.fingerSpread < 12
      ? `The fingers sit close together at a ${round(features.fingerSpread, 1)} degree spread.`
      : features.fingerSpread <= 22
        ? `The fingers form an even ${round(features.fingerSpread, 1)} degree spread.`
        : `The fingers form a broad ${round(features.fingerSpread, 1)} degree spread.`;
  const thumbReading =
    features.thumbAngle < 35
      ? "The thumb lies close to the index-finger axis."
      : features.thumbAngle <= 65
        ? "The thumb opens at a moderate angle from the index finger."
        : "The thumb opens widely from the index finger.";
  return [
    {
      key: "palmAspect",
      label: "Palm aspect",
      value: round(features.palmAspect),
      reading: aspectReading,
    },
    {
      key: "fingerSlenderness",
      label: "Finger slenderness",
      value: round(features.fingerSlenderness),
      reading: slendernessReading,
    },
    {
      key: "fingerSpread",
      label: "Finger spread",
      value: round(features.fingerSpread),
      reading: spreadReading,
    },
    {
      key: "thumbAngle",
      label: "Thumb angle",
      value: round(features.thumbAngle),
      reading: thumbReading,
    },
  ];
}

function mountProminences(
  landmarks: readonly PalmLandmark[],
): Record<PalmMountKey, number> {
  const centerLandmarks = [
    landmarks[0],
    landmarks[5],
    landmarks[9],
    landmarks[13],
    landmarks[17],
  ];
  const centerX = mean(centerLandmarks.map((landmark) => landmark.x));
  const centerY = mean(centerLandmarks.map((landmark) => landmark.y));
  const palmWidth = distance(landmarks[5], landmarks[17]);
  const palmHeight = distance(landmarks[0], landmarks[9]);
  const palmSize = Math.hypot(palmWidth, palmHeight);
  if (palmSize <= EPSILON) {
    throw new Error(
      "Palm analysis cannot measure mount prominence on a collapsed palm.",
    );
  }
  const midpoint = (
    first: PalmLandmark,
    second: PalmLandmark,
  ): PalmLandmark => ({
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    z: (first.z + second.z) / 2,
  });
  const palmCenter: PalmLandmark = {
    x: centerX,
    y: centerY,
    z: mean(centerLandmarks.map((landmark) => landmark.z)),
  };
  const thumbBase = midpoint(landmarks[0], landmarks[5]);
  const littleFingerBase = midpoint(landmarks[0], landmarks[17]);
  const points: Record<PalmMountKey, PalmLandmark> = {
    jupiter: landmarks[5],
    saturn: landmarks[9],
    apollo: landmarks[13],
    mercury: landmarks[17],
    mars: midpoint(midpoint(landmarks[0], thumbBase), palmCenter),
    moon: midpoint(littleFingerBase, palmCenter),
    venus: midpoint(thumbBase, palmCenter),
  };
  const prominences = {} as Record<PalmMountKey, number>;
  for (const key of MOUNT_KEYS) {
    const point = points[key];
    prominences[key] = clamp(
      Math.hypot(point.x - centerX, point.y - centerY) / palmSize,
    );
  }
  return prominences;
}

function orderedLines(lines: readonly PalmLineFinding[]): PalmLineFinding[] {
  return LINE_KEYS.map(
    (key) => lines.find((line) => line.key === key) ?? emptyLineFinding(key),
  );
}

function summaryFor(
  handTypeLabel: string,
  lines: readonly PalmLineFinding[],
): string {
  const found = lines.filter((line) => line.found);
  if (found.length === 0) {
    return `${handTypeLabel} with no major palm lines detected.`;
  }
  const descriptions = found.map((line) => {
    const length = line.length >= 0.55 ? "long" : "short";
    const clarity =
      line.clarity >= 0.68 ? "clear" : line.clarity >= 0.4 ? "soft" : "faint";
    return `${length} ${clarity} ${PALM_LINE_MEANINGS[line.key].label.toLowerCase()}`;
  });
  const joined =
    descriptions.length === 1
      ? descriptions[0]
      : `${descriptions.slice(0, -1).join(", ")} and ${descriptions[descriptions.length - 1]}`;
  return `${handTypeLabel} with ${joined}.`;
}

export function readPalm(
  landmarks: readonly PalmLandmark[],
  lines: readonly PalmLineFinding[],
): PalmReading {
  const features = extractPalmFeatures(landmarks);
  const handType = scoreHandType(features);
  const profile = PALM_HAND_TYPE_PROFILES[handType];
  const ordered = orderedLines(lines);
  const prominences = mountProminences(landmarks);
  const mounts = MOUNT_KEYS.map((key) => ({
    key,
    label: PALM_MOUNT_MEANINGS[key].label,
    prominence: round(prominences[key]),
    meaning: PALM_MOUNT_MEANINGS[key].meaning,
  }));
  return {
    handType,
    handTypeLabel: profile.label,
    handTypeTraits: [...profile.traits],
    features: featureReadings(features),
    lines: ordered,
    mounts,
    summary: summaryFor(profile.label, ordered),
    disclaimer: PALM_READING_DISCLAIMER,
    caveat: PALM_READING_CAVEAT,
  };
}
