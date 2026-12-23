import { Link, useNavigate, useSearch, createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import Starfield from '~/components/Starfield';
import { Reveal, Readout } from '~/lib/ui';
import { computeChart, type Chart, type BirthInput } from '~/lib/astro';
import { GRAHAS, NAKSHATRAS, RASHIS } from '~/content/vedic-mapping';
import { useChart } from '~/components/ChartProvider';
import { downloadBlob } from '~/lib/exporter';
import { userScopedKey } from '~/lib/user-storage';

const STORAGE_KEY = 'gogaji.profiles';

const FEATURES = [
  { to: '/canvas', label: 'Canvas' },
  { to: '/dasha', label: 'Dasha' },
  { to: '/rashifal', label: 'Rashifal' },
  { to: '/sky', label: 'Sky' },
  { to: '/atlas', label: 'Atlas' },
  { to: '/match', label: 'Match' },
  { to: '/chart', label: 'Chart' },
] as const;

type FeaturePath = (typeof FEATURES)[number]['to'];

interface ProfileSummary {
  chart: Chart;
  lagna: string;
  moon: string;
  sun: string;
  ruling: string;
}

interface ImportReport {
  imported: number;
  invalid: number;
  duplicates: number;
}

function profileKey(input: BirthInput): string {
  return `${input.name}|${input.date}|${input.time}`;
}

function readProfiles(): BirthInput[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const data = localStorage.getItem(userScopedKey(STORAGE_KEY));
    if (!data) return [];
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeProfiles(profiles: BirthInput[]) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(userScopedKey(STORAGE_KEY), JSON.stringify(profiles));
    }
  } catch { }
}

function saveProfile(input: BirthInput) {
  const profiles = readProfiles();
  const exists = profiles.findIndex(p => p.name === input.name && p.date === input.date && p.time === input.time);
  if (exists >= 0) profiles[exists] = input;
  else profiles.unshift(input);
  if (profiles.length > 50) profiles.length = 50;
  writeProfiles(profiles);
}

function deleteProfile(input: BirthInput) {
  const profiles = readProfiles().filter(p => !(p.name === input.name && p.date === input.date && p.time === input.time));
  writeProfiles(profiles);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function optionalNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function parseProfileRow(row: unknown): BirthInput | null {
  if (!isRecord(row)) return null;
  const name = typeof row.name === 'string' ? row.name.trim() : '';
  const date = typeof row.date === 'string' ? row.date.trim() : '';
  const time = typeof row.time === 'string' ? row.time.trim() : '';
  if (!name || !date || !time) return null;
  const candidate: BirthInput = {
    name,
    date,
    time,
    place: typeof row.place === 'string' ? row.place.trim() : '',
    timezone: typeof row.timezone === 'string' && row.timezone.trim() ? row.timezone.trim() : 'UTC',
    latitude: optionalNumber(row.latitude),
    longitude: optionalNumber(row.longitude),
  };
  try {
    computeChart(candidate);
  } catch {
    return null;
  }
  return candidate;
}

export default function ProfilesPage() {
  const search = useSearch({ from: '/profiles' });
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState<BirthInput[]>([]);
  const [urlChart, setUrlChart] = useState<Chart | null>(null);
  const { chart: storedChart, setChart: setStoredChart } = useChart();
  const [editing, setEditing] = useState<BirthInput | null>(null);
  const [editData, setEditData] = useState<Partial<BirthInput>>({});
  const [importReport, setImportReport] = useState<ImportReport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    setProfiles(readProfiles());
    const onClear = () => setProfiles([]);
    const onScope = () => setProfiles(readProfiles());
    window.addEventListener('nc:user-data-cleared', onClear);
    window.addEventListener('nc:user-scope-changed', onScope);
    return () => {
      window.removeEventListener('nc:user-data-cleared', onClear);
      window.removeEventListener('nc:user-scope-changed', onScope);
    };
  }, []);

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

  const summaries = useMemo(() => {
    const map = new Map<string, ProfileSummary>();
    for (const profile of profiles) {
      try {
        const computed = computeChart(profile);
        const moonName = computed.moonNakshatra?.name || NAKSHATRAS[computed.moon.nakshatraIndex]?.name || '';
        map.set(profileKey(profile), {
          chart: computed,
          lagna: RASHIS[computed.lagna.signIndex]?.name || '',
          moon: moonName ? `${moonName} · Pd ${computed.moonPada}` : '',
          sun: RASHIS[computed.sunSign]?.name || '',
          ruling: GRAHAS[computed.rulingPlanet]?.name || '',
        });
      } catch {
        continue;
      }
    }
    return map;
  }, [profiles]);

  const handleSave = (input: BirthInput) => {
    saveProfile(input);
    setProfiles(readProfiles());
    setEditing(null);
  };

  const handleDelete = (input: BirthInput) => {
    if (confirm(`Delete ${input.name}'s chart?`)) {
      deleteProfile(input);
      setProfiles(readProfiles());
    }
  };

  const startEdit = (input: BirthInput) => {
    setEditing(input);
    setEditData({ ...input });
  };

  const handleEditSave = () => {
    if (editing) {
      deleteProfile(editing);
      handleSave(editData as BirthInput);
    }
  };

  const handleExport = () => {
    const payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), profiles }, null, 2);
    downloadBlob(new Blob([payload], { type: 'application/json' }), 'nakshatra-profiles.json');
  };

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    setImportReport(null);
    setImportError(null);
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const rows: unknown[] | null = Array.isArray(parsed)
        ? parsed
        : isRecord(parsed) && Array.isArray(parsed.profiles)
          ? parsed.profiles
          : null;
      if (!rows) {
        setImportError('That file does not contain a profiles list.');
        return;
      }
      const merged = [...readProfiles()];
      const known = new Set(merged.map(profileKey));
      let imported = 0;
      let invalid = 0;
      let duplicates = 0;
      for (const row of rows) {
        const candidate = parseProfileRow(row);
        if (!candidate) {
          invalid += 1;
          continue;
        }
        const key = profileKey(candidate);
        if (known.has(key)) {
          duplicates += 1;
          continue;
        }
        known.add(key);
        merged.push(candidate);
        imported += 1;
      }
      if (merged.length > 50) {
        const overflow = merged.length - 50;
        merged.length = 50;
        imported = Math.max(0, imported - overflow);
      }
      if (imported > 0) {
        writeProfiles(merged);
        setProfiles(readProfiles());
      }
      setImportReport({ imported, invalid, duplicates });
    } catch {
      setImportError('That file could not be read as JSON.');
    }
  };

  const openFeature = (path: FeaturePath, summary: ProfileSummary, profile: BirthInput) => {
    setStoredChart(summary.chart, profile);
    void navigate({ to: path });
  };

  const canSaveEdit = Boolean(editData.name && editData.date && editData.time);

  return (
    <>
      <Starfield density={0.5} className="fixed inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto max-w-5xl px-4 md:px-8 pb-16">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="display text-2xl md:text-3xl font-semibold text-bone">
              Saved Profiles
            </h1>
            <p className="text-mute mt-1">
              {profiles.length} chart{profiles.length !== 1 ? 's' : ''} saved locally
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {chart?.input && !profiles.some((p) => profileKey(p) === profileKey(chart.input)) && (
              <button
                type="button"
                onClick={() => handleSave(chart.input)}
                className="rounded-xl border border-gold/50 bg-gold/15 px-4 py-2 font-serif text-sm tracking-wide text-gold transition-colors hover:bg-gold/25"
              >
                Save {chart.input.name || 'active chart'}
              </button>
            )}
            <button
              type="button"
              onClick={handleExport}
              disabled={profiles.length === 0}
              className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export profiles
            </button>
            <Link to="/chart" className="rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 font-serif text-sm tracking-wide text-void hover:from-gold-light hover:to-gold">
              New Chart
            </Link>
            {chart && (
              <Link to="/canvas" className="rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">
                Back to Canvas
              </Link>
            )}
          </div>
        </div>

        <div className="panel mb-8 p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label htmlFor="profiles-import" className="mono text-[10px] uppercase tracking-[0.22em] text-mute">
              Import profiles
            </label>
            <input
              id="profiles-import"
              type="file"
              accept="application/json,.json"
              onChange={handleImport}
              aria-describedby="profiles-import-status"
              className="block w-full max-w-xs text-xs text-mute file:mr-3 file:rounded-lg file:border file:border-gold/30 file:bg-void/60 file:px-3 file:py-1.5 file:font-serif file:text-xs file:text-bone"
            />
          </div>
          <p id="profiles-import-status" role="status" aria-live="polite" className="mt-2 text-xs text-mute">
            {importError ? (
              <span className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">{importError}</span>
            ) : importReport ? (
              <span className="rounded-lg border border-gold/25 bg-gold/5 px-3 py-2 text-sm text-bone/90">
                Imported {importReport.imported} profile{importReport.imported !== 1 ? 's' : ''}
                {importReport.duplicates > 0 ? `, skipped ${importReport.duplicates} duplicate${importReport.duplicates !== 1 ? 's' : ''}` : ''}
                {importReport.invalid > 0 ? `, ignored ${importReport.invalid} invalid row${importReport.invalid !== 1 ? 's' : ''}` : ''}.
              </span>
            ) : (
              'Import a JSON file of saved profiles. Existing profiles are never overwritten.'
            )}
          </p>
        </div>

        {editing && (
          <Reveal>
            <div className="panel p-6 mb-8 max-w-xl">
              <h3 className="display text-lg font-semibold text-bone mb-4">Edit Profile</h3>
              <div className="space-y-4">
                <div>
                  <label htmlFor="profile-edit-name" className="block text-xs uppercase tracking-widest text-mute mb-1">Name</label>
                  <input id="profile-edit-name" value={editData.name || ''} onChange={e => setEditData({ ...editData, name: e.target.value })} className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <label htmlFor="profile-edit-date" className="block text-xs uppercase tracking-widest text-mute mb-1">Date</label>
                    <input id="profile-edit-date" value={editData.date || ''} onChange={e => setEditData({ ...editData, date: e.target.value })} className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label htmlFor="profile-edit-time" className="block text-xs uppercase tracking-widest text-mute mb-1">Time</label>
                    <input id="profile-edit-time" value={editData.time || ''} onChange={e => setEditData({ ...editData, time: e.target.value })} className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label htmlFor="profile-edit-timezone" className="block text-xs uppercase tracking-widest text-mute mb-1">Timezone</label>
                    <input id="profile-edit-timezone" value={editData.timezone || ''} onChange={e => setEditData({ ...editData, timezone: e.target.value })} className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                  </div>
                </div>
                <div>
                  <label htmlFor="profile-edit-place" className="block text-xs uppercase tracking-widest text-mute mb-1">Place</label>
                  <input id="profile-edit-place" value={editData.place || ''} onChange={e => setEditData({ ...editData, place: e.target.value })} className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="profile-edit-latitude" className="block text-xs uppercase tracking-widest text-mute mb-1">Latitude</label>
                    <input id="profile-edit-latitude" value={editData.latitude || ''} onChange={e => setEditData({ ...editData, latitude: Number(e.target.value) })} type="number" step="any" className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                  </div>
                  <div>
                    <label htmlFor="profile-edit-longitude" className="block text-xs uppercase tracking-widest text-mute mb-1">Longitude</label>
                    <input id="profile-edit-longitude" value={editData.longitude || ''} onChange={e => setEditData({ ...editData, longitude: Number(e.target.value) })} type="number" step="any" className="w-full rounded-xl border border-gold/20 bg-void/60 px-4 py-2 text-bone outline-none focus:border-gold" />
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={handleEditSave} disabled={!canSaveEdit} className="flex-1 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 font-serif text-sm tracking-wide text-void hover:from-gold-light hover:to-gold disabled:cursor-not-allowed disabled:opacity-50">Save</button>
                  <button type="button" onClick={() => setEditing(null)} className="flex-1 rounded-xl border border-gold/30 bg-void/60 px-4 py-2 font-serif text-sm tracking-wide text-bone hover:border-gold hover:bg-gold/10">Cancel</button>
                </div>
              </div>
            </div>
          </Reveal>
        )}

        {profiles.length === 0 && (
          <Reveal>
            <div className="panel p-8 text-center sm:p-12">
              <div className="mb-4 text-gold/60">
                <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <h3 className="display text-xl font-semibold text-bone mb-2">No saved profiles</h3>
              <p className="text-mute mb-6">Create your first chart to see it here, then jump straight into any feature.</p>
              <Link to="/chart" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-deep px-6 py-3 font-serif text-base tracking-wide text-void hover:from-gold-light hover:to-gold">
                Create Chart
              </Link>
            </div>
          </Reveal>
        )}

        {profiles.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {profiles.map((profile, i) => {
              const summary = summaries.get(profileKey(profile));
              return (
                <motion.article
                  key={profileKey(profile)}
                  className="panel p-4 relative"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: i * 0.05 }}
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <h3 className="display text-lg font-semibold text-bone truncate">{profile.name}</h3>
                      <p className="text-sm text-mute mt-1">{profile.date} · {profile.time}</p>
                      <p className="text-xs text-mute/80 mt-0.5 truncate">{profile.place || 'Place not recorded'}</p>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => startEdit(profile)} className="p-1.5 text-mute hover:text-gold transition-colors" aria-label={`Edit ${profile.name}`}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button type="button" onClick={() => handleDelete(profile)} className="p-1.5 text-mute hover:text-crimson transition-colors" aria-label={`Delete ${profile.name}`}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                    <Readout label="Lagna" value={summary?.lagna || '—'} tone="gold" />
                    <Readout label="Moon" value={summary?.moon || '—'} tone="steel" />
                    <Readout label="Sun" value={summary?.sun || '—'} tone="gold" />
                    <Readout label="Ruling" value={summary?.ruling || '—'} tone="violet" />
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {FEATURES.map(feature => (
                      <button
                        key={feature.to}
                        type="button"
                        disabled={!summary}
                        onClick={() => { if (summary) openFeature(feature.to, summary, profile); }}
                        aria-label={`Open ${profile.name} in ${feature.label}`}
                        className="rounded-xl border border-gold/30 bg-void/60 px-2 py-2 font-serif text-xs tracking-wide text-bone transition-colors hover:border-gold hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {feature.label}
                      </button>
                    ))}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

export const Route = createFileRoute("/profiles")({
  validateSearch: (search) => search as { chart?: string },
  component: ProfilesPage,
});