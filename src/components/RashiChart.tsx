import type { KeyboardEvent } from "react";
import { GRAHAS, RASHIS, type PlanetKey } from "~/content/vedic-mapping";
import type { Chart, Placement } from "~/lib/astro";
import { cx } from "~/lib/ui";

export type ChartStyle = 'north' | 'south';

export interface RashiChartProps {
  chart: Chart;
  style: ChartStyle;
  onSelectPlanet?: (k: PlanetKey) => void;
  selectedPlanet?: PlanetKey | null;
  onSelectHouse?: (house: number) => void;
  selectedHouse?: number | null;
}

const NORTH_CELLS: { house: number; pts: [number, number][] }[] = [
  { house: 1, pts: [[200, 0], [100, 100], [300, 100]] },
  { house: 2, pts: [[0, 0], [200, 0], [100, 100]] },
  { house: 3, pts: [[0, 0], [100, 100], [0, 200]] },
  { house: 4, pts: [[0, 200], [100, 100], [100, 300]] },
  { house: 5, pts: [[0, 200], [100, 300], [0, 400]] },
  { house: 6, pts: [[0, 400], [100, 300], [200, 400]] },
  { house: 7, pts: [[200, 400], [100, 300], [300, 300]] },
  { house: 8, pts: [[400, 400], [200, 400], [300, 300]] },
  { house: 9, pts: [[400, 400], [300, 300], [400, 200]] },
  { house: 10, pts: [[400, 200], [300, 300], [300, 100]] },
  { house: 11, pts: [[400, 200], [300, 100], [400, 0]] },
  { house: 12, pts: [[400, 0], [300, 100], [200, 0]] },
];

const SOUTH_POS: { sign: number; col: number; row: number }[] = [
  { sign: 11, col: 0, row: 0 }, { sign: 0, col: 1, row: 0 }, { sign: 1, col: 2, row: 0 }, { sign: 2, col: 3, row: 0 },
  { sign: 3, col: 3, row: 1 }, { sign: 4, col: 3, row: 2 }, { sign: 5, col: 3, row: 3 },
  { sign: 6, col: 2, row: 3 }, { sign: 7, col: 1, row: 3 }, { sign: 8, col: 0, row: 3 },
  { sign: 9, col: 0, row: 2 }, { sign: 10, col: 0, row: 1 },
];

const FOCUS_STYLE = `
.rashi-house:focus,
.rashi-planet:focus {
  outline: none;
}
.rashi-house:focus-visible .rashi-house-ring {
  stroke: var(--color-gold);
  stroke-opacity: 1;
  stroke-width: 2.4;
}
.rashi-planet:focus-visible text {
  fill: var(--color-gold);
}
`;

function centroid(pts: [number, number][]): [number, number] {
  const n = pts.length;
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}

function houseNumberOf(chart: Chart, signIndex: number): number {
  return ((signIndex - chart.lagna.signIndex + 12) % 12) + 1;
}

function occupantsOf(chart: Chart, signIndex: number): PlanetKey[] {
  const house = chart.houses.find((h) => h.signIndex === signIndex);
  return house ? house.planets : [];
}

function houseLabel(chart: Chart, house: number, signIndex: number): string {
  const sign = RASHIS[signIndex];
  const lord = GRAHAS[sign.lord];
  const bodies = occupantsOf(chart, signIndex);
  const list = bodies.length > 0
    ? bodies.map((k) => `${GRAHAS[k].name} (${GRAHAS[k].english})`).join(', ')
    : 'no planets';
  return `House ${house}, ${sign.name} sign, lord ${lord.name} (${lord.english}), planets: ${list}`;
}

function planetLabel(placement: Placement, house: number): string {
  const meta = GRAHAS[placement.key];
  const sign = RASHIS[placement.signIndex];
  const retro = placement.retrograde ? ', retrograde' : '';
  return `${meta.name} (${meta.english}) in ${sign.name}, house ${house}${retro}`;
}

function onKeyActivate(handler: () => void) {
  return (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      handler();
    }
  };
}

export default function RashiChart({
  chart,
  style,
  onSelectPlanet,
  selectedPlanet,
  onSelectHouse,
  selectedHouse,
}: RashiChartProps) {
  if (style === 'south') {
    const cell = 100;
    return (
      <svg viewBox="-20 -20 440 440" className="block w-full nc-reveal" data-in="">
        <style>{FOCUS_STYLE}</style>
        {SOUTH_POS.map((s) => {
          const x = s.col * cell;
          const y = s.row * cell;
          const isLagna = s.sign === chart.lagna.signIndex;
          const house = houseNumberOf(chart, s.sign);
          const occ = occupantsOf(chart, s.sign);
          const isSelected = selectedHouse === house;
          return (
            <g key={s.sign}>
              <g
                className={cx('rashi-house nc-house', onSelectHouse ? 'cursor-pointer' : '')}
                role={onSelectHouse ? 'button' : undefined}
                tabIndex={onSelectHouse ? 0 : undefined}
                aria-label={onSelectHouse ? houseLabel(chart, house, s.sign) : undefined}
                aria-pressed={onSelectHouse ? isSelected : undefined}
                onClick={onSelectHouse ? () => onSelectHouse(house) : undefined}
                onKeyDown={onSelectHouse ? onKeyActivate(() => onSelectHouse(house)) : undefined}
              >
                <rect
                  className="rashi-house-ring"
                  x={x} y={y} width={cell} height={cell}
                  fill={isSelected ? 'color-mix(in srgb, var(--color-gold) 26%, transparent)' : isLagna ? 'color-mix(in srgb, var(--color-gold) 13%, transparent)' : 'rgba(10,14,23,0.75)'}
                  stroke="var(--color-gold)"
                  strokeOpacity={isSelected ? 1 : isLagna ? 0.75 : 0.2}
                  strokeWidth={isSelected ? 2 : isLagna ? 1.3 : 0.7}
                />
                {isLagna && (
                  <line x1={x + 4} y1={y + 4} x2={x + 30} y2={y + 30} stroke="var(--color-gold)" strokeOpacity="0.8" strokeWidth="1.2" />
                )}
                <text x={x + 7} y={y + 20} fill="var(--color-mute)" fontSize="10" fontFamily="IBM Plex Mono, monospace" aria-hidden="true">
                  {house}
                </text>
                <text x={x + 62} y={y + 20} fill="var(--color-gold)" fontSize="13" textAnchor="middle" fontFamily="Cinzel, serif" aria-hidden="true">
                  {RASHIS[s.sign].devanagari.charAt(0)}
                </text>
                <text
                  x={x + 94} y={y + 20} fill="#6b7280" fontSize="8" textAnchor="end"
                  fontFamily="IBM Plex Mono, monospace" letterSpacing="1" aria-hidden="true"
                >
                  {RASHIS[s.sign].name.slice(0, 3).toUpperCase()}
                </text>
              </g>
              {occ.map((key, i) => {
                const p = chart.GRAHAS.find((g) => g.key === key);
                if (!p) return null;
                const col = i % 3;
                const row = Math.floor(i / 3);
                return (
                  <g
                    key={p.key}
                    className={cx('rashi-planet', onSelectPlanet ? 'cursor-pointer' : '')}
                    role={onSelectPlanet ? 'button' : undefined}
                    tabIndex={onSelectPlanet ? 0 : undefined}
                    aria-label={onSelectPlanet ? planetLabel(p, house) : undefined}
                    onClick={onSelectPlanet ? () => onSelectPlanet(p.key) : undefined}
                    onKeyDown={onSelectPlanet ? onKeyActivate(() => onSelectPlanet(p.key)) : undefined}
                  >
                    <text
                      x={x + 26 + col * 26}
                      y={y + 48 + row * 24}
                      fill={selectedPlanet === p.key ? 'var(--color-gold)' : GRAHAS[p.key].colour.glow}
                      fontSize="17"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {GRAHAS[p.key].symbol}
                    </text>
                    <text x={x + 36 + col * 26} y={y + 48 + row * 24} fill="var(--color-mute)" fontSize="8" fontFamily="IBM Plex Mono, monospace">
                      {Math.floor(p.degreeInSign)}
                    </text>
                    {p.retrograde && <text x={x + 26 + col * 26} y={y + 62 + row * 24} fill="var(--color-crimson)" fontSize="7" fontFamily="IBM Plex Mono, monospace">R</text>}
                  </g>
                );
              })}
            </g>
          );
        })}
        <rect x={100} y={100} width={200} height={200} fill="rgba(7,10,18,0.9)" stroke="var(--color-gold)" strokeOpacity="0.25" strokeWidth="0.8" />
        <text x={200} y={188} textAnchor="middle" fill="var(--color-gold)" fontSize="19" fontFamily="Cinzel, serif">
          {RASHIS[chart.lagna.signIndex].name}
        </text>
        <text x={200} y={210} textAnchor="middle" fill="var(--color-mute)" fontSize="9" letterSpacing="3" fontFamily="IBM Plex Mono, monospace">
          LAGNA
        </text>
        <text x={200} y={232} textAnchor="middle" fill="#6b7280" fontSize="8" letterSpacing="2" fontFamily="IBM Plex Mono, monospace">
          D1 · RASHI
        </text>
      </svg>
    );
  }

  return (
    <svg viewBox="-20 -20 440 440" className="block w-full nc-reveal" data-in="">
      <style>{FOCUS_STYLE}</style>
      <rect x={0} y={0} width={400} height={400} fill="rgba(10,14,23,0.6)" stroke="var(--color-gold)" strokeOpacity="0.45" strokeWidth="1.1" />
      <line x1={0} y1={0} x2={400} y2={400} stroke="var(--color-gold)" strokeOpacity="0.2" strokeWidth="0.8" />
      <line x1={400} y1={0} x2={0} y2={400} stroke="var(--color-gold)" strokeOpacity="0.2" strokeWidth="0.8" />
      <polygon points="200,0 400,200 200,400 0,200" fill="none" stroke="var(--color-gold)" strokeOpacity="0.3" strokeWidth="0.9" />

      {NORTH_CELLS.map((cell) => {
        const sign = (chart.lagna.signIndex + cell.house - 1) % 12;
        const occ = occupantsOf(chart, sign);
        const [cxp, cyp] = centroid(cell.pts);
        const isLagna = cell.house === 1;
        const isSelected = selectedHouse === cell.house;
        const labelAnchor = centroid(cell.pts);
        const nudge: [number, number] = [
          cell.house === 1 ? 0 : cell.house === 4 ? 14 : cell.house === 7 ? 0 : cell.house === 10 ? -14 : 0,
          cell.house === 1 ? 16 : cell.house === 4 ? 0 : cell.house === 7 ? -16 : cell.house === 10 ? 0 : 0,
        ];
        return (
          <g key={cell.house}>
            <g
              className={cx('rashi-house nc-house', onSelectHouse ? 'cursor-pointer' : '')}
              role={onSelectHouse ? 'button' : undefined}
              tabIndex={onSelectHouse ? 0 : undefined}
              aria-label={onSelectHouse ? houseLabel(chart, cell.house, sign) : undefined}
              aria-pressed={onSelectHouse ? isSelected : undefined}
              onClick={onSelectHouse ? () => onSelectHouse(cell.house) : undefined}
              onKeyDown={onSelectHouse ? onKeyActivate(() => onSelectHouse(cell.house)) : undefined}
            >
              <polygon
                className="rashi-house-ring"
                points={cell.pts.map((p) => p.join(',')).join(' ')}
                fill={isSelected ? 'color-mix(in srgb, var(--color-gold) 22%, transparent)' : isLagna ? 'color-mix(in srgb, var(--color-gold) 14%, transparent)' : 'transparent'}
                stroke="var(--color-gold)"
                strokeOpacity={isSelected ? 1 : isLagna ? 0.45 : 0.2}
                strokeWidth={isSelected ? 2 : 0.7}
              />
              <text
                x={labelAnchor[0] + nudge[0]}
                y={labelAnchor[1] + nudge[1]}
                fill={isLagna ? 'var(--color-gold)' : 'var(--color-gold-deep)'}
                fontSize="11"
                fontFamily="Cinzel, serif"
                textAnchor="middle"
                dominantBaseline="middle"
                aria-hidden="true"
              >
                {RASHIS[sign].devanagari.charAt(0)} {cell.house}
              </text>
            </g>
            {occ.map((key, i) => {
              const p = chart.GRAHAS.find((g) => g.key === key);
              if (!p) return null;
              return (
                <g
                  key={p.key}
                  className={cx('rashi-planet', onSelectPlanet ? 'cursor-pointer' : '')}
                  role={onSelectPlanet ? 'button' : undefined}
                  tabIndex={onSelectPlanet ? 0 : undefined}
                  aria-label={onSelectPlanet ? planetLabel(p, cell.house) : undefined}
                  onClick={onSelectPlanet ? () => onSelectPlanet(p.key) : undefined}
                  onKeyDown={onSelectPlanet ? onKeyActivate(() => onSelectPlanet(p.key)) : undefined}
                >
                  <text
                    x={cxp + (i % 2 ? 34 : -12)}
                    y={cyp + 22 + Math.floor(i / 2) * 20}
                    fill={selectedPlanet === p.key ? 'var(--color-gold)' : GRAHAS[p.key].colour.glow}
                    fontSize="18"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {GRAHAS[p.key].symbol}
                  </text>
                  <text x={cxp + (i % 2 ? 50 : 4)} y={cyp + 22 + Math.floor(i / 2) * 20} fill="var(--color-mute)" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                    {Math.floor(p.degreeInSign)}{p.retrograde ? 'R' : ''}
                  </text>
                </g>
              );
            })}
          </g>
        );
      })}
      <text x={200} y={-6} textAnchor="middle" fill="#6b7280" fontSize="8" letterSpacing="2" fontFamily="IBM Plex Mono, monospace">
        NORTH INDIAN · D1
      </text>
    </svg>
  );
}