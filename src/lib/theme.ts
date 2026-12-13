// Light, dark, the device setting, or "sun": dark between sunset and sunrise in Lahore, from the app's own solar formula.
import { useEffect } from 'react';
import { create } from 'zustand';
import { safeStorage } from './storage';
import { sunPosition } from '../calc/solar';

export type ThemeMode = 'light' | 'dark' | 'system' | 'sun';
export const THEME_MODES: { id: ThemeMode; label: string }[] = [
  { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'Same as device' }, { id: 'sun', label: 'Dark after sunset' },
];
const saved = (typeof window === 'undefined' ? null : safeStorage.getItem('fpro:theme')) as ThemeMode | null;

/** Is the sun down in Lahore (31.52 N, 74.36 E, UTC+5) at this moment? */
export function sunIsDown(now = new Date()) {
  const p = new Date(now.getTime() + 5 * 3600e3);
  return sunPosition(31.52, 74.36, p.getUTCFullYear(), p.getUTCMonth() + 1, p.getUTCDate(), p.getUTCHours() * 60 + p.getUTCMinutes(), 5).altitude <= -0.833;
}
const isDark = (m: ThemeMode) => (m === 'sun' ? sunIsDown() : m === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : m === 'dark');

interface ThemeState { mode: ThemeMode; dark: boolean; setMode: (m: ThemeMode) => void; sync: () => void }
export const useTheme = create<ThemeState>()((set, get) => ({
  mode: THEME_MODES.some((t) => t.id === saved) ? saved! : 'system',
  dark: typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark',
  setMode: (mode) => { safeStorage.setItem('fpro:theme', mode); set({ mode }); get().sync(); },
  sync: () => {
    const dark = isDark(get().mode);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    safeStorage.setItem('fpro:theme-now', dark ? 'dark' : 'light');
    if (dark !== get().dark) set({ dark });
  },
}));

/** Keeps the page in step with the device setting and the clock. Used once, in App. */
export function useThemeSync() {
  useEffect(() => {
    const { sync } = useTheme.getState();
    sync();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', sync);
    const t = setInterval(sync, 60_000);
    return () => { mq.removeEventListener('change', sync); clearInterval(t); };
  }, []);
}
