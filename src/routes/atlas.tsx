import { createFileRoute, Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import Starfield from '~/components/Starfield';
import { Reveal, Chapter, Readout, Divider, Tag, cx } from '~/lib/ui';
import { type Chart, type Placement } from '~/lib/astro';
import { GRAHAS, RASHIS } from '~/content/vedic-mapping';
import { NAKSHATRA_DETAILS } from '~/content/nakshatras';
import { useChart } from '~/components/ChartProvider';

type InterpretState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; text: string; degraded: boolean }
  | { status: 'error' };

function formatArc(degrees: number): string {
  const totalMinutes = Math.round(degrees * 60);
  const whole = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${whole}°${String(minutes).padStart(2, '0')}'`;
}

function syllableAt(list: string, pada: number): string {
  const parts = list.split('|');
  const value: string | undefined = parts[pada - 1];
  return value ?? '';
}

function placementsOf(chart: Chart | null): Placement[] {
  if (!chart) return [];
  return Array.isArray(chart.GRAHAS) ? chart.GRAHAS : [];
}

const NAK_MIN = 1;
const NAK_MAX = 27;

function parseNakIndex(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= NAK_MIN && value <= NAK_MAX ? value : undefined;
  }
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!/^\d{1,2}$/.test(trimmed)) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return parsed >= NAK_MIN && parsed <= NAK_MAX ? parsed : undefined;
}

export default function AtlasPage() {
  const search = useSearch({ from: '/atlas' });
  const navigate = useNavigate({ from: '/atlas' });
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart } = useChart();
  const [interpret, setInterpret] = useState<InterpretState>({ status: 'idle' });
  const selectedIndex = search.nak ?? null;

  useEffect(() => {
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
  }, [search.chart]);

  useEffect(() => {
    setInterpret({ status: 'idle' });
  }, [search.nak]);

  const chart = urlChart ?? storedChart;
  const placements = useMemo(() => placementsOf(chart), [chart]);

  const byNakshatra = useMemo(() => {
    const map = new Map<number, Placement[]>();
    for (const placement of placements) {
      const key = placement.nakshatraIndex;
      const list = map.get(key);
      if (list) list.push(placement);
      else map.set(key, [placement]);
    }
    return map;
  }, [placements]);

  const selected = useMemo(
    () => NAKSHATRA_DETAILS.find((nak) => nak.index === selectedIndex) ?? null,
    [selectedIndex],
  );

  const janmaIndex = chart ? (chart.moon?.nakshatraIndex ?? -1) + 1 : -1;

  function selectNak(index: number): void {
    setInterpret({ status: 'idle' });
    void navigate({ to: '/atlas', search: (prev) => ({ ...prev, nak: index }), replace: true });
  }

  function clearNak(): void {
    setInterpret({ status: 'idle' });
    void navigate({ to: '/atlas', search: (prev) => ({ ...prev, nak: undefined }), replace: true });
  }

  async function runInterpret(): Promise<void> {
    if (!chart || !selected) return;
    const birth = chart.input;
    if (!birth || typeof birth.date !== 'string' || typeof birth.time !== 'string' || typeof birth.place !== 'string') {
      setInterpret({ status: 'error' });
      return;
    }
    setInterpret({ status: 'loading' });
    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scope: 'atlas',
          birth,
          context: { selectedNakshatra: selected.index },
        }),
      });
      const payload = (await response.json()) as { text?: string; degraded?: boolean; error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Request failed');
      setInterpret({ status: 'done', text: payload.text ?? '', degraded: payload.degraded === true });
    } catch {
      setInterpret({ status: 'error' });
    }
  }

  const selectedPlanets = selected ? byNakshatra.get(selected.index - 1) ?? [] : [];

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              Nakshatra Atlas
            </h1>
            <p className="text-mute mt-1">
              {chart ? `Reference for ${chart.input?.name ?? 'your chart'}` : 'All 27 lunar mansions'}
            </p>
          </div>
          {chart && (
            <Link to="/canvas" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
              Back to Canvas
            </Link>
          )}
        </div>

        <Reveal>
          <Chapter index="01" title="The 27 Nakshatras" sub="Each nakshatra spans 13°20' of the sidereal zodiac, divided into 4 padas of 3°20'. The Vimsottari dasa lord cycles through the 9 grahas in a fixed sequence." accent="text-gold" />
        </Reveal>

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
          {NAKSHATRA_DETAILS.map((nak, i) => {
            const planets = byNakshatra.get(nak.index - 1) ?? [];
            const isSelected = selectedIndex === nak.index;
            const isJanma = janmaIndex === nak.index;
            return (
              <motion.button
                key={nak.index}
                type="button"
                aria-pressed={isSelected}
                aria-controls={isSelected ? 'nakshatra-detail' : undefined}
                onClick={() => selectNak(nak.index)}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: i * 0.015 }}
                className={cx(
                  'relative flex min-w-0 flex-col items-start gap-1 rounded-xl border p-2 text-left transition-colors sm:p-3',
                  'border-gold/15 bg-void/60 hover:border-gold/50 hover:bg-gold/5',
                  planets.length > 0 && 'border-gold/30 bg-gold/10',
                  isSelected && 'ring-1 ring-gold/50'
                )}
              >
                <span className="mono text-[9px] tracking-[0.22em] text-mute">{nak.index}</span>
                <span className="display text-[11px] leading-tight text-bone sm:text-sm">{nak.name}</span>
                <span className="mono text-[9px] uppercase tracking-[0.18em] text-violet">{GRAHAS[nak.lord].name}</span>
                <span className="line-clamp-2 text-[9px] leading-tight text-mute/80 sm:text-[10px]">{nak.symbol}</span>
                {isJanma && (
                  <span className="mono text-[8px] uppercase tracking-[0.18em] text-gold/80">Janma</span>
                )}
                {planets.length > 0 && (
                  <span className="mono absolute right-1.5 top-1.5 rounded-full border border-gold/40 bg-gold/20 px-1.5 text-[9px] leading-4 text-gold">
                    {planets.length}
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {selected && (
          <motion.section
            id="nakshatra-detail"
            key={selected.index}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            aria-live="polite"
            className="panel mt-8 p-5 md:p-7"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 className="display text-xl md:text-2xl font-semibold text-bone">
                  {selected.name} <span className="text-gold">{selected.devanagari}</span>
                </h2>
                <p className="text-mute text-sm mt-1">
                  #{selected.index} · {selected.gana} Gaṇa · {selected.deityRoman ?? selected.deity}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Tag tone="gold">{selected.index}</Tag>
                <button
                  type="button"
                  onClick={() => { clearNak(); }}
                  className="rounded-lg border border-mute/20 px-3 py-1 font-serif text-xs text-mute transition-colors hover:border-gold/40 hover:text-gold"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-x-6 md:grid-cols-4">
              <Readout label="Lord" value={`${GRAHAS[selected.lord].name} (${GRAHAS[selected.lord].devanagari})`} tone="violet" />
              <Readout label="Deity" value={selected.deityRoman ?? selected.deity} tone="gold" />
              <Readout label="Gaṇa" value={selected.gana} tone="steel" />
              <Readout label="Symbol" value={selected.symbol} tone="mute" />
            </div>

            <Readout label="Arc" value={`13°20' · ${formatArc(selected.start)} → ${formatArc(selected.end)}`} tone="gold" />

            <Divider />

            <div>
              <h3 className="display text-lg font-semibold text-bone mb-3">The Four Pādas</h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {selected.padas.map((pada) => {
                  const here = selectedPlanets.filter((planet) => planet.pada === pada.pada);
                  return (
                    <li key={pada.pada} className="rounded-xl border border-gold/15 bg-void/50 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Pāda {pada.pada}</span>
                        <span className="text-sm text-violet">{GRAHAS[pada.lord].name}</span>
                      </div>
                      <div className="mono mt-1 text-[10px] text-mute">{formatArc(pada.start)} → {formatArc(pada.end)}</div>
                      <div className="mt-1 text-sm text-gold">
                        {syllableAt(selected.syllables, pada.pada)}{' '}
                        <span className="text-mute/70">({syllableAt(selected.syllablesRoman ?? '', pada.pada)})</span>
                      </div>
                      {here.length > 0 && (
                        <div className="mt-2 space-y-1">
                          {here.map((planet) => {
                            const rashi: { name: string } | undefined = RASHIS[planet.signIndex];
                            return (
                              <div key={planet.key} className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-bone">
                                  {GRAHAS[planet.key].name} <span className="text-mute">{GRAHAS[planet.key].symbol}</span>
                                </span>
                                <span className="text-gold">{rashi?.name ?? ''} · Pāda {planet.pada}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <Divider />

            <div>
              <h3 className="display text-lg font-semibold text-bone mb-3">Your Planets Here</h3>
              {selectedPlanets.length > 0 ? (
                <ul className="space-y-2">
                  {selectedPlanets.map((planet) => {
                    const rashi: { name: string } | undefined = RASHIS[planet.signIndex];
                    return (
                      <li key={planet.key} className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/10 pb-2 text-sm">
                        <span className="text-bone">
                          {GRAHAS[planet.key].name} <span className="mono text-mute">{GRAHAS[planet.key].symbol}</span>
                          {planet.retrograde && <span className="mono ml-2 text-[10px] text-crimson">Retrograde</span>}
                        </span>
                        <span className="text-gold">
                          {rashi?.name ?? ''} · Pāda {planet.pada} · {planet.longitude.toFixed(2)}°
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-mute">No planets from your chart fall in this nakṣatra.</p>
              )}
              {janmaIndex === selected.index && (
                <p className="mt-3 text-xs text-gold/80">
                  Your Moon rests in this nakṣatra, pāda {chart?.moonPada ?? chart?.moon?.pada ?? 1}.
                </p>
              )}
            </div>

            <Divider />

            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="display text-lg font-semibold text-bone">Interpret this nakṣatra</h3>
                <button
                  type="button"
                  onClick={() => { void runInterpret(); }}
                  disabled={!chart || interpret.status === 'loading'}
                  className={cx(
                    'rounded-xl border px-4 py-2 font-serif text-sm tracking-wide transition-colors',
                    chart
                      ? 'border-gold/40 text-gold hover:border-gold hover:bg-gold/10'
                      : 'cursor-not-allowed border-mute/20 text-mute/60'
                  )}
                >
                  {interpret.status === 'loading' ? 'Interpreting…' : 'Interpret this nakṣatra'}
                </button>
              </div>

              {!chart && (
                <p className="mt-2 text-xs text-mute">Create a chart on Canvas to interpret this nakṣatra against your own birth data.</p>
              )}

              {interpret.status === 'loading' && (
                <div className="mt-4" role="status" aria-live="polite">
                  <p className="text-sm text-mute">Reading {selected.name} against your chart…</p>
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
          </motion.section>
        )}
      </div>
    </>
  );
}

export const Route = createFileRoute('/atlas')({
  validateSearch: (search: Record<string, unknown>): { chart?: string; nak?: number } => ({
    chart: search.chart as string | undefined,
    nak: parseNakIndex(search.nak),
  }),
  component: AtlasPage,
});