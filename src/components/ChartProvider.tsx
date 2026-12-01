'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { BirthInput, Chart } from '~/lib/astro';
import {
  ACTIVE_CHART_KEY,
  clearActiveChart,
  loadActiveChart,
  saveActiveChart,
} from '~/lib/chart-store';

interface ChartContextValue {
  chart: Chart | null;
  birthInput: BirthInput | null;
  ready: boolean;
  setChart: (chart: Chart, birthInput?: BirthInput) => void;
  clear: () => void;
}

const ChartContext = createContext<ChartContextValue | null>(null);

export function ChartProvider({ children }: { children: ReactNode }) {
  const [chart, setChartState] = useState<Chart | null>(null);
  const [birthInput, setBirthInput] = useState<BirthInput | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = loadActiveChart();
    if (stored) {
      setChartState(stored.chart);
      setBirthInput(stored.birthInput);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== ACTIVE_CHART_KEY) return;
      const stored = loadActiveChart();
      if (stored) {
        setChartState(stored.chart);
        setBirthInput(stored.birthInput);
      } else {
        setChartState(null);
        setBirthInput(null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setChart = useCallback(
    (next: Chart, nextBirthInput?: BirthInput) => {
      const resolved = nextBirthInput ?? birthInput ?? next.input;
      setChartState(next);
      setBirthInput(resolved);
      saveActiveChart(next, resolved);
    },
    [birthInput],
  );

  const clear = useCallback(() => {
    setChartState(null);
    setBirthInput(null);
    clearActiveChart();
  }, []);

  const value = useMemo<ChartContextValue>(
    () => ({ chart, birthInput, ready, setChart, clear }),
    [chart, birthInput, ready, setChart, clear],
  );

  return <ChartContext.Provider value={value}>{children}</ChartContext.Provider>;
}

export function useChart(): ChartContextValue {
  const context = useContext(ChartContext);
  if (!context) throw new Error('useChart must be used inside ChartProvider');
  return context;
}