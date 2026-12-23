// Runs the CAD engine (Python, from the FYP project) on the user's own device with Pyodide. Used by the browser worker and by the tests.
// The engine has one door: a JSON request goes in, a status and a JSON answer come out. Its code is never changed here.
interface Py { loadPackage(n: string[], o?: object): Promise<unknown>; unpackArchive(b: Uint8Array, f: string, o: object): void; runPython(c: string): unknown; globals: { set(k: string, v: unknown): void } }
export interface Files { /** Full address of the folder that holds Python. */ py: string; start: () => Promise<{ loadPyodide(o: object): Promise<Py> }>; read: (path: string) => Promise<Uint8Array> }
export type Call = (request: object) => Promise<{ status: number; body: Record<string, unknown> }>;
const quiet = { messageCallback() {}, errorCallback() {} };

export async function startCad(f: Files, say: (t: string) => void = () => {}): Promise<Call> {
  say('Starting the CAD engine'); const about = JSON.parse(new TextDecoder().decode(await f.read('about.json'))) as { wheels: string[] };
  const py = await (await f.start()).loadPyodide({ indexURL: f.py }); await py.loadPackage(['numpy', 'shapely', 'fonttools', 'pyparsing', 'typing-extensions'], quiet);
  const site = String(py.runPython('import site; site.getsitepackages()[0]')); for (const w of about.wheels) py.unpackArchive(await f.read(`wheels/${w}`), 'zip', { extractDir: site });
  py.unpackArchive(await f.read('engine.zip'), 'zip', { extractDir: '/cad' });
  py.runPython("import sys, json, os\nos.environ['MPLCONFIGDIR'] = '/tmp/mpl'\nsys.path.insert(0, '/cad/src')\nfrom fyp.webapi import respond\ndef _ask(t):\n    s, r = respond(t)\n    return json.dumps([s, r], allow_nan=False, default=str)");
  let sheets = false;
  return async (q) => {
    const op = (q as { op?: string }).op; if (!sheets && (op === 'export' || op === 'sheet')) { say('Loading the sheet printer'); await py.loadPackage(['matplotlib', 'pillow'], quiet); sheets = true; }
    py.globals.set('_q', JSON.stringify(q)); const [status, body] = JSON.parse(String(py.runPython('_ask(_q)'))) as [number, Record<string, unknown>]; return { status, body };
  };
}
