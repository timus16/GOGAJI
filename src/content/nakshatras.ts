import {
  NAKSHATRAS,
  NAK_SPAN,
  PADA_SPAN,
  type PlanetKey,
} from '~/content/vedic-mapping';

export const PLANET_ORDER: PlanetKey[] = [
  'ketu',
  'venus',
  'sun',
  'moon',
  'mars',
  'rahu',
  'jupiter',
  'saturn',
  'mercury',
];

export interface NakshatraPada {
  pada: number;
  lord: PlanetKey;
  start: number;
  end: number;
}

export interface NakshatraDetail {
  index: number;
  name: string;
  devanagari?: string;
  lord: PlanetKey;
  deity: string;
  deityRoman?: string;
  symbol: string;
  motif?: string;
  gana: string;
  syllables: string;
  syllablesRoman?: string;
  start: number;
  end: number;
  padas: NakshatraPada[];
}

function wrapLongitude(longitude: number): number {
  const wrapped = longitude % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

function planetAt(offset: number): PlanetKey {
  const length = PLANET_ORDER.length;
  const index = ((offset % length) + length) % length;
  const planet: PlanetKey | undefined = PLANET_ORDER[index];
  return planet ?? 'ketu';
}

export const NAKSHATRA_DETAILS: NakshatraDetail[] = NAKSHATRAS.map((nak) => {
  const start = (nak.index - 1) * NAK_SPAN;
  const lordOffset = PLANET_ORDER.indexOf(nak.lord);
  const padas: NakshatraPada[] = [0, 1, 2, 3].map((offset) => {
    const padaStart = start + offset * PADA_SPAN;
    return {
      pada: offset + 1,
      lord: planetAt(lordOffset + offset),
      start: padaStart,
      end: padaStart + PADA_SPAN,
    };
  });
  return {
    index: nak.index,
    name: nak.name,
    devanagari: nak.devanagari,
    lord: nak.lord,
    deity: nak.deity,
    deityRoman: nak.deityRoman,
    symbol: nak.symbol,
    motif: nak.motif,
    gana: nak.gana,
    syllables: nak.syllables.join('|'),
    syllablesRoman: nak.syllablesRoman.join('|'),
    start,
    end: start + NAK_SPAN,
    padas,
  };
});

export function nakshatraForLongitude(longitude: number): number {
  const normalized = wrapLongitude(longitude);
  return Math.min(27, Math.floor(normalized / NAK_SPAN) + 1);
}

export function padaForLongitude(longitude: number): number {
  const normalized = wrapLongitude(longitude);
  return Math.min(4, Math.floor((normalized % NAK_SPAN) / PADA_SPAN) + 1);
}