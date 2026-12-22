import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import Starfield from '~/components/Starfield';
import { Reveal, Tag, cx } from '~/lib/ui';
import { useChart } from '~/components/ChartProvider';
import { api } from '~/lib/api-client';
import { buildPredictionsTimeline, type PredictionWindow } from '~/lib/predictions';

const AI_BANNER = 'border-amber-500/25 bg-amber-500/10 text-amber-100';

function formatDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function durationLabel(window: PredictionWindow): string {
  const start = new Date(window.start).getTime();
  const end = new Date(window.end).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return '';
  const days = Math.round((end - start) / 86400000);
  const years = Math.floor(days / 365);
  const months = Math.round((days - years * 365) / 30);
  if (years <= 0) return `${months} month${months === 1 ? '' : 's'}`;
  if (months <= 0) return `${years} year${years === 1 ? '' : 's'}`;
  return `${years}y ${months}m`;
}

type AiStatus = 'idle' | 'loading' | 'done' | 'error';

export default function PredictionsTimeline() {
  const { chart, ready } = useChart();
  const [status, setStatus] = useState<AiStatus>('idle');
  const [text, setText] = useState('');
  const [degraded, setDegraded] = useState(false);
  const [message, setMessage] = useState('');

  const timeline = useMemo(() => {
    if (!chart) return null;
    try {
      return buildPredictionsTimeline(chart);
    } catch {
      return null;
    }
  }, [chart]);

  async function runInterpretation() {
    if (!timeline) return;
    setStatus('loading');
    setText('');
    setMessage('');
    try {
      const res = await api.post('/api/interpret', {
        scope: 'prediction',
        context: {
          windows: timeline.windows.map((window) => ({
            label: window.label,
            start: window.start,
            end: window.end,
            headline: window.headline,
            focus: window.focus,
            note: window.note,
          })),
        },
      });
      if (!res.ok) {
        setStatus('error');
        setMessage('The interpretation request failed. The deterministic timeline below is complete.');
        return;
      }
      const payload = (await res.json()) as { text?: unknown; degraded?: unknown };
      const value = typeof payload.text === 'string' ? payload.text.trim() : '';
      if (!value) {
        setStatus('error');
        setMessage('The interpretation service returned no narrative. The deterministic timeline below is complete.');
        return;
      }
      setText(value);
      setDegraded(payload.degraded === true);
      setStatus('done');
    } catch {
      setStatus('error');
      setMessage('The interpretation request could not be completed. The deterministic timeline below is complete.');
    }
  }

  if (!ready) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center text-mute">Loading your chart...</div>
      </>
    );
  }

  if (!chart || !timeline) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl font-semibold text-bone">Predictions Timeline</h1>
          <p className="mt-4 text-mute">Create a chart first to view your Vimshottari predictions timeline.</p>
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
      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">Predictions Timeline</h1>
            <p className="text-mute mt-1">{timeline.horizonLabel}</p>
          </div>
          <Link to="/dasha" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
            Full Dasa Sequence
          </Link>
        </div>

        <Reveal>
          <p className="panel p-4 mb-6 text-xs text-mute">{timeline.disclaimer}</p>
        </Reveal>

        <div aria-live="polite" className="space-y-3">
          {timeline.windows.length === 0 ? (
            <p className="panel p-5 text-sm text-mute">No dasha periods are available for this chart yet.</p>
          ) : (
            timeline.windows.map((window, index) => (
              <Reveal key={window.id} delay={index * 40}>
                <article className={cx('panel p-5', window.active && 'border-gold/50 bg-gold/5')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="mono text-[10px] uppercase tracking-[0.22em] text-mute">
                        {window.kind === "mahadasha" ? "Mahadaśā" : "Antardaśā"}
                      </div>
                      <h2 className="display text-lg font-semibold text-bone mt-1">{window.label}</h2>
                      <p className="text-sm text-mute mt-1">
                        {formatDate(window.start)} – {formatDate(window.end)}
                        {durationLabel(window) ? ` · about ${durationLabel(window)}` : ''}
                      </p>
                    </div>
                    {window.active ? <Tag tone="gold">Now</Tag> : null}
                  </div>
                  <p className="mt-3 text-sm text-bone">{window.headline}</p>
                  {window.focus.length > 0 ? (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {window.focus.map((focus) => (
                        <li key={focus} className="rounded-full border border-gold/25 bg-void/60 px-3 py-1 text-xs text-mute">
                          {focus}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="mt-3 text-sm text-mute">{window.note}</p>
                </article>
              </Reveal>
            ))
          )}
        </div>

        <Reveal>
          <div className="panel p-6 mt-8">
            <h2 className="display text-lg font-semibold text-bone mb-1">AI Interpretation</h2>
            <p className="text-sm text-mute mb-4">A reflective narrative over the same deterministic periods - the timeline above never changes.</p>
            <button
              type="button"
              onClick={runInterpretation}
              disabled={status === 'loading'}
              aria-busy={status === 'loading'}
              className="rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 py-2.5 font-serif text-sm tracking-wide text-void hover:from-gold-light hover:to-gold disabled:opacity-60 disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              {status === 'loading' ? 'Interpreting...' : 'Interpret this timeline'}
            </button>
            <div aria-live="polite" className="mt-4">
              {status === 'loading' ? <p className="text-sm text-mute">Reading the periods...</p> : null}
              {status === 'error' ? <p className={cx('rounded-xl border px-4 py-3 text-sm', AI_BANNER)}>{message}</p> : null}
              {status === 'done' ? (
                <div className={cx('rounded-xl border px-4 py-4', AI_BANNER)}>
                  {degraded ? <p className="text-sm">The AI narrative is unavailable; the deterministic timeline above is complete.</p> : null}
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{text}</p>
                </div>
              ) : null}
            </div>
          </div>
        </Reveal>
      </div>
    </>
  );
}