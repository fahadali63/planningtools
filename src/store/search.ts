import { create } from 'zustand';
interface SearchState { open: boolean; q: string; file: File | null; show: (o?: { q?: string; file?: File }) => void; hide: () => void }
/** The one search box. Any page can open it with words or with a dropped file. */
export const useSearch = create<SearchState>()((set) => ({
  open: false, q: '', file: null,
  show: (o) => set({ open: true, q: o?.q ?? '', file: o?.file ?? null }),
  hide: () => set({ open: false, file: null }),
}));
