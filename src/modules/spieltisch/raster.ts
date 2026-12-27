import type { MapData, Pt } from '@/core/types';

/**
 * Grid maths. Everything is in cells (1 cell = grid.unit metres).
 * Hexes are pointy-top in "odd-r" rows; the distance between two neighbouring centres is 1.
 */
export type GridType = MapData['grid']['type'];
/** einfach: a diagonal costs 1 (2024). wechselnd: diagonals cost 1, 2, 1, 2 (5-10-5). */
export type DiagonalRule = 'einfach' | 'wechselnd';
export type Cell = [col: number, row: number];

export const HEX_R = 1 / Math.sqrt(3);
export const HEX_ROW = Math.sqrt(3) / 2;

export const hexCenter = (c: number, r: number): Pt => [c + 0.5 + (r & 1) * 0.5, HEX_R + r * HEX_ROW];
const axial = (c: number, r: number): [number, number] => [c - (r - (r & 1)) / 2, r];
function hexRound(q: number, r: number): [number, number] {
  let x = Math.round(q), z = Math.round(r);
  const y = Math.round(-q - r), dx = Math.abs(x - q), dy = Math.abs(y + q + r), dz = Math.abs(z - r);
  if (dx > dy && dx > dz) x = -y - z; else if (dy <= dz) z = -x - y;
  return [x, z];
}
export function hexAt(x: number, y: number): Cell {
  const fr = (y - HEX_R) / HEX_ROW, fq = x - 0.5 - fr / 2;
  const [q, r] = hexRound(fq, fr);
  return [q + (r - (r & 1)) / 2, r];
}
export const cellAt = (g: GridType, x: number, y: number): Cell => (g === 'hex' ? hexAt(x, y) : [Math.floor(x), Math.floor(y)]);
export const cellCenter = (g: GridType, c: number, r: number): Pt => (g === 'hex' ? hexCenter(c, r) : [c + 0.5, r + 0.5]);

/** Where a token of this size comes to rest. Even sizes sit on grid corners, tiny ones on quarter cells. */
export function snap(g: GridType, x: number, y: number, size = 1): Pt {
  if (g === 'keins') return [round(x), round(y)];
  if (g === 'hex') return hexCenter(...hexAt(x, y));
  if (size < 1) return [Math.floor(x * 2) / 2 + 0.25, Math.floor(y * 2) / 2 + 0.25];
  const even = Math.round(size) % 2 === 0;
  return even ? [Math.round(x), Math.round(y)] : [Math.floor(x) + 0.5, Math.floor(y) + 0.5];
}
const round = (n: number) => Math.round(n * 1000) / 1000;

export function hexDistance(a: Cell, b: Cell): number {
  const [aq, ar] = axial(...a), [bq, br] = axial(...b);
  const dq = aq - bq, dr = ar - br;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}
/** Diagonal and straight steps of one leg on a square grid. */
const steps = (a: Pt, b: Pt) => { const dx = Math.abs(Math.round(b[0] - a[0])), dy = Math.abs(Math.round(b[1] - a[1])); return { diag: Math.min(dx, dy), straight: Math.abs(dx - dy) }; };

/** Length of a path in cells the way the table counts it. */
export function pathLength(g: GridType, points: Pt[], rule: DiagonalRule = 'einfach'): number {
  let sum = 0, diagonals = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    if (g === 'keins') sum += Math.hypot(b[0] - a[0], b[1] - a[1]);
    else if (g === 'hex') sum += hexDistance(hexAt(...a), hexAt(...b));
    else { const s = steps(a, b); diagonals += s.diag; sum += s.straight + s.diag; }
  }
  return rule === 'wechselnd' && g === 'quadrat' ? sum + Math.floor(diagonals / 2) : sum;
}
export const distance = (g: GridType, a: Pt, b: Pt, rule: DiagonalRule = 'einfach') => pathLength(g, [a, b], rule);

/** Cells touched on the straight way from a to b, both ends included. */
export function line(g: GridType, a: Pt, b: Pt): Cell[] {
  const n = Math.max(1, Math.ceil(g === 'hex' ? hexDistance(hexAt(...a), hexAt(...b)) : Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  const out: Cell[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = cellAt(g, a[0] + (b[0] - a[0]) * t + 1e-6, a[1] + (b[1] - a[1]) * t + 1e-6);
    const last = out[out.length - 1];
    if (!last || last[0] !== c[0] || last[1] !== c[1]) out.push(c);
  }
  return out;
}

export function neighbours(g: GridType, c: number, r: number): Cell[] {
  if (g === 'hex') { const o = r & 1; return [[c + 1, r], [c - 1, r], [c + o, r - 1], [c - 1 + o, r - 1], [c + o, r + 1], [c - 1 + o, r + 1]]; }
  return [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1], [c + 1, r + 1], [c - 1, r + 1], [c + 1, r - 1], [c - 1, r - 1]];
}

export interface Reach { x: number; y: number; cost: number }
/**
 * Every cell a figure reaches with `range` cells of movement.
 * `blocked` tests a step between two centres (walls), `cost` returns the price of entering a cell (2 = difficult ground).
 */
export function reachable(g: GridType, from: Pt, range: number, w: number, h: number, blocked: (a: Pt, b: Pt) => boolean, cost: (p: Pt) => number = () => 1, rule: DiagonalRule = 'einfach'): Reach[] {
  if (g === 'keins') return [];
  const off: Pt = g === 'hex' ? [0, 0] : [from[0] - Math.floor(from[0]) - 0.5, from[1] - Math.floor(from[1]) - 0.5];
  const start = cellAt(g, from[0] - off[0], from[1] - off[1]);
  const pos = (c: Cell): Pt => { const p = cellCenter(g, c[0], c[1]); return [p[0] + off[0], p[1] + off[1]]; };
  // state = cell + parity of diagonals, so that 1-2-1-2 is exact
  const best = new Map<string, number>(), cheapest = new Map<string, Reach>();
  const queue: { c: Cell; odd: number; cost: number }[] = [{ c: start, odd: 0, cost: 0 }];
  best.set(`${start}|0`, 0);
  while (queue.length) {
    let k = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].cost < queue[k].cost) k = i;
    const cur = queue.splice(k, 1)[0];
    if (best.get(`${cur.c}|${cur.odd}`)! < cur.cost) continue;
    const here = pos(cur.c), key = String(cur.c);
    if (!cheapest.has(key)) cheapest.set(key, { x: here[0], y: here[1], cost: cur.cost });
    for (const n of neighbours(g, cur.c[0], cur.c[1])) {
      const p = pos(n);
      if (p[0] < 0 || p[1] < 0 || p[0] > w || p[1] > h) continue;
      const diagonal = g === 'quadrat' && n[0] !== cur.c[0] && n[1] !== cur.c[1];
      const odd = diagonal && rule === 'wechselnd' ? 1 - cur.odd : cur.odd;
      const total = cur.cost + ((diagonal && rule === 'wechselnd' && cur.odd ? 2 : 1) * cost(p));
      if (total > range + 1e-9 || total >= (best.get(`${n}|${odd}`) ?? Infinity) || blocked(here, p)) continue;
      best.set(`${n}|${odd}`, total);
      queue.push({ c: n, odd, cost: total });
    }
  }
  return [...cheapest.values()];
}

/** '4,5 m' */
export const metres = (cells: number, unit = 1.5) => `${(Math.round(cells * unit * 10) / 10).toLocaleString('de-DE')} m`;
