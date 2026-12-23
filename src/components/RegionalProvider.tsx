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
import { userScopedKey } from '~/lib/user-storage';

const BASE_STATE_KEY = 'nc.regional.state';
const BASE_ENABLED_KEY = 'nc.regional.enabled';
const BASE_TOKEN_KEY = 'nc.regional.token';
const DEFAULT_STATE = 'Uttar Pradesh';

export type RegionalUnlockSku = 'regional_toggle' | 'regional_pack' | null;

export interface RegionalContextValue {
  /** Effective state or UT name powering the app (DEFAULT_STATE when locked or toggled OFF). */
  stateName: string;
  /** User's chosen state name (kept for quick toggle-back once unlocked). */
  selectedState: string;
  /** True ONLY when the user has a server-verified ₹99 regional_toggle (or ₹299 regional_pack) payment AND toggled Regional Mode ON. */
  isCustom: boolean;
  /** True once server verifies this user paid ₹99 (regional_toggle) or ₹299 (regional_pack). */
  isUnlocked: boolean;
  /** Which paid SKU granted entitlement. */
  unlockSku: RegionalUnlockSku;
  /** True while checking server entitlement on load or account switch. */
  checkingEntitlement: boolean;
  /** Current ON/OFF toggle state (always false effectively if !isUnlocked). */
  regionalEnabled: boolean;
  /** Derived canonical regional system id (always 'vedic' when locked or toggled OFF). */
  system: RegionalSystemId;
  /** Full native-script tradition entry from src/content/regional.ts. */
  tradition: RegionalTradition;
  /** Switch global region by state name or alias. Returns false if locked behind ₹99 unlock. */
  setRegionByState: (name: string) => boolean;
  /** Toggle Regional Calculation Mode ON or OFF globally. Returns false if locked behind ₹99 unlock. */
  setRegionalEnabled: (enabled: boolean) => boolean;
  /** Verify a paid order token or existing session entitlement with the server and unlock if confirmed. */
  unlockRegional: (orderToken?: string, preferredState?: string) => Promise<boolean>;
  /** Re-check entitlement from /api/regional/entitlement. */
  refreshEntitlement: () => Promise<boolean>;
  /** Turn Regional Mode OFF and reset back to Standard Vedic default (preserves paid entitlement). */
  resetRegion: () => void;
}

const RegionalContext = createContext<RegionalContextValue | null>(null);

function resolveTradition(stateName: string): RegionalTradition {
  return traditionByState(stateName) ?? traditionByState(DEFAULT_STATE) ?? INDIAN_STATES[0];
}

function safeRead(baseKey: string): string | null {
  try {
    return window.localStorage.getItem(userScopedKey(baseKey));
  } catch {
    return null;
  }
}

function safeWrite(baseKey: string, value: string): void {
  try {
    window.localStorage.setItem(userScopedKey(baseKey), value);
  } catch {
    // Non-fatal in private browsing
  }
}

function safeRemove(baseKey: string): void {
  try {
    window.localStorage.removeItem(userScopedKey(baseKey));
  } catch {
    // Non-fatal
  }
}

export function RegionalProvider({ children }: { children: ReactNode }) {
  const [selectedState, setSelectedState] = useState<string>(DEFAULT_STATE);
  const [regionalEnabled, setRegionalEnabledState] = useState<boolean>(false);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const [unlockSku, setUnlockSku] = useState<RegionalUnlockSku>(null);
  const [checkingEntitlement, setCheckingEntitlement] = useState<boolean>(false);

  const checkServerEntitlement = useCallback(async (explicitToken?: string): Promise<boolean> => {
    setCheckingEntitlement(true);
    try {
      const savedToken = explicitToken?.trim() || safeRead(BASE_TOKEN_KEY)?.trim() || '';
      const query = savedToken ? `?token=${encodeURIComponent(savedToken)}` : '';
      const res = await fetch(`/api/regional/entitlement${query}`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        setIsUnlocked(false);
        setUnlockSku(null);
        return false;
      }
      const data = (await res.json()) as {
        unlocked?: boolean;
        sku?: string | null;
        orderToken?: string | null;
      };
      if (data.unlocked && (data.sku === 'regional_toggle' || data.sku === 'regional_pack')) {
        setIsUnlocked(true);
        setUnlockSku(data.sku);
        if (data.orderToken) safeWrite(BASE_TOKEN_KEY, data.orderToken);
        return true;
      }
      // Clear stale local token/flags when server confirms this user has no paid entitlement
      safeRemove(BASE_TOKEN_KEY);
      setIsUnlocked(false);
      setUnlockSku(null);
      setRegionalEnabledState(false);
      return false;
    } catch {
      return false;
    } finally {
      setCheckingEntitlement(false);
    }
  }, []);

  const hydrateFromScope = useCallback(() => {
    const savedState = safeRead(BASE_STATE_KEY);
    const savedEnabled = safeRead(BASE_ENABLED_KEY);
    if (savedState) {
      const match = traditionByState(savedState);
      setSelectedState(match ? match.state : DEFAULT_STATE);
    } else {
      setSelectedState(DEFAULT_STATE);
    }
    setRegionalEnabledState(savedEnabled === '1');
    void checkServerEntitlement();
  }, [checkServerEntitlement]);

  useEffect(() => {
    hydrateFromScope();
    const onScopeReset = () => {
      setSelectedState(DEFAULT_STATE);
      setRegionalEnabledState(false);
      setIsUnlocked(false);
      setUnlockSku(null);
      void checkServerEntitlement();
    };
    window.addEventListener('nc:user-data-cleared', onScopeReset);
    window.addEventListener('nc:user-scope-changed', hydrateFromScope);
    return () => {
      window.removeEventListener('nc:user-data-cleared', onScopeReset);
      window.removeEventListener('nc:user-scope-changed', hydrateFromScope);
    };
  }, [checkServerEntitlement, hydrateFromScope]);

  const setRegionByState = useCallback(
    (name: string): boolean => {
      if (!isUnlocked) return false;
      const match = traditionByState(name);
      if (!match) return false;
      setSelectedState(match.state);
      setRegionalEnabledState(true);
      safeWrite(BASE_STATE_KEY, match.state);
      safeWrite(BASE_ENABLED_KEY, '1');
      return true;
    },
    [isUnlocked],
  );

  const setRegionalEnabled = useCallback(
    (enabled: boolean): boolean => {
      if (!isUnlocked) return false;
      setRegionalEnabledState(enabled);
      safeWrite(BASE_ENABLED_KEY, enabled ? '1' : '0');
      return true;
    },
    [isUnlocked],
  );

  const unlockRegional = useCallback(
    async (orderToken?: string, preferredState?: string): Promise<boolean> => {
      const verified = await checkServerEntitlement(orderToken);
      if (!verified) return false;
      if (orderToken?.trim()) safeWrite(BASE_TOKEN_KEY, orderToken.trim());
      if (preferredState) {
        const match = traditionByState(preferredState);
        if (match) {
          setSelectedState(match.state);
          safeWrite(BASE_STATE_KEY, match.state);
        }
      }
      setRegionalEnabledState(true);
      safeWrite(BASE_ENABLED_KEY, '1');
      return true;
    },
    [checkServerEntitlement],
  );

  const resetRegion = useCallback(() => {
    setSelectedState(DEFAULT_STATE);
    setRegionalEnabledState(false);
    safeRemove(BASE_STATE_KEY);
    safeWrite(BASE_ENABLED_KEY, '0');
  }, []);

  const isCustom = isUnlocked && regionalEnabled;
  const effectiveState = isCustom ? selectedState : DEFAULT_STATE;
  const tradition = useMemo(() => resolveTradition(effectiveState), [effectiveState]);
  const system: RegionalSystemId = isCustom
    ? REGIONAL_SYSTEM_BY_STATE[tradition.state] ?? 'vedic'
    : 'vedic';

  const value = useMemo<RegionalContextValue>(
    () => ({
      stateName: tradition.state,
      selectedState,
      isCustom,
      isUnlocked,
      unlockSku,
      checkingEntitlement,
      regionalEnabled: isUnlocked ? regionalEnabled : false,
      system,
      tradition,
      setRegionByState,
      setRegionalEnabled,
      unlockRegional,
      refreshEntitlement: () => checkServerEntitlement(),
      resetRegion,
    }),
    [
      checkingEntitlement,
      checkServerEntitlement,
      isCustom,
      isUnlocked,
      regionalEnabled,
      resetRegion,
      selectedState,
      setRegionByState,
      setRegionalEnabled,
      system,
      tradition,
      unlockRegional,
      unlockSku,
    ],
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
