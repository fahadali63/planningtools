// "Ask FPro": keyword parsing and scoring over rules and standards. No AI; simple rules.
import type { Rule } from '../data/types';
import { plotMatches, roadMatches } from './rules';

export interface ParsedQuery {
  plotMarla: number | null;
  roadFt: number | null;
  landUse: string | null;
  areaType: string | null;
  topics: string[];
  words: string[];
}

const TOPIC_WORDS: Record<string, string[]> = {
  'building height': ['height', 'tall', 'storey', 'storeys', 'story', 'stories', 'floors', 'floor', 'high'],
  setbacks: ['setback', 'setbacks', 'building line', 'front space', 'rear', 'side space', 'open space around', 'mandatory open'],
  'ground coverage': ['coverage', 'covered', 'ground coverage'],
  FAR: ['far', 'floor area ratio'],
  parking: ['parking', 'car', 'cars', 'motorcycle', 'stall', 'aisle'],
  'conversion fee': ['conversion', 'fee', 'commercialization', 'commercialisation'],
  'housing scheme': ['housing scheme', 'scheme', 'graveyard', 'open space', 'park', 'public building', 'sponsor'],
  'land units': ['marla', 'kanal', 'acre', 'unit'],
  'tree plantation': ['tree', 'trees', 'plantation'],
  basement: ['basement'],
  'farm house': ['farm house', 'farmhouse', 'farm'],
};

const LAND_USE_WORDS: [string, string[]][] = [
  ['apartment', ['apartment', 'apartments', 'flat', 'flats']],
  ['commercial', ['commercial', 'shop', 'shops', 'plaza', 'office']],
  ['industrial', ['industrial', 'industry', 'factory']],
  ['public_building', ['school', 'hospital', 'mosque', 'public building']],
  ['housing_scheme', ['housing scheme', 'scheme']],
  ['residential', ['house', 'home', 'residential', 'bungalow']],
];

export function parseQuery(q: string): ParsedQuery {
  const s = q.toLowerCase().replace(/[,]/g, ' ');
  let plotMarla: number | null = null;
  const marla = s.match(/(\d+(?:\.\d+)?)\s*(?:-|\s)?\s*marla/);
  const kanal = s.match(/(\d+(?:\.\d+)?)\s*(?:-|\s)?\s*kanal/);
  if (kanal) plotMarla = parseFloat(kanal[1]) * 20;
  else if (marla) plotMarla = parseFloat(marla[1]);
  let roadFt: number | null = null;
  const road = s.match(/(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')\s*(?:wide\s*)?(?:road|street|row|right of way)/) || s.match(/(?:road|street|row)\s*(?:of|width|=)?\s*(\d+(?:\.\d+)?)\s*(?:ft|feet|')/);
  if (road) roadFt = parseFloat(road[1]);
  let landUse: string | null = null;
  for (const [lu, words] of LAND_USE_WORDS) if (words.some((w) => s.includes(w))) { landUse = lu; break; }
  let areaType: string | null = null;
  if (s.includes('built up') || s.includes('built-up') || s.includes('old area')) areaType = 'established_built_up';
  else if (s.includes('scheme') || s.includes('society')) areaType = 'approved_scheme';
  const topics = Object.entries(TOPIC_WORDS).filter(([, ws]) => ws.some((w) => new RegExp(`\\b${w}\\b`).test(s))).map(([t]) => t);
  const stop = new Set(['the', 'a', 'an', 'on', 'of', 'for', 'in', 'is', 'what', 'how', 'much', 'many', 'my', 'plot', 'road', 'ft', 'feet', 'marla', 'kanal', 'and', 'to', 'can', 'i', 'allowed', 'max', 'maximum', 'minimum', 'min']);
  const words = s.split(/[^a-z0-9.]+/).filter((w) => w.length > 1 && !stop.has(w) && !/^\d/.test(w));
  return { plotMarla, roadFt, landUse, areaType, topics, words };
}

export interface SearchHit { rule: Rule; score: number }

export function searchRules(rules: Rule[], q: string, limit = 25): { parsed: ParsedQuery; hits: SearchHit[] } {
  const parsed = parseQuery(q);
  const hits: SearchHit[] = [];
  for (const r of rules) {
    const hay = `${r.topic} ${r.plain_english} ${r.quote} ${r.clause} ${r.document} ${(r as { category?: string }).category ?? ''}`.toLowerCase();
    let score = 0;
    const topicLc = r.topic.toLowerCase();
    for (const t of parsed.topics) {
      const kw = [t.toLowerCase(), ...TOPIC_WORDS[t]];
      if (kw.some((k) => new RegExp(`\\b${k}\\b`).test(topicLc))) score += 6;
      else if (hay.includes(t.toLowerCase())) score += 3;
    }
    for (const w of parsed.words) if (hay.includes(w)) score += 1;
    if (score === 0) continue;
    const lu = parsed.landUse ?? (parsed.plotMarla !== null ? 'residential' : null);
    if (lu && r.applies_to.land_use) score += r.applies_to.land_use === lu ? 3 : -3;
    if (parsed.areaType && r.applies_to.area_type) score += r.applies_to.area_type === parsed.areaType ? 2 : -2;
    if (parsed.plotMarla !== null) {
      const hasPlot = r.applies_to.plot_size_min_marla !== null || r.applies_to.plot_size_max_marla !== null;
      if (hasPlot) score += plotMatches(r, parsed.plotMarla) ? 4 : -6;
    }
    if (parsed.roadFt !== null) {
      const hasRoad = r.applies_to.road_width_ft != null || r.applies_to.road_width_max_ft != null;
      if (hasRoad) score += roadMatches(r, parsed.roadFt) ? 2 : -4;
    }
    if (score > 0) hits.push({ rule: r, score });
  }
  hits.sort((a, b) => b.score - a.score);
  return { parsed, hits: hits.slice(0, limit) };
}
