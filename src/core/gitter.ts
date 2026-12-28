/**
 * Finds the square grid printed on a map picture. Pure: takes brightness values, knows nothing of files.
 * A grid line runs through the whole picture, so averaging "darker or brighter than its neighbours" over a
 * column leaves the lines and blurs walls and textures away. Then a comb with evenly spaced teeth looks for them.
 */
export interface Found { /** pixels per cell */ cell: number; /** first line, 0 … cell */ x: number; y: number; /** how clearly the comb stands out, from about 6 on it is a grid */ sure: number }
export const SURE = 6;

/** How much each column (or row) differs from its neighbours, averaged over the picture. Single strong pixels (walls) count little. */
function profile(g: ArrayLike<number>, w: number, h: number, rows: boolean): Float64Array {
  const n = rows ? h : w, m = rows ? w : h, out = new Float64Array(n), cap = 24;
  for (let i = 2; i < n - 2; i++) {
    let s = 0;
    for (let j = 0; j < m; j++) { const at = (k: number) => (rows ? g[k * w + j] : g[j * w + k]), d = at(i - 2) + at(i + 2) - 2 * at(i); s += d > cap ? cap : d < -cap ? -cap : d; }
    out[i] = Math.abs(s / m);
  }
  // slow changes (a dark half of the picture) are no lines
  const flat = new Float64Array(n), r = 6;
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) { s += out[k]; c++; } flat[i] = out[i] - s / c; }
  return flat;
}
interface Comb { z: number; at: number }
/** Best offset of a comb with this distance. z = how far the teeth lie above chance. */
function comb(p: Float64Array, d: number, mean: number, dev: number): Comb {
  let best: Comb = { z: -Infinity, at: 0 };
  const n = p.length;
  for (let o = 0; o < d; o += 0.5) {
    let s = 0, c = 0;
    for (let x = o; x < n - 1; x += d) { const i = x | 0, f = x - i; s += p[i] * (1 - f) + p[i + 1] * f; c++; }
    if (c < 4) continue;
    const z = ((s / c - mean) / dev) * Math.sqrt(c);
    if (z > best.z) best = { z, at: o };
  }
  return best;
}
const stats = (p: Float64Array): [number, number] => { let s = 0, q = 0; for (const x of p) { s += x; q += x * x; } const m = s / p.length; return [m, Math.sqrt(Math.max(1e-9, q / p.length - m * m))]; };

export function findGrid(gray: ArrayLike<number>, w: number, h: number, min = 14, max = Math.min(w, h) / 4): Found | null {
  if (w < 60 || h < 60) return null;
  const px = profile(gray, w, h, false), py = profile(gray, w, h, true), [mx, sx] = stats(px), [my, sy] = stats(py);
  if (sx < 1e-3 || sy < 1e-3) return null;
  const both = (d: number) => { const a = comb(px, d, mx, sx), b = comb(py, d, my, sy); return { d, a, b, z: Math.min(a.z, b.z) }; };
  let best = both(min);
  for (let d = min; d <= max; d += (0.6 * d) / Math.max(w, h)) { const t = both(d); if (t.z > best.z) best = t; }
  for (let step = (0.3 * best.d) / Math.max(w, h), i = 0; i < 6; i++, step /= 2) for (const d of [best.d - step, best.d + step]) { const t = both(d); if (t.z > best.z) best = t; }
  // a comb twice or three times as wide also hits lines: take the finest one that is nearly as clear
  for (const k of [3, 2]) { if (best.d / k < min) continue; const t = both(best.d / k); if (t.z > best.z * 0.92) best = t; }
  return best.z < SURE ? null : { cell: best.d, x: best.a.at, y: best.b.at, sure: best.z };
}

/** The part of the picture that holds whole cells. Margins under a tenth of a cell stay, they are only the outer line. */
export function wholeCells(f: Pick<Found, 'cell' | 'x' | 'y'>, w: number, h: number) {
  const side = (o: number, n: number) => {
    let a = o % f.cell; if (a < f.cell * 0.1 || a > f.cell * 0.9) a = 0;
    const cells = Math.max(1, Math.floor((n - a) / f.cell + 0.1)), size = Math.min(n - a, cells * f.cell);
    return { a, cells, size: n - a - size < f.cell * 0.1 ? n - a : size };
  }, x = side(f.x, w), y = side(f.y, h);
  return { x: x.a, y: y.a, w: x.size, h: y.size, cols: x.cells, rows: y.cells, cut: x.a > 0 || y.a > 0 || x.size < w - 1 || y.size < h - 1 };
}

/** Looks at a picture file. Works on a copy of at most 1600 px. */
export async function gridOf(file: Blob): Promise<(Found & { w: number; h: number }) | null> {
  const img = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h); const full = { w: img.width, h: img.height }; img.close();
  const d = g.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) gray[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  const f = findGrid(gray, w, h);
  return f && { cell: f.cell / k, x: f.x / k, y: f.y / k, sure: f.sure, ...full };
}
/** Cuts the margins off so that the cells of the table lie on the cells of the picture. */
export async function cutTo(file: Blob, r: { x: number; y: number; w: number; h: number }): Promise<Blob> {
  const img = await createImageBitmap(file), c = new OffscreenCanvas(Math.round(r.w), Math.round(r.h));
  c.getContext('2d')!.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height); img.close();
  return c.convertToBlob({ type: 'image/webp', quality: 0.92 });
}
