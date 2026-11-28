// Water, drainage and sanitation. Standard formulas (SI units inside).

/** Rational method: Q (m3/s) = C i A / 360, with i in mm/h and A in hectares. */
export function rationalQ(C: number, iMmPerHr: number, areaHa: number): number {
  if (!(C >= 0 && C <= 1)) throw new Error('Runoff coefficient C must be between 0 and 1.');
  if (!(iMmPerHr >= 0)) throw new Error('Rainfall intensity must be zero or more.');
  if (!(areaHa >= 0)) throw new Error('Area must be zero or more.');
  return (C * iMmPerHr * areaHa) / 360;
}

export interface CoverPart { name: string; areaHa: number; C: number }

/** Area-weighted runoff coefficient: C = sum(Ci Ai) / sum(Ai). */
export function weightedC(parts: CoverPart[]): number {
  const A = parts.reduce((s, p) => s + p.areaHa, 0);
  if (A <= 0) throw new Error('Total area must be more than zero.');
  return parts.reduce((s, p) => s + p.C * p.areaHa, 0) / A;
}

/** Storage to hold the extra runoff volume for a storm of given duration: V = (Qafter - Qbefore) x duration. */
export function detentionVolume(qBefore: number, qAfter: number, durationMin: number): number {
  return Math.max(0, qAfter - qBefore) * durationMin * 60;
}

/** Manning velocity: V = (1/n) R^(2/3) S^(1/2). */
export function manningV(n: number, R: number, S: number): number {
  if (!(n > 0)) throw new Error("Manning's n must be more than zero.");
  if (!(S > 0)) throw new Error('Slope must be more than zero.');
  return (1 / n) * Math.pow(R, 2 / 3) * Math.sqrt(S);
}

export interface FlowResult { area: number; wettedPerimeter: number; R: number; V: number; Q: number; topWidth?: number }

/** Circular pipe flowing at depth y (y = D for full). */
export function circularPipe(D: number, n: number, S: number, yOverD = 1): FlowResult {
  if (!(D > 0)) throw new Error('Diameter must be more than zero.');
  if (!(yOverD > 0 && yOverD <= 1)) throw new Error('Depth ratio y/D must be between 0 and 1.');
  let area: number, P: number;
  if (yOverD >= 1) {
    area = (Math.PI * D * D) / 4;
    P = Math.PI * D;
  } else {
    const theta = 2 * Math.acos(1 - 2 * yOverD);
    area = ((D * D) / 8) * (theta - Math.sin(theta));
    P = (D * theta) / 2;
  }
  const R = area / P;
  const V = manningV(n, R, S);
  return { area, wettedPerimeter: P, R, V, Q: V * area };
}

/** Rectangular open channel of width b and flow depth y. */
export function rectangularChannel(b: number, y: number, n: number, S: number): FlowResult {
  if (!(b > 0 && y > 0)) throw new Error('Width and depth must be more than zero.');
  const area = b * y;
  const P = b + 2 * y;
  const R = area / P;
  const V = manningV(n, R, S);
  return { area, wettedPerimeter: P, R, V, Q: V * area, topWidth: b };
}

/** Smallest standard diameter (m) whose full-flow capacity >= Q. */
export function sizePipe(Q: number, n: number, S: number, diametersM: number[]): { D: number; full: FlowResult } | null {
  for (const D of [...diametersM].sort((a, b) => a - b)) {
    const full = circularPipe(D, n, S, 1);
    if (full.Q >= Q) return { D, full };
  }
  return null;
}

/** Rainwater harvesting: litres = roof area (m2) x rainfall (mm) x C. */
export function rainwaterLitres(roofM2: number, rainfallMm: number, C: number): number {
  if (!(roofM2 >= 0 && rainfallMm >= 0)) throw new Error('Roof area and rainfall must be zero or more.');
  if (!(C >= 0 && C <= 1)) throw new Error('Runoff coefficient must be between 0 and 1.');
  return roofM2 * rainfallMm * C;
}

export interface SepticInput {
  users: number; wastewaterLpcd: number; detentionDays: number; sludgeLpcy: number; desludgeYears: number; freeboardM: number; depthM: number; lengthToWidth: number;
}

/** Septic tank: liquid volume = users x flow x detention + users x sludge rate x desludging interval. */
export function septicTank(i: SepticInput) {
  if (!(i.users > 0)) throw new Error('Number of users must be more than zero.');
  if (!(i.depthM > 0 && i.lengthToWidth > 0)) throw new Error('Depth and length:width must be more than zero.');
  const liquidL = i.users * i.wastewaterLpcd * i.detentionDays;
  const sludgeL = i.users * i.sludgeLpcy * i.desludgeYears;
  const volumeM3 = (liquidL + sludgeL) / 1000;
  const planArea = volumeM3 / i.depthM;
  const width = Math.sqrt(planArea / i.lengthToWidth);
  const length = width * i.lengthToWidth;
  return { liquidL, sludgeL, volumeM3, width, length, liquidDepth: i.depthM, totalDepth: i.depthM + i.freeboardM, dailyFlowL: i.users * i.wastewaterLpcd };
}

/** Soak pit: wall (side) area needed = daily effluent / infiltration rate; depth = area / (pi D). */
export function soakPit(dailyFlowL: number, infiltrationLpm2d: number, diameterM: number) {
  if (!(infiltrationLpm2d > 0)) throw new Error('Infiltration rate must be more than zero.');
  if (!(diameterM > 0)) throw new Error('Diameter must be more than zero.');
  const area = dailyFlowL / infiltrationLpm2d;
  const depth = area / (Math.PI * diameterM);
  return { areaM2: area, depthM: depth };
}
