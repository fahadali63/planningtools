// "Ask in your own words" search. Two layers:
// 1. Always on, no download: a phrase and synonym layer (English, Roman Urdu, Urdu) that rewrites everyday
//    questions into planning terms, then a weighted, typo-tolerant match against tool names and keywords.
// 2. Optional: semantic matching with a small sentence-embedding model (all-MiniLM-L6-v2) that runs in the
//    browser. It is used only if `npm run setup:ai` has put the model in public/models; nothing is fetched
//    from the internet at runtime.
import { TOOLS, type ToolDef } from '../data/tools';
import { GLOSSARY } from '../data/glossary';

/** Everyday phrases → planning terms. Checked on the whole query before word matching. */
const PHRASES: [RegExp, string][] = [
  [/how (tall|high)|kitni (oonchi|unchi)|height limit|storeys? allowed|kitni manzil/, 'height storeys building envelope'],
  [/how much (can i|could i|i can) build|kitna bana|kitni covered|covered area allowed|build on my plot/, 'far coverage building envelope massing'],
  [/(set ?back|chor(na|ni)|kitni jagah chor)/, 'setback building line envelope'],
  [/how many (people|log)|kitne log|population (in|by|of)|aabadi/, 'population projection census'],
  [/how many (houses|homes|ghar)|kitne ghar|housing need/, 'housing demand households'],
  [/how many (schools|hospitals|parks|mosques)|enough (schools|parks)/, 'facilities requirement standards'],
  [/(is|will) .*flood|pani (chadh|khara|bhar)|barish ka pani|waterlogg/, 'flood drainage inundation stormwater'],
  [/how (hot|garam)|heat ?wave|garmi/, 'heat ndvi lst tree cooling'],
  [/smog|dhund|air (is|quality)|aqi/, 'air quality aqi smog'],
  [/is (my|the|this) (scheme|society) (legal|approved)|illegal (scheme|society)|approved society/, 'scheme status approved illegal'],
  [/commercial(ise|ize)|convert .*commercial|commercial fee|conversion fee/, 'conversion fee commercialisation'],
  [/what does .* mean|matlab|meaning of|in urdu|in english/, 'glossary urdu english terms'],
  [/(where|which) site|best site|choose (a )?site|jagah kaunsi/, 'site selection ahp site finder'],
  [/traffic jam|rush|congest|gaari(yan)? phans/, 'traffic capacity los signal corridor simulation'],
  [/accident|crash|hadsa|haadsa/, 'road safety hotspots crash'],
  [/monthly (payment|instal)|qist|installment|emi/, 'instalment loan emi'],
  [/is it (profitable|worth)|profit|munafa|feasib/, 'feasibility npv irr profit'],
  [/how much (will it )?cost|kitna (kharcha|kharch|lagega)|lagat|estimate cost/, 'construction cost estimate boq'],
  [/solar|panel/, 'rooftop solar pv'],
  [/earthquake|zalzala|seismic/, 'seismic earthquake base shear'],
  [/evacuat|relief camp|khaali karna/, 'evacuation shelter crowd'],
  [/google earth|kml|kmz|shapefile|geojson/, 'kml gis converter area'],
  [/autocad|dwg|dxf|lisp/, 'dxf autocad area statement scripts'],
  [/walk(ing)? (distance|time)|15[- ]?min/, 'accessibility 15 minute walking'],
  [/questionnaire|survey (result|data)|likert/, 'survey analyzer likert sample size'],
  [/write .*report|report (format|template)|thesis/, 'report builder thesis feasibility'],
  [/noc|approval (status|track)/, 'noc approval tracker'],
  [/water (pressure|pipe|supply)|tubewell/, 'water supply network infrastructure'],
  [/sewer|gutter|nali/, 'sewer drain septic'],
  [/park design|playground|jogging track/, 'public space park design'],
  [/street (width|section|design)|footpath|sidewalk/, 'street section footpath'],
  [/shadow|dhoop|sun (angle|position)/, 'sun shadow solar'],
  [/plot size|plot (area|dimension)|marla kitne|kitne marle/, 'plot area land converter marla'],
];

/** Single words (Roman Urdu, Urdu, informal English) → terms used in the tools. */
const WORDS: Record<string, string> = {
  ghar: 'house residential housing', makan: 'house residential housing', makaan: 'house residential housing', kothi: 'house residential',
  sarak: 'road street', sadak: 'road street', rasta: 'road access', gali: 'street lane', chowk: 'junction intersection signal',
  zameen: 'land plot', zamin: 'land plot', jagah: 'site land', plot: 'plot',
  pani: 'water', paani: 'water', barish: 'rain rainfall', baarish: 'rain rainfall', nala: 'drain drainage', nullah: 'drain drainage', nali: 'drain sewer',
  bijli: 'electricity power', gas: 'gas', kachra: 'solid waste', koora: 'solid waste',
  aabadi: 'population', abadi: 'population settlement', log: 'people population', bachay: 'school children', school: 'school facilities',
  hospital: 'health facilities', masjid: 'mosque facilities', park: 'park open space green', bagh: 'park green',
  qeemat: 'price cost value', keemat: 'price cost value', kharcha: 'cost', kiraya: 'rent', qist: 'instalment', paisa: 'cost finance',
  naqsha: 'map plan layout', nakhsha: 'map plan layout', society: 'housing scheme', scheme: 'housing scheme',
  oonchai: 'height', unchai: 'height', manzil: 'storey floor', chhat: 'roof', deewar: 'wall',
  garmi: 'heat temperature', darakht: 'tree', ped: 'tree', sabza: 'green', dhuan: 'smog air quality',
  gaari: 'vehicle traffic', gari: 'vehicle traffic', rickshaw: 'rickshaw traffic pcu', bus: 'transit bus',
  sailab: 'flood', selab: 'flood', zalzala: 'earthquake seismic', hadsa: 'crash accident safety',
  tall: 'height', high: 'height', big: 'area', wide: 'width', far: 'far', storey: 'storeys', floors: 'storeys',
  house: 'residential housing', home: 'residential housing', flat: 'apartment', flats: 'apartment', apartment: 'apartment',
  shop: 'commercial', shops: 'commercial', market: 'commercial', factory: 'industrial',
  cost: 'cost estimate', price: 'cost price', money: 'finance', loan: 'loan instalment', profit: 'feasibility npv',
  map: 'map gis', coordinates: 'coordinates utm', area: 'area', measure: 'area', size: 'area size',
  'مکان': 'house residential', 'گھر': 'house residential', 'سڑک': 'road', 'پانی': 'water', 'زمین': 'land', 'نقشہ': 'map plan', 'آبادی': 'population',
};
// Glossary roman terms map to themselves plus the English term.
for (const t of GLOSSARY) for (const r of t.roman.split(/[\s/]+/)) if (r.length > 2 && !WORDS[r]) WORDS[r] = `${t.en.toLowerCase()} glossary`;

const STOP = new Set('a an the of for to in on at is are be my me i we our can could how what which where when do does did with and or by from much many it this that kya ka ki ke ko hai hain mein main se aur ya'.split(' '));
const tok = (s: string) => s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\s.-]/gu, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));

function lev(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Rewrites the question into search terms; returns the terms and what was understood. */
export function understand(q: string) {
  const low = q.toLowerCase();
  const extra: string[] = [], notes: string[] = [];
  for (const [re, terms] of PHRASES) if (re.test(low)) { extra.push(...terms.split(' ')); notes.push(terms.split(' ')[0]); }
  const words = tok(q);
  for (const w of words) if (WORDS[w]) { extra.push(...WORDS[w].split(' ')); if (!notes.includes(WORDS[w].split(' ')[0])) notes.push(`${w} → ${WORDS[w].split(' ')[0]}`); }
  return { terms: [...new Set([...words, ...extra])], notes };
}

export interface ToolHit { tool: ToolDef; score: number }

const FIELDS = TOOLS.map((t) => ({ t, name: tok(t.name), short: tok(t.short), kw: tok(t.keywords) }));

export function searchTools(q: string, limit = 12): ToolHit[] {
  const { terms } = understand(q);
  if (!terms.length) return [];
  const hits = FIELDS.map(({ t, name, short, kw }) => {
    let s = 0;
    for (const term of terms) {
      const m = (arr: string[], w: number) => {
        if (arr.includes(term)) return w;
        if (term.length >= 4 && arr.some((x) => x.startsWith(term) || term.startsWith(x) && x.length >= 4)) return w * 0.7;
        if (term.length >= 5 && arr.some((x) => x.length >= 5 && lev(x, term) <= 1)) return w * 0.5;
        return 0;
      };
      s += Math.max(m(name, 3), m(kw, 2), m(short, 1.5));
    }
    return { tool: t, score: s };
  }).filter((h) => h.score > 0);
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---------------------------------------------------------------- optional semantic layer
type Embed = (texts: string[]) => Promise<number[][]>;
let embedder: Promise<Embed | null> | null = null;
let toolVecs: number[][] | null = null;

/** Loads the local model if present (public/models/Xenova/all-MiniLM-L6-v2). Returns null when not installed. */
export function semanticAvailable(): Promise<Embed | null> {
  if (embedder) return embedder;
  embedder = (async () => {
    try {
      const head = await fetch('/models/Xenova/all-MiniLM-L6-v2/config.json', { method: 'GET', cache: 'force-cache' });
      if (!head.ok || !(head.headers.get('content-type') ?? '').includes('json')) return null;
      const tf = await import('@huggingface/transformers');
      tf.env.allowRemoteModels = false;
      tf.env.allowLocalModels = true;
      tf.env.localModelPath = '/models/';
      // Serve the ONNX runtime from the installed package (bundled by Vite), never from a CDN.
      if (tf.env.backends.onnx.wasm) tf.env.backends.onnx.wasm.wasmPaths = {
        mjs: new URL('../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs', import.meta.url).href,
        wasm: new URL('../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm', import.meta.url).href,
      } as never;
      const pipe = await tf.pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' });
      return async (texts: string[]) => {
        const out = await pipe(texts, { pooling: 'mean', normalize: true });
        return out.tolist() as number[][];
      };
    } catch (e) { console.warn('FPro meaning search could not start; using phrase search.', e); return null; }
  })();
  return embedder;
}

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);

/** Semantic ranking of tools, or null if the model is not installed. */
export async function semanticTools(q: string, limit = 12): Promise<ToolHit[] | null> {
  const emb = await semanticAvailable();
  if (!emb) return null;
  if (!toolVecs) toolVecs = await emb(TOOLS.map((t) => `${t.name}. ${t.short}. ${t.keywords}`));
  const { terms } = understand(q);
  const [qv] = await emb([`${q} ${terms.join(' ')}`]);
  return TOOLS.map((t, i) => ({ tool: t, score: dot(qv, toolVecs![i]) })).sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Blends keyword and semantic scores (each scaled 0-1). */
export function blend(kw: ToolHit[], sem: ToolHit[] | null, limit = 10): ToolHit[] {
  if (!sem) return kw.slice(0, limit);
  const kmax = Math.max(...kw.map((h) => h.score), 1);
  const map = new Map<string, ToolHit>();
  sem.forEach((h) => map.set(h.tool.id, { tool: h.tool, score: 0.55 * Math.max(0, h.score) }));
  kw.forEach((h) => { const e = map.get(h.tool.id); const add = 0.45 * (h.score / kmax); if (e) e.score += add; else map.set(h.tool.id, { tool: h.tool, score: add }); });
  return [...map.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
