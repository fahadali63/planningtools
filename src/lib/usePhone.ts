import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 639px)';
const media = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(QUERY) : null);

/** True on phone-width screens; updates when the window is resized or rotated. */
export function usePhone(): boolean {
  return useSyncExternalStore(
    (cb) => { const m = media(); m?.addEventListener('change', cb); return () => m?.removeEventListener('change', cb); },
    () => media()?.matches ?? false,
    () => false,
  );
}
