/** Geometry and colour helpers of the figure renderer. Everything is pure, so figures can be built and tested without a browser. */
export type P = [number, number];
/** affine matrix a b c d e f */
export type M = [number, number, number, number, number, number];
export const r1 = (n: number) => Math.round(n * 10) / 10;
export const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const plus = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k];
export const dist = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const unit = (a: P): P => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; };
export const at = (x: number, y: number, rot = 0, sx = 1, sy = sx): M => { const w = (rot * Math.PI) / 180, c = Math.cos(w), s = Math.sin(w); return [c * sx, s * sx, -s * sy, c * sy, x, y]; };
export const mul = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const ap = (m: M, p: P): P => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
/** Moves a path. Only absolute commands with coordinate pairs (M L C Q S T Z). */
export function tf(d: string, m: M): string {
  let x: number | null = null;
  return d.replace(/([A-Za-z])|(-?\d*\.?\d+)/g, (t, cmd) => {
    if (cmd) { x = null; return cmd; }
    if (x === null) { x = Number(t); return ''; }
    const p = ap(m, [x, Number(t)]); x = null;
    return `${r1(p[0])} ${r1(p[1])}`;
  }).replace(/,/g, ' ').replace(/ +/g, ' ');
}
const pt = (p: P) => `${r1(p[0])} ${r1(p[1])}`;
/** closed smooth curve through points */
export function blob(p: P[], k = 1): string {
  const n = p.length, g = (i: number) => p[(i + n) % n];
  let d = `M${pt(p[0])}`;
  for (let i = 0; i < n; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), e = g(i + 2); d += `C${pt([b[0] + ((c[0] - a[0]) / 6) * k, b[1] + ((c[1] - a[1]) / 6) * k])} ${pt([c[0] - ((e[0] - b[0]) / 6) * k, c[1] - ((e[1] - b[1]) / 6) * k])} ${pt(c)}`; }
  return `${d}Z`;
}
export function curve(p: P[], k = 1): string {
  let d = `M${pt(p[0])}`;
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] ?? p[i], b = p[i], c = p[i + 1], e = p[i + 2] ?? c; d += `C${pt([b[0] + ((c[0] - a[0]) / 6) * k, b[1] + ((c[1] - a[1]) / 6) * k])} ${pt([c[0] - ((e[0] - b[0]) / 6) * k, c[1] - ((e[1] - b[1]) / 6) * k])} ${pt(c)}`; }
  return d;
}
export const poly = (p: P[]) => `M${p.map(pt).join('L')}Z`;
const bez = (a: P, b: P, c: P, e: P, t: number): P => {
  const f = (i: 0 | 1) => { const p0 = b[i], p3 = c[i], p1 = p0 + (c[i] - a[i]) / 6, p2 = p3 - (e[i] - b[i]) / 6, u = 1 - t; return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3; };
  return [f(0), f(1)];
};
/** evenly spaced points on a smooth curve */
export function along(p: P[], n: number, closed = false): P[] {
  const g = (i: number) => (closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))]);
  const dense: P[] = [], segs = closed ? p.length : p.length - 1;
  for (let i = 0; i < segs; i++) for (let j = 0; j < 14; j++) dense.push(bez(g(i - 1), g(i), g(i + 1), g(i + 2), j / 14));
  dense.push(closed ? p[0] : p[p.length - 1]);
  const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dist(dense[i - 1], dense[i]));
  const total = cum[cum.length - 1], out: P[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) { const w = (total * i) / (closed ? n : n - 1); while (j < cum.length - 2 && cum[j + 1] < w) j++; const span = cum[j + 1] - cum[j] || 1; out.push(lerp(dense[j], dense[j + 1], Math.min(1, (w - cum[j]) / span))); }
  return out;
}
/** Limb, sleeve, tail, lock of hair: a spine with half widths [left, right] at even distances. */
export function tube(spine: P[], w: (number | [number, number])[], k = 1): string {
  const q = along(spine, w.length), l: P[] = [], r: P[] = [];
  q.forEach((p, i) => {
    const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], u = unit([b[0] - a[0], b[1] - a[1]]), wi = w[i], [wl, wr] = typeof wi === 'number' ? [wi, wi] : wi;
    l.push([p[0] + u[1] * wl, p[1] - u[0] * wl]); r.push([p[0] - u[1] * wr, p[1] + u[0] * wr]);
  });
  return blob([...l, ...r.reverse()], k);
}
/** jagged edge: fur, torn cloth, flames. */
export function fur(p: P[], amp = 7, step = 11, seed = 1): string {
  let area = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const s = area > 0 ? 1 : -1, rnd = random(seed);
  let total = 0; p.forEach((a, i) => { total += dist(a, p[(i + 1) % p.length]); });
  const q = along(p, Math.max(8, Math.round(total / step)), true);
  let d = `M${pt(q[0])}`;
  q.forEach((a, i) => {
    const b = q[(i + 1) % q.length], u = unit([b[0] - a[0], b[1] - a[1]]), h = amp * (0.7 + rnd() * 0.6), mid = lerp(a, b, 0.72);
    const tip: P = [mid[0] + u[1] * h * s, mid[1] - u[0] * h * s + h * 0.35];
    d += `Q${pt(plus(lerp(a, b, 0.3), [u[1] * h * 0.6 * s, -u[0] * h * 0.6 * s]))} ${pt(tip)}Q${pt(lerp(tip, b, 0.55))} ${pt(b)}`;
  });
  return `${d}Z`;
}
/** puffy outline: curls, smoke, clouds */
export function cloud(p: P[], n: number, puff = 9): string {
  const q = along(p, n, true);
  let area = 0; q.forEach((a, i) => { const b = q[(i + 1) % q.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const s = area > 0 ? 1 : -1;
  let d = `M${pt(q[0])}`;
  q.forEach((a, i) => { const b = q[(i + 1) % q.length], u = unit([b[0] - a[0], b[1] - a[1]]), o: P = [u[1] * puff * 1.5 * s, -u[0] * puff * 1.5 * s]; d += `C${pt(plus(a, o))} ${pt(plus(b, o))} ${pt(b)}`; });
  return `${d}Z`;
}
export const oval = (x: number, y: number, rx: number, ry = rx): string => { const k = 0.5523; return `M${pt([x - rx, y])}C${pt([x - rx, y - ry * k])} ${pt([x - rx * k, y - ry])} ${pt([x, y - ry])}C${pt([x + rx * k, y - ry])} ${pt([x + rx, y - ry * k])} ${pt([x + rx, y])}C${pt([x + rx, y + ry * k])} ${pt([x + rx * k, y + ry])} ${pt([x, y + ry])}C${pt([x - rx * k, y + ry])} ${pt([x - rx, y + ry * k])} ${pt([x - rx, y])}Z`; };

export function random(seed: number) { let s = (Math.floor(seed * 9301) + 49297) % 233280 || 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
const rgb = (h: string): [number, number, number] => { const s = h.replace('#', ''), v = s.length === 3 ? [...s].map((c) => c + c).join('') : s.slice(0, 6); const n = parseInt(v, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
export const lum = (h: string) => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
export const INK = '#120b1a';
export const dark = (c: string, t = 0.45) => mix(mix(c, '#2a1450', 0.22), '#0d0718', t);
export const light = (c: string, t = 0.32) => mix(c, '#fff2d2', t);

export interface Shape {
  d: string;
  c: string;
  /** teil = shaded part with ink line, flach = flat colour, linie = ink stroke, schein = soft glow */
  k?: 'teil' | 'flach' | 'linie' | 'schein';
  /** depth of the shadow side */
  s?: number;
  /** stroke width */
  w?: number;
  o?: number;
  tex?: 'kette' | 'schuppen' | 'fell';
  /** no contour behind the part */
  leicht?: boolean;
}
export type Layer = 'sockel' | 'fxHinten' | 'fluegel' | 'umhang' | 'haarHinten' | 'beine' | 'rumpf' | 'armFern' | 'kopf' | 'armNah' | 'fxVorn';
export const LAYERS: Layer[] = ['sockel', 'fxHinten', 'fluegel', 'umhang', 'haarHinten', 'beine', 'rumpf', 'armFern', 'kopf', 'armNah', 'fxVorn'];
export type Stack = Record<Layer, Shape[]>;
export const emptyStack = (): Stack => Object.fromEntries(LAYERS.map((l) => [l, []])) as unknown as Stack;
