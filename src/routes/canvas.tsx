import { Link, useSearch } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import Starfield from '~/components/Starfield';
import ZodiacWheel from '~/components/ZodiacWheel';
import RashiChart from '~/components/RashiChart';
import GenerateWallpaper from '~/components/GenerateWallpaper';
import VargaChartView from '~/components/VargaChart';
import AspectTable from '~/components/AspectTable';
import { Reveal, Readout, Divider, cx } from '~/lib/ui';
import { calculateDasha, computeAspects, computePanchang, computeVargaChart, dms, vimshottariDasha, type Aspect, type Chart, type Placement, type VargaChart, type VargaKey } from '~/lib/astro';
import { GRAHAS, RASHIS, NAKSHATRAS, type PlanetKey } from '~/content/vedic-mapping';
import { downloadBlob, embeddedFontFaceCss, fontDataUris, svgToPngBlob } from '~/lib/exporter';
import { createFileRoute } from '@tanstack/react-router';
import { useChart } from '~/components/ChartProvider';

function formatFixedDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

type ViewMode = 'wheel' | 'north' | 'south' | 'varga';

const VARGA_OPTIONS: { key: VargaKey; label: string }[] = [
  { key: 'd1', label: 'D1 Rāśi' },
  { key: 'd9', label: 'D9 Navāṁśa' },
  { key: 'd10', label: 'D10 Daśāṁśa' },
  { key: 'd12', label: 'D12 Dvādaśāṁśa' },
];

interface PlanetDetailProps {
  planet: Placement;
  chart: Chart;
  onClose: () => void;
}

function PlanetDetail({ planet, chart, onClose }: PlanetDetailProps) {
  const meta = GRAHAS[planet.key];
  const graha = GRAHAS[planet.key];
  const sign = RASHIS[planet.signIndex];
  const nakshatra = NAKSHATRAS[planet.nakshatraIndex];
  const house = ((planet.signIndex - chart.lagna.signIndex + 12) % 12) + 1;
  const dasha = calculateDasha(chart, 'vimshottari');

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="planet-detail-title"
    >
      <motion.div
        className="panel w-full max-w-md max-h-[90vh] overflow-auto"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 id="planet-detail-title" className="display text-2xl font-semibold text-bone">
                {meta.name} <span className="text-gold">({meta.symbol})</span>
              </h2>
              <p className="text-mute mt-1">{meta.english} -- {graha.devanagari}</p>
            </div>
            <button onClick={onClose} className="text-mute hover:text-gold transition-colors" aria-label="Close">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Readout label="Longitude" value={dms(planet.longitude)} tone={planet.key === 'moon' ? 'steel' : 'gold'} />
              <Readout label="Sign" value={`${sign.name}`} tone="mute" />
              <Readout label="Degree in Sign" value={`${dms(planet.degreeInSign)}`} tone="mute" />
              <Readout label="House" value={String(house)} tone="gold" />
              <Readout label="Nakshatra" value={`${nakshatra.name} -- Pada ${planet.pada}`} tone="violet" />
              <Readout label="Retrograde" value={planet.retrograde ? 'Yes' : 'No'} tone={planet.retrograde ? 'crimson' : 'jade'} />
              <Readout label="Mahadasha" value={`${dasha.currentMahadasha.planet} (${dasha.currentMahadasha.planetSanskrit})`} tone="gold" hint={`${dasha.currentMahadasha.startDate} to ${dasha.currentMahadasha.endDate}`} />
              <Readout label="Antardasha" value={`${dasha.currentAntardasha.planet} (${dasha.currentAntardasha.planetSanskrit})`} tone="violet" hint={`${dasha.currentAntardasha.startDate} to ${dasha.currentAntardasha.endDate}`} />
            </div>

            <Divider />

            <div>
              <h3 className="display text-lg font-semibold text-bone mb-3">Bija Mantra</h3>
              <div className="font-devanagari text-xl text-gold leading-relaxed">{graha.mantra.devanagari}</div>
              <div className="mono text-sm text-mute mt-1">{graha.mantra.roman}</div>
              <div className="text-sm text-mute/60 mt-1">{graha.mantra.gloss}</div>
            </div>

            {graha.yantra && (
              <div>
                <h3 className="display text-lg font-semibold text-bone mb-3">Yantra</h3>
                <p className="text-sm text-mute">{graha.yantraNote}</p>
                <div className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${graha.yantra.order}, 1fr)` }}>
                  {graha.yantra.square.flat().map((n, i) => (
                    <div key={i} className="mono text-xs text-mute/60 aspect-square flex items-center justify-center bg-void/40 rounded">
                      {n}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Divider />

            <div className="flex gap-2">
              <Link
                to="/dasha"
                className="flex-1 rounded-xl border border-gold/30 bg-void/60 px-4 py-2 text-center font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10"
              >
                View Dasa
              </Link>
              <Link
                to="/sky"
                className="flex-1 rounded-xl border border-gold/30 bg-void/60 px-4 py-2 text-center font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10"
              >
                View Sky
              </Link>
            </div>

            <a
              href={`/atlas?nak=${planet.nakshatraIndex + 1}`}
              className="block rounded-xl border border-violet/30 bg-void/60 px-4 py-2 text-center font-serif text-sm tracking-wide text-bone hover:border-violet hover:bg-violet/10"
            >
              Open in Nakshatra Atlas
            </a>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

interface NakshatraDetailProps {
  nakshatra: typeof NAKSHATRAS[0];
  onClose: () => void;
}

function NakshatraDetail({ nakshatra, onClose }: NakshatraDetailProps) {
  const graha = GRAHAS[nakshatra.lord];

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="nakshatra-detail-title"
    >
      <motion.div
        className="panel w-full max-w-md max-h-[90vh] overflow-auto"
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <h2 id="nakshatra-detail-title" className="display text-2xl font-semibold text-bone">
                {nakshatra.name} <span className="text-gold">({nakshatra.devanagari})</span>
              </h2>
              <p className="text-mute mt-1">#{nakshatra.index} -- {nakshatra.gana} gana</p>
            </div>
            <button onClick={onClose} className="text-mute hover:text-gold transition-colors" aria-label="Close">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Readout label="Deity" value={nakshatra.deityRoman} tone="gold" />
              <Readout label="Symbol" value={nakshatra.symbol} tone="mute" />
              <Readout label="Lord" value={`${graha.name}`} tone="violet" />
              <Readout label="Gana" value={nakshatra.gana} tone="steel" />
            </div>

            <Divider />

            <div>
              <h3 className="display text-lg font-semibold text-bone mb-3">Pada Syllables</h3>
              <div className="flex flex-wrap gap-2">
                {nakshatra.syllables.map((s, i) => (
                  <span key={i} className="mono text-sm px-3 py-1.5 rounded-lg bg-gold/10 text-gold border border-gold/20">
                    {s} <span className="text-mute/60 ml-1">({nakshatra.syllablesRoman[i]})</span>
                  </span>
                ))}
              </div>
            </div>

            <Divider />

            <div>
              <h3 className="display text-lg font-semibold text-bone mb-3">Lord's Bija Mantra</h3>
              <div className="font-devanagari text-xl text-gold leading-relaxed">{graha.mantra.devanagari}</div>
              <div className="mono text-sm text-mute mt-1">{graha.mantra.roman}</div>
              <div className="text-sm text-mute/60 mt-1">{graha.mantra.gloss}</div>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

function CanvasPage() {
  const search = useSearch({ from: '/canvas' });
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart } = useChart();
  const [view, setView] = useState<ViewMode>('wheel');
  const [varga, setVarga] = useState<VargaKey>('d9');
  const [showDrishti, setShowDrishti] = useState(true);
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetKey | null>(null);
  const [selectedHouse, setSelectedHouse] = useState<number | null>(null);
  const [selectedNakshatra, setSelectedNakshatra] = useState<number | null>(null);
  const [showGenerate, setShowGenerate] = useState(false);
  const chartStageRef = useRef<HTMLDivElement | null>(null);
  const [exportState, setExportState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');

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
  const vargaChart = useMemo<VargaChart | null>(() => chart ? computeVargaChart(chart, varga) : null, [chart, varga]);
  const aspects = useMemo<Aspect[]>(() => chart ? computeAspects(chart) : [], [chart]);

  if (!chart) {
    return (
      <>
        <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />
        <div className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="display text-3xl font-semibold text-bone">No chart data</h1>
          <p className="mt-4 text-mute">Create a chart first to view the canvas.</p>
          <Link to="/chart" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void nc-press">
            Create Chart
          </Link>
        </div>
      </>
    );
  }

  const moon = chart.GRAHAS.find((p) => p.key === 'moon')!;
  const panchang = computePanchang(chart.utc, chart.offsetMinutes);
  const dasha = vimshottariDasha(chart, 9);
  const houseEntry = selectedHouse !== null ? chart.houses[selectedHouse - 1] : null;
  const houseSign = houseEntry ? RASHIS[houseEntry.signIndex] : null;
  const houseLord = houseSign ? GRAHAS[houseSign.lord] : null;
  const chartName = chart.input.name || 'chart';

  async function downloadChartPng(): Promise<void> {
    const stage = chartStageRef.current;
    if (!stage) {
      setExportState('error');
      return;
    }
    setExportState('working');
    try {
      const svgEl = stage.querySelector('svg');
      let fontCss = '';
      try {
        const uris = await fontDataUris();
        fontCss = embeddedFontFaceCss(uris);
      } catch {
        fontCss = '';
      }
      let markup: string;
      if (svgEl) {
        const clone = svgEl.cloneNode(true) as SVGSVGElement;
        clone.setAttribute('width', '2400');
        clone.setAttribute('height', '2400');
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const styleEl = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        styleEl.textContent = fontCss;
        clone.insertBefore(styleEl, clone.firstChild);
        markup = new XMLSerializer().serializeToString(clone);
        markup = markup.replace(/font-family="Cinzel, serif"/g, "font-family=\"Cinzel, 'Noto Sans Devanagari', serif\"");
        markup = markup.replace(/font-family="IBM Plex Mono, monospace"/g, "font-family=\"'IBM Plex Mono', 'Noto Sans Devanagari', monospace\"");
      } else {
        const bounds = stage.getBoundingClientRect();
        const width = Math.max(1, Math.ceil(Math.max(stage.scrollWidth, bounds.width)));
        const height = Math.max(1, Math.ceil(Math.max(stage.scrollHeight, bounds.height)));
        const scale = Math.min(2400 / width, 2400 / height);
        const offsetX = (2400 - width * scale) / 2;
        const offsetY = (2400 - height * scale) / 2;
        const clone = stage.cloneNode(true) as HTMLElement;
        clone.style.width = `${width}px`;
        clone.style.margin = '0';
        const css = Array.from(document.styleSheets).flatMap((sheet) => {
          try {
            return Array.from(sheet.cssRules, (rule) => rule.cssText);
          } catch {
            return [];
          }
        }).join('\n');
        const embeddedCss = `${fontCss}\n${css}`.replace(/&/g, '&').replace(/</g, '<');
        markup = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="2400" viewBox="0 0 2400 2400"><foreignObject width="2400" height="2400"><div xmlns="http://www.w3.org/1999/xhtml" style="width:2400px;height:2400px;background:#070a12;overflow:hidden"><style>${embeddedCss}</style><div style="position:absolute;left:${offsetX}px;top:${offsetY}px;width:${width}px;transform:scale(${scale});transform-origin:0 0">${clone.outerHTML}</div></div></foreignObject></svg>`;
      }
      const blob = await svgToPngBlob(markup, 2400, 2400);
      const safe = chartName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      downloadBlob(blob, `nakshatra-canvas-${view}-${safe}.png`);
      setExportState('done');
    } catch {
      setExportState('error');
    }
  }

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-4 md:px-8 pb-16 nc-reveal" data-in="">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              {chart.input.name}&apos;s Canvas
            </h1>
            <p className="text-mute mt-1">
              {NAKSHATRAS[moon.nakshatraIndex].name} -- Pada {moon.pada} -- {RASHIS[chart.lagna.signIndex].name} Lagna
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadChartPng}
              disabled={exportState === 'working'}
              className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10 disabled:opacity-60 nc-press"
            >
              {exportState === 'working' ? 'Rendering' : 'Download PNG'}
            </button>
            {exportState === 'done' && <span className="mono text-[10px] uppercase tracking-[0.2em] text-jade">PNG saved</span>}
            {exportState === 'error' && <span className="mono text-[10px] uppercase tracking-[0.2em] text-crimson">Export failed</span>}
            <button
              type="button"
              onClick={() => setShowGenerate(true)}
              className="rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 font-serif text-sm tracking-wide text-void hover:from-gold-light hover:to-gold shadow-lg nc-press"
            >
              Generate Wallpaper
            </button>
            <Link
              to="/chart"
              className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10"
            >
              New Chart
            </Link>
            <Link
              to="/dasha"
              className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10"
            >
              Dasa
            </Link>
            <Link
              to="/sky"
              className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10"
            >
              Sky
            </Link>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Chart view">
          {(['wheel', 'north', 'south', 'varga'] as ViewMode[]).map((v) => (
            <button
              key={v}
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cx(
                'rounded-xl px-4 py-2 font-serif text-sm tracking-wide transition-all',
                view === v
                  ? 'bg-gradient-to-r from-gold to-gold-deep text-void shadow-lg'
                  : 'border border-gold/30 bg-void/60 text-bone hover:border-gold hover:bg-gold/10'
              )}
            >
              {v === 'varga' ? 'Vargas' : v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
          <label className="flex items-center gap-2 ml-auto rounded-xl border border-gold/30 bg-void/60 px-4 py-2 text-sm text-bone">
            <input
              type="checkbox"
              checked={showDrishti}
              onChange={(e) => setShowDrishti(e.target.checked)}
              className="h-4 w-4 accent-gold"
            />
            Drishti
          </label>
        </div>

        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="mono text-[10px] uppercase tracking-[0.28em] text-mute">Bhava</span>
            {selectedHouse !== null && (
              <button
                type="button"
                onClick={() => setSelectedHouse(null)}
                className="mono text-[10px] uppercase tracking-[0.2em] text-mute transition-colors hover:text-gold"
              >
                Clear
              </button>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
            {chart.houses.map((house, i) => {
              const houseNo = i + 1;
              const sign = RASHIS[house.signIndex];
              const isSelected = selectedHouse === houseNo;
              return (
                <button
                  key={houseNo}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`House ${houseNo}, ${sign.name} sign, ${house.planets.length} planets`}
                  onClick={() => setSelectedHouse(isSelected ? null : houseNo)}
                  className={cx(
                    'rounded-lg border px-1 py-2 text-center transition-colors',
                    isSelected
                      ? 'border-gold bg-gold/15 text-gold'
                      : 'border-gold/20 bg-void/60 text-mute hover:border-gold/50 hover:text-bone'
                  )}
                >
                  <span className="mono block text-[10px]">{houseNo}</span>
                  <span className="block truncate text-[9px] uppercase tracking-[0.14em]">{sign.name.slice(0, 4)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-8">
            <div ref={chartStageRef}>
              {view === 'wheel' && (
                <Reveal>
                  <ZodiacWheel
                    chart={chart}
                    selectedNak={selectedNakshatra}
                    selectedPlanet={selectedPlanet}
                    onSelectNak={(i) => setSelectedNakshatra(i)}
                    onSelectPlanet={(k) => setSelectedPlanet(k)}
                    showAspects={showDrishti}
                    spin={true}
                  />
                </Reveal>
              )}
              {view === 'north' && (
                <Reveal>
                  <div className="aspect-square max-w-[500px] mx-auto">
                    <RashiChart
                      chart={chart}
                      style="north"
                      onSelectPlanet={setSelectedPlanet}
                      selectedPlanet={selectedPlanet}
                      onSelectHouse={setSelectedHouse}
                      selectedHouse={selectedHouse}
                    />
                  </div>
                </Reveal>
              )}
              {view === 'south' && (
                <Reveal>
                  <div className="aspect-square max-w-[500px] mx-auto">
                    <RashiChart
                      chart={chart}
                      style="south"
                      onSelectPlanet={setSelectedPlanet}
                      selectedPlanet={selectedPlanet}
                      onSelectHouse={setSelectedHouse}
                      selectedHouse={selectedHouse}
                    />
                  </div>
                </Reveal>
              )}
              {view === 'varga' && vargaChart && (
                <Reveal>
                  <div className="space-y-6">
                    <div className="panel p-4">
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Select varga">
                        {VARGA_OPTIONS.map((option) => (
                          <button
                            key={option.key}
                            type="button"
                            aria-pressed={varga === option.key}
                            onClick={() => setVarga(option.key)}
                            className={cx(
                              'rounded-xl px-3 py-2 font-serif text-sm tracking-wide transition-all',
                              varga === option.key
                                ? 'bg-gradient-to-r from-gold to-gold-deep text-void shadow-lg'
                                : 'border border-gold/30 bg-void/60 text-bone hover:border-gold hover:bg-gold/10'
                            )}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <VargaChartView varga={vargaChart} />
                    <AspectTable aspects={aspects} />
                  </div>
                </Reveal>
              )}
            </div>

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Graha Positions</h3>
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-mute border-b border-gold/20">
                        <th className="pb-2 font-mono">Graha</th>
                        <th className="pb-2">Rasi</th>
                        <th className="pb-2">Degree</th>
                        <th className="pb-2">Nakshatra</th>
                        <th className="pb-2">Pada</th>
                        <th className="pb-2">House</th>
                        <th className="pb-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chart.GRAHAS.map((p) => {
                        const meta = GRAHAS[p.key];
                        const sign = RASHIS[p.signIndex];
                        const nak = NAKSHATRAS[p.nakshatraIndex];
                        const house = ((p.signIndex - chart.lagna.signIndex + 12) % 12) + 1;
                        return (
                          <tr key={p.key} className="border-b border-gold/10 hover:bg-gold/5 transition-colors cursor-pointer" onClick={() => setSelectedPlanet(p.key)}>
                            <td className="py-2 font-mono">
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setSelectedPlanet(p.key); }}
                                aria-label={`Show graha details for ${meta.name}`}
                                className="inline-flex items-center gap-1 text-left transition-colors hover:text-gold"
                              >
                                <span style={{ color: meta.colour.glow }}>{meta.symbol}</span> {meta.name}
                              </button>
                            </td>
                            <td className="py-2">{sign.name}</td>
                            <td className="py-2 font-mono">{dms(p.degreeInSign)}</td>
                            <td className="py-2">{nak.name}</td>
                            <td className="py-2 text-center">{p.pada}</td>
                            <td className="py-2 text-center font-mono text-gold">{house}</td>
                            <td className="py-2">
                              {p.retrograde && <span className="text-crimson mono text-xs">Rx</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Pañchāṅga</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <Readout label="Tithi" value={`${panchang.tithiName}`} tone="gold" />
                  <Readout label="Vara" value={panchang.varaName} tone="steel" />
                  <Readout label="Yoga" value={panchang.yogaName} tone="violet" />
                  <Readout label="Karāṇa" value={panchang.karanaName} tone="mute" />
                  <Readout label="Masa (Amānta)" value={panchang.lunarMonth.amantaName} tone="jade" />
                  <Readout label="Masa (Pūrṇimānta)" value={panchang.lunarMonth.purnimantaName} tone="rust" />
                  <Readout label="Saka" value={String(panchang.samvat.shaka)} tone="mute" />
                  <Readout label="Vikrama" value={String(panchang.samvat.vikram)} tone="mute" />
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Vimsottari Dasa</h3>
                <div className="space-y-2">
                  {dasha.periods.slice(0, 5).map((period, i) => (
                    <div key={i} className={cx('flex items-center justify-between p-3 rounded-lg', i === 0 ? 'bg-gold/10 border border-gold/30' : 'bg-void/40 border border-gold/10')}>
                      <div>
                        <div className="font-semibold text-bone">{period.lord} ({period.lordDevanagari})</div>
                        <div className="text-sm text-mute">{formatFixedDate(period.start)} -- {formatFixedDate(period.end)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-gold">{period.years.toFixed(2)} years</div>
                        {i === 0 && <span className="badge badge-gold text-xs">Current</span>}
                      </div>
                    </div>
                  ))}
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
                  <Readout label="Birth" value={`${chart.input.date}`} tone="mute" />
                  <Readout label="Place" value={chart.input.place} tone="mute" />
                  <Readout label="Lagna" value={`${RASHIS[chart.lagna.signIndex].name}`} tone="gold" />
                  <Readout label="Moon" value={`${RASHIS[chart.moonSign].name} -- Pd ${moon.pada}`} tone="steel" />
                  <Readout label="Sun" value={RASHIS[chart.sunSign].name} tone="gold" />
                  <Readout label="Ruling Planet" value={GRAHAS[chart.rulingPlanet].name} tone="violet" />
                  <Readout label="Ayanaṁśa" value={`${chart.ayanamsa.toFixed(4)}deg`} tone="mute" />
                </div>
              </div>
            </Reveal>

            {houseEntry && houseSign && houseLord && (
              <Reveal>
                <div className="panel p-6">
                  <h3 className="display text-lg font-semibold text-bone mb-4">
                    House {selectedHouse} <span className="text-gold">{houseSign.name}</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <Readout label="Sign" value={`${houseSign.name} (${houseSign.devanagari})`} tone="gold" />
                    <Readout label="Lord" value={`${houseLord.name} (${houseLord.english})`} tone="violet" />
                  </div>
                  <div className="mt-4">
                    <div className="mono text-[9px] uppercase tracking-[0.28em] text-mute">Planets in House</div>
                    {houseEntry.planets.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {houseEntry.planets.map((key) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedPlanet(key)}
                            className="rounded-lg border border-gold/25 bg-void/60 px-3 py-1.5 text-sm text-bone transition-colors hover:border-gold hover:bg-gold/10"
                          >
                            <span className="mr-1" style={{ color: GRAHAS[key].colour.glow }}>{GRAHAS[key].symbol}</span>
                            {GRAHAS[key].name}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-mute">No planets in this house.</p>
                    )}
                  </div>
                </div>
              </Reveal>
            )}

            <Reveal>
              <div className="panel p-6">
                <h3 className="display text-lg font-semibold text-bone mb-4">Next Steps</h3>
                <div className="space-y-2">
                  <Link to="/dasha" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Dasa Timeline</div>
                    <div className="text-sm text-mute mt-1">5-level Vimsottari recursion with current periods</div>
                  </Link>
                  <Link to="/sky" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Live Transits</div>
                    <div className="text-sm text-mute mt-1">Gochara overlaid on natal chart with Saturn/Jupiter windows</div>
                  </Link>
                  <Link to="/match" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Matchmaking</div>
                    <div className="text-sm text-mute mt-1">Aṣṭakoṭu 36-gaṇa compatibility analysis</div>
                  </Link>
                  <Link to="/atlas" className="block rounded-xl border border-gold/30 bg-void/60 p-4 hover:border-gold hover:bg-gold/10 transition-all">
                    <div className="font-semibold text-bone">Nakshatra Atlas</div>
                    <div className="text-sm text-mute mt-1">All 27 nakshatras with deity, symbol, syllables</div>
                  </Link>
                </div>
              </div>
            </Reveal>
          </aside>
        </div>
      </div>

      {selectedPlanet && (
        <PlanetDetail
          planet={chart.GRAHAS.find((p) => p.key === selectedPlanet)!}
          chart={chart}
          onClose={() => setSelectedPlanet(null)}
        />
      )}

      {selectedNakshatra !== null && (
        <NakshatraDetail
          nakshatra={NAKSHATRAS[selectedNakshatra]}
          onClose={() => setSelectedNakshatra(null)}
        />
      )}

      {showGenerate && (
        <GenerateWallpaper
          chart={chart}
          input={chart.input}
          onClose={() => setShowGenerate(false)}
        />
      )}
    </>
  );
}

export const Route = createFileRoute("/canvas")({
  validateSearch: (search) => search as { chart?: string },
  component: CanvasPage,
});



