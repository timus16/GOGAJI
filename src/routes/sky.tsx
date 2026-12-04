import { Link, useSearch, createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import Starfield from '~/components/Starfield';
import { Reveal, Readout, Divider, Tag, cx } from '~/lib/ui';
import { computeTransits, dms, formatOffset, type Chart, type TransitPosition } from '~/lib/astro';
import { GRAHAS, RASHIS, NAKSHATRAS, type PlanetKey } from '~/content/vedic-mapping';
import { useChart } from '~/components/ChartProvider';

type InterpretState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; text: string; degraded: boolean }
  | { status: 'error' };

const CX = 200;
const CY = 200;
const R_OUTER = 190;
const R_BAND_INNER = 124;
const R_SIGN_LABEL = 176;
const R_NATAL = 94;
const R_HOUSE_LABEL = 58;
const D2R = Math.PI / 180;
const DAY_MS = 86400000;

function relLongitude(longitude: number, lagnaSign: number): number {
  return (((longitude - lagnaSign * 30) % 360) + 360) % 360;
}

function polar(radius: number, relDeg: number): { x: number; y: number } {
  const a = relDeg * D2R;
  return { x: CX - radius * Math.sin(a), y: CY - radius * Math.cos(a) };
}

function houseOf(signIndex: number, lagnaSign: number): number {
  return ((signIndex - lagnaSign + 12) % 12) + 1;
}

function zonedParts(instant: Date, offsetMinutes: number): { date: string; time: string; label: string } {
  const shifted = new Date(instant.getTime() + offsetMinutes * 60000);
  const date = `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
  const time = `${String(shifted.getUTCHours()).padStart(2, '0')}:${String(shifted.getUTCMinutes()).padStart(2, '0')}`;
  const label = shifted.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return { date, time, label };
}

function dayDelta(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / DAY_MS);
}

export default function SkyPage() {
  const search = useSearch({ from: '/sky' });
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart } = useChart();
  const [isClient, setIsClient] = useState(false);
  const [instant, setInstant] = useState<Date | null>(null);
  const [selectedKey, setSelectedKey] = useState<PlanetKey | null>(null);
  const [focusedKey, setFocusedKey] = useState<PlanetKey | null>(null);
  const [interpret, setInterpret] = useState<InterpretState>({ status: 'idle' });

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient) return;
    setInstant((prev) => prev ?? new Date());
  }, [isClient]);

  useEffect(() => {
    if (!isClient) return;
    const raw = search.chart as unknown;
    if (!raw) return;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== 'object') return;
      const candidate = parsed as Chart & { utc?: string | number };
      const utc = new Date(candidate.utc ?? NaN);
      if (Number.isNaN(utc.getTime())) return;
      setUrlChart({ ...candidate, utc } as Chart);
    } catch {
      return;
    }
  }, [search.chart, isClient]);

  const chart = urlChart ?? storedChart;
  const lagnaSign = chart ? chart.lagna.signIndex : 0;
  const natal = chart ? chart.GRAHAS : [];

  const transits = useMemo<TransitPosition[]>(() => (instant ? computeTransits(instant) : []), [instant]);

  const zoned = useMemo(
    () => (instant && chart ? zonedParts(instant, chart.offsetMinutes) : null),
    [instant, chart],
  );

  const transitMarkers = useMemo(() => {
    const radii = [150, 168, 136];
    const sorted = transits
      .map((transit) => ({ transit, rel: relLongitude(transit.longitude, lagnaSign) }))
      .sort((a, b) => a.rel - b.rel);
    let lastRel = Number.NEGATIVE_INFINITY;
    let cluster = 0;
    return sorted.map((item) => {
      if (item.rel - lastRel < 9) cluster += 1;
      else cluster = 0;
      lastRel = item.rel;
      const radius = radii[cluster % radii.length];
      return { ...item, radius, point: polar(radius, item.rel) };
    });
  }, [transits, lagnaSign]);

  const natalMarkers = useMemo(
    () =>
      natal.map((placement) => {
        const rel = relLongitude(placement.longitude, lagnaSign);
        return { placement, rel, point: polar(R_NATAL, rel) };
      }),
    [natal, lagnaSign],
  );

  const selected = useMemo(
    () => transits.find((transit) => transit.key === selectedKey) ?? null,
    [transits, selectedKey],
  );

  const natalOverlap = useMemo(
    () => (selected ? natal.filter((placement) => placement.signIndex === selected.signIndex) : []),
    [selected, natal],
  );

  function shiftDays(days: number): void {
    setInstant((prev) => (prev ? new Date(prev.getTime() + days * DAY_MS) : prev));
    setInterpret({ status: 'idle' });
  }

  function handleDateChange(value: string): void {
    if (!instant || !chart || !zoned) return;
    const delta = dayDelta(zoned.date, value);
    if (delta === 0) return;
    setInstant(new Date(instant.getTime() + delta * DAY_MS));
    setInterpret({ status: 'idle' });
  }

  function handleToday(): void {
    setInstant(new Date());
    setInterpret({ status: 'idle' });
  }

  async function runInterpret(): Promise<void> {
    if (!chart || !zoned) return;
    setInterpret({ status: 'loading' });
    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scope: 'sky',
          birth: chart.input,
          context: { month: zoned.label, date: zoned.date },
        }),
      });
      const payload = (await response.json()) as { text?: string; degraded?: boolean; error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Request failed');
      setInterpret({ status: 'done', text: payload.text ?? '', degraded: payload.degraded === true });
    } catch {
      setInterpret({ status: 'error' });
    }
  }

  if (!chart) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl font-semibold text-bone">Live Sky</h1>
          <p className="mt-4 text-mute">Create a chart first to view current transits.</p>
          <Link to="/chart" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void">
            Create Chart
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 md:px-8 pb-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              Gochara &middot; {chart.input.name}
            </h1>
            <p className="text-mute mt-1">Live transit sky map overlaid on your natal rāśi</p>
          </div>
          <Link to="/canvas" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
            Back to Canvas
          </Link>
        </div>

        <Reveal>
          <div className="panel p-4 md:p-6">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => shiftDays(-1)}
                disabled={!isClient}
                aria-label="Previous day"
                className="rounded-xl border border-gold/30 bg-void/60 px-3 py-2 font-serif text-sm text-bone transition-colors hover:border-gold hover:bg-gold/10 disabled:opacity-40"
              >
                &larr;
              </button>
              <label className="flex items-center gap-2 rounded-xl border border-gold/30 bg-void/60 px-3 py-2">
                <span className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Date</span>
                <input
                  type="date"
                  value={zoned?.date ?? ''}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="mono bg-transparent text-sm text-bone outline-none"
                  aria-label="Transit date"
                />
              </label>
              <button
                type="button"
                onClick={() => shiftDays(1)}
                disabled={!isClient}
                aria-label="Next day"
                className="rounded-xl border border-gold/30 bg-void/60 px-3 py-2 font-serif text-sm text-bone transition-colors hover:border-gold hover:bg-gold/10 disabled:opacity-40"
              >
                &rarr;
              </button>
              <button
                type="button"
                onClick={handleToday}
                disabled={!isClient}
                className="rounded-xl border border-mute/25 bg-void/60 px-3 py-2 font-serif text-sm tracking-wide text-mute transition-colors hover:border-gold/50 hover:text-gold disabled:opacity-40"
              >
                Today
              </button>
              <span className="mono ml-auto text-xs text-mute">
                {zoned ? `${zoned.date} ${zoned.time} · ${formatOffset(chart.offsetMinutes)}` : '—'}
              </span>
            </div>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-8">
            <Reveal>
              <div className="panel p-4 md:p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Transit Sky Map</h3>
                {isClient ? (
                  <>
                    <svg
                      viewBox="0 0 400 400"
                      className="block w-full max-w-[560px] mx-auto"
                      role="group"
                      aria-label={`Sidereal transit sky map for ${chart.input.name}`}
                    >
                      <circle cx={CX} cy={CY} r={R_OUTER} fill="rgba(10,14,23,0.78)" stroke="#e8b566" strokeOpacity={0.45} strokeWidth={1.1} />
                      <circle cx={CX} cy={CY} r={R_BAND_INNER} fill="rgba(7,10,18,0.88)" stroke="#e8b566" strokeOpacity={0.25} strokeWidth={0.8} />

                      {Array.from({ length: 12 }, (_, i) => {
                        const outer = polar(R_OUTER, i * 30);
                        const inner = polar(R_BAND_INNER, i * 30);
                        return (
                          <line key={`band-${i}`} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke="#e8b566" strokeOpacity={0.2} strokeWidth={0.7} />
                        );
                      })}

                      {Array.from({ length: 12 }, (_, i) => {
                        const edge = polar(R_BAND_INNER, i * 30);
                        return (
                          <line key={`house-${i}`} x1={CX} y1={CY} x2={edge.x} y2={edge.y} stroke="#e8b566" strokeOpacity={0.16} strokeWidth={0.6} />
                        );
                      })}

                      {RASHIS.map((rashi) => {
                        const rel = ((rashi.index - lagnaSign + 12) % 12) * 30 + 15;
                        const p = polar(R_SIGN_LABEL, rel);
                        return (
                          <text
                            key={`sign-${rashi.index}`}
                            x={p.x}
                            y={p.y + 4}
                            textAnchor="middle"
                            fill="#c9963f"
                            fontSize={11}
                            fontFamily="Cinzel, serif"
                          >
                            {rashi.name}
                          </text>
                        );
                      })}

                      {Array.from({ length: 12 }, (_, i) => {
                        const p = polar(R_HOUSE_LABEL, i * 30 + 15);
                        return (
                          <text
                            key={`house-num-${i}`}
                            x={p.x}
                            y={p.y + 4}
                            textAnchor="middle"
                            fill="#8a8f9c"
                            fontSize={11}
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {i + 1}
                          </text>
                        );
                      })}

                      <text x={CX} y={CY - 4} textAnchor="middle" fill="#e8b566" fontSize={12} fontFamily="Cinzel, serif">
                        {RASHIS[lagnaSign].name}
                      </text>
                      <text x={CX} y={CY + 12} textAnchor="middle" fill="#6b7280" fontSize={8} letterSpacing={2} fontFamily="IBM Plex Mono, monospace">
                        LAGNA
                      </text>

                      {natalMarkers.map(({ placement, point }) => (
                        <g key={`natal-${placement.key}`} aria-hidden="true">
                          <circle cx={point.x} cy={point.y} r={9} fill="none" stroke="#6b7280" strokeOpacity={0.8} strokeWidth={1} strokeDasharray="2 2" />
                          <text x={point.x} y={point.y + 3.5} textAnchor="middle" fill="#8a8f9c" fontSize={9} fontFamily="IBM Plex Mono, monospace">
                            {GRAHAS[placement.key].symbol}
                          </text>
                          {placement.retrograde && (
                            <text x={point.x + 9} y={point.y - 6} fill="#b3352e" fontSize={7} fontFamily="IBM Plex Mono, monospace">
                              R
                            </text>
                          )}
                        </g>
                      ))}

                      {transitMarkers.map(({ transit, point }) => {
                        const meta = GRAHAS[transit.key];
                        const rashi = RASHIS[transit.signIndex];
                        const house = houseOf(transit.signIndex, lagnaSign);
                        const isSelected = selectedKey === transit.key;
                        const isFocused = focusedKey === transit.key;
                        return (
                          <g
                            key={`transit-${transit.key}`}
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            aria-label={`${meta.name} transit in ${rashi.name} ${dms(transit.degreeInSign)}, house ${house}${transit.retrograde ? ', retrograde' : ''}`}
                            className="cursor-pointer"
                            onClick={() => setSelectedKey(transit.key)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedKey(transit.key);
                              }
                            }}
                            onFocus={() => setFocusedKey(transit.key)}
                            onBlur={() => setFocusedKey((prev) => (prev === transit.key ? null : prev))}
                          >
                            {(isSelected || isFocused) && (
                              <circle
                                cx={point.x}
                                cy={point.y}
                                r={15}
                                fill="none"
                                stroke={isSelected ? '#e8b566' : '#8a8f9c'}
                                strokeOpacity={0.9}
                                strokeWidth={isSelected ? 1.4 : 1}
                              />
                            )}
                            <circle cx={point.x} cy={point.y} r={12} fill="rgba(232,181,102,0.10)" stroke={meta.colour.glow} strokeOpacity={0.55} strokeWidth={0.9} />
                            <text x={point.x} y={point.y + 4} textAnchor="middle" fill={meta.colour.glow} fontSize={11} fontFamily="IBM Plex Mono, monospace">
                              {meta.symbol}
                            </text>
                            {transit.retrograde && (
                              <text x={point.x + 13} y={point.y - 8} fill="#b3352e" fontSize={8} fontFamily="IBM Plex Mono, monospace">
                                Rx
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>

                    <ul className="mx-auto mt-4 flex max-w-[560px] flex-wrap gap-x-5 gap-y-2 text-xs text-mute">
                      <li className="flex items-center gap-2">
                        <span className="inline-block h-3 w-3 rounded-full border border-gold/60 bg-gold/15" aria-hidden="true" />
                        Transit graha
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="inline-block h-3 w-3 rounded-full border border-dashed border-mute/60" aria-hidden="true" />
                        Natal graha
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="mono text-crimson">Rx</span>
                        Retrograde
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="mono">1-12</span>
                        Natal houses
                      </li>
                    </ul>
                  </>
                ) : (
                  <p className="py-16 text-center text-sm text-mute">Preparing the sky map…</p>
                )}
              </div>
            </Reveal>

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Transit Positions</h3>
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-mute border-b border-gold/20">
                        <th className="pb-2 font-mono">Graha</th>
                        <th className="pb-2">Rāśi</th>
                        <th className="pb-2">Degree</th>
                        <th className="pb-2">Nakṣatra</th>
                        <th className="pb-2">House</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transits.map((transit) => {
                        const meta = GRAHAS[transit.key];
                        const rashi = RASHIS[transit.signIndex];
                        const nak = NAKSHATRAS[transit.nakshatraIndex];
                        const house = houseOf(transit.signIndex, lagnaSign);
                        const isSelected = selectedKey === transit.key;
                        return (
                          <tr
                            key={transit.key}
                            onClick={() => setSelectedKey(transit.key)}
                            className={cx(
                              'border-b border-gold/10 transition-colors cursor-pointer',
                              isSelected ? 'bg-gold/10' : 'hover:bg-gold/5',
                            )}
                          >
                            <td className="py-2 font-mono">
                              <span style={{ color: meta.colour.glow }}>{meta.symbol}</span> {meta.name}
                            </td>
                            <td className="py-2">{rashi.name}</td>
                            <td className="py-2 font-mono">{dms(transit.degreeInSign)}</td>
                            <td className="py-2">{nak.name}</td>
                            <td className="py-2 text-center font-mono text-gold">{house}</td>
                            <td className="py-2">{transit.retrograde && <span className="mono text-xs text-crimson">Rx</span>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </Reveal>
          </div>

          <aside className="space-y-6">
            <Reveal>
              <div className="panel p-6" aria-live="polite">
                <h3 className="display text-lg font-semibold text-bone mb-4">Transit Detail</h3>
                {selected ? (
                  <>
                    <div className="mb-4 flex flex-wrap items-center gap-3">
                      <span className="font-mono text-2xl" style={{ color: GRAHAS[selected.key].colour.glow }}>
                        {GRAHAS[selected.key].symbol}
                      </span>
                      <div className="min-w-0">
                        <div className="display text-lg text-bone">{GRAHAS[selected.key].name}</div>
                        <div className="text-xs text-mute">
                          {GRAHAS[selected.key].english} · {GRAHAS[selected.key].devanagari}
                        </div>
                      </div>
                      {selected.retrograde && <Tag tone="crimson">Retrograde</Tag>}
                    </div>

                    <div className="grid grid-cols-2 gap-x-4">
                      <Readout label="Sign" value={RASHIS[selected.signIndex].name} tone="gold" />
                      <Readout label="Degree" value={dms(selected.degreeInSign)} tone="mute" />
                      <Readout label="House" value={String(houseOf(selected.signIndex, lagnaSign))} tone="gold" />
                      <Readout label="Retrograde" value={selected.retrograde ? 'Yes' : 'No'} tone={selected.retrograde ? 'crimson' : 'jade'} />
                      <Readout label="Nakṣatra" value={`${NAKSHATRAS[selected.nakshatraIndex].name} · Pāda ${selected.pada}`} tone="violet" />
                      <Readout label="Longitude" value={dms(selected.longitude)} tone="steel" />
                    </div>

                    <Divider />

                    <h4 className="display text-base font-semibold text-bone mb-3">Natal overlap</h4>
                    {natalOverlap.length > 0 ? (
                      <ul className="space-y-2">
                        {natalOverlap.map((placement) => (
                          <li key={placement.key} className="flex items-center justify-between gap-2 border-b border-gold/10 pb-2 text-sm">
                            <span className="text-bone">
                              <span className="mono text-mute">{GRAHAS[placement.key].symbol}</span> {GRAHAS[placement.key].name}
                            </span>
                            <span className="mono text-xs text-gold">{dms(placement.degreeInSign)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-mute">
                        No natal graha occupies {RASHIS[selected.signIndex].name} (house {houseOf(selected.signIndex, lagnaSign)}).
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-mute">Select a transit marker on the sky map to inspect its placement.</p>
                )}
              </div>
            </Reveal>

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-2">Interpret today&apos;s sky</h3>
                <p className="mb-4 text-sm text-mute">
                  {zoned ? `Reads the ${zoned.label} transit field against your birth chart.` : 'Reads the live transit field against your birth chart.'}
                </p>
                <button
                  type="button"
                  onClick={() => { void runInterpret(); }}
                  disabled={!isClient || interpret.status === 'loading'}
                  className={cx(
                    'rounded-xl border px-4 py-2 font-serif text-sm tracking-wide transition-colors',
                    interpret.status === 'loading'
                      ? 'cursor-not-allowed border-mute/20 text-mute/60'
                      : 'border-gold/40 text-gold hover:border-gold hover:bg-gold/10',
                  )}
                >
                  {interpret.status === 'loading' ? 'Interpreting…' : 'Interpret today’s sky'}
                </button>

                {interpret.status === 'loading' && (
                  <div className="mt-4" role="status" aria-live="polite">
                    <p className="text-sm text-mute">Reading the sky against your chart…</p>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-void-elevated">
                      <div className="h-full w-1/3 animate-pulse rounded-full bg-gold/40" />
                    </div>
                  </div>
                )}

                {interpret.status === 'done' && (
                  <div className="mt-4">
                    {interpret.degraded && (
                      <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
                        The deterministic facts are shown above; the AI narrative is unavailable right now.
                      </p>
                    )}
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-bone/90">{interpret.text}</p>
                  </div>
                )}

                {interpret.status === 'error' && (
                  <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
                    The interpretation could not be loaded right now. The deterministic facts above remain available.
                  </p>
                )}
              </div>
            </Reveal>
          </aside>
        </div>
      </div>
    </>
  );
}

export const Route = createFileRoute("/sky")({
  validateSearch: (search) => search as { chart?: string },
  component: SkyPage,
});