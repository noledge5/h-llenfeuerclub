import { distances } from './marsch';

/**
 * Turns a drawn silhouette into a solid body: a flat shape that swells towards its middle, front and back closed at the rim.
 * That is how the old flat tin soldiers were cast.
 */
export interface Relief { pos: number[]; uv: number[]; index: number[] }
export interface Mask { w: number; h: number; /** 0..255, one byte per pixel */ a: Uint8ClampedArray | Uint8Array }
export interface ReliefOptions { /** pixels per grid step */ step: number; /** pixels until the full thickness is reached */ round: number; /** half thickness at the rim, pixels */ rim: number; /** how far the middle swells, in parts of `round` */ swell?: number; /** back side flatter than the front */ back?: number }

export function inflate(m: Mask, o: ReliefOptions): Relief {
  const { step: s, round: R, rim } = o, swell = o.swell ?? 1, back = o.back ?? 0.8, nx = Math.ceil(m.w / s) + 2, ny = Math.ceil(m.h / s) + 2;
  // one empty node all around, so that the body is always closed
  const X = (i: number) => (i - 0.5) * s, Y = (j: number) => (j - 0.5) * s, cover = new Float32Array((nx + 1) * (ny + 1)), W = nx + 1;
  for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    let sum = 0, n = 0; const x0 = Math.round((i - 1) * s), y0 = Math.round((j - 1) * s);
    for (let y = y0; y < y0 + s; y++) for (let x = x0; x < x0 + s; x++) { n++; if (x < m.w && y < m.h) sum += m.a[y * m.w + x]; }
    cover[j * W + i] = sum / n / 255;
  }
  const dist = distances((i) => m.a[i] > 127, m.w, m.h), LEVEL = 0.42;
  const thick = (x: number, y: number) => { const px = Math.round(x), py = Math.round(y); if (px < 0 || py < 0 || px >= m.w || py >= m.h) return rim; const d = Math.min(R, dist[py * m.w + px]); return rim + swell * Math.sqrt(Math.max(0, R * R - (R - d) ** 2)); };
  const pos: number[] = [], uv: number[] = [], index: number[] = [], made = new Map<number, number>(), id = (kind: number, i: number, j: number) => (j * W + i) * 3 + kind;
  /** two points of the same place, front and back; returns the front one */
  const point = (key: number, x: number, y: number, z: number) => {
    let k = made.get(key);
    if (k === undefined) { k = pos.length / 3; pos.push(x, -y, z, x, -y, -z * back); uv.push(x / m.w, 1 - y / m.h, x / m.w, 1 - y / m.h); made.set(key, k); }
    return k;
  };
  const node = (i: number, j: number) => point(id(0, i, j), X(i), Y(j), thick(X(i), Y(j)));
  const cut = (i: number, j: number, across: boolean) => {
    const a = cover[j * W + i], b = across ? cover[j * W + i + 1] : cover[(j + 1) * W + i], t = Math.max(0.08, Math.min(0.92, (LEVEL - a) / (b - a || 1)));
    return point(id(across ? 1 : 2, i, j), X(i) + (across ? t * s : 0), Y(j) + (across ? 0 : t * s), rim);
  };
  const face = (p: number[]) => { for (let k = 1; k < p.length - 1; k++) index.push(p[0], p[k], p[k + 1], p[0] + 1, p[k + 1] + 1, p[k] + 1); };
  /** the narrow side; the body lies left of a → b seen from the front */
  const side = (a: number, b: number) => { index.push(b, a, a + 1, b, a + 1, b + 1); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = cover[j * W + i] > LEVEL, b = cover[j * W + i + 1] > LEVEL, c = cover[(j + 1) * W + i + 1] > LEVEL, d = cover[(j + 1) * W + i] > LEVEL;
    if (!a && !b && !c && !d) continue;
    if (a && b && c && d) { face([node(i, j), node(i, j + 1), node(i + 1, j + 1), node(i + 1, j)]); continue; }
    const ab = () => cut(i, j, true), bc = () => cut(i + 1, j, false), cd = () => cut(i, j + 1, true), da = () => cut(i, j, false);
    if (a && c && !b && !d) { face([node(i, j), da(), ab()]); side(da(), ab()); face([node(i + 1, j + 1), bc(), cd()]); side(bc(), cd()); continue; }
    if (b && d && !a && !c) { face([node(i + 1, j), ab(), bc()]); side(ab(), bc()); face([node(i, j + 1), cd(), da()]); side(cd(), da()); continue; }
    const ring: [number, boolean][] = [];
    if (a) ring.push([node(i, j), false]); if (a !== d) ring.push([da(), true]);
    if (d) ring.push([node(i, j + 1), false]); if (d !== c) ring.push([cd(), true]);
    if (c) ring.push([node(i + 1, j + 1), false]); if (c !== b) ring.push([bc(), true]);
    if (b) ring.push([node(i + 1, j), false]); if (b !== a) ring.push([ab(), true]);
    face(ring.map((r) => r[0]));
    const k = ring.findIndex((r, n) => r[1] && ring[(n + 1) % ring.length][1]);
    if (k >= 0) side(ring[k][0], ring[(k + 1) % ring.length][0]);
  }
  return { pos, uv, index };
}

/** Puts boxes into a square, highest first, row by row. Returns the places and the side length that was needed. */
export function pack(boxes: { w: number; h: number }[], gap = 4): { size: number; at: [number, number][] } {
  const order = boxes.map((b, i) => ({ ...b, i })).sort((a, b) => b.h - a.h), widest = Math.max(1, ...boxes.map((b) => b.w + gap));
  let size = Math.max(widest, Math.ceil(Math.sqrt(boxes.reduce((s, b) => s + (b.w + gap) * (b.h + gap), 0))));
  for (;;) {
    const at: [number, number][] = []; let x = 0, y = 0, row = 0;
    for (const b of order) { if (x + b.w + gap > size) { x = 0; y += row; row = 0; } at[b.i] = [x, y]; x += b.w + gap; row = Math.max(row, b.h + gap); }
    if (y + row <= size) return { size, at };
    size = Math.ceil(size * 1.06) + 1;
  }
}
