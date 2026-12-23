// Puts the CAD engine into public/cad, so FPro can run it on the user's own device.
//   npm run setup:cad                       uses the FYP folder next to this one
//   CAD_ENGINE=/path/to/FYP npm run setup:cad
//   PYODIDE_TAR=/path/to/pyodide.tar.bz2     uses a file you already have in place of the 337 MB download
// public/cad is not in Git: the engine lives in the private FYP repository and must not be copied into this public one.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { zipSync } from 'fflate';

const root = resolve(import.meta.dirname, '..'), out = join(root, 'public', 'cad'), V = '314.0.8';
const TAR = { url: `https://github.com/pyodide/pyodide/releases/download/${V}/pyodide-${V}.tar.bz2`, sha: 'ce4ac9b450c22b1cee278ddda7c12ee5b83acb1f967d0675fff189be6739e574' };
// Parts of the Pyodide release that the engine needs. Anything else is left out.
const CORE = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
const PACKS = ['numpy', 'shapely', 'matplotlib', 'pillow', 'contourpy', 'cycler', 'fonttools', 'kiwisolver', 'packaging', 'pyparsing', 'python-dateutil', 'pytz', 'six', 'typing-extensions'];
// Pure Python parts, from PyPI, checked against these hashes.
const WHEELS = [
  ['et_xmlfile-2.0.0-py3-none-any.whl', 'https://files.pythonhosted.org/packages/c1/8b/5fe2cc11fee489817272089c4203e679c63b570a5aaeb18d852ae3cbba6a/et_xmlfile-2.0.0-py3-none-any.whl', '7a91720bc756843502c3b7504c77b8fe44217c85c537d85037f0f536151b2caa'],
  ['ezdxf-1.4.3-py3-none-any.whl', 'https://files.pythonhosted.org/packages/65/c9/a3a21eb7fc2c515a73d023052f67ab44c3ba580dfc08a6825fc15cf00cac/ezdxf-1.4.3-py3-none-any.whl', '19e464aa4525dca3f1dabce165308de7ac262f1122b3c3986320cbec9e8ca6be'],
  ['openpyxl-3.1.5-py2.py3-none-any.whl', 'https://files.pythonhosted.org/packages/c0/da/977ded879c29cbd04de313843e76868e6e13408a94ed6b987245dc7c8506/openpyxl-3.1.5-py2.py3-none-any.whl', '5282c12b107bffeef825f4617dc029afaf41d0ea60823bbb665ef3079dc79de2'],
  ['pypdf-6.21.4-py3-none-any.whl', 'https://files.pythonhosted.org/packages/3f/4b/77e8ad4ac42c9d93600f40541a50e9feb3a61d2bbee2d76f659346072051/pypdf-6.21.4-py3-none-any.whl', '33e4fb41ca352810eb4e9838aa0d82d6888a5f8bf682f43e99cce5faa666255c'],
  ['pyshp-3.0.13-py3-none-any.whl', 'https://files.pythonhosted.org/packages/70/63/7108bdf33e8886c21f4036cc6e315ee94407d3afa3be8fdfaad1fde60cca/pyshp-3.0.13-py3-none-any.whl', '2fe73e200c3359c27084517f8d819e7ea635fe8ae8633270a42c67af39ca1915'],
];
const sha = (b) => createHash('sha256').update(b).digest('hex'), stop = (m) => { console.error(`\n${m}\n`); process.exit(1); };

const from = [process.env.CAD_ENGINE, join(root, '..', 'FYP'), join(root, '..', 'fyp')].filter(Boolean).find((d) => existsSync(join(d, 'web', 'engine', 'src', 'fyp', 'webapi.py')));
if (!from) stop('The CAD engine was not found. Clone the FYP repository next to this folder, or set CAD_ENGINE to its folder.');
const git = (...a) => { try { return execFileSync('git', ['-C', from, ...a], { encoding: 'utf8' }).trim(); } catch { return ''; } };
const eng = join(from, 'web', 'engine'), files = {}, walk = (d, p = '') => { for (const e of readdirSync(join(d, p), { withFileTypes: true })) { const q = p ? `${p}/${e.name}` : e.name; if (e.isDirectory()) { if (e.name !== '__pycache__' && q !== 'bin') walk(d, q); } else if (!e.name.endsWith('.pyc')) files[q] = new Uint8Array(readFileSync(join(d, q))); } };
walk(eng); // `bin` holds a Linux program for DWG files, which a browser cannot run
mkdirSync(join(out, 'py'), { recursive: true }); mkdirSync(join(out, 'wheels'), { recursive: true });

const lock = () => JSON.parse(readFileSync(join(out, 'py', 'pyodide-lock.json'), 'utf8')), had = existsSync(join(out, 'py', 'pyodide-lock.json')) && lock().info.version === V && [...CORE, ...PACKS.map((p) => lock().packages[p].file_name)].every((f) => existsSync(join(out, 'py', f)));
if (!had) {
  const tmp = mkdtempSync(join(tmpdir(), 'fpro-cad-')); let tar = process.env.PYODIDE_TAR;
  try {
    if (!tar) { console.log('Downloading Python for the browser, 337 MB, once…'); tar = join(tmp, 'pyodide.tar.bz2'); const r = await fetch(TAR.url); if (!r.ok) stop(`The download answered ${r.status}.`); await pipeline(Readable.fromWeb(r.body), createWriteStream(tar)); }
    if (sha(readFileSync(tar)) !== TAR.sha) stop('The Python download is not the expected file. Nothing was changed.');
    console.log('Unpacking…'); execFileSync('tar', ['xjf', tar, '-C', tmp]);
    const p = join(tmp, 'pyodide'), l = JSON.parse(readFileSync(join(p, 'pyodide-lock.json'), 'utf8')); for (const f of [...CORE, ...PACKS.map((k) => l.packages[k].file_name)]) cpSync(join(p, f), join(out, 'py', f));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
for (const [name, url, hash] of WHEELS) { const to = join(out, 'wheels', name); if (existsSync(to) && sha(readFileSync(to)) === hash) continue; const r = await fetch(url); if (!r.ok) stop(`${name} answered ${r.status}.`); const b = Buffer.from(await r.arrayBuffer()); if (sha(b) !== hash) stop(`${name} is not the expected file.`); writeFileSync(to, b); }
writeFileSync(join(out, 'engine.zip'), zipSync(files, { level: 9 }));
const about = { engine: git('rev-parse', '--short', 'HEAD') || 'unknown', date: git('log', '-1', '--format=%cI'), changed: !!git('status', '--porcelain', '--', 'web/engine'), python: V, files: Object.keys(files).length, wheels: WHEELS.map(([n]) => n) };
writeFileSync(join(out, 'about.json'), JSON.stringify(about, null, 1)); console.log(`CAD engine ${about.engine} is ready in public/cad (${about.files} files).`);
