import type { Area, MapData, Pt, Token } from '@/core/types';
import { cellAt, cellCenter, type Cell, type GridType } from './raster';
import { inside } from './sicht';

/** Area templates. Sizes in cells, angles in degrees (0 = right, clockwise). */
export type Template = NonNullable<MapData['templates']>[number];
export type Shape = Area['shape'];
export const SHAPES: { id: Shape; name: string }[] = [
  { id: 'kegel', name: 'Kegel' }, { id: 'kreis', name: 'Kreis' }, { id: 'linie', name: 'Linie' }, { id: 'wuerfel', name: 'Würfel' }, { id: 'aura', name: 'Aura' },
];
/** A cone is as wide as it is long: 53 degrees. */
export const CONE_HALF = Math.atan(0.5);

export function outline(t: Pick<Template, 'shape' | 'x' | 'y' | 'angle' | 'size' | 'width'>): Pt[] {
  const a = (t.angle * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const at = (u: number, v: number): Pt => [t.x + u * cos - v * sin, t.y + u * sin + v * cos];
  switch (t.shape) {
    case 'kreis': case 'aura': return Array.from({ length: 56 }, (_, i) => { const k = (i / 56) * Math.PI * 2; return [t.x + Math.cos(k) * t.size, t.y + Math.sin(k) * t.size] as Pt; });
    case 'kegel': return [[t.x, t.y], ...Array.from({ length: 17 }, (_, i) => { const k = -CONE_HALF + (i / 16) * CONE_HALF * 2; return at(Math.cos(k) * t.size, Math.sin(k) * t.size); })];
    case 'linie': { const b = (t.width ?? 1) / 2; return [at(0, -b), at(t.size, -b), at(t.size, b), at(0, b)]; }
    case 'wuerfel': { const b = t.size / 2; return [at(0, -b), at(t.size, -b), at(t.size, b), at(0, b)]; }
  }
}
const grow = 1e-3;
export const contains = (t: Template, x: number, y: number, poly = outline(t)) =>
  t.shape === 'kreis' || t.shape === 'aura' ? Math.hypot(x - t.x, y - t.y) <= t.size + grow : inside(poly, x, y);

/** Cells whose centre lies in the area. */
export function cellsIn(t: Template, g: GridType, w: number, h: number): Cell[] {
  if (g === 'keins') return [];
  const poly = outline(t), xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const [c0, r0] = cellAt(g, Math.min(...xs) - 1, Math.min(...ys) - 1), [c1, r1] = cellAt(g, Math.max(...xs) + 1, Math.max(...ys) + 1);
  const out: Cell[] = [];
  for (let r = Math.max(0, r0); r <= r1; r++) for (let c = Math.max(0, c0); c <= c1; c++) {
    const [x, y] = cellCenter(g, c, r);
    if (x <= w && y <= h && contains(t, x, y, poly)) out.push([c, r]);
  }
  return out;
}
/** A figure is hit when the centre of one of its cells lies in the area. */
export function hit(t: Template, k: Pick<Token, 'x' | 'y' | 'size'>, poly = outline(t)): boolean {
  const n = Math.max(1, Math.round(k.size));
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (contains(t, k.x + i + 0.5 - n / 2, k.y + j + 0.5 - n / 2, poly)) return true;
  return false;
}
export const hits = <T extends Pick<Token, 'x' | 'y' | 'size'>>(t: Template, tokens: T[]): T[] => { const poly = outline(t); return tokens.filter((k) => hit(t, k, poly)); };
