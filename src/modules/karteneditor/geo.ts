import type { Pt } from '@/core/types';

export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const rectPts = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export function inPoly([x, y]: Pt, p: Pt[]) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; }
/** distance point to segment and the position 0..1 on it */
export function toSegment(p: Pt, a: Pt, b: Pt): { d: number; t: number } {
  const vx = b[0] - a[0], vy = b[1] - a[1], l = vx * vx + vy * vy, t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l)) : 0;
  return { d: Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy), t };
}
export const nearPoly = (p: Pt, poly: Pt[], open = false) => { let m = Infinity; for (let i = 0; i < poly.length - (open ? 1 : 0); i++) m = Math.min(m, toSegment(p, poly[i], poly[(i + 1) % poly.length]).d); return m; };
/** inside, border not counted */
export const strictlyIn = (p: Pt, poly: Pt[]) => inPoly(p, poly) && nearPoly(p, poly) > 0.02;
export const area = (p: Pt[]) => { let s = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; s += a * d - c * b; } return Math.abs(s / 2); };
export const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** parts of a segment outside the polygon (cut = 'innen' removes the inside) */
export function cutSegment(a: Pt, b: Pt, poly: Pt[]): [Pt, Pt][] {
  const ts = [0, 1], dx = b[0] - a[0], dy = b[1] - a[1];
  for (let i = 0; i < poly.length; i++) {
    const c = poly[i], d = poly[(i + 1) % poly.length], ex = d[0] - c[0], ey = d[1] - c[1], k = dx * ey - dy * ex;
    if (Math.abs(k) < 1e-9) continue;
    const t = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / k, u = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / k;
    if (t > 0 && t < 1 && u >= -1e-6 && u <= 1 + 1e-6) ts.push(t);
  }
  ts.sort((x, y) => x - y);
  const out: [Pt, Pt][] = [];
  for (let i = 0; i < ts.length - 1; i++) {
    if (ts[i + 1] - ts[i] < 1e-6 || strictlyIn(lerp(a, b, (ts[i] + ts[i + 1]) / 2), poly)) continue;
    const s = lerp(a, b, ts[i]), e = lerp(a, b, ts[i + 1]), last = out[out.length - 1];
    if (last && dist(last[1], s) < 1e-6) last[1] = e; else out.push([s, e]);
  }
  return out;
}
/** parts of a segment that do not lie on another one */
export function minusSegment(a: Pt, b: Pt, c: Pt, d: Pt): [Pt, Pt][] {
  const l = dist(a, b); if (l < 1e-6) return [];
  const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, off = (p: Pt) => Math.abs((p[0] - a[0]) * uy - (p[1] - a[1]) * ux), pos = (p: Pt) => (p[0] - a[0]) * ux + (p[1] - a[1]) * uy;
  if (off(c) > 0.03 || off(d) > 0.03) return [[a, b]];
  const lo = Math.max(0, Math.min(pos(c), pos(d))), hi = Math.min(l, Math.max(pos(c), pos(d)));
  if (hi - lo < 1e-6) return [[a, b]];
  const out: [Pt, Pt][] = [];
  if (lo > 0.02) out.push([a, lerp(a, b, lo / l)]);
  if (hi < l - 0.02) out.push([lerp(a, b, hi / l), b]);
  return out;
}

/** marching squares, linked to rings */
export function contours(f: Float32Array, w: number, h: number, level: number): Pt[][] {
  const next = new Map<string, Pt[]>(), key = (p: Pt) => `${Math.round(p[0] * 512)},${Math.round(p[1] * 512)}`;
  const cut = (x1: number, y1: number, v1: number, x2: number, y2: number, v2: number): Pt => { const t = Math.min(0.999, Math.max(0.001, (level - v1) / (v2 - v1 || 1e-9))); return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]; };
  const add = (a: Pt, b: Pt) => { const k = key(a), l = next.get(k); if (l) l.push(b); else next.set(k, [b]); if (!starts.has(k)) starts.set(k, a); };
  const starts = new Map<string, Pt>();
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const a = f[y * w + x], b = f[y * w + x + 1], c = f[(y + 1) * w + x + 1], d = f[(y + 1) * w + x];
    const k = (a > level ? 1 : 0) | (b > level ? 2 : 0) | (c > level ? 4 : 0) | (d > level ? 8 : 0);
    if (!k || k === 15) continue;
    const N = () => cut(x, y, a, x + 1, y, b), E = () => cut(x + 1, y, b, x + 1, y + 1, c), S = () => cut(x, y + 1, d, x + 1, y + 1, c), W = () => cut(x, y, a, x, y + 1, d);
    switch (k) {
      case 1: add(N(), W()); break; case 2: add(E(), N()); break; case 3: add(E(), W()); break; case 4: add(S(), E()); break;
      case 5: add(N(), W()); add(S(), E()); break; case 6: add(S(), N()); break; case 7: add(S(), W()); break; case 8: add(W(), S()); break;
      case 9: add(N(), S()); break; case 10: add(E(), N()); add(W(), S()); break; case 11: add(E(), S()); break; case 12: add(W(), E()); break; case 13: add(N(), E()); break; case 14: add(W(), N()); break;
    }
  }
  const out: Pt[][] = [];
  for (const [k0, p0] of starts) {
    if (!next.get(k0)?.length) continue;
    const ring: Pt[] = [p0]; let k = k0;
    for (;;) { const l = next.get(k); if (!l?.length) break; const p = l.pop()!; k = key(p); if (k === k0) break; ring.push(p); }
    if (ring.length > 2) out.push(ring);
  }
  return out;
}
export function simplify(p: Pt[], tol: number): Pt[] {
  if (p.length < 8) return p;
  const run = (q: Pt[]): Pt[] => { if (q.length < 3) return q; let m = 0, k = 0; for (let i = 1; i < q.length - 1; i++) { const { d } = toSegment(q[i], q[0], q[q.length - 1]); if (d > m) { m = d; k = i; } } return m <= tol ? [q[0], q[q.length - 1]] : [...run(q.slice(0, k + 1)).slice(0, -1), ...run(q.slice(k))]; };
  const half = p.length >> 1;
  return [...run(p.slice(0, half + 1)).slice(0, -1), ...run([...p.slice(half), p[0]]).slice(0, -1)];
}
/** exact distance (in samples) of each sample to the nearest one where `on` is true */
export function distanceField(on: (i: number) => boolean, w: number, h: number): Float32Array {
  const INF = 1e9, g = new Float32Array(w * h), n = Math.max(w, h), v = new Int32Array(n), z = new Float32Array(n + 1), f = new Float32Array(n);
  for (let i = 0; i < w * h; i++) g[i] = on(i) ? 0 : INF;
  const pass = (len: number, get: (q: number) => number, set: (q: number, val: number) => void) => {
    for (let q = 0; q < len; q++) f[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) { let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (s <= z[k] && k > 0) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } if (s <= z[k]) { v[k] = q; z[k + 1] = INF; continue; } k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < w; x++) pass(h, (q) => g[q * w + x], (q, val) => { g[q * w + x] = val; });
  for (let y = 0; y < h; y++) pass(w, (q) => g[y * w + q], (q, val) => { g[y * w + q] = val; });
  for (let i = 0; i < w * h; i++) g[i] = Math.sqrt(g[i]);
  return g;
}
