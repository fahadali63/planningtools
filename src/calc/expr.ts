// A small, safe calculator for fields and rasters. It reads numbers, [field names], + - * / ^ %, comparisons, and a short list of functions.
// It never runs text as program code.
export type Lookup = (name: string) => number | string | undefined;
type V = number | string;
type Fn = (get: Lookup) => V;
const num = (v: V) => (typeof v === 'number' ? v : v.trim() === '' ? NaN : Number(v));
const FN: Record<string, (...a: number[]) => number> = {
  abs: Math.abs, sqrt: Math.sqrt, ln: Math.log, log10: Math.log10, exp: Math.exp, round: (v, d = 0) => Math.round(v * 10 ** d) / 10 ** d, floor: Math.floor, ceil: Math.ceil,
  min: Math.min, max: Math.max, sin: (d) => Math.sin((d * Math.PI) / 180), cos: (d) => Math.cos((d * Math.PI) / 180), tan: (d) => Math.tan((d * Math.PI) / 180),
};
const ARGS: Record<string, [number, number]> = { round: [1, 2], min: [1, 99], max: [1, 99] };

/** Turns a formula into a function. `names` are the fields it may use; a wrong name is refused before anything runs. */
export function compile(text: string, names: string[]): Fn {
  const T = [...text.matchAll(/\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|\[([^\]]+)\]|"([^"]*)"|([A-Za-z_]\w*)|(<=|>=|<>|!=|==|[-+*/^%(),<>=]))/giy)], used = T.reduce((n, m) => n + m[0].length, 0);
  if (!text.trim()) throw new Error('Type a formula.'); if (text.slice(used).trim()) throw new Error(`"${text.slice(used).trim()[0]}" cannot be used here.`);
  let i = 0; const peek = () => T[i]?.[5], eat = (s: string) => { if (peek() !== s) throw new Error(T[i] ? `"${s}" was expected before "${T[i][0].trim()}".` : `The formula ends too early: "${s}" is missing.`); i++; };
  const field = (n: string): Fn => { const k = names.find((x) => x === n) ?? names.find((x) => x.toLowerCase() === n.toLowerCase()); if (k === undefined) throw new Error(`There is no field called "${n}".`); return (g) => g(k) ?? NaN; };
  const atom = (): Fn => {
    const t = T[i++]; if (!t) throw new Error('The formula ends too early.');
    if (t[1] !== undefined) { const v = Number(t[1]); return () => v; } if (t[2] !== undefined) return field(t[2].trim()); if (t[3] !== undefined) { const v = t[3]; return () => v; }
    if (t[4] !== undefined) {
      const n = t[4].toLowerCase(); if (peek() !== '(') return field(t[4]);
      i++; const a: Fn[] = []; if (peek() !== ')') { a.push(cmp()); while (peek() === ',') { i++; a.push(cmp()); } } eat(')');
      if (n === 'if') { if (a.length !== 3) throw new Error('if needs three parts: if(test, yes, no).'); return (g) => { const c = num(a[0](g)); return c !== c ? NaN : c ? a[1](g) : a[2](g); }; }
      const f = FN[n], [lo, hi] = ARGS[n] ?? [1, 1]; if (!f) throw new Error(`"${t[4]}" is not a known function.`); if (a.length < lo || a.length > hi) throw new Error(`${n} was given ${a.length} values.`); return (g) => f(...a.map((x) => num(x(g))));
    }
    if (t[5] === '(') { const f = cmp(); eat(')'); return f; } if (t[5] === '-') { const f = pow(); return (g) => -num(f(g)); } if (t[5] === '+') return pow(); throw new Error(`"${t[5]}" is in the wrong place.`);
  };
  const pow = (): Fn => { const a = atom(); if (peek() !== '^') return a; i++; const b = pow(); return (g) => num(a(g)) ** num(b(g)); };
  const chain = (next: () => Fn, ops: Record<string, (a: number, b: number) => number>) => (): Fn => { let a = next(); while (peek() && ops[peek()]) { const f = ops[T[i++][5]], l = a, r = next(); a = (g) => f(num(l(g)), num(r(g))); } return a; };
  const mul = chain(pow, { '*': (a, b) => a * b, '/': (a, b) => (b ? a / b : NaN), '%': (a, b) => a % b }), add = chain(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const cmp = (): Fn => { const a = add(), op = peek(); if (!op || !/^(<=|>=|<>|!=|==|<|>|=)$/.test(op)) return a; i++; const b = add(); return (g) => { const x = a(g), y = b(g); if (op === '=' || op === '==') return +(x === y || num(x) === num(y)); if (op === '<>' || op === '!=') return +!(x === y || num(x) === num(y)); const p = num(x), q = num(y); return p !== p || q !== q ? NaN : +(op === '<' ? p < q : op === '>' ? p > q : op === '<=' ? p <= q : p >= q); }; };
  const f = cmp(); if (T[i]) throw new Error(`"${T[i][0].trim()}" is in the wrong place.`); return f;
}
