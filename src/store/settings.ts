import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import defaultsJson from '../data/defaults.json';
import { safeStorage } from '../lib/storage';

export type LengthUnit = 'ft' | 'm';
export type DefaultValue = number | number[];

export interface DefaultItem { id: string; label: string; value: DefaultValue; unit: string }
export interface DefaultGroup { id: string; title: string; items: DefaultItem[] }

export const DEFAULT_GROUPS = defaultsJson.groups as DefaultGroup[];
const FACTORY: Record<string, DefaultValue> = Object.fromEntries(DEFAULT_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.value])));

interface SettingsState {
  marlaSqft: number;
  lengthUnit: LengthUnit;
  overrides: Record<string, DefaultValue>;
  recent: string[];
  rememberRecent: boolean;
  showRefs: boolean;
  reduceMotion: boolean;
  searchLang: 'en' | 'ur';
  setPref: (p: Partial<Pick<SettingsState, 'rememberRecent' | 'showRefs' | 'reduceMotion' | 'searchLang'>>) => void;
  setMarla: (v: number) => void;
  setLengthUnit: (u: LengthUnit) => void;
  setDefault: (id: string, v: DefaultValue) => void;
  resetDefaults: () => void;
  pushRecent: (toolId: string) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      marlaSqft: 225,
      lengthUnit: 'ft',
      overrides: {},
      recent: [],
      rememberRecent: true,
      showRefs: true,
      reduceMotion: false,
      searchLang: 'en',
      setPref: (p) => set(p.rememberRecent === false ? { ...p, recent: [] } : p),
      setMarla: (v) => set({ marlaSqft: v }),
      setLengthUnit: (u) => set({ lengthUnit: u }),
      setDefault: (id, v) => set((s) => ({ overrides: { ...s.overrides, [id]: v } })),
      resetDefaults: () => set({ overrides: {}, marlaSqft: 225, lengthUnit: 'ft' }),
      pushRecent: (toolId) => set((s) => (!s.rememberRecent ? s : { recent: [toolId, ...s.recent.filter((t) => t !== toolId)].slice(0, 6) })),
    }),
    { name: 'fpro:settings', storage: createJSONStorage(() => safeStorage) },
  ),
);

/** Read a typical default (user override if set). */
export function useDefault(id: string): number {
  const o = useSettings((s) => s.overrides[id]);
  const v = o ?? FACTORY[id];
  return Array.isArray(v) ? v[0] : (v as number);
}
export function useDefaultArray(id: string): number[] {
  const o = useSettings((s) => s.overrides[id]);
  const v = o ?? FACTORY[id];
  return Array.isArray(v) ? v : [v as number];
}
export function factoryDefault(id: string): DefaultValue {
  return FACTORY[id];
}
export function defaultLabel(id: string): string {
  for (const g of DEFAULT_GROUPS) for (const i of g.items) if (i.id === id) return `${i.label} (${i.unit})`;
  return id;
}
/** The same value outside a screen, for the engines. */
export function defaultNow(id: string): number { const v = useSettings.getState().overrides[id] ?? FACTORY[id]; return Array.isArray(v) ? v[0] : v; }
