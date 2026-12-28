import type { Pt } from '@/core/types';

/**
 * Marching squares on a grid of samples. Gives the flat area of everything that is "in" and the line around it.
 * Pure and without three.js, so that it can be tested.
 */
export interface Area { /** corner points of triangles, three after the other */ tris: Pt[]; /** border pieces, the area lies to the right of a → b as seen on the map */ rim: [Pt, Pt][] }

/** `on(i, j)` for i, j from -1 to nx, ny: samples outside the map repeat the border, so that an area runs out to the edge. */
export function march(nx: number, ny: number, on: (i: number, j: number) => boolean, at: (i: number, j: number) => Pt): Area {
  const tris: Pt[] = [], rim: [Pt, Pt][] = [];
  const fan = (p: Pt[]) => { for (let k = 1; k < p.length - 1; k++) tris.push(p[0], p[k], p[k + 1]); };
  const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  for (let j = -1; j < ny; j++) {
    let run = -2;
    const flush = (i: number) => { if (run > -2) { const a = at(run, j), b = at(i, j), c = at(i, j + 1), d = at(run, j + 1); fan([a, d, c, b]); run = -2; } };
    for (let i = -1; i <= nx; i++) {
      const last = i === nx, a = !last && on(i, j), b = !last && on(i + 1, j), c = !last && on(i + 1, j + 1), d = !last && on(i, j + 1);
      if (a && b && c && d) { if (run === -2) run = i; continue; }
      flush(i);
      if (last || (!a && !b && !c && !d)) continue;
      const A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1), ab = mid(A, B), bc = mid(B, C), cd = mid(C, D), da = mid(D, A);
      // of the two diagonals one connects and the other does not, so that an area and its rest always fit together
      // corner by corner: walk around the cell and collect what is inside
      if (a && c && !b && !d) { fan([A, da, cd, C, bc, ab]); rim.push([da, cd], [bc, ab]); continue; }
      if (b && d && !a && !c) { fan([B, ab, bc]); fan([D, cd, da]); rim.push([ab, bc], [cd, da]); continue; }
      const ring: { p: Pt; cut: boolean }[] = [];
      for (const [p, isIn, m, next] of [[A, a, da, d], [D, d, cd, c], [C, c, bc, b], [B, b, ab, a]] as [Pt, boolean, Pt, boolean][]) { if (isIn) ring.push({ p, cut: false }); if (isIn !== next) ring.push({ p: m, cut: true }); }
      fan(ring.map((r) => r.p));
      const k = ring.findIndex((r, n) => r.cut && ring[(n + 1) % ring.length].cut);
      if (k >= 0) rim.push([ring[k].p, ring[(k + 1) % ring.length].p]);
    }
  }
  return { tris, rim };
}

/** Exact squared Euclidean distance to the nearest pixel that is out (Felzenszwalb and Huttenlocher), returned as distance. */
export function distances(inside: (i: number) => boolean, w: number, h: number): Float32Array {
  const INF = 1e12, f = new Float64Array(w * h), n = Math.max(w, h), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
  for (let i = 0; i < f.length; i++) f[i] = inside(i) ? INF : 0;
  const line = (len: number, get: (q: number) => number, set: (q: number, x: number) => void) => {
    for (let q = 0; q < len; q++) g[q] = get(q);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) {
      let s = (g[q] + q * q - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (g[q] + q * q - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; }
    for (let q = 0; q < len; q++) set(q, d[q]);
  };
  for (let x = 0; x < w; x++) line(h, (q) => f[q * w + x], (q, s) => { f[q * w + x] = s; });
  for (let y = 0; y < h; y++) line(w, (q) => f[y * w + q], (q, s) => { f[y * w + q] = s; });
  return Float32Array.from(f, (s) => Math.sqrt(Math.min(s, INF)));
}
