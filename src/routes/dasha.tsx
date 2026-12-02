import { createFileRoute, Link, useSearch } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import Starfield from '~/components/Starfield';
import { Reveal, Readout, Tag, cx } from '~/lib/ui';
import { calculateDasha, type Chart, type DashaPeriod, type DashaResult, type DashaSystem } from '~/lib/astro';
import { NAKSHATRAS } from '~/content/vedic-mapping';
import { useChart } from '~/components/ChartProvider';
import { api } from '~/lib/api-client';

const DASHA_SYSTEMS: { id: DashaSystem; label: string }[] = [
  { id: 'vimshottari', label: 'Vimshottari' },
  { id: 'sputa', label: 'Sputa' },
  { id: 'yogini', label: 'Yogini' },
  { id: 'kalachakra', label: 'Kalachakra' },
  { id: 'char', label: 'Chara' },
  { id: 'ashtottari', label: 'Ashtottari' },
];

const AI_BANNER = 'border-amber-500/25 bg-amber-500/10 text-amber-100';

function formatFixedDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function engineDate(value: string): string {
  return formatFixedDate(new Date(`${value}T00:00:00`));
}

function periodRange(period: DashaPeriod): string {
  return `${engineDate(period.startDate)} -- ${engineDate(period.endDate)}`;
}

function periodYears(period: DashaPeriod): string {
  return `${period.durationYears.toFixed(2)} years`;
}

interface InterpretPayload {
  text?: unknown;
  degraded?: unknown;
}

type AiStatus = 'idle' | 'loading' | 'done' | 'error';

export default function DashaPage() {
  const search = useSearch({ from: '/dasha' });
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart } = useChart();
  const chart = urlChart ?? storedChart;
  const [system, setSystem] = useState<DashaSystem>('vimshottari');
  const [aiStatus, setAiStatus] = useState<AiStatus>('idle');
  const [aiText, setAiText] = useState('');
  const [aiDegraded, setAiDegraded] = useState(false);
  const [aiError, setAiError] = useState('');

  const dashaData = useMemo<DashaResult | null>(() => {
    if (!chart) return null;
    try {
      return calculateDasha(chart, system);
    } catch {
      return null;
    }
  }, [chart, system]);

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
    setAiStatus('idle');
    setAiText('');
    setAiDegraded(false);
    setAiError('');
  }, [system]);

  async function runInterpretation(birth: Chart['input']) {
    setAiStatus('loading');
    setAiText('');
    setAiDegraded(false);
    setAiError('');
    try {
      const res = await api.post('/api/interpret', {
        scope: 'dasha',
        birth,
        context: { dashaSystem: system },
      });
      if (!res.ok) {
        setAiStatus('error');
        setAiError(res.error ?? 'The interpretation request failed. The deterministic daśā facts are shown below.');
        return;
      }
      const payload = (await res.json()) as InterpretPayload;
      const text = typeof payload.text === 'string' ? payload.text.trim() : '';
      if (!text) {
        setAiStatus('error');
        setAiError('The interpretation service returned no narrative. The deterministic daśā facts are shown below.');
        return;
      }
      setAiText(text);
      setAiDegraded(payload.degraded === true);
      setAiStatus('done');
    } catch {
      setAiStatus('error');
      setAiError('The interpretation request could not be completed. The deterministic daśā facts are shown below.');
    }
  }

  if (!chart || !dashaData) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl font-semibold text-bone">Dasa Timeline</h1>
          <p className="mt-4 text-mute">Create a chart first to view your Vimsottari dasa.</p>
          <Link to="/chart" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void">
            Create Chart
          </Link>
        </div>
      </>
    );
  }

  const moon = chart.GRAHAS.find((p) => p.key === 'moon')!;
  const current = dashaData.currentMahadasha;
  const antardasha = dashaData.currentAntardasha;
  const pratyantardasha = dashaData.currentPratyantardasha;
  const currentIndex = dashaData.mahadashaSequence.findIndex(
    (p) => p.planet === current.planet && p.startDate === current.startDate,
  );
  const cycleYears = dashaData.mahadashaSequence.reduce((total, p) => total + p.durationYears, 0);
  const systemLabel = DASHA_SYSTEMS.find((s) => s.id === system)?.label ?? system;

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              {systemLabel} Dasa -- {chart.input.name}
            </h1>
            <p className="text-mute mt-1">
              {NAKSHATRAS[moon.nakshatraIndex].name} . Pada {moon.pada} . {systemLabel} system
            </p>
          </div>
          <Link to="/canvas" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
            Back to Canvas
          </Link>
        </div>

        <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Dasa system">
          {DASHA_SYSTEMS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={system === s.id}
              onClick={() => setSystem(s.id)}
              className={cx(
                'rounded-xl px-3 py-2 font-serif text-xs sm:text-sm tracking-wide transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70',
                system === s.id
                  ? 'bg-gradient-to-r from-gold to-gold-deep text-void shadow-lg'
                  : 'border border-gold/30 bg-void/60 text-bone hover:border-gold hover:bg-gold/10',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {dashaData.system !== system && (
          <p className="mb-6 text-xs text-mute">
            The engine resolves this selection to the {dashaData.system} sequence.
          </p>
        )}

        <Reveal>
          <div className="panel p-6 mb-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Readout label="Mahadasa Lord" value={`${current.planet} (${current.planetSanskrit})`} tone="gold" />
              <Readout label="Antardasha Lord" value={`${antardasha.planet} (${antardasha.planetSanskrit})`} tone="steel" />
              <Readout label="Mahadasa Span" value={periodRange(current)} tone="mute" />
              <Readout label="Cycle" value={`${cycleYears.toFixed(0)} years`} tone="violet" />
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="panel p-6">
            <h3 className="display text-lg font-semibold text-bone mb-4">Complete Dasa Sequence</h3>
            <div className="space-y-2">
              {dashaData.mahadashaSequence.map((period, i) => {
                const isCurrent = i === currentIndex;
                return (
                  <motion.div
                    key={`${period.planet}-${period.startDate}`}
                    className={cx('flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-lg transition-all', isCurrent ? 'bg-gold/10 border border-gold/30' : 'bg-void/40 border border-gold/10 hover:border-gold/30')}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: i * 0.05 }}
                  >
                    <div className="flex items-center gap-4">
                      <div className={cx('w-10 h-10 rounded-lg flex items-center justify-center font-mono text-lg', isCurrent ? 'bg-gold/20 text-gold' : 'bg-slate2 text-mute')}>
                        {i + 1}
                      </div>
                      <div>
                        <div className="font-semibold text-bone">{period.planet} <span className="text-gold">({period.planetSanskrit})</span></div>
                        <div className="text-sm text-mute">{periodRange(period)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-right md:text-left">
                      <div className="font-mono text-gold">{periodYears(period)}</div>
                      {isCurrent && <Tag tone="gold">Current</Tag>}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="panel p-6 mt-8">
            <h3 className="display text-lg font-semibold text-bone mb-1">Current Mahadasa</h3>
            <p className="text-sm text-mute mb-4">
              {current.planet} ({current.planetSanskrit}) . {periodRange(current)}
            </p>
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-void/40 border border-gold/10">
                <div>
                  <div className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Antardasha</div>
                  <div className="font-semibold text-bone">{antardasha.planet} <span className="text-gold">({antardasha.planetSanskrit})</span></div>
                  <div className="text-sm text-mute">{periodRange(antardasha)}</div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="font-mono text-gold">{periodYears(antardasha)}</div>
                  <Tag tone="steel">Current</Tag>
                </div>
              </div>
              {pratyantardasha && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-void/40 border border-gold/10">
                  <div>
                    <div className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Pratyantardasha</div>
                    <div className="font-semibold text-bone">{pratyantardasha.planet} <span className="text-gold">({pratyantardasha.planetSanskrit})</span></div>
                    <div className="text-sm text-mute">{periodRange(pratyantardasha)}</div>
                  </div>
                  <div className="font-mono text-gold">{periodYears(pratyantardasha)}</div>
                </div>
              )}
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="panel p-6 mt-8">
            <h3 className="display text-lg font-semibold text-bone mb-4">Upcoming Transitions</h3>
            {dashaData.upcomingTransitions.length === 0 ? (
              <p className="text-sm text-mute">No further transitions are listed for this sequence.</p>
            ) : (
              <div className="space-y-2">
                {dashaData.upcomingTransitions.map((transition) => (
                  <div key={`${transition.period.planet}-${transition.date}`} className="flex items-center justify-between gap-4 p-3 rounded-lg bg-void/40 border border-gold/10">
                    <div>
                      <div className="font-semibold text-bone">{transition.period.planet} <span className="text-gold">({transition.period.planetSanskrit})</span></div>
                      <div className="text-sm text-mute">Begins {engineDate(transition.date)}</div>
                    </div>
                    <div className="font-mono text-gold">{periodYears(transition.period)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Reveal>

        <Reveal>
          <div className="panel p-6 mt-8">
            <h3 className="display text-lg font-semibold text-bone mb-4">AI Interpretation</h3>
            <button
              type="button"
              onClick={() => runInterpretation(chart.input)}
              disabled={aiStatus === 'loading'}
              aria-busy={aiStatus === 'loading'}
              className="rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 py-2.5 font-serif text-sm tracking-wide text-void hover:from-gold-light hover:to-gold disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              {aiStatus === 'loading' ? 'Interpreting...' : 'Interpret this period'}
            </button>
            <div aria-live="polite" className="mt-4">
              {aiStatus === 'loading' && (
                <p className="text-sm text-mute">Reading the current daśā period...</p>
              )}
              {aiStatus === 'error' && (
                <p className={cx('rounded-xl border px-4 py-3 text-sm', AI_BANNER)}>{aiError}</p>
              )}
              {aiStatus === 'done' && (
                <div className={cx('rounded-xl border px-4 py-4', AI_BANNER)}>
                  {aiDegraded && (
                    <p className="text-sm">The deterministic daśā facts are shown below; the AI narrative is unavailable.</p>
                  )}
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{aiText}</p>
                </div>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </>
  );
}

export const Route = createFileRoute("/dasha")({
  validateSearch: (search) => search as { chart?: string },
  component: DashaPage,
});