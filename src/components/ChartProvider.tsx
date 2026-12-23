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

  const hydrateFromStore = useCallback(() => {
    const stored = loadActiveChart();
    if (stored) {
      setChartState(stored.chart);
      setBirthInput(stored.birthInput);
    } else {
      setChartState(null);
      setBirthInput(null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    hydrateFromStore();
  }, [hydrateFromStore]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key && !event.key.startsWith(ACTIVE_CHART_KEY)) return;
      hydrateFromStore();
    };
    const onUserCleared = () => {
      setChartState(null);
      setBirthInput(null);
    };
    const onScopeChanged = () => {
      hydrateFromStore();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('nc:user-data-cleared', onUserCleared);
    window.addEventListener('nc:user-scope-changed', onScopeChanged);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('nc:user-data-cleared', onUserCleared);
      window.removeEventListener('nc:user-scope-changed', onScopeChanged);
    };
  }, [hydrateFromStore]);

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