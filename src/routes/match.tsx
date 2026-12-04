import { Link, useSearch, createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Starfield from '~/components/Starfield';
import { Reveal, Tag, Chapter, Readout, Divider, cx } from '~/lib/ui';
import { computeChart, calculateDasha, dms, type Chart, type BirthInput } from '~/lib/astro';
import { GRAHAS, RASHIS, NAKSHATRAS, type Graha, type Nakshatra } from '~/content/vedic-mapping';
import { useChart } from '~/components/ChartProvider';

const KOOTAS = [
  { key: 'varna', name: 'Varṇa', max: 1, gloss: 'Jāti class of the two Moon rāśis, compared by varṇa order.' },
  { key: 'vashya', name: 'Vaśya', max: 2, gloss: 'Mutual attraction read from the vāśya group of each Moon rāśi.' },
  { key: 'tara', name: 'Tāra', max: 3, gloss: 'Tara positions counted across the gap between the two janma nakṣatras.' },
  { key: 'yoni', name: 'Yoni', max: 4, gloss: 'Yoni animal of each janma nakṣatra, matched by animal and enmity.' },
  { key: 'grahaMaitri', name: 'Graha Maitrī', max: 5, gloss: 'Friendship between the lords of the two janma nakṣatras.' },
  { key: 'gana', name: 'Gaṇa', max: 6, gloss: 'Gaṇa (temperament) class carried by each janma nakṣatra.' },
  { key: 'bhakoota', name: 'Bhakūṭa', max: 7, gloss: 'Rāśi relation of the two Moon signs, counted from the first Moon.' },
  { key: 'nadi', name: 'Nāḍī', max: 8, gloss: 'Nāḍī class of each janma nakṣatra, counted one, two or three.' },
] as const;

interface AshtakootaDetails {
  nak1: Nakshatra;
  nak2: Nakshatra;
  rasi1: number;
  rasi2: number;
  lord1: Graha;
  lord2: Graha;
  varna1: number;
  varna2: number;
  vashyaGroup1: number;
  vashyaGroup2: number;
  taraGap: number;
  yoni1: string;
  yoni2: string;
  gana1: string;
  gana2: string;
  rashiGap: number;
  nadi1: number;
  nadi2: number;
}

interface AshtakootaResult {
  varna: number;
  vashya: number;
  tara: number;
  yoni: number;
  grahaMaitri: number;
  gana: number;
  bhakoota: number;
  nadi: number;
  total: number;
  details: AshtakootaDetails;
}
function calculateAshtakoota(chart1: Chart, chart2: Chart): AshtakootaResult {
  const moon1 = chart1.GRAHAS.find(p => p.key === 'moon')!;
  const moon2 = chart2.GRAHAS.find(p => p.key === 'moon')!;
  const nak1 = NAKSHATRAS[moon1.nakshatraIndex];
  const nak2 = NAKSHATRAS[moon2.nakshatraIndex];
  const rasi1 = moon1.signIndex;
  const rasi2 = moon2.signIndex;
  const lord1 = GRAHAS[nak1.lord];
  const lord2 = GRAHAS[nak2.lord];

  const diff = (rasi1 - rasi2 + 12) % 12;
  const taraDiff = (moon2.nakshatraIndex - moon1.nakshatraIndex + 27) % 27;

  let varna = 0;
  const varnaMap: Record<number, number> = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 1, 5: 2, 6: 3, 7: 4, 8: 1, 9: 2, 10: 3, 11: 4 };
  if (varnaMap[rasi1] >= varnaMap[rasi2]) varna = 1;

  let vashya = 0;
  const vashyaGroups = [[0, 4, 7, 10], [1, 5, 8, 11], [2, 6, 9], [3]];
  const g1 = vashyaGroups.findIndex(g => g.includes(rasi1));
  const g2 = vashyaGroups.findIndex(g => g.includes(rasi2));
  if (g1 === g2) vashya = 2;

  let tara = 0;
  if (taraDiff <= 9 || taraDiff >= 18) tara = 3;
  else if (taraDiff <= 13 || taraDiff >= 14) tara = 1.5;

  let yoni = 0;
  const yoniAnimals = ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Hare', 'Mongoose', 'Monkey', 'Lion', 'Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Hare', 'Mongoose', 'Monkey'];
  if (yoniAnimals[moon1.nakshatraIndex] === yoniAnimals[moon2.nakshatraIndex]) yoni = 4;
  else if (Math.abs(moon1.nakshatraIndex - moon2.nakshatraIndex) % 14 === 0) yoni = 2;

  let grahaMaitri = 0;
  const friends: Record<string, string[]> = {
    sun: ['moon', 'mars', 'jupiter'],
    moon: ['sun', 'mercury'],
    mars: ['sun', 'moon', 'jupiter'],
    mercury: ['sun', 'venus'],
    jupiter: ['sun', 'moon', 'mars'],
    venus: ['mercury', 'saturn'],
    saturn: ['mercury', 'venus'],
    rahu: ['venus', 'saturn'],
    ketu: ['mars', 'saturn'],
  };
  if (friends[nak1.lord]?.includes(nak2.lord)) grahaMaitri = 5;
  else if (nak1.lord === nak2.lord) grahaMaitri = 4;

  let gana = 0;
  if (nak1.gana === nak2.gana) gana = 6;
  else if ((nak1.gana === 'Deva' && nak2.gana === 'Manushya') || (nak1.gana === 'Manushya' && nak2.gana === 'Deva')) gana = 5;

  let bhakoota = 0;
  if (diff === 0 || diff === 7) bhakoota = 7;
  else if (diff === 1 || diff === 6 || diff === 11) bhakoota = 0;

  let nadi = 0;
  const nadiMap: Record<number, number> = { 0: 1, 1: 2, 2: 3, 3: 1, 4: 2, 5: 3, 6: 1, 7: 2, 8: 3, 9: 1, 10: 2, 11: 3, 12: 1, 13: 2, 14: 3, 15: 1, 16: 2, 17: 3, 18: 1, 19: 2, 20: 3, 21: 1, 22: 2, 23: 3, 24: 1, 25: 2, 26: 3 };
  if (nadiMap[moon1.nakshatraIndex] !== nadiMap[moon2.nakshatraIndex]) nadi = 8;

  const total = varna + vashya + tara + yoni + grahaMaitri + gana + bhakoota + nadi;

  return {
    varna, vashya, tara, yoni, grahaMaitri, gana, bhakoota, nadi, total,
    details: {
      nak1, nak2, rasi1, rasi2, lord1, lord2,
      varna1: varnaMap[rasi1], varna2: varnaMap[rasi2],
      vashyaGroup1: g1 + 1, vashyaGroup2: g2 + 1,
      taraGap: taraDiff,
      yoni1: yoniAnimals[moon1.nakshatraIndex], yoni2: yoniAnimals[moon2.nakshatraIndex],
      gana1: nak1.gana, gana2: nak2.gana,
      rashiGap: diff,
      nadi1: nadiMap[moon1.nakshatraIndex], nadi2: nadiMap[moon2.nakshatraIndex],
    },
  };
}

type Band = { label: string; tone: 'jade' | 'gold' | 'rust' | 'crimson'; range: string };

function bandFor(total: number): Band {
  if (total >= 28) return { label: 'Excellent match', tone: 'jade', range: '28-36 of 36' };
  if (total >= 21) return { label: 'Good match', tone: 'gold', range: '21-27 of 36' };
  if (total >= 18) return { label: 'Average match', tone: 'rust', range: '18-20 of 36' };
  return { label: 'Challenging match', tone: 'crimson', range: 'below 18 of 36' };
}
interface SecondForm {
  name: string;
  date: string;
  time: string;
  timezone: string;
  latitude: string;
  longitude: string;
}

type SecondField = keyof SecondForm;
type FormErrors = Partial<Record<SecondField | 'form', string>>;

const EMPTY_FORM: SecondForm = {
  name: '',
  date: '',
  time: '',
  timezone: 'Asia/Kolkata',
  latitude: '',
  longitude: '',
};

function validateSecondForm(form: SecondForm): { errors: FormErrors; input: BirthInput | null } {
  const errors: FormErrors = {};
  const name = form.name.trim();
  const date = form.date.trim();
  const time = form.time.trim();
  const timezone = form.timezone.trim();
  const latRaw = form.latitude.trim();
  const lonRaw = form.longitude.trim();

  if (!name) errors.name = 'Name is required.';
  if (!date) errors.date = 'Birth date is required.';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.date = 'Use the YYYY-MM-DD format.';
  if (!time) errors.time = 'Birth time is required.';
  else if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(time)) errors.time = 'Use 24-hour HH:MM.';
  if (!timezone) errors.timezone = 'Timezone is required.';

  const lat = Number(latRaw);
  const lon = Number(lonRaw);
  if (!latRaw) errors.latitude = 'Latitude is required.';
  else if (!Number.isFinite(lat)) errors.latitude = 'Latitude must be a number.';
  else if (lat < -90 || lat > 90) errors.latitude = 'Latitude must be between -90 and 90.';
  if (!lonRaw) errors.longitude = 'Longitude is required.';
  else if (!Number.isFinite(lon)) errors.longitude = 'Longitude must be a number.';
  else if (lon < -180 || lon > 180) errors.longitude = 'Longitude must be between -180 and 180.';

  if (Object.keys(errors).length > 0) return { errors, input: null };

  const input: BirthInput = {
    name,
    date,
    time,
    place: lat.toFixed(4) + ', ' + lon.toFixed(4),
    latitude: lat,
    longitude: lon,
    timezone,
  };
  return { errors, input };
}

type InterpretState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; text: string; degraded: boolean }
  | { status: 'error' };

function currentMahadasha(chart: Chart): { lord: string; until: string } | null {
  try {
    const dasha = calculateDasha(chart, 'vimshottari');
    return { lord: dasha.currentMahadasha.planet, until: dasha.currentMahadasha.endDate };
  } catch {
    return null;
  }
}

function foldDetail(key: (typeof KOOTAS)[number]['key'], result: AshtakootaResult): string {
  const d = result.details;
  switch (key) {
    case 'varna':
      return 'Varṇa class ' + d.varna1 + ' / ' + d.varna2;
    case 'vashya':
      return 'Vāśya group ' + d.vashyaGroup1 + ' / ' + d.vashyaGroup2;
    case 'tara':
      return 'Nakshatra gap ' + d.taraGap;
    case 'yoni':
      return d.yoni1 + ' / ' + d.yoni2;
    case 'grahaMaitri':
      return d.lord1.name + ' / ' + d.lord2.name;
    case 'gana':
      return d.gana1 + ' / ' + d.gana2;
    case 'bhakoota':
      return 'Moon rāśi gap ' + d.rashiGap;
    case 'nadi':
      return 'Nāḍī ' + d.nadi1 + ' / ' + d.nadi2;
  }
}

function NatalCard({ chart, title }: { chart: Chart; title: string }) {
  const moon = chart.GRAHAS.find(p => p.key === 'moon');
  const sun = chart.GRAHAS.find(p => p.key === 'sun');
  const lagna = RASHIS[chart.lagna.signIndex];
  const moonSign = moon ? RASHIS[moon.signIndex] : null;
  const nak = moon ? NAKSHATRAS[moon.nakshatraIndex] : null;
  const sunSign = sun ? RASHIS[sun.signIndex] : null;
  const dasha = currentMahadasha(chart);

  return (
    <div className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="display truncate text-base font-semibold text-bone">{title}</h3>
        <Tag tone="gold">{chart.input.date}</Tag>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-x-4">
        <Readout label="Lagna" value={lagna.name} hint={lagna.english + ' · ' + dms(chart.lagna.degreeInSign)} tone="gold" />
        <Readout label="Sun" value={sunSign ? sunSign.name : '-'} hint={sunSign ? sunSign.english : undefined} tone="steel" />
        <Readout label="Moon rāśi" value={moonSign ? moonSign.name : '-'} hint={moonSign ? moonSign.english : undefined} tone="violet" />
        <Readout label="Moon nakṣatra" value={nak ? nak.name : '-'} hint={moon ? 'Pada ' + moon.pada : undefined} tone="jade" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="mono text-[10px] uppercase tracking-[0.22em] text-mute">Mahādaśā</span>
        <span className="text-sm text-bone">{dasha ? dasha.lord : '-'}</span>
        {dasha && <span className="text-xs text-mute/70">until {dasha.until}</span>}
      </div>
    </div>
  );
}
export default function MatchPage() {
  const search = useSearch({ from: '/match' });
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart } = useChart();
  const [chart2, setChart2] = useState<Chart | null>(null);
  const [secondInput, setSecondInput] = useState<BirthInput | null>(null);
  const [result, setResult] = useState<AshtakootaResult | null>(null);
  const [form, setForm] = useState<SecondForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [interpret, setInterpret] = useState<InterpretState>({ status: 'idle' });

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

  const chart1 = urlChart ?? storedChart;

  function updateField(field: SecondField, value: string): void {
    setForm(prev => ({ ...prev, [field]: value }));
    setErrors(prev => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  async function handleGenerate(): Promise<void> {
    if (!chart1 || busy) return;
    const validation = validateSecondForm(form);
    setErrors(validation.errors);
    if (!validation.input) return;
    setBusy(true);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    try {
      const c2 = computeChart(validation.input);
      setChart2(c2);
      setSecondInput(validation.input);
      setResult(calculateAshtakoota(chart1, c2));
      setInterpret({ status: 'idle' });
    } catch {
      setErrors(prev => ({ ...prev, form: 'These details could not be turned into a chart. Check the date, time and timezone.' }));
    } finally {
      setBusy(false);
    }
  }

  async function runInterpret(): Promise<void> {
    if (!chart1 || !secondInput) return;
    const birth = chart1.input;
    if (!birth || typeof birth.date !== 'string' || typeof birth.time !== 'string' || typeof birth.place !== 'string' || !birth.place.trim()) {
      setInterpret({ status: 'error' });
      return;
    }
    setInterpret({ status: 'loading' });
    try {
      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          scope: 'match',
          birth,
          context: { secondChart: secondInput },
        }),
      });
      const payload = (await response.json()) as { text?: string; degraded?: boolean; error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Request failed');
      setInterpret({ status: 'done', text: payload.text ?? '', degraded: payload.degraded === true });
    } catch {
      setInterpret({ status: 'error' });
    }
  }

  if (!chart1) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl font-semibold text-bone">Matchmaking</h1>
          <p className="mt-4 text-mute">Create your chart first, then compare with another.</p>
          <Link to="/chart" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void">
            Create Chart
          </Link>
        </div>
      </>
    );
  }

  const moon1 = chart1.GRAHAS.find(p => p.key === 'moon')!;
  const band = result ? bandFor(result.total) : null;
  const inputClass = 'w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold';

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              Aṣṭakūṭa Match · {chart1.input.name}
            </h1>
            <p className="text-mute mt-1">
              {NAKSHATRAS[moon1.nakshatraIndex].name} · Pada {moon1.pada} · 36 Guṇas
            </p>
          </div>
          <Link to="/canvas" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
            Back to Canvas
          </Link>
        </div>
        {!chart2 && (
          <Reveal>
            <div className="panel p-5 md:p-6 max-w-xl">
              <h3 className="display text-lg font-semibold text-bone mb-4">Enter Second Person's Details</h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="second-name" className="block text-xs uppercase tracking-widest text-mute mb-1">Name</label>
                  <input
                    id="second-name"
                    value={form.name}
                    onChange={e => updateField('name', e.target.value)}
                    placeholder="Name"
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={errors.name ? 'second-name-error' : undefined}
                    className={cx(inputClass, errors.name && 'border-crimson/60')}
                  />
                  {errors.name && <p id="second-name-error" role="alert" className="mt-1 text-xs text-crimson">{errors.name}</p>}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="second-date" className="block text-xs uppercase tracking-widest text-mute mb-1">Date (YYYY-MM-DD)</label>
                    <input
                      id="second-date"
                      value={form.date}
                      onChange={e => updateField('date', e.target.value)}
                      placeholder="1995-03-22"
                      aria-invalid={errors.date ? true : undefined}
                      aria-describedby={errors.date ? 'second-date-error' : undefined}
                      className={cx(inputClass, errors.date && 'border-crimson/60')}
                    />
                    {errors.date && <p id="second-date-error" role="alert" className="mt-1 text-xs text-crimson">{errors.date}</p>}
                  </div>
                  <div>
                    <label htmlFor="second-time" className="block text-xs uppercase tracking-widest text-mute mb-1">Time (HH:MM)</label>
                    <input
                      id="second-time"
                      value={form.time}
                      onChange={e => updateField('time', e.target.value)}
                      placeholder="14:30"
                      aria-invalid={errors.time ? true : undefined}
                      aria-describedby={errors.time ? 'second-time-error' : undefined}
                      className={cx(inputClass, errors.time && 'border-crimson/60')}
                    />
                    {errors.time && <p id="second-time-error" role="alert" className="mt-1 text-xs text-crimson">{errors.time}</p>}
                  </div>
                  <div>
                    <label htmlFor="second-timezone" className="block text-xs uppercase tracking-widest text-mute mb-1">Timezone</label>
                    <input
                      id="second-timezone"
                      value={form.timezone}
                      onChange={e => updateField('timezone', e.target.value)}
                      placeholder="Asia/Kolkata"
                      aria-invalid={errors.timezone ? true : undefined}
                      aria-describedby={errors.timezone ? 'second-timezone-error' : undefined}
                      className={cx(inputClass, errors.timezone && 'border-crimson/60')}
                    />
                    {errors.timezone && <p id="second-timezone-error" role="alert" className="mt-1 text-xs text-crimson">{errors.timezone}</p>}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="second-latitude" className="block text-xs uppercase tracking-widest text-mute mb-1">Latitude</label>
                    <input
                      id="second-latitude"
                      value={form.latitude}
                      onChange={e => updateField('latitude', e.target.value)}
                      placeholder="28.6139"
                      inputMode="decimal"
                      aria-invalid={errors.latitude ? true : undefined}
                      aria-describedby={errors.latitude ? 'second-latitude-error' : undefined}
                      className={cx(inputClass, errors.latitude && 'border-crimson/60')}
                    />
                    {errors.latitude && <p id="second-latitude-error" role="alert" className="mt-1 text-xs text-crimson">{errors.latitude}</p>}
                  </div>
                  <div>
                    <label htmlFor="second-longitude" className="block text-xs uppercase tracking-widest text-mute mb-1">Longitude</label>
                    <input
                      id="second-longitude"
                      value={form.longitude}
                      onChange={e => updateField('longitude', e.target.value)}
                      placeholder="77.209"
                      inputMode="decimal"
                      aria-invalid={errors.longitude ? true : undefined}
                      aria-describedby={errors.longitude ? 'second-longitude-error' : undefined}
                      className={cx(inputClass, errors.longitude && 'border-crimson/60')}
                    />
                    {errors.longitude && <p id="second-longitude-error" role="alert" className="mt-1 text-xs text-crimson">{errors.longitude}</p>}
                  </div>
                </div>
                {errors.form && <p role="alert" className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">{errors.form}</p>}
                <button
                  type="button"
                  onClick={() => { void handleGenerate(); }}
                  disabled={busy}
                  aria-busy={busy}
                  className={cx(
                    'w-full rounded-xl px-6 py-3 font-serif text-base tracking-wide transition-opacity',
                    busy ? 'cursor-not-allowed bg-gold/40 text-void/70' : 'bg-gradient-to-r from-gold to-gold-deep text-void hover:from-gold-light hover:to-gold'
                  )}
                >
                  {busy ? 'Calculating…' : 'Calculate Match'}
                </button>
              </div>
            </div>
          </Reveal>
        )}
        {chart2 && result && secondInput && band && (
          <>
            <Reveal>
              <Chapter index="01" title="Natal Summary" sub="Both charts read from the deterministic engine: lagna, Moon and Sun placements with the running mahādaśā." accent="text-gold" />
              <div className="grid gap-4 md:grid-cols-2">
                <NatalCard chart={chart1} title={chart1.input.name} />
                <NatalCard chart={chart2} title={chart2.input.name} />
              </div>
            </Reveal>

            <Reveal>
              <Chapter index="02" title="Koṭa Breakdown" sub="The eight koṭas of Aṣṭakūṭa, each with its classical allotment of the 36 guṇas." accent="text-gold" />
              <div className="panel p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="display text-4xl md:text-5xl font-semibold text-gold">{result.total}</span>
                    <span className="text-sm text-mute">/ 36 Guṇas</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag tone={band.tone}>{band.label}</Tag>
                    <span className="text-xs text-mute/70">{band.range}</span>
                  </div>
                </div>

                <Divider />

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {KOOTAS.map((k, i) => {
                    const score = result[k.key];
                    const max = k.max;
                    const pct = max > 0 ? (score / max) * 100 : 0;
                    const tone = pct === 100 ? 'jade' : pct >= 75 ? 'gold' : pct >= 50 ? 'steel' : 'crimson';
                    return (
                      <motion.div
                        key={k.key}
                        className="rounded-xl border border-gold/15 bg-void/50 p-3"
                        initial={{ opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ duration: 0.35, delay: i * 0.03 }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="display text-sm font-semibold text-bone">{k.name}</span>
                          <Tag tone={tone}>{score}/{max}</Tag>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-mute/80">{k.gloss}</p>
                        <p className="mono mt-1.5 text-[10px] text-gold/80">{foldDetail(k.key, result)}</p>
                        <div className="mt-2 h-1 overflow-hidden rounded-full bg-void/60">
                          <motion.div
                            className="h-full bg-gradient-to-r from-gold to-gold-deep"
                            initial={{ width: 0 }}
                            whileInView={{ width: `${pct}%` }}
                            viewport={{ once: true, margin: '-40px' }}
                            transition={{ duration: 0.6, delay: 0.1 + i * 0.03, ease: [0.16, 1, 0.3, 1] }}
                          />
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    aria-pressed={showNotes}
                    onClick={() => setShowNotes(prev => !prev)}
                    className="rounded-lg border border-gold/30 px-3 py-1.5 font-serif text-xs tracking-wide text-gold transition-colors hover:bg-gold/10"
                  >
                    {showNotes ? 'Hide notes' : 'Show notes'}
                  </button>
                  {showNotes && (
                    <p className="text-xs leading-relaxed text-mute/80">
                      Aṣṭakūṭa is one of several compatibility systems. Consider Graha Maitrī, Daśā sandhi, and individual chart strengths for a complete picture.
                    </p>
                  )}
                </div>
              </div>
            </Reveal>

            <Reveal>
              <Chapter index="03" title="Interpretation" accent="text-steel" />
              <div className="panel p-5 md:p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="display text-lg font-semibold text-bone">Interpret this match</h3>
                  <button
                    type="button"
                    onClick={() => { void runInterpret(); }}
                    disabled={interpret.status === 'loading'}
                    className={cx(
                      'rounded-xl border px-4 py-2 font-serif text-sm tracking-wide transition-colors',
                      interpret.status === 'loading'
                        ? 'cursor-not-allowed border-mute/20 text-mute/60'
                        : 'border-gold/40 text-gold hover:border-gold hover:bg-gold/10'
                    )}
                  >
                    {interpret.status === 'loading' ? 'Interpreting…' : 'Interpret this match'}
                  </button>
                </div>

                {interpret.status === 'loading' && (
                  <div className="mt-4" role="status" aria-live="polite">
                    <p className="text-sm text-mute">Reading {chart1.input.name} and {chart2.input.name} together…</p>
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
          </>
        )}
      </div>
    </>
  );
}

export const Route = createFileRoute("/match")({
  validateSearch: (search) => search as { chart?: string },
  component: MatchPage,
});