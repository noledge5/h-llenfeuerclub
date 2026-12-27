import type { Light, Pt, Wall } from '@/core/types';

/** Walls against sight and movement. Windows and low terrain edges let you look through but not walk through. */
export const blocksSight = (w: Wall) => w.kind === 'wand' || ((w.kind === 'tuer' || w.kind === 'geheimtuer') && !w.open);
export const blocksMove = (w: Wall) => !((w.kind === 'tuer' || w.kind === 'geheimtuer') && w.open);
export const isDoor = (w: Wall) => w.kind === 'tuer' || w.kind === 'geheimtuer';

/** Do the segments a-b and c-d cross? Touching only at the end of a-b does not count. */
export function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return false;
  const qx = c[0] - a[0], qy = c[1] - a[1];
  const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
  return t > 1e-6 && t < 1 - 1e-6 && u >= -1e-9 && u <= 1 + 1e-9;
}
/** Movement from a to b hits a wall or closed door. */
export const blocked = (walls: Wall[], a: Pt, b: Pt) => walls.some((w) => blocksMove(w) && crosses(a, b, w.a, w.b));
/** Free line of sight from a to b. */
export const sees = (walls: Wall[], a: Pt, b: Pt) => !walls.some((w) => blocksSight(w) && crosses(a, b, w.a, w.b));

/** Cuts a segment to a box, null when it lies outside (Liang-Barsky). */
function clip(ax: number, ay: number, bx: number, by: number, x0: number, y0: number, x1: number, y1: number): [number, number, number, number] | null {
  const dx = bx - ax, dy = by - ay;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return [ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1];
}

/**
 * Polygon of everything visible from (x, y) within a square of `range` cells around it.
 * Rays go to every wall end and a hair beside it; the nearest hit counts.
 */
export function visibility(x: number, y: number, range: number, walls: Wall[]): Pt[] {
  const x0 = x - range, y0 = y - range, x1 = x + range, y1 = y + range;
  const seg: number[] = [x0, y0, x1, y0, x1, y0, x1, y1, x1, y1, x0, y1, x0, y1, x0, y0];
  for (const w of walls) {
    if (!blocksSight(w)) continue;
    const c = clip(w.a[0], w.a[1], w.b[0], w.b[1], x0, y0, x1, y1);
    if (c && Math.hypot(c[2] - c[0], c[3] - c[1]) > 1e-9) seg.push(...c);
  }
  const s = Float64Array.from(seg), n = s.length;
  const angles = new Set<number>();
  for (let i = 0; i < n; i += 2) { const a = Math.atan2(s[i + 1] - y, s[i] - x); angles.add(a - 1e-5); angles.add(a); angles.add(a + 1e-5); }
  const out: Pt[] = [];
  for (const a of [...angles].sort((p, q) => p - q)) {
    const rx = Math.cos(a), ry = Math.sin(a);
    let best = Infinity;
    for (let i = 0; i < n; i += 4) {
      const sx = s[i + 2] - s[i], sy = s[i + 3] - s[i + 1], den = rx * sy - ry * sx;
      if (den > -1e-12 && den < 1e-12) continue;
      const qx = s[i] - x, qy = s[i + 1] - y, t = (qx * sy - qy * sx) / den;
      if (t < 1e-7 || t >= best) continue;
      const u = (qx * ry - qy * rx) / den;
      if (u >= -1e-7 && u <= 1 + 1e-7) best = t;
    }
    if (best < Infinity) out.push([x + rx * best, y + ry * best]);
  }
  return out;
}

export function inside(poly: Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

export interface Viewer { x: number; y: number; /** cells, bright sight */ range: number; /** cells, darkvision */ dark: number; poly: Pt[] }
export interface Shine { light: Light; x: number; y: number; poly: Pt[] }
/** From here on nobody needs a lamp. */
export const DAYLIGHT = 0.5;
/** What a group of figures sees at a point: walls, light and darkvision together. */
export function visibleFor(viewers: Viewer[], shines: Shine[], ambient: number, x: number, y: number): boolean {
  for (const v of viewers) {
    const d = Math.hypot(x - v.x, y - v.y);
    if (d <= 1.01) return true;
    if (d > v.range || !inside(v.poly, x, y)) continue;
    if (ambient >= DAYLIGHT || d <= v.dark) return true;
    if (shines.some((s) => Math.hypot(x - s.x, y - s.y) <= Math.max(s.light.dim, s.light.bright) && inside(s.poly, x, y))) return true;
  }
  return false;
}
