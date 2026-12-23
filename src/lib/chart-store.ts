import type { BirthInput, Chart } from '~/lib/astro';
import { userScopedKey } from '~/lib/user-storage';

export const ACTIVE_CHART_KEY = 'gogaji.activeChart.v1';

export interface StoredChart {
  chart: Chart;
  birthInput: BirthInput;
  savedAt: number;
}

type RawChart = Omit<Chart, 'utc'> & { utc?: unknown };

function reviveChart(raw: unknown): Chart | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as RawChart;
  if (!value.utc) return null;
  const utc = new Date(value.utc as string);
  if (Number.isNaN(utc.getTime())) return null;
  return { ...value, utc };
}

function scopedChartKey(): string {
  return userScopedKey(ACTIVE_CHART_KEY);
}

export function saveActiveChart(chart: Chart, birthInput: BirthInput): void {
  if (typeof localStorage === 'undefined') return;
  const payload: StoredChart = { chart, birthInput, savedAt: Date.now() };
  try {
    localStorage.setItem(scopedChartKey(), JSON.stringify(payload));
  } catch {
    return;
  }
}

export function loadActiveChart(): StoredChart | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(scopedChartKey());
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredChart;
    const chart = reviveChart(parsed.chart);
    if (!chart) return null;
    return { chart, birthInput: parsed.birthInput, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function clearActiveChart(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_CHART_KEY);
    localStorage.removeItem(scopedChartKey());
  } catch {
    return;
  }
}