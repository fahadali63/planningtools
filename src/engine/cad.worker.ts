// Keeps the CAD engine off the page, so the screen stays free while a plan is drawn.
import { startCad, type Call } from './python';
let call: Promise<Call> | null = null;
const base = `${self.location.origin}/cad/`, read = async (p: string) => { const r = await fetch(base + p), type = r.headers.get('content-type') ?? ''; if (!r.ok || type.includes('text/html')) throw new Error('missing'); return new Uint8Array(await r.arrayBuffer()); };
self.onmessage = async (e: MessageEvent<{ id: number; q: object }>) => {
  const { id, q } = e.data, say = (text: string) => self.postMessage({ id, say: text });
  try { call ??= startCad({ py: `${base}py/`, start: () => import(/* @vite-ignore */ `${base}py/pyodide.mjs`), read }, say); self.postMessage({ id, ...(await (await call)(q)) }); }
  catch (err) { call = null; self.postMessage({ id, status: (err as Error).message === 'missing' ? 404 : 500, body: { error: (err as Error).message } }); }
};
