import { createFileRoute, Link, useSearch } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import Starfield from '~/components/Starfield';
import { Reveal, Chapter, Readout, Divider, Tag, cx } from '~/lib/ui';
import {
  computePanchang,
  computeTransits,
  dms,
  vimshottariDasha,
  type Chart,
  type Placement,
  type TransitPosition,
} from '~/lib/astro';
import { GRAHAS, RASHIS, NAKSHATRAS, PROBLEM_AREA_MANTRAS, type ProblemArea } from '~/content/vedic-mapping';
import { useChart } from '~/components/ChartProvider';

type InterpretState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; text: string; degraded: boolean }
  | { status: 'error' };

interface MonthKey {
  year: number;
  month: number;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatFixedDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatMonthLabel(key: MonthKey): string {
  return `${MONTH_NAMES[key.month]} ${key.year}`;
}

function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const total = key.year * 12 + key.month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
}

function monthInstant(key: MonthKey, offsetMinutes: number): Date {
  return new Date(Date.UTC(key.year, key.month, 15, 12, 0, 0) - offsetMinutes * 60000);
}

function formatShifted(date: Date, offsetMinutes: number): string {
  const shifted = new Date(date.getTime() + offsetMinutes * 60000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function groupBySign<T extends { signIndex: number }>(items: readonly T[]): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const item of items) {
    const list = map.get(item.signIndex);
    if (list) list.push(item);
    else map.set(item.signIndex, [item]);
  }
  return map;
}

export default function RashifalPage() {
  const search = useSearch({ from: '/rashifal' }) as { chart?: string };
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart } = useChart();
  const [month, setMonth] = useState<MonthKey>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedSign, setSelectedSign] = useState<number | null>(null);
  const [monthInterpret, setMonthInterpret] = useState<InterpretState>({ status: 'idle' });
  const [signInterpret, setSignInterpret] = useState<InterpretState>({ status: 'idle' });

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

  const chart = urlChart ?? storedChart;
  const monthLabel = useMemo(() => formatMonthLabel(month), [month]);
  const instant = useMemo(() => (chart ? monthInstant(month, chart.offsetMinutes) : null), [chart, month]);
  const panchang = useMemo(
    () => (chart && instant ? computePanchang(instant, chart.offsetMinutes) : null),
    [chart, instant],
  );
  const transits = useMemo(() => (instant ? computeTransits(instant) : []), [instant]);
  const dasha = useMemo(() => (chart ? vimshottariDasha(chart, 9) : null), [chart]);
  const natalBySign = useMemo(() => groupBySign<Placement>(chart?.GRAHAS ?? []), [chart]);
  const transitBySign = useMemo(() => groupBySign<TransitPosition>(transits), [transits]);

  useEffect(() => {
    setSignInterpret({ status: 'idle' });
  }, [selectedSign, month.year, month.month]);

  useEffect(() => {
    setMonthInterpret({ status: 'idle' });
  }, [month.year, month.month]);

  function selectSign(index: number): void {
    setSelectedSign(index);
  }

  async function runInterpret(target: 'month' | 'sign', rashiName: string): Promise<void> {
    if (!chart) return;
    const birth = chart.input;
    if (!birth || typeof birth.date !== 'string' || typeof birth.time !== 'string' || typeof birth.place !== 'string') {
      if (target === 'month') setMonthInterpret({ status: 'error' });
      else setSignInterpret({ status: 'error' });
      return;
    }
    if (target === 'month') setMonthInterpret({ status: 'loading' });
    else setSignInterpret({ status: 'loading' });
    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scope: 'rashifal',
          birth,
          context: { rashi: rashiName, month: monthLabel },
        }),
      });
      const payload = (await response.json()) as { text?: string; degraded?: boolean; error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Request failed');
      const next: InterpretState = { status: 'done', text: payload.text ?? '', degraded: payload.degraded === true };
      if (target === 'month') setMonthInterpret(next);
      else setSignInterpret(next);
    } catch {
      if (target === 'month') setMonthInterpret({ status: 'error' });
      else setSignInterpret({ status: 'error' });
    }
  }

  if (!chart || !panchang || !dasha) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl font-semibold text-bone">Daily Rashifal</h1>
          <p className="mt-4 text-mute">Create a chart first to view your monthly horoscope.</p>
          <Link to="/chart" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void">
            Create Chart
          </Link>
        </div>
      </>
    );
  }
  const moonPlacement = chart.GRAHAS.find((p) => p.key === 'moon') ?? chart.moon;
  const moonRashi = RASHIS[chart.moonSign];
  const lagnaRashi = RASHIS[chart.lagna.signIndex];
  const nowMs = Date.now();
  const currentDasha =
    dasha.periods.find((p) => {
      const start = new Date(p.start).getTime();
      const end = new Date(p.end).getTime();
      return Number.isFinite(start) && Number.isFinite(end) && start <= nowMs && nowMs < end;
    }) ?? dasha.periods[0];
  const balance = dasha.balance;
  const moonTransit = transits.find((t) => t.key === 'moon');
  const selected = selectedSign !== null ? RASHIS[selectedSign] : null;
  const selectedNatal = selectedSign !== null ? natalBySign.get(selectedSign) ?? [] : [];
  const selectedTransits = selectedSign !== null ? transitBySign.get(selectedSign) ?? [] : [];
  const selectedHouse = selectedSign !== null ? ((selectedSign - chart.lagna.signIndex + 12) % 12) + 1 : 0;
  const now = new Date();
  const currentMonthKey: MonthKey = { year: now.getFullYear(), month: now.getMonth() };
  const isCurrentMonth = currentMonthKey.year === month.year && currentMonthKey.month === month.month;

  const focusAreas: ProblemArea[] = ['career', 'wealth', 'relationships', 'health', 'education', 'spiritual', 'protection', 'family'];

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 md:px-8 pb-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              Daily Rashifal — {chart.input.name}
            </h1>
            <p className="text-mute mt-1">
              {monthLabel} · {panchang.varaName} · {panchang.tithiName} {panchang.paksha} Paksha
            </p>
          </div>
          <Link to="/canvas" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
            Back to Canvas
          </Link>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-8">
            <Reveal>
              <nav aria-label="Month navigation" className="panel flex flex-wrap items-center justify-between gap-3 p-4">
                <button
                  type="button"
                  onClick={() => setMonth(shiftMonth(month, -1))}
                  aria-label="Previous month"
                  className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10"
                >
                  ‹ Previous
                </button>
                <div className="min-w-[9rem] text-center">
                  <div className="mono text-[9px] uppercase tracking-[0.28em] text-mute">Selected Month</div>
                  <div className="display text-xl md:text-2xl font-semibold text-gold">{monthLabel}</div>
                </div>
                <div className="flex items-center gap-2">
                  {!isCurrentMonth && (
                    <button
                      type="button"
                      onClick={() => setMonth(currentMonthKey)}
                      aria-current="date"
                      className="rounded-xl border border-mute/25 bg-void/60 px-3 py-2 font-serif text-xs tracking-wide text-mute transition-colors hover:border-gold/50 hover:text-gold"
                    >
                      This Month
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMonth(shiftMonth(month, 1))}
                    aria-label="Next month"
                    className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10"
                  >
                    Next ›
                  </button>
                </div>
              </nav>
            </Reveal>

            <Reveal>
              <Chapter index="01" title="Pañchāṅga of the Month" sub={`The five limbs of time for ${monthLabel}, computed at ${formatShifted(instant as Date, chart.offsetMinutes)} in your chart's offset`} accent="text-gold" />
              <div className="panel p-6">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Readout label="Tithi" value={`${panchang.tithiName} (${panchang.paksha})`} tone="gold" />
                  <Readout label="Vāra" value={panchang.varaName} tone="steel" />
                  <Readout label="Nakṣatra" value={moonTransit ? NAKSHATRAS[moonTransit.nakshatraIndex].name : '—'} tone="violet" hint="Candra at the month's reference instant" />
                  <Readout label="Yoga" value={panchang.yogaName} tone="jade" />
                  <Readout label="Karaṇa" value={panchang.karanaName} tone="rust" />
                  <Readout label="Māsa (Amānta)" value={panchang.lunarMonth.amantaName} tone="mute" />
                  <Readout label="Māsa (Pūrṇimānta)" value={panchang.lunarMonth.purnimantaName} tone="mute" />
                  <Readout label="Saṃvat" value={`${panchang.samvat.shaka} Śaka / ${panchang.samvat.vikram} Vikrama`} tone="mute" />
                </div>
              </div>
            </Reveal>

            <Reveal>
              <Chapter index="02" title="The Twelve Signs" sub="Your natal placements and the month's transits, sign by sign" accent="text-gold" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {RASHIS.map((rashi) => {
                  const natal = natalBySign.get(rashi.index) ?? [];
                  const here = transitBySign.get(rashi.index) ?? [];
                  const isSelected = selectedSign === rashi.index;
                  return (
                    <button
                      type="button"
                      key={rashi.index}
                      aria-pressed={isSelected}
                      aria-controls="rashi-detail"
                      onClick={() => selectSign(rashi.index)}
                      className={cx(
                        'flex min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition-colors',
                        'border-gold/15 bg-void/60 hover:border-gold/50 hover:bg-gold/5',
                        natal.length > 0 && 'border-gold/45 bg-gold/10',
                        isSelected && 'ring-1 ring-gold/60'
                      )}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="font-devanagari text-xl text-gold">{rashi.devanagari}</span>
                        <span className="mono text-[9px] uppercase tracking-[0.16em] text-mute">{rashi.english}</span>
                      </span>
                      <span className="display text-sm font-semibold text-bone">{rashi.name}</span>
                      <span className="mono text-[9px] uppercase tracking-[0.16em] text-violet">
                        Lord {GRAHAS[rashi.lord].name}
                      </span>
                      <span className="mt-1 block text-[10px] leading-tight">
                        {natal.length > 0 ? (
                          <span className="text-gold/90">Natal: {natal.map((p) => GRAHAS[p.key].name).join(', ')}</span>
                        ) : (
                          <span className="text-mute/70">No natal planets</span>
                        )}
                      </span>
                      <span className="block text-[10px] leading-tight text-steel/90">
                        Transit: {here.length > 0 ? here.map((t) => GRAHAS[t.key].name).join(', ') : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Reveal>
            {selected && (
              <motion.section
                id="rashi-detail"
                key={selected.index}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                aria-live="polite"
                className="panel p-5 md:p-7"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="display text-xl md:text-2xl font-semibold text-bone">
                      {selected.name} <span className="text-gold">{selected.devanagari}</span>
                    </h2>
                    <p className="text-mute text-sm mt-1">
                      {selected.english} · House {selectedHouse} from {lagnaRashi.name} lagna · {monthLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Tag tone="gold">{selected.name}</Tag>
                    <button
                      type="button"
                      onClick={() => setSelectedSign(null)}
                      className="rounded-lg border border-mute/20 px-3 py-1 font-serif text-xs text-mute transition-colors hover:border-gold/40 hover:text-gold"
                    >
                      Close
                    </button>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-x-6 md:grid-cols-4">
                  <Readout label="Lord" value={`${GRAHAS[selected.lord].name} (${GRAHAS[selected.lord].devanagari})`} tone="violet" />
                  <Readout label="Natal Planets" value={selectedNatal.length > 0 ? selectedNatal.map((p) => GRAHAS[p.key].name).join(', ') : 'None'} tone="gold" />
                  <Readout label="Transits" value={selectedTransits.length > 0 ? selectedTransits.map((t) => GRAHAS[t.key].name).join(', ') : 'None'} tone="steel" />
                  <Readout label="Tithi" value={`${panchang.tithiName} (${panchang.paksha})`} tone="mute" />
                </div>

                <Divider />

                <div>
                  <h3 className="display text-lg font-semibold text-bone mb-3">Natal Planets in {selected.name}</h3>
                  {selectedNatal.length > 0 ? (
                    <ul className="space-y-2">
                      {selectedNatal.map((planet) => (
                        <li key={planet.key} className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/10 pb-2 text-sm">
                          <span className="text-bone">
                            {GRAHAS[planet.key].name} <span className="mono text-mute">{GRAHAS[planet.key].symbol}</span>
                            {planet.retrograde && <span className="mono ml-2 text-[10px] text-crimson">Retrograde</span>}
                          </span>
                          <span className="text-gold">{dms(planet.degreeInSign)} · Pāda {planet.pada}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-mute">No planets from your chart fall in {selected.name}.</p>
                  )}
                </div>

                <Divider />

                <div>
                  <h3 className="display text-lg font-semibold text-bone mb-3">Transits in {selected.name} — {monthLabel}</h3>
                  {selectedTransits.length > 0 ? (
                    <ul className="space-y-2">
                      {selectedTransits.map((transit) => (
                        <li key={transit.key} className="flex flex-wrap items-center justify-between gap-2 border-b border-gold/10 pb-2 text-sm">
                          <span className="text-bone">
                            {GRAHAS[transit.key].name} <span className="mono text-mute">{GRAHAS[transit.key].symbol}</span>
                            {transit.retrograde && <span className="mono ml-2 text-[10px] text-crimson">Retrograde</span>}
                          </span>
                          <span className="text-steel">{dms(transit.degreeInSign)} · {NAKSHATRAS[transit.nakshatraIndex].name}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-mute">No grahas transit {selected.name} at the month's reference instant.</p>
                  )}
                </div>

                <Divider />

                <div>
                  <h3 className="display text-lg font-semibold text-bone mb-3">Month's Pañchāṅga Context</h3>
                  <div className="grid grid-cols-2 gap-x-6 md:grid-cols-4">
                    <Readout label="Tithi" value={`${panchang.tithiName} (${panchang.paksha})`} tone="gold" />
                    <Readout label="Vāra" value={panchang.varaName} tone="steel" />
                    <Readout label="Nakṣatra" value={moonTransit ? NAKSHATRAS[moonTransit.nakshatraIndex].name : '—'} tone="violet" />
                    <Readout label="Yoga" value={panchang.yogaName} tone="jade" />
                  </div>
                </div>

                <Divider />

                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="display text-lg font-semibold text-bone">Interpret {selected.name}</h3>
                    <button
                      type="button"
                      onClick={() => { void runInterpret('sign', selected.name); }}
                      disabled={signInterpret.status === 'loading'}
                      className={cx(
                        'rounded-xl border px-4 py-2 font-serif text-sm tracking-wide transition-colors',
                        signInterpret.status === 'loading'
                          ? 'cursor-not-allowed border-mute/20 text-mute/60'
                          : 'border-gold/40 text-gold hover:border-gold hover:bg-gold/10'
                      )}
                    >
                      {signInterpret.status === 'loading' ? 'Interpreting…' : 'Interpret this sign'}
                    </button>
                  </div>

                  {signInterpret.status === 'loading' && (
                    <div className="mt-4" role="status" aria-live="polite">
                      <p className="text-sm text-mute">Reading {selected.name} against your chart…</p>
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-void-elevated">
                        <div className="h-full w-1/3 animate-pulse rounded-full bg-gold/40" />
                      </div>
                    </div>
                  )}

                  {signInterpret.status === 'done' && (
                    <div className="mt-4">
                      {signInterpret.degraded && (
                        <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
                          The deterministic facts are shown above; the AI narrative is unavailable right now.
                        </p>
                      )}
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-bone/90">{signInterpret.text}</p>
                    </div>
                  )}

                  {signInterpret.status === 'error' && (
                    <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
                      The interpretation could not be loaded right now. The deterministic facts above remain available.
                    </p>
                  )}
                </div>
              </motion.section>
            )}
            <Reveal>
              <Chapter index="03" title="Interpret This Month" sub={`A narrative reading of ${monthLabel} for your chart`} accent="text-gold" />
              <div className="panel p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => { void runInterpret('month', moonRashi.name); }}
                    disabled={monthInterpret.status === 'loading'}
                    className={cx(
                      'rounded-xl border px-4 py-2 font-serif text-sm tracking-wide transition-colors',
                      monthInterpret.status === 'loading'
                        ? 'cursor-not-allowed border-mute/20 text-mute/60'
                        : 'border-gold/40 text-gold hover:border-gold hover:bg-gold/10'
                    )}
                  >
                    {monthInterpret.status === 'loading' ? 'Interpreting…' : 'Interpret this month'}
                  </button>
                  <span className="mono text-[10px] uppercase tracking-[0.22em] text-mute">
                    {monthLabel} · {moonRashi.name} rāśi
                  </span>
                </div>

                {monthInterpret.status === 'loading' && (
                  <div className="mt-4" role="status" aria-live="polite">
                    <p className="text-sm text-mute">Reading {monthLabel} against your chart…</p>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-void-elevated">
                      <div className="h-full w-1/3 animate-pulse rounded-full bg-gold/40" />
                    </div>
                  </div>
                )}

                {monthInterpret.status === 'done' && (
                  <div className="mt-4">
                    {monthInterpret.degraded && (
                      <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
                        The deterministic facts are shown above; the AI narrative is unavailable right now.
                      </p>
                    )}
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-bone/90">{monthInterpret.text}</p>
                  </div>
                )}

                {monthInterpret.status === 'error' && (
                  <p className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
                    The interpretation could not be loaded right now. The deterministic facts above remain available.
                  </p>
                )}
              </div>
            </Reveal>

            <Reveal>
              <Chapter index="04" title="Current Daśā Period" sub="Vimśottarī daśā balance and running period" accent="text-gold" />
              <div className="panel p-6">
                <div className="grid gap-4 md:grid-cols-3">
                  <div className={cx('p-4 rounded-lg border', 'bg-gold/10 border-gold/30')}>
                    <div className="text-xs text-mute uppercase tracking-widest">Mahādaśā Lord</div>
                    <div className="font-semibold text-bone mt-1">{currentDasha.lord} <span className="text-gold">({currentDasha.lordDevanagari})</span></div>
                    <div className="text-sm text-mute mt-1">{formatFixedDate(currentDasha.start)} — {formatFixedDate(currentDasha.end)}</div>
                    <div className="text-sm font-mono text-gold mt-1">{currentDasha.years.toFixed(2)} years</div>
                    <span className="mt-2 inline-flex"><Tag tone="gold">Current</Tag></span>
                  </div>
                  <div className={cx('p-4 rounded-lg border', 'bg-void/40 border-gold/10')}>
                    <div className="text-xs text-mute uppercase tracking-widest">Balance Remaining</div>
                    <div className="font-semibold text-bone mt-1">{balance.lord} ({balance.lordDevanagari})</div>
                    <div className="text-sm font-mono text-gold mt-1">{balance.yearsLeft.toFixed(2)} years</div>
                  </div>
                  <div className={cx('p-4 rounded-lg border', 'bg-void/40 border-gold/10')}>
                    <div className="text-xs text-mute uppercase tracking-widest">Janma Nakṣatra</div>
                    <div className="font-semibold text-bone mt-1">{NAKSHATRAS[moonPlacement.nakshatraIndex].name} <span className="text-gold">({NAKSHATRAS[moonPlacement.nakshatraIndex].devanagari})</span></div>
                    <div className="text-sm text-mute mt-1">Pada {moonPlacement.pada} · Syllable {NAKSHATRAS[moonPlacement.nakshatraIndex].syllablesRoman[moonPlacement.pada - 1]}</div>
                  </div>
                </div>
                <div className="mt-6 space-y-2">
                  {dasha.periods.slice(1, 4).map((period, i) => (
                    <div key={i} className={cx('flex items-center justify-between p-3 rounded-lg', 'bg-void/40 border border-gold/10')}>
                      <div>
                        <div className="font-semibold text-bone">{period.lord} ({period.lordDevanagari})</div>
                        <div className="text-sm text-mute">{formatFixedDate(period.start)} — {formatFixedDate(period.end)}</div>
                      </div>
                      <div className="font-mono text-gold">{period.years.toFixed(2)} years</div>
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>

            <Reveal>
              <Chapter index="05" title="Remedies & Mantras" sub="Nakshatra-based mantras for your chart" accent="text-violet" />
              <div className="panel p-6 space-y-4">
                <div className="bg-violet/10 border border-violet/30 p-4 rounded-xl">
                  <h4 className="display text-sm font-semibold text-violet mb-2">Primary Mantra</h4>
                  <div className="font-devanagari text-xl text-gold">{PROBLEM_AREA_MANTRAS.career.devanagari}</div>
                  <div className="mono text-sm text-mute mt-1">{PROBLEM_AREA_MANTRAS.career.roman}</div>
                  <div className="text-sm text-mute/60 mt-1">{PROBLEM_AREA_MANTRAS.career.gloss}</div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {focusAreas.map((area) => {
                    const m = PROBLEM_AREA_MANTRAS[area];
                    const g = GRAHAS[m.planet];
                    return (
                      <div key={area} className="p-3 bg-void/40 border border-gold/10 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <span style={{ color: g.colour.glow }} className="font-mono">{g.symbol}</span>
                          <span className="font-semibold text-bone capitalize">{area}</span>
                        </div>
                        <div className="text-[10px] text-gold/60 font-mono">{m.roman}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Reveal>
          </div>

          <aside className="space-y-6">
            <Reveal>
              <div className="panel p-6 sticky top-24">
                <h3 className="display text-lg font-semibold text-bone mb-4">Quick Facts</h3>
                <div className="space-y-3">
                  <Readout label="Name" value={chart.input.name} tone="gold" />
                  <Readout label="Birth" value={`${chart.input.date} · ${chart.input.time}`} tone="mute" />
                  <Readout label="Place" value={chart.input.place} tone="mute" />
                  <Readout label="Month" value={monthLabel} tone="gold" />
                  <Readout label="Reference Instant" value={`${formatShifted(instant as Date, chart.offsetMinutes)} (UTC${chart.offsetMinutes >= 0 ? '+' : '-'}${String(Math.floor(Math.abs(chart.offsetMinutes) / 60)).padStart(2, '0')}:${String(Math.abs(chart.offsetMinutes) % 60).padStart(2, '0')})`} tone="mute" />
                  <Readout label="Lagna" value={`${lagnaRashi.name} (${lagnaRashi.devanagari})`} tone="gold" />
                  <Readout label="Moon" value={`${moonRashi.name} · Pd ${moonPlacement.pada} (${moonRashi.devanagari})`} tone="steel" />
                  <Readout label="Sun" value={RASHIS[chart.sunSign].name} tone="gold" />
                  <Readout label="Ruling Planet" value={GRAHAS[chart.rulingPlanet].name} tone="violet" />
                  <Readout label="Janma Nakṣatra" value={`${NAKSHATRAS[moonPlacement.nakshatraIndex].name} · Pada ${moonPlacement.pada}`} tone="jade" />
                  <Readout label="Ayanaṃśa" value={`${chart.ayanamsa.toFixed(4)}°`} tone="mute" />
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Navigate</h3>
                <div className="space-y-2">
                  <Link to="/dasha" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Full Daśā Timeline</div>
                    <div className="text-sm text-mute mt-1">5-level Vimśottarī recursion with current periods</div>
                  </Link>
                  <Link to="/canvas" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Chart Canvas</div>
                    <div className="text-sm text-mute mt-1">Zodiac wheel, rāśi charts, graha details</div>
                  </Link>
                  <Link to="/atlas" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Nakṣatra Atlas</div>
                    <div className="text-sm text-mute mt-1">All 27 nakṣatras with deity, symbol, syllables</div>
                  </Link>
                  <Link to="/sky" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Live Transits</div>
                    <div className="text-sm text-mute mt-1">Gochara overlaid on natal chart</div>
                  </Link>
                </div>
              </div>
            </Reveal>
          </aside>
        </div>
      </div>
    </>
  );
}

export const Route = createFileRoute('/rashifal')({
  component: RashifalPage,
});