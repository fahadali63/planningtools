// Land cover from satellite images. Pure functions: spectral indices, a small random forest, agreement (kappa), areas and change tables.

export interface LandClass { id: number; name: string; color: string }
/** Planning classes used by the LULC Generator. 0 means no data (cloud, or outside the boundary). */
export const LULC: LandClass[] = [
  { id: 1, name: 'Built-up', color: '#e0453c' },
  { id: 2, name: 'Trees', color: '#1f7a45' },
  { id: 3, name: 'Cropland', color: '#f2cf5b' },
  { id: 4, name: 'Grass and shrub', color: '#a5cf7f' },
  { id: 5, name: 'Bare land', color: '#c8ab86' },
  { id: 6, name: 'Water', color: '#3d86d8' },
  { id: 7, name: 'Wetland', color: '#4fb5a5' },
  { id: 8, name: 'Snow and ice', color: '#dfe9f2' },
];
/** ESA WorldCover codes to the planning classes. Shrubland joins grassland, moss joins bare, mangrove joins trees. */
const ESA: Record<number, number> = { 10: 2, 20: 4, 30: 4, 40: 3, 50: 1, 60: 5, 70: 8, 80: 6, 90: 7, 95: 2, 100: 5 };
export const fromEsa = (code: number) => ESA[code] ?? 0;

/** Normalised difference (a - b) / (a + b). */
export const nd = (a: number, b: number) => (a + b ? (a - b) / (a + b) : 0);

export const BANDS = ['B02', 'B03', 'B04', 'B08', 'B11', 'B12'] as const;
export type Band = (typeof BANDS)[number];
export type Bands = Record<Band, Float32Array>;
export interface Grid { w: number; h: number; /** west, south, east, north */ box: [number, number, number, number] }

/** Area of one cell in each row, in hectares, on the WGS84 authalic sphere. */
export function rowHectares(g: Grid): Float64Array {
  const R = 6371007.2, out = new Float64Array(g.h), dLon = ((g.box[2] - g.box[0]) / g.w) * (Math.PI / 180), dLat = (g.box[3] - g.box[1]) / g.h;
  for (let y = 0; y < g.h; y++) { const n = ((g.box[3] - y * dLat) * Math.PI) / 180, s = ((g.box[3] - (y + 1) * dLat) * Math.PI) / 180; out[y] = (R * R * dLon * (Math.sin(n) - Math.sin(s))) / 10000; }
  return out;
}

/** Mean over a square window of (2r + 1) cells, from a running total. */
function boxMean(v: Float32Array, g: Grid, r: number): Float32Array {
  const W = g.w + 1, t = new Float64Array(W * (g.h + 1)), out = new Float32Array(v.length);
  for (let y = 0; y < g.h; y++) { let s = 0; for (let x = 0; x < g.w; x++) { s += v[y * g.w + x]; t[(y + 1) * W + x + 1] = t[y * W + x + 1] + s; } }
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const a = Math.max(0, x - r), b = Math.min(g.w, x + r + 1), c = Math.max(0, y - r), d = Math.min(g.h, y + r + 1); out[y * g.w + x] = (t[d * W + b] - t[c * W + b] - t[d * W + a] + t[c * W + a]) / ((b - a) * (d - c)); }
  return out;
}

/** Fourteen numbers for each cell: six bands, NDVI, NDBI, MNDWI, how rough the red band is around it, and the mean NDVI and NDBI of its near and wider surroundings. */
export const FEATURES = 14;
export function features(b: Bands, g: Grid): Float32Array {
  const n = g.w * g.h, f = new Float32Array(n * FEATURES);
  for (let i = 0; i < n; i++) {
    const o = i * FEATURES, x = i % g.w, y = (i / g.w) | 0;
    let s = 0, s2 = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < g.w && Y < g.h) { const v = b.B04[Y * g.w + X]; s += v; s2 += v * v; c++; } }
    BANDS.forEach((k, j) => { f[o + j] = b[k][i]; });
    f[o + 6] = nd(b.B08[i], b.B04[i]); f[o + 7] = nd(b.B11[i], b.B08[i]); f[o + 8] = nd(b.B03[i], b.B11[i]); f[o + 9] = Math.sqrt(Math.max(0, s2 / c - (s / c) ** 2));
  }
  const at = (k: number) => { const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = f[i * FEATURES + k]; return v; }, ndvi = at(6), ndbi = at(7);
  [boxMean(ndvi, g, 2), boxMean(ndbi, g, 2), boxMean(ndvi, g, 7), boxMean(ndbi, g, 7)].forEach((v, k) => { for (let i = 0; i < n; i++) f[i * FEATURES + 10 + k] = v[i]; });
  return f;
}

/** Fixed cut-offs, used when there is no reference map to learn from. Cropland and grass cannot be told apart this way. */
export interface Cuts { water: number; trees: number; green: number; built: number }
export function byRules(f: Float32Array, i: number, c: Cuts): number {
  const o = i * FEATURES, ndvi = f[o + 6], ndbi = f[o + 7], mndwi = f[o + 8];
  if (mndwi > c.water && ndvi < c.green) return 6;
  if (ndvi >= c.trees) return 2;
  if (ndvi >= c.green) return 4;
  return ndbi > c.built && f[o + 9] > 0.012 ? 1 : 5;
}

/** Small seeded random numbers, so the same image always gives the same map. */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

interface Tree { feat: Int16Array; cut: Float32Array; next: Int32Array; out: Uint8Array }
export type Forest = Tree[];

/** Random forest (Breiman 2001): each tree sees a random draw of the samples and tries four random features at each split (Gini). */
export function trainForest(f: Float32Array, rows: Int32Array, labels: Uint8Array, { trees = 30, depth = 14, minLeaf = 4, seed = 7 } = {}): Forest {
  const rand = rng(seed), K = 9, forest: Forest = [];
  for (let t = 0; t < trees; t++) {
    const bag = Int32Array.from(rows, () => (rand() * rows.length) | 0);
    const feat: number[] = [], cut: number[] = [], next: number[] = [], out: number[] = [];
    const grow = (idx: Int32Array, d: number): number => {
      const me = feat.length; feat.push(-1); cut.push(0); next.push(0); out.push(0);
      const total = new Float64Array(K); for (const i of idx) total[labels[i]]++;
      let top = 0; for (let k = 1; k < K; k++) if (total[k] > total[top]) top = k;
      out[me] = top;
      if (d >= depth || idx.length < 2 * minLeaf || total[top] === idx.length) return me;
      let best = Infinity, bf = -1, bc = 0;
      for (let q = 0; q < 4; q++) {
        const j = (rand() * FEATURES) | 0;
        for (let c = 0; c < 8; c++) {
          const v = f[rows[idx[(rand() * idx.length) | 0]] * FEATURES + j], L = new Float64Array(K); let nl = 0;
          for (const i of idx) if (f[rows[i] * FEATURES + j] <= v) { L[labels[i]]++; nl++; }
          const nr = idx.length - nl; if (nl < minLeaf || nr < minLeaf) continue;
          let a = 0, b = 0; for (let k = 0; k < K; k++) { a += L[k] ** 2; b += (total[k] - L[k]) ** 2; }
          const gini = nl - a / nl + (nr - b / nr); if (gini < best) { best = gini; bf = j; bc = v; }
        }
      }
      if (bf < 0) return me;
      feat[me] = bf; cut[me] = bc;
      const left = idx.filter((i) => f[rows[i] * FEATURES + bf] <= bc), right = idx.filter((i) => f[rows[i] * FEATURES + bf] > bc);
      grow(left, d + 1); next[me] = grow(right, d + 1); // the left branch is always the next node
      return me;
    };
    grow(bag, 0);
    forest.push({ feat: Int16Array.from(feat), cut: Float32Array.from(cut), next: Int32Array.from(next), out: Uint8Array.from(out) });
  }
  return forest;
}
export function predict(forest: Forest, f: Float32Array, i: number, votes = new Uint8Array(9)): number {
  votes.fill(0); const o = i * FEATURES;
  for (const t of forest) { let n = 0; while (t.feat[n] >= 0) n = f[o + t.feat[n]] <= t.cut[n] ? n + 1 : t.next[n]; votes[t.out[n]]++; }
  let best = 0; for (let k = 1; k < votes.length; k++) if (votes[k] > votes[best]) best = k;
  return best;
}

/** Picks sample cells whose neighbours all carry the same class, more from the classes that cover more ground (square root of their size) and at most `per` from one class, split 70/30 into teaching and checking cells. */
export function pickSamples(label: Uint8Array, ok: (i: number) => boolean, g: Grid, per = 3000, seed = 11) {
  const rand = rng(seed), pools = new Map<number, number[]>();
  for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
    const i = y * g.w + x, c = label[i]; if (!c || !ok(i)) continue;
    if (label[i - 1] !== c || label[i + 1] !== c || label[i - g.w] !== c || label[i + g.w] !== c) continue;
    (pools.get(c) ?? pools.set(c, []).get(c)!).push(i);
  }
  const largest = Math.max(1, ...[...pools.values()].map((p) => p.length));
  const teach: number[] = [], check: number[] = [];
  for (const p of pools.values()) {
    if (p.length < 20) continue;
    const n = Math.min(p.length, Math.round(per * Math.sqrt(p.length / largest))); for (let k = 0; k < n; k++) { const j = k + ((rand() * (p.length - k)) | 0); [p[k], p[j]] = [p[j], p[k]]; }
    const cut = Math.round(n * 0.7); teach.push(...p.slice(0, cut)); check.push(...p.slice(cut, n));
  }
  return { teach: Int32Array.from(teach), check: Int32Array.from(check) };
}

/** Most common class in each 3 by 3 window. Removes single stray cells. */
export function smooth(c: Uint8Array, g: Grid): Uint8Array {
  const out = new Uint8Array(c.length), v = new Uint8Array(9);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = y * g.w + x; if (!c[i]) continue; v.fill(0); v[c[i]] = 1;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < g.w && Y < g.h && c[Y * g.w + X]) v[c[Y * g.w + X]]++; }
    let b = c[i]; for (let k = 1; k < 9; k++) if (v[k] > v[b]) b = k; out[i] = b;
  }
  return out;
}

/** Overall agreement and Cohen's kappa between two lists of classes. */
export function agreement(a: ArrayLike<number>, b: ArrayLike<number>) {
  const m = new Float64Array(81), n = a.length; for (let i = 0; i < n; i++) m[a[i] * 9 + b[i]]++;
  let po = 0, pe = 0; for (let k = 0; k < 9; k++) { let r = 0, c = 0; for (let j = 0; j < 9; j++) { r += m[k * 9 + j]; c += m[j * 9 + k]; } po += m[k * 10]; pe += (r * c) / n; }
  return { overall: n ? po / n : 0, kappa: n && n !== pe ? (po - pe) / (n - pe) : 1 };
}

export function classAreas(c: Uint8Array, g: Grid): Float64Array { const ha = rowHectares(g), out = new Float64Array(9); for (let i = 0; i < c.length; i++) out[c[i]] += ha[(i / g.w) | 0]; return out; }
/** Hectares that went from class (row) to class (column). Cells without data on either date are left out. */
export function changeTable(a: Uint8Array, b: Uint8Array, g: Grid): number[][] {
  const ha = rowHectares(g), t = Array.from({ length: 9 }, () => new Array<number>(9).fill(0));
  for (let i = 0; i < a.length; i++) if (a[i] && b[i]) t[a[i]][b[i]] += ha[(i / g.w) | 0];
  return t;
}

/** Slope in degrees (Horn 1981) and hillshade, from ground heights in metres. */
export function terrain(z: Float32Array, g: Grid, azimuth = 315, altitude = 45) {
  const slope = new Float32Array(z.length), shade = new Float32Array(z.length), my = ((g.box[3] - g.box[1]) / g.h) * 111320, az = ((360 - azimuth + 90) * Math.PI) / 180, ze = ((90 - altitude) * Math.PI) / 180;
  for (let y = 0; y < g.h; y++) {
    const lat = g.box[3] - ((y + 0.5) * (g.box[3] - g.box[1])) / g.h, mx = ((g.box[2] - g.box[0]) / g.w) * 111320 * Math.cos((lat * Math.PI) / 180);
    const at = (dx: number, dy: number, x: number) => z[Math.min(g.h - 1, Math.max(0, y + dy)) * g.w + Math.min(g.w - 1, Math.max(0, x + dx))];
    for (let x = 0; x < g.w; x++) {
      const dzx = (at(1, -1, x) + 2 * at(1, 0, x) + at(1, 1, x) - at(-1, -1, x) - 2 * at(-1, 0, x) - at(-1, 1, x)) / (8 * mx);
      const dzy = (at(-1, 1, x) + 2 * at(0, 1, x) + at(1, 1, x) - at(-1, -1, x) - 2 * at(0, -1, x) - at(1, -1, x)) / (8 * my);
      const s = Math.atan(Math.hypot(dzx, dzy)), asp = Math.atan2(dzy, -dzx), i = y * g.w + x;
      slope[i] = (s * 180) / Math.PI; shade[i] = Math.max(0, 255 * (Math.cos(ze) * Math.cos(s) + Math.sin(ze) * Math.sin(s) * Math.cos(az - asp)));
    }
  }
  return { slope, shade };
}

/** Name of the Sentinel-2 tile (MGRS 100 km square) that holds a point, for example 43RDQ for Lahore. */
export function mgrsTile(lon: number, lat: number, e: number, n: number, zone: number) {
  const band = 'CDEFGHJKLMNPQRSTUVWX'[Math.min(19, Math.floor((lat + 80) / 8))];
  const col = ['STUVWXYZ', 'ABCDEFGH', 'JKLMNPQR'][zone % 3][Math.floor(e / 100000) - 1], row = 'ABCDEFGHJKLMNPQRSTUV'[(Math.floor(n / 100000) + (zone % 2 ? 0 : 5)) % 20];
  return { zone, band, square: col + row, id: `${zone}${band}${col}${row}` };
}
