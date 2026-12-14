'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

type MotionMode = 'on' | 'paused';

interface MotionContextValue {
  paused: boolean;
  toggle: () => void;
}

const MotionContext = createContext<MotionContextValue | null>(null);

const STORAGE_KEY = 'gogaji.motion';

function applyMode(mode: MotionMode) {
  document.documentElement.dataset.motion = mode;
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const resolved: MotionMode =
      stored === 'paused' ? 'paused' : stored === 'on' ? 'on' : prefersReduced ? 'paused' : 'on';
    setPaused(resolved === 'paused');
    applyMode(resolved);
  }, []);

  const toggle = useCallback(() => {
    const next: MotionMode = paused ? 'on' : 'paused';
    setPaused(next === 'paused');
    window.localStorage.setItem(STORAGE_KEY, next);
    applyMode(next);
  }, [paused]);

  const value = useMemo<MotionContextValue>(() => ({ paused, toggle }), [paused, toggle]);

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

const defaultMotionContext: MotionContextValue = {
  paused: false,
  toggle: () => {},
};

export function useMotionPreference(): MotionContextValue {
  const context = useContext(MotionContext);
  return context ?? defaultMotionContext;
}

export function MotionToggle() {
  const { paused, toggle } = useMotionPreference();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paused}
      className="rounded border border-neutral-700 px-2 py-1 text-[10px] uppercase tracking-widest text-mute"
    >
      {paused ? 'Play motion' : 'Pause motion'}
    </button>
  );
}