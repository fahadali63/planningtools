// Simple, testable simulation models for the Simulation Lab. Seeded so runs repeat.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- Corridor: Nagel-Schreckenberg cellular automaton with signals
export interface Corridor { cells: number; v: Int8Array; occ: Int8Array; t: number; passed: number; vmax: number; p: number; signals: { at: number; cycle: number; green: number; offset: number }[]; inflow: number; r: () => number }
export function corridor(cells: number, vmax: number, p: number, inflowVph: number, signals: Corridor['signals'], seed = 1): Corridor {
  return { cells, v: new Int8Array(cells), occ: new Int8Array(cells), t: 0, passed: 0, vmax, p, signals, inflow: inflowVph, r: rng(seed) };
}
export const isRed = (c: Corridor, s: Corridor['signals'][number]) => ((c.t + s.offset) % s.cycle) >= s.green;
/** One second step. Cells are 7.5 m. */
export function stepCorridor(c: Corridor) {
  const { cells, occ, v } = c;
  const nv = new Int8Array(cells), nocc = new Int8Array(cells);
  const red = new Set(c.signals.filter((s) => isRed(c, s)).map((s) => s.at));
  for (let i = cells - 1; i >= 0; i--) {
    if (!occ[i]) continue;
    let speed = Math.min(v[i] + 1, c.vmax);
    let gap = 0;
    for (let j = i + 1; j <= i + speed && j < cells; j++) { if (occ[j] || red.has(j)) break; gap++; }
    if (i + speed >= cells && gap === cells - 1 - i) gap = speed; // free exit
    speed = Math.min(speed, gap);
    if (speed > 0 && c.r() < c.p) speed--;
    const ni = i + speed;
    if (ni >= cells) { c.passed++; continue; }
    nocc[ni] = 1; nv[ni] = speed;
  }
  if (!nocc[0] && c.r() < c.inflow / 3600) { nocc[0] = 1; nv[0] = Math.min(2, c.vmax); }
  c.occ = nocc; c.v = nv; c.t++;
}

// ---------------------------------------------------------------- Crowd: agents on a grid following a BFS distance field to exits
export interface Crowd { W: number; H: number; wall: Uint8Array; dist: Int32Array; agents: { x: number; y: number; out: boolean }[]; t: number; out: number[] }
export function crowd(W: number, H: number, wall: Uint8Array, exits: [number, number][], n: number, seed = 1): Crowd {
  const dist = new Int32Array(W * H).fill(-1);
  const q: number[] = [];
  exits.forEach(([x, y]) => { dist[y * W + x] = 0; q.push(y * W + x); });
  for (let h = 0; h < q.length; h++) {
    const id = q[h], x = id % W, y = (id / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy;
      if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const k = b * W + a;
      if (wall[k] || dist[k] >= 0) continue;
      dist[k] = dist[id] + 1; q.push(k);
    }
  }
  const r = rng(seed), agents: Crowd['agents'] = [], taken = new Set<number>();
  let guard = 0;
  while (agents.length < n && guard++ < n * 50) {
    const x = Math.floor(r() * W), y = Math.floor(r() * H), k = y * W + x;
    if (wall[k] || dist[k] <= 0 || taken.has(k)) continue;
    taken.add(k); agents.push({ x, y, out: false });
  }
  return { W, H, wall, dist, agents, t: 0, out: [] };
}
/** One step (≈ one cell per tick). An agent moves to the free neighbour with the lowest distance; exit cells pass one agent per tick. */
export function stepCrowd(c: Crowd, r: () => number) {
  const occ = new Set(c.agents.filter((a) => !a.out).map((a) => a.y * c.W + a.x));
  const order = c.agents.map((_, i) => i).sort(() => r() - 0.5);
  for (const i of order) {
    const a = c.agents[i]; if (a.out) continue;
    const k = a.y * c.W + a.x;
    if (c.dist[k] === 0) { a.out = true; occ.delete(k); continue; }
    let best = k, bd = c.dist[k];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = a.x + dx, y = a.y + dy; if (x < 0 || y < 0 || x >= c.W || y >= c.H) continue;
      const kk = y * c.W + x; const d = c.dist[kk];
      if (d >= 0 && d < bd && !occ.has(kk)) { best = kk; bd = d; }
    }
    if (best !== k) { occ.delete(k); occ.add(best); a.x = best % c.W; a.y = (best / c.W) | 0; }
  }
  c.t++; c.out.push(c.agents.filter((a) => a.out).length);
}

// ---------------------------------------------------------------- Urban growth: constrained cellular automaton
export interface Growth { N: number; built: Uint8Array; road: Uint8Array; water: Uint8Array; year: number; history: number[] }
export function growthWorld(N: number, seed = 3): Growth {
  const r = rng(seed), built = new Uint8Array(N * N), road = new Uint8Array(N * N), water = new Uint8Array(N * N);
  const c = N >> 1;
  for (let i = 0; i < N; i++) { road[c * N + i] = 1; road[i * N + c] = 1; road[i * N + Math.min(N - 1, Math.round(i * 0.7 + N * 0.05))] = 1; }
  for (let y = 0; y < N; y++) { const x = Math.round(N * 0.82 + Math.sin(y / 6) * 3); for (let w = 0; w < 2; w++) if (x + w < N) water[y * N + x + w] = 1; }
  for (let y = c - 3; y <= c + 3; y++) for (let x = c - 3; x <= c + 3; x++) if (r() < 0.85) built[y * N + x] = 1;
  return { N, built, road, water, year: 0, history: [] };
}
/** One year: an empty cell develops with probability from built neighbours, road access and a random factor; water never develops. */
export function stepGrowth(g: Growth, r: () => number, rate: number, roadPull: number, compact: number) {
  const { N, built, road, water } = g, next = built.slice();
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const k = y * N + x; if (built[k] || water[k]) continue;
    let nb = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && built[(y + dy) * N + x + dx]) nb++;
    let nearRoad = 0; for (let dy = -2; dy <= 2 && !nearRoad; dy++) for (let dx = -2; dx <= 2; dx++) if (road[(y + dy) * N + x + dx]) { nearRoad = 1; break; }
    const p = rate * ((nb / 8) ** compact) * (1 + roadPull * nearRoad) + (nearRoad && nb === 0 ? rate * 0.01 * roadPull : 0);
    if (r() < p) next[k] = 1;
  }
  g.built = next; g.year++; g.history.push(next.reduce((a, b) => a + b, 0));
}

// ---------------------------------------------------------------- Road network: user equilibrium by the method of successive averages with BPR links
export interface Link { from: string; to: string; t0: number; cap: number }
export const bpr = (t0: number, v: number, cap: number, a = 0.15, b = 4) => t0 * (1 + a * (v / cap) ** b);
export function assign(links: Link[], od: { from: string; to: string; demand: number }[], iters = 200) {
  const nodes = [...new Set(links.flatMap((l) => [l.from, l.to]))];
  const flow = links.map(() => 0);
  const sp = (o: string, d: string, cost: number[]) => {
    const dist = new Map(nodes.map((n) => [n, Infinity])), prev = new Map<string, number>();
    dist.set(o, 0); const todo = new Set(nodes);
    while (todo.size) {
      let u = ''; let best = Infinity; for (const n of todo) if (dist.get(n)! < best) { best = dist.get(n)!; u = n; }
      if (!u) break; todo.delete(u);
      links.forEach((l, i) => { if (l.from === u && dist.get(u)! + cost[i] < dist.get(l.to)!) { dist.set(l.to, dist.get(u)! + cost[i]); prev.set(l.to, i); } });
    }
    const path: number[] = []; let n = d; while (prev.has(n)) { const i = prev.get(n)!; path.unshift(i); n = links[i].from; }
    return path;
  };
  for (let k = 1; k <= iters; k++) {
    const cost = links.map((l, i) => bpr(l.t0, flow[i], l.cap));
    const aux = links.map(() => 0);
    od.forEach((p) => sp(p.from, p.to, cost).forEach((i) => (aux[i] += p.demand)));
    for (let i = 0; i < flow.length; i++) flow[i] += (aux[i] - flow[i]) / k;
  }
  const time = links.map((l, i) => bpr(l.t0, flow[i], l.cap));
  return { flow, time, vc: links.map((l, i) => flow[i] / l.cap), routes: od.map((p) => sp(p.from, p.to, time)) };
}
