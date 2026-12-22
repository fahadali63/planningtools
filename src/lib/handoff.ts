// Passes a dropped file from the search box to the tool that opens it.
// Tools inside the app read it from memory. The map maker is a separate page, so its file waits in IndexedDB on this device.
export interface Waiting { name: string; bytes: Uint8Array }

let waiting: Waiting | null = null;
export const handFile = (f: Waiting | null) => { waiting = f; };
/** Takes the waiting file if its extension is one the caller accepts. It can be taken once. */
export function takeFile(accept: string): Waiting | null {
  if (!waiting) return null;
  const ext = '.' + (waiting.name.toLowerCase().split('.').pop() ?? '');
  if (!accept.toLowerCase().split(',').map((s) => s.trim()).includes(ext)) return null;
  const f = waiting; waiting = null; return f;
}

const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('fpro-handoff', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
/** How a file should look on the map sheet: a title and, for class maps, the name and colour of each value. */
export interface MapStyle { title?: string; subtitle?: string; classes?: { file: string; rows: { val: number; label: string; color: string }[] }[] }
export interface MapParcel { files: File[]; style?: MapStyle }

/** Leaves files for the map maker page. */
export async function leaveFile(f: File | File[], style?: MapStyle) {
  const db = await open();
  await new Promise<void>((ok, no) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put({ files: [f].flat(), style }, 'next'); t.oncomplete = () => ok(); t.onerror = () => no(t.error); });
  db.close();
}
/** Collects and removes what was left for the map maker page. */
export async function collectFile(): Promise<MapParcel | null> {
  try {
    const db = await open();
    const f = await new Promise<MapParcel | null>((ok) => {
      const s = db.transaction('files', 'readwrite').objectStore('files'), g = s.get('next');
      g.onsuccess = () => { s.delete('next'); ok(g.result?.files ? g.result : null); }; g.onerror = () => ok(null);
    });
    db.close(); return f;
  } catch { return null; }
}
