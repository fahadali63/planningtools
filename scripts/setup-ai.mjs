// One-time setup for FPro's optional "meaning search" (semantic search).
// Run it yourself with:  npm run setup:ai
//
// What it does:
//  1. Copies the ONNX runtime (WebAssembly) that came with npm install into public/ort/  (no download).
//  2. Downloads the small sentence-embedding model Xenova/all-MiniLM-L6-v2 (about 23 MB, quantised)
//     from huggingface.co into public/models/  (this is the only step that uses the internet).
// After this, FPro runs the model in the browser with no internet. Delete public/models to turn it off.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ortSrc = path.join(root, 'node_modules', '@huggingface', 'transformers', 'dist');
const ortDst = path.join(root, 'public', 'ort');
fs.mkdirSync(ortDst, { recursive: true });
for (const f of fs.readdirSync(ortSrc).filter((f) => f.startsWith('ort-wasm'))) {
  fs.copyFileSync(path.join(ortSrc, f), path.join(ortDst, f));
  console.log('copied', f);
}

const model = 'Xenova/all-MiniLM-L6-v2';
const files = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json', 'onnx/model_quantized.onnx'];
const base = `https://huggingface.co/${model}/resolve/main/`;
const dst = path.join(root, 'public', 'models', model);
for (const f of files) {
  const out = path.join(dst, f);
  if (fs.existsSync(out) && fs.statSync(out).size > 0) { console.log('already have', f); continue; }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  process.stdout.write(`downloading ${f} ... `);
  const res = await fetch(base + f);
  if (!res.ok) { console.log(`failed (${res.status})`); if (f.endsWith('.onnx') || f === 'config.json' || f === 'tokenizer.json') process.exit(1); continue; }
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
}
console.log('\nDone. Restart "npm run dev"; the Ctrl+K search will show "meaning search on".');
