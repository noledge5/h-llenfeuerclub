import { describe, expect, it } from 'vitest';
import { burning, fireSize, gemLock, guards, isSolved, type Level, maze, mazePath, mirrorPuzzle, numberLock, pairCards, type PuzzleType, sequence, solution, startHints, startState, trace, TYPES } from './logic';
import { applyMove, type Move, publicPuzzle, publicView } from './moves';

const LV: Level[] = [1, 2, 3], SEEDS = ['QX7ZK1', 'QX7ZK2', 'QX7ZK3', 'QX7ZK4'];
const fresh = (type: PuzzleType, level: Level, seed: string) => ({ type, level, seed, state: startState(type, level, seed), solved: false });
const entity = (p: ReturnType<typeof fresh>, more = {}) => ({ id: 'r', kind: 'puzzle', campaignId: 'c', name: 'Tor', tags: ['GEHEIM'], links: [], visibility: 'dm', createdAt: 0, updatedAt: 0, secret: `GEHEIM ${solution(p.type, p.level, p.seed, p.state)}`, body: 'GEHEIM', data: { ...p, intro: 'Ein Tor.', consequence: 'GEHEIM Dahinter wartet der Drache.', notiz: 'GEHEIM', hints: startHints(p.type, p.level, p.seed).map((text) => ({ text: `GEHEIM ${text}`, shown: false })), ...more } }) as any;
/** Solves a machine the way people with the answer would, only through moves. */
function way(p: ReturnType<typeof fresh>): Move[] {
  const { type, level, seed, state: s } = p;
  switch (type) {
    case 'zahlen': return [...numberLock(level, seed).code.flatMap((c, i) => Array.from({ length: c }, () => ({ k: 'rad' as const, i, d: 1 as const }))), { k: 'riegel' }];
    case 'kombi': return [{ k: 'stein', c: 0 }, { k: 'zurueck' }, ...gemLock(level, seed).code.map((c) => ({ k: 'stein' as const, c })), { k: 'pruefen' }];
    case 'runen': case 'klang': { const q = sequence(type, level, seed); return q.slice(1).map((_, i) => ({ k: 'folge' as const, input: q.slice(0, i + 2) })); }
    case 'paare': { const c = pairCards(level, seed); return [...new Set(c)].flatMap((id) => c.flatMap((x, i) => (x === id ? [{ k: 'karte' as const, i }] : []))); }
    case 'labyrinth': return [{ k: 'weg', trail: mazePath(maze(level, seed)) }];
    case 'spiegel': { const m = mirrorPuzzle(level, seed); return Object.keys(m.mirrors).map(Number).filter((i) => m.mirrors[i] !== s.m[i]).map((i) => ({ k: 'spiegel' as const, i })); }
    case 'hebel': return s.open.flatMap((v: number, i: number) => (v ? [{ k: 'schale' as const, i }] : []));
    case 'logik': return [{ k: 'tuer', i: guards(level, seed).door }];
    case 'schiebe': return [];
  }
}
describe('Rätsel auf fremden Geräten', () => {
  it('lassen sich allein über Züge lösen', () => {
    for (const { id } of TYPES) if (id !== 'schiebe') for (const l of LV) for (const seed of SEEDS) {
      const p = fresh(id, l, seed);
      // the beam may reach the crystal before the last mirror is turned
      for (const m of way(p)) { if (isSolved(id, l, seed, p.state)) break; const next = applyMove(p, m); expect(next, `${id} ${l} ${JSON.stringify(m)}`).not.toBe(null); p.state = next!; }
      expect(isSolved(id, l, seed, p.state), `${id} ${l} ${seed}`).toBe(true);
    }
  });
  it('das Schieberelief schiebt, was in Reihe oder Spalte der Lücke liegt', () => {
    const p = fresh('schiebe', 1, 'A'); p.state = { tiles: [0, 1, 2, 3, 4, 5, 6, 8, 7], moves: 0 };
    expect(applyMove(p, { k: 'platte', t: 0 })).toBe(null);
    p.state = applyMove(p, { k: 'platte', t: 7 })!; expect(isSolved('schiebe', 1, 'A', p.state)).toBe(true);
  });
  it('verraten weder Startzahl noch Lösung noch verborgene Hinweise', () => {
    for (const { id } of TYPES) for (const l of LV) for (const seed of SEEDS) {
      const p = fresh(id, l, seed), v: any = publicPuzzle(entity(p)), text = JSON.stringify(v);
      expect(text).not.toContain(seed); expect(text).not.toContain('GEHEIM');
      expect(Object.keys(v).sort()).toEqual(['consequence', 'device', 'hints', 'id', 'intro', 'name', 'picture', 'solved']);
      const d = v.device;
      if (id === 'zahlen') expect(Object.keys(d).sort()).toEqual(['clues', 'done', 'level', 'tries', 'type', 'wheels']);
      if (id === 'kombi') expect(d.code).toBe(null);
      if (id === 'runen' || id === 'klang') expect(d.seq).toEqual(sequence(id, l, seed).slice(0, 2));
      if (id === 'paare') expect(d.cards.every((c: unknown) => c === null)).toBe(true);
      if (id === 'spiegel') { expect(Object.keys(d).sort()).toEqual(['done', 'level', 'm', 'n', 'row', 'target', 'type']); expect(trace(d, d.m).hit).toBe(false); }
      if (id === 'hebel') { expect(d.lit).toEqual(burning(p.state.open, fireSize(l))); expect(d.open).toBeUndefined(); }
      if (id === 'logik') { expect(d.door).toBeUndefined(); expect(d.liars).toBeUndefined(); }
    }
  });
  it('freigegebene Hinweise und die Folge erscheinen, wenn es so weit ist', () => {
    const p = fresh('kombi', 1, 'A');
    expect(publicPuzzle(entity(p, { hints: [{ text: 'Seht genau hin.', shown: true }, { text: 'GEHEIM', shown: false }] }))!.hints).toEqual(['Seht genau hin.']);
    const won = publicPuzzle(entity(p, { solved: true, consequence: 'Das Tor geht auf.' }))!; expect(won).toMatchObject({ solved: true, consequence: 'Das Tor geht auf.', device: { code: gemLock(1, 'A').code } });
    expect(publicPuzzle({ ...entity(p), deletedAt: 1 })).toBe(null); expect(publicPuzzle({ ...entity(p), data: {} })).toBe(null); expect(publicPuzzle({ ...entity(p), kind: 'trap' })).toBe(null);
  });
  it('zwei falsche Siegel bleiben für alle offen, bis die nächste Platte dran ist', () => {
    const p = fresh('paare', 1, 'A'), c = pairCards(1, 'A'), b = c.findIndex((x) => x !== c[0]), next = c.findIndex((x, i) => i !== 0 && i !== b);
    p.state = applyMove(p, { k: 'karte', i: 0 })!; expect(applyMove(p, { k: 'karte', i: 0 })).toBe(null);
    p.state = applyMove(p, { k: 'karte', i: b })!; expect((publicView(p) as any).cards.filter((x: unknown) => x !== null)).toHaveLength(2);
    p.state = applyMove(p, { k: 'karte', i: next })!; expect(p.state.open).toEqual([next]); expect(p.state.found).toEqual([]);
  });
  it('wer zu spät antwortet, macht nichts kaputt', () => {
    const p = fresh('runen', 2, 'A'), q = sequence('runen', 2, 'A'); p.state = { k: 4, misses: 0 };
    expect(applyMove(p, { k: 'folge', input: q.slice(0, 3) })).toBe(null);
    expect(applyMove(p, { k: 'folge', input: [(q[0] + 1) % 6] })).toMatchObject({ k: 4, misses: 1 });
  });
  it('Unsinn vom Gerät ändert nichts', () => {
    const junk: unknown[] = [null, 7, 'riegel', {}, { k: 'constructor' }, { k: 'rad', i: 99, d: 1 }, { k: 'rad', i: 0, d: 5 }, { k: 'rad', i: '0', d: 1 }, { k: 'stein', c: -1 }, { k: 'stein', c: 1.5 }, { k: 'pruefen' }, { k: 'platte', t: 8 }, { k: 'platte', t: NaN }, { k: 'folge', input: [] }, { k: 'folge', input: 'x' }, { k: 'folge', input: Array(5000).fill(0) },
      { k: 'karte', i: 400 }, { k: 'weg', trail: [0, 63] }, { k: 'weg', trail: [5] }, { k: 'weg', trail: Array(9000).fill(0) }, { k: 'spiegel', i: 'constructor' }, { k: 'spiegel', i: -3 }, { k: 'schale', i: 77 }, { k: 'tuer', i: 9 }];
    for (const { id } of TYPES) for (const m of junk) expect(applyMove(fresh(id, 1, 'A'), m), `${id} ${JSON.stringify(m)?.slice(0, 60)}`).toBe(null);
    for (const { id } of TYPES) for (const m of way(fresh(id, 1, 'A'))) expect(applyMove({ ...fresh(id, 1, 'A'), solved: true }, m)).toBe(null);
  });
});
