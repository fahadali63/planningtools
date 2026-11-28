// Land and length unit conversions. Pure functions.
// Exact definitions: 1 ft = 0.3048 m; 1 sq yd = 9 sq ft; 1 acre = 43,560 sq ft; 1 hectare = 10,000 sq m.
// Marla size is a setting (225 / 250 / 272.25 sq ft). 1 kanal = 20 marla (LDA BZR 2019, clause 1.1).

export const FT_TO_M = 0.3048;
export const SQFT_TO_SQM = FT_TO_M * FT_TO_M; // 0.09290304
export const SQFT_PER_ACRE = 43560;
export const SQM_PER_HECTARE = 10000;
export const MARLA_PER_KANAL = 20;

export type AreaUnit = 'sqft' | 'sqyd' | 'sqm' | 'marla' | 'kanal' | 'acre' | 'hectare';

export const AREA_UNITS: { id: AreaUnit; label: string; short: string }[] = [
  { id: 'sqft', label: 'Square feet', short: 'sq ft' },
  { id: 'sqyd', label: 'Square yards', short: 'sq yd' },
  { id: 'sqm', label: 'Square metres', short: 'sq m' },
  { id: 'marla', label: 'Marla', short: 'marla' },
  { id: 'kanal', label: 'Kanal', short: 'kanal' },
  { id: 'acre', label: 'Acre', short: 'acre' },
  { id: 'hectare', label: 'Hectare', short: 'ha' },
];

/** Square feet contained in one unit. */
export function sqftPerUnit(unit: AreaUnit, marlaSqft: number): number {
  switch (unit) {
    case 'sqft': return 1;
    case 'sqyd': return 9;
    case 'sqm': return 1 / SQFT_TO_SQM;
    case 'marla': return marlaSqft;
    case 'kanal': return marlaSqft * MARLA_PER_KANAL;
    case 'acre': return SQFT_PER_ACRE;
    case 'hectare': return SQM_PER_HECTARE / SQFT_TO_SQM;
  }
}

export function toSqft(value: number, unit: AreaUnit, marlaSqft = 225): number {
  return value * sqftPerUnit(unit, marlaSqft);
}

export function fromSqft(sqft: number, unit: AreaUnit, marlaSqft = 225): number {
  return sqft / sqftPerUnit(unit, marlaSqft);
}

export function convertArea(value: number, from: AreaUnit, to: AreaUnit, marlaSqft = 225): number {
  return fromSqft(toSqft(value, from, marlaSqft), to, marlaSqft);
}

/** Converts a value into every area unit. */
export function convertAreaAll(value: number, from: AreaUnit, marlaSqft = 225): Record<AreaUnit, number> {
  const sqft = toSqft(value, from, marlaSqft);
  const out = {} as Record<AreaUnit, number>;
  for (const u of AREA_UNITS) out[u.id] = fromSqft(sqft, u.id, marlaSqft);
  return out;
}

/** LDA regulations use the Lahore marla of 225 sq ft (BZR 2019 clause 1.1). */
export function sqftToLdaMarla(sqft: number): number {
  return sqft / 225;
}

export const ftToM = (ft: number) => ft * FT_TO_M;
export const mToFt = (m: number) => m / FT_TO_M;
