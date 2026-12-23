'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  INDIAN_STATES,
  REGIONAL_SYSTEM_BY_STATE,
  traditionByState,
  type RegionalSystemId,
  type RegionalTradition,
} from '~/content/regional';

const STORAGE_KEY = 'nc_regional_state_v1';
const DEFAULT_STATE = 'Uttar Pradesh';

export interface RegionalContextValue {
  /** Selected Indian state or UT name (matching INDIAN_STATES[i].state). */
  stateName: string;
  /** True once user explicitly selected a regional tradition in this browser. */
  isCustom: boolean;
  /** Derived canonical regional system id (north-indian, south-indian, tamil, bengali, malayalam, vedic). */
  system: RegionalSystemId;
  /** Full native-script tradition entry from src/content/regional.ts. */
  tradition: RegionalTradition;
  /** Switch global region by state name or alias. */
  setRegionByState: (name: string) => void;
  /** Reset back to Standard Vedic / Uttar Pradesh default. */
  resetRegion: () => void;
}

const RegionalContext = createContext<RegionalContextValue | null>(null);

function resolveTradition(stateName: string): RegionalTradition {
  return traditionByState(stateName) ?? traditionByState(DEFAULT_STATE) ?? INDIAN_STATES[0];
}

export function RegionalProvider({ children }: { children: ReactNode }) {
  const [stateName, setStateName] = useState<string>(DEFAULT_STATE);
  const [isCustom, setIsCustom] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const match = traditionByState(saved);
        if (match) {
          setStateName(match.state);
          setIsCustom(true);
        }
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
  }, []);

  const setRegionByState = useCallback((name: string) => {
    const match = traditionByState(name);
    if (!match) return;
    setStateName(match.state);
    setIsCustom(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, match.state);
    } catch {
      // Non-fatal
    }
  }, []);

  const resetRegion = useCallback(() => {
    setStateName(DEFAULT_STATE);
    setIsCustom(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Non-fatal
    }
  }, []);

  const tradition = useMemo(() => resolveTradition(stateName), [stateName]);
  const system: RegionalSystemId = REGIONAL_SYSTEM_BY_STATE[tradition.state] ?? 'vedic';

  const value = useMemo<RegionalContextValue>(
    () => ({ stateName: tradition.state, isCustom, system, tradition, setRegionByState, resetRegion }),
    [tradition, isCustom, system, setRegionByState, resetRegion],
  );

  return <RegionalContext.Provider value={value}>{children}</RegionalContext.Provider>;
}

export function useRegional(): RegionalContextValue {
  const context = useContext(RegionalContext);
  if (!context) {
    throw new Error('useRegional must be used inside RegionalProvider');
  }
  return context;
}
