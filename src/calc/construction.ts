// Construction and earthworks. Standard formulas; material ratios are user-editable typical values.

export interface MaterialRatios { [material: string]: { perSqft: number; unit: string } }

/** Quantity = covered area x ratio per sq ft (+ wastage %). */
export function materialQuantities(coveredSqft: number, ratios: MaterialRatios, wastagePct = 0) {
  if (!(coveredSqft >= 0)) throw new Error('Covered area must be zero or more.');
  return Object.entries(ratios).map(([name, r]) => ({ name, unit: r.unit, perSqft: r.perSqft, qty: coveredSqft * r.perSqft * (1 + wastagePct / 100) }));
}

export interface CostInput {
  coveredSqft: number; greyRate: number; finishRate: number; roadsRft: number; roadRate: number; servicesRft: number; servicesRate: number; contingencyPct: number; feesPct: number;
}

export function constructionCost(c: CostInput) {
  for (const [k, v] of Object.entries(c)) if (!(v >= 0)) throw new Error(`${k} must be zero or more.`);
  const grey = c.coveredSqft * c.greyRate;
  const finishing = c.coveredSqft * c.finishRate;
  const roads = c.roadsRft * c.roadRate;
  const services = c.servicesRft * c.servicesRate;
  const base = grey + finishing + roads + services;
  const contingency = (base * c.contingencyPct) / 100;
  const fees = (base * c.feesPct) / 100;
  const total = base + contingency + fees;
  return { grey, finishing, roads, services, base, contingency, fees, total, perSqft: c.coveredSqft > 0 ? total / c.coveredSqft : 0 };
}

/**
 * Grid method (borrow-pit). levels[r][c] are existing spot levels at grid corners, cell size a x b.
 * Height h = existing - target at each corner (+ cut, - fill).
 * Uniform cell: V = A x mean(h). Mixed cell (transition): Cut = A (sum h+)^2 / (4 sum|h|), Fill = A (sum h-)^2 / (4 sum|h|).
 */
export function cutFillGrid(levels: number[][], target: number, cellX: number, cellY: number) {
  if (levels.length < 2 || levels[0].length < 2) throw new Error('Enter at least a 2 x 2 grid of levels.');
  if (!(cellX > 0 && cellY > 0)) throw new Error('Grid spacing must be more than zero.');
  const cols = levels[0].length;
  if (levels.some((row) => row.length !== cols || row.some((v) => !Number.isFinite(v)))) throw new Error('Every grid row needs the same number of valid levels.');
  const A = cellX * cellY;
  let cut = 0, fill = 0;
  const cells: { r: number; c: number; cut: number; fill: number }[] = [];
  for (let r = 0; r < levels.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const h = [levels[r][c], levels[r][c + 1], levels[r + 1][c], levels[r + 1][c + 1]].map((v) => v - target);
      const pos = h.filter((v) => v > 0).reduce((s, v) => s + v, 0);
      const neg = -h.filter((v) => v < 0).reduce((s, v) => s + v, 0);
      let cc = 0, ff = 0;
      if (neg === 0) cc = (A * pos) / 4;
      else if (pos === 0) ff = (A * neg) / 4;
      else {
        const tot = pos + neg;
        cc = (A * pos * pos) / (4 * tot);
        ff = (A * neg * neg) / (4 * tot);
      }
      cut += cc; fill += ff;
      cells.push({ r, c, cut: cc, fill: ff });
    }
  }
  return { cut, fill, net: cut - fill, cells, cellArea: A };
}

// ---------------------------------------------------------------- engineering unit converter (exact or standard definitions)
export const ENG_UNITS: Record<string, { label: string; units: Record<string, number> }> = {
  flow: { label: 'Flow', units: { 'm³/s': 1, 'L/s': 0.001, 'm³/h': 1 / 3600, 'm³/day': 1 / 86400, 'cusec (ft³/s)': 0.028316846592, 'gpm (US)': 0.0000630901964, 'gpm (Imperial)': 0.0000757681667, 'MGD (US)': 0.0438126364, 'MGD (Imperial)': 0.0526168042 } },
  pressure: { label: 'Pressure', units: { kPa: 1, Pa: 0.001, MPa: 1000, bar: 100, psi: 6.894757293, 'm of water': 9.80665, 'ft of water': 2.98906692, atm: 101.325, 'kgf/cm²': 98.0665 } },
  volume: { label: 'Volume', units: { 'm³': 1, L: 0.001, 'ft³ (cft)': 0.028316846592, 'gallon (US)': 0.003785411784, 'gallon (Imperial)': 0.00454609, 'yd³': 0.764554857984, 'acre-ft': 1233.48183754752 } },
  speed: { label: 'Speed', units: { 'km/h': 1 / 3.6, 'm/s': 1, mph: 0.44704, 'ft/s': 0.3048, knot: 0.514444444 } },
  load: { label: 'Load / force', units: { kN: 1, N: 0.001, 'tonne-force': 9.80665, kgf: 0.00980665, lbf: 0.004448221615, kip: 4.448221615, 'ton-force (long)': 9.96401641 } },
  length: { label: 'Length', units: { m: 1, mm: 0.001, cm: 0.01, km: 1000, ft: 0.3048, in: 0.0254, yd: 0.9144, mile: 1609.344 } },
};

export function convertEng(kind: string, value: number, from: string, to: string): number {
  const k = ENG_UNITS[kind];
  if (!k) throw new Error('Unknown quantity.');
  return (value * k.units[from]) / k.units[to];
}
