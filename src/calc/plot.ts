// Plot area from dimensions. Standard geometry formulas.

export interface Point { x: number; y: number }

/** Rectangle area = length x width. */
export function rectangleArea(length: number, width: number): number {
  assertNonNeg(length, 'Length');
  assertNonNeg(width, 'Width');
  return length * width;
}

/** Heron's formula for a triangle from three sides. */
export function heronArea(a: number, b: number, c: number): number {
  [a, b, c].forEach((v) => assertNonNeg(v, 'Side'));
  if (a + b <= c || a + c <= b || b + c <= a) throw new Error('These three sides cannot form a triangle.');
  const s = (a + b + c) / 2;
  return Math.sqrt(s * (s - a) * (s - b) * (s - c));
}

/**
 * Four-sided plot from four sides and one diagonal (diagonal joins corner A to corner C).
 * Sides in order: AB, BC, CD, DA. Area = triangle ABC + triangle ACD (Heron).
 */
export function quadAreaFromSidesAndDiagonal(ab: number, bc: number, cd: number, da: number, ac: number): number {
  return heronArea(ab, bc, ac) + heronArea(cd, da, ac);
}

/** Shoelace (surveyor's) formula for a polygon from corner coordinates in order. */
export function shoelaceArea(points: Point[]): number {
  if (points.length < 3) throw new Error('Enter at least 3 corner points.');
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return Math.abs(sum) / 2;
}

export function polygonPerimeter(points: Point[]): number {
  let per = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    per += Math.hypot(q.x - p.x, q.y - p.y);
  }
  return per;
}

function assertNonNeg(v: number, name: string) {
  if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be zero or more.`);
}

/**
 * Corner positions of a four-sided plot from four sides and diagonal AC, for drawing.
 * A sits at the origin and C on the x axis; B is above the diagonal and D below it.
 */
export function quadCorners(ab: number, bc: number, cd: number, da: number, ac: number): Point[] {
  quadAreaFromSidesAndDiagonal(ab, bc, cd, da, ac); // throws if the sides cannot close
  const apex = (fromA: number, fromC: number) => {
    const x = (fromA * fromA - fromC * fromC + ac * ac) / (2 * ac);
    return { x, y: Math.sqrt(Math.max(0, fromA * fromA - x * x)) };
  };
  const b = apex(ab, bc);
  const d = apex(da, cd);
  return [{ x: 0, y: 0 }, b, { x: ac, y: 0 }, { x: d.x, y: -d.y }];
}
