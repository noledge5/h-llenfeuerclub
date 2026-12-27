import { describe, expect, it } from 'vitest';
import { allCodes, burning, feedback, firePresses, fireSize, gemLock, guards, isSolved, maze, mazePath, mirrorPuzzle, neighbours, numberLock, pairCards, slideSize, slideSolvable, startState, trace, TYPES, worlds, type Level } from './logic';
import { TRAPS, damageFor } from './traps';
import { RIDDLES } from './riddles';

const LV: Level[] = [1, 2, 3], SEEDS = Array.from({ length: 40 }, (_, i) => `S${i}`);
describe('puzzles are always solvable and never start solved', () => {
  it('start', () => { for (const t of TYPES) for (const l of LV) for (const s of SEEDS) expect(isSolved(t.id, l, s, startState(t.id, l, s)), `${t.id} ${l} ${s}`).toBe(false); });
  it('number lock has exactly one code', () => { for (const l of LV) for (const s of SEEDS.slice(0, 12)) { const p = numberLock(l, s), fit = allCodes(p.code.length).filter((c) => p.clues.every((k) => k.test(c))); expect(fit).toEqual([p.code]); expect(p.clues.length).toBeLessThan(8); } });
  it('gems', () => { expect(feedback([0, 0, 1], [0, 1, 1])).toEqual({ exact: 2, near: 0 }); expect(feedback([0, 1, 2], [2, 0, 1])).toEqual({ exact: 0, near: 3 }); expect(gemLock(3, 'a').code.length).toBe(5); });
  it('sliding tiles', () => { for (const l of LV) for (const s of SEEDS) expect(slideSolvable(startState('schiebe', l, s).tiles, slideSize(l))).toBe(true); });
  it('maze is connected', () => { for (const l of LV) for (const s of SEEDS) { const m = maze(l, s); for (const c of [m.n * m.n - 1, m.n - 1, m.n * (m.n - 1), 5]) expect(mazePath(m, 0, c).length).toBeGreaterThan(0); expect(m.cells.reduce((a, c) => a + [1, 2, 4, 8].filter((b) => c & b).length, 0) / 2).toBe(m.n * m.n - 1); } });
  it('mirrors reach the crystal', () => { for (const l of LV) for (const s of SEEDS) { const p = mirrorPuzzle(l, s); expect(trace(p, p.mirrors).hit).toBe(true); } });
  it('fire bowls', () => { for (const l of LV) for (const s of SEEDS) { const n = fireSize(l), open = firePresses(l, s), lit = burning(open, n); open.forEach((p, i) => { if (p) for (const j of neighbours(i, n)) lit[j] = !lit[j]; }); expect(lit.every(Boolean)).toBe(true); } });
  it('guards have one answer', () => { for (const l of LV) for (const s of SEEDS) { const g = guards(l, s); expect(worlds(g.says, g.liarCount)).toEqual([{ door: g.door, liars: g.liars }]); } });
  it('pairs', () => { for (const l of LV) { const c = pairCards(l, 'x'); for (const id of c) expect(c.filter((x) => x === id).length).toBe(2); } });
});
describe('library', () => {
  it('25 traps, 60 riddles', () => { expect(TRAPS.length).toBe(25); expect(new Set(TRAPS.map((t) => t.name)).size).toBe(25); expect(RIDDLES.length).toBe(60); expect(RIDDLES.every((r) => r.q && r.a && r.h)).toBe(true); });
  it('damage grows with the tier', () => { expect(damageFor('2d10', 1)).toBe('2d10'); expect(damageFor('2d10', 2)).toBe('4d10'); expect(damageFor('1d6+2', 4)).toBe('6d6+2'); });
});

it('trap effects exist in the effect library', async () => {
  const { trapSeeds } = await import('./traps'); const { resolveBuiltin } = await import('@/modules/effekte/builtin');
  for (const t of trapSeeds()) if ((t.data as any).fx) expect(resolveBuiltin((t.data as any).fx), `${t.name}: ${(t.data as any).fx}`).toBeTruthy();
});
