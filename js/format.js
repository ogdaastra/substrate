const SI = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y', 'R', 'Q'];
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const trunc = (m, d) => (Math.floor(m * 10 ** d + 1e-9) / 10 ** d).toFixed(d);

export function fmt(x, unit = '') {
  const sp = unit ? ' ' : '';
  if (!Number.isFinite(x)) return '∞';
  if (x < 0) return '−' + fmt(-x, unit);
  if (x < 1000) return (x < 10 && x % 1 ? trunc(x, 1) : String(Math.floor(x))) + sp + unit;
  let t = Math.floor(Math.log10(x) / 3);
  let m = x / 10 ** (3 * t);
  if (m < 1) { t--; m *= 1000; }
  if (t < SI.length) return trunc(m, m < 10 ? 2 : m < 100 ? 1 : 0) + sp + SI[t] + unit;
  let e = Math.floor(Math.log10(x)), mm = x / 10 ** e;
  if (mm < 1) { e--; mm *= 10; }
  return `${trunc(mm, 2)}×10${String(e).replace(/\d/g, c => SUP[c])}${sp}${unit}`;
}

// Whole-number counts: digit groups up to a million, then the same short scale as fmt.
export const count = n => (n < 1e6 ? n.toLocaleString() : fmt(n));

// At most a few characters, for tab badges: 17147 becomes 17k, 2.3 billion 2G, and past the prefixes 10³³.
export function short(x) {
  if (!Number.isFinite(x)) return '∞';
  if (x < 1e4) return String(Math.floor(x));
  const t = Math.floor(Math.log10(x) / 3);
  if (t < SI.length) return Math.floor(x / 10 ** (3 * t) + 1e-9) + SI[t];
  return `10${String(Math.floor(Math.log10(x))).replace(/\d/g, c => SUP[c])}`;
}

export function fmtTime(sec) {
  const s = Math.floor(sec), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${s % 60}s`;
  return `${s}s`;
}
