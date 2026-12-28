import { expect, it } from 'vitest';
import type { Token } from '@/core/types';
import type { Battle, Regiment } from './schlacht';
import { advise, FIELD, lineUp, readHeads, wallAt } from './stellung';

const reg = (id: string, unit: string, count = 20): Regiment => ({ id, unit, name: id, count, start: count, skill: 2 });
const battle = (ours: Regiment[], theirs: Regiment[], o: Partial<Battle> = {}): Battle => ({ kind: 'feld', round: 0, inside: null, walls: 0, wallsStart: 0, log: [], ours: { name: 'Wir', morale: 60, tactic: 'angriff', bonus: 0, regiments: ours }, theirs: { name: 'Sie', morale: 60, tactic: 'angriff', bonus: 0, regiments: theirs }, ...o });
const tok = (id: string, x: number, y: number, o: Partial<Token> = {}): Token => ({ id, name: id, x, y, size: 2, side: 'neutral', hp: 20, maxHp: 20, ...o });

it('stellt zwei Linien auf, Schützen dahinter, niemand auf demselben Fleck', () => {
  const s = battle(Array.from({ length: 8 }, (_, i) => reg(`a${i}`, i > 5 ? 'schuetzen' : 'fuss')), []).ours, l = lineUp(s, true, false), r = lineUp(s, false, false); expect(l.size).toBe(8); expect(new Set([...l.values()].map((p) => `${p.x}|${p.y}`)).size).toBe(8); expect(l.get('a7')!.x).toBeLessThan(l.get('a0')!.x); expect(r.get('a0')!.x).toBe(FIELD.w - l.get('a0')!.x); for (const p of l.values()) { expect(p.y).toBeGreaterThan(1); expect(p.y).toBeLessThan(FIELD.h - 1); }
  for (const p of lineUp(s, true, true).values()) expect(p.x).toBeLessThan(wallAt('ours')!);
});
it('Köpfe kommen vom Tisch, wer fehlt oder liegt, zählt nicht', () => { const b = readHeads(battle([reg('a', 'fuss'), reg('b', 'fuss'), reg('c', 'fuss')], []), [tok('a', 1, 1, { hp: 7 }), tok('b', 2, 2, { dead: true })]); expect(b.ours.regiments.map((r) => r.count)).toEqual([7, 0, 0]); });
it('in der Zange heißt von zwei Seiten, nicht zu zweit nebeneinander', () => {
  const b = battle([reg('a', 'fuss'), reg('b', 'fuss')], [reg('x', 'fuss')]); expect(advise(b, [tok('a', 17, 10), tok('b', 23, 10), tok('x', 20, 10)]).ours.bonus).toBe(2); expect(advise(b, [tok('a', 17.5, 9), tok('b', 17.5, 11), tok('x', 20, 10)]).ours.bonus).toBe(0);
  expect(advise(b, [tok('a', 13, 10), tok('b', 17, 10), tok('x', 15, 10)]).theirs.bonus).toBe(0);
});
it('Schützen brauchen Abstand, Reiter mögen Schützen', () => {
  const b = battle([reg('s', 'schuetzen'), reg('r', 'reiter')], [reg('x', 'fuss'), reg('y', 'schuetzen')]), a = advise(b, [tok('s', 10, 5), tok('x', 20, 5), tok('r', 27, 15), tok('y', 29, 15)]); expect(a.ours.why).toEqual(['s: freies Schussfeld', 'r fällt über die Schützen her']); expect(a.theirs.why).toEqual(['y im Nahkampf']); expect(advise(b, [tok('s', 18, 5), tok('x', 20, 5), tok('r', 1, 20), tok('y', 39, 1)]).ours.bonus).toBe(-1);
});
it('eine stehende Mauer trennt, und weit weg ist weit weg', () => { const b = battle([reg('s', 'schuetzen')], [reg('x', 'fuss')], { inside: 'ours', walls: 10, wallsStart: 10 }); expect(advise(b, [tok('s', 13, 5), tok('x', 15, 5)]).ours.bonus).toBe(1); expect(advise({ ...b, walls: 0 }, [tok('s', 13, 5), tok('x', 15, 5)]).ours.bonus).toBe(-1); expect(advise(b, [tok('s', 2, 5), tok('x', 38, 5)]).apart).toBe(true); });
