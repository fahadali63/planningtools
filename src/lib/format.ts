export function fmt(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '-';
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '-∞';
  const abs = Math.abs(n);
  const d = abs >= 1000 ? Math.min(digits, 0) : abs >= 100 ? Math.min(digits, 1) : digits;
  return n.toLocaleString('en-US', { maximumFractionDigits: Math.max(d, 0), minimumFractionDigits: 0 });
}

export function fmtFixed(n: number | null | undefined, digits = 2): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '-';
  return n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function fmtRs(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '-';
  return 'Rs ' + Math.round(n).toLocaleString('en-PK');
}

export function pct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '-';
  return n.toFixed(digits) + '%';
}

export function num(v: string | number): number {
  if (typeof v === 'number') return v;
  const t = v.trim();
  if (t === '') return NaN;
  return Number(t.replace(/,/g, ''));
}
