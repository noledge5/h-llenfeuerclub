import { describe, expect, it } from 'vitest';
import { type Box, compact, COLS, firstFree, overlaps, pack, place, snapMove, snapResize, widen } from './layout';

const box = (key: string, x: number, y: number, w: number, h: number): Box => ({ key, widget: key, x, y, w, h });
const clean = (list: Box[]) => list.every((a, i) => a.x >= 0 && a.y >= 0 && a.x + a.w <= COLS && list.every((b, j) => i === j || !overlaps(a, b)));

describe('grid board', () => {
  it('packs widgets without overlaps and fills gaps', () => {
    const p = pack([{ key: 'a', widget: 'a', w: 4, h: 6 }, { key: 'b', widget: 'b', w: 5, h: 3 }, { key: 'c', widget: 'c', w: 3, h: 3 }, { key: 'd', widget: 'd', w: 8, h: 3 }, { key: 'e', widget: 'e', w: 20, h: 2 }]);
    expect(clean(p)).toBe(true);
    expect(p[3]).toMatchObject({ x: 4, y: 3 });
    expect(p[4]).toMatchObject({ x: 0, w: 12, y: 6 });
  });
  it('finds the first free spot', () => {
    expect(firstFree([box('a', 0, 0, 6, 2)], 6, 2)).toEqual({ x: 6, y: 0 });
    expect(firstFree([box('a', 0, 0, 8, 2)], 6, 2)).toEqual({ x: 0, y: 2 });
    expect(firstFree([], 3, 3)).toEqual({ x: 0, y: 0 });
  });
  it('stays free of overlaps after many random moves and resizes', () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
    let list = pack(Array.from({ length: 9 }, (_, i) => ({ key: `k${i}`, widget: 'x', w: 2 + rnd(5), h: 2 + rnd(4) })));
    for (let i = 0; i < 400; i++) {
      const b = list[rnd(list.length)];
      list = place(list, i % 3 ? { ...b, x: rnd(16) - 2, y: rnd(14) - 1 } : { ...b, w: 1 + rnd(14), h: 1 + rnd(8) });
      expect(list).toHaveLength(9);
      expect(clean(list)).toBe(true);
    }
  });
  it('swaps two stacked widgets when the upper one is dragged down', () => {
    const next = place([box('a', 0, 0, 6, 3), box('b', 0, 3, 6, 3)], box('a', 0, 3, 6, 3));
    expect(next.find((b) => b.key === 'b')!.y).toBe(0);
    expect(next.find((b) => b.key === 'a')!.y).toBe(3);
  });
  it('widens boxes to the edge without overlaps', () => {
    const p = widen(pack([5, 5, 4, 4, 4].map((w, i) => ({ key: `k${i}`, widget: 'x', w, h: 3 }))));
    expect(clean(p)).toBe(true); expect(p[1].x + p[1].w).toBe(12);
  });
  it('closes gaps after removing one', () => {
    expect(compact([box('b', 0, 5, 4, 2)])[0].y).toBe(0);
  });
});

describe('free screen', () => {
  const o = { W: 1200, H: 800, grid: 20, gap: 8, reach: 10 };
  it('snaps to a neighbour before the grid', () => {
    expect(snapMove({ x: 313, y: 3, w: 200, h: 200 }, [{ x: 0, y: 0, w: 300, h: 200 }], o)).toEqual({ x: 308, y: 0 });
  });
  it('falls back to the grid and never leaves the screen', () => {
    expect(snapMove({ x: 547, y: 251, w: 200, h: 200 }, [], o)).toEqual({ x: 540, y: 260 });
    expect(snapMove({ x: 1190, y: -90, w: 200, h: 200 }, [], o)).toEqual({ x: 1000, y: 0 });
  });
  it('resizes to the edge of the neighbour and keeps a minimum', () => {
    expect(snapResize({ x: 0, y: 0, w: 285, h: 195 }, [{ x: 300, y: 0, w: 300, h: 200 }], o)).toEqual({ w: 292, h: 200 });
    expect(snapResize({ x: 0, y: 0, w: 20, h: 20 }, [], o)).toEqual({ w: 180, h: 110 });
  });
});
