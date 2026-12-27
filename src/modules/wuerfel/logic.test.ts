import { afterEach, describe, expect, it } from 'vitest';
import { setRandom } from '@/core/dice';
import { addBonus, addToFormula, characterBonus, d20Stats, firstAttack, formulaToPool, groupSuccess, hitChance, massAttack, massSave, poolToFormula, shownDice } from './logic';

const feed = (...rolls: [number, number][]) => { let i = 0; setRandom(() => { const [v, s] = rolls[i++ % rolls.length]; return (v - 0.5) / s; }); };
afterEach(() => setRandom(null));

describe('pool', () => {
  it('goes from taps to formula and back', () => {
    expect(poolToFormula({ 6: 2, 8: 1 }, 3)).toBe('1d8+2d6+3');
    expect(poolToFormula({}, 0)).toBe('');
    expect(poolToFormula({ 20: 1 }, -1)).toBe('1d20-1');
    expect(formulaToPool('2W6+1W8+3')).toEqual({ pool: { 6: 2, 8: 1 }, bonus: 3 });
    expect(formulaToPool('4d6kh3')).toBeNull();
  });
  it('adds dice and bonus to any formula', () => {
    expect(addToFormula('', 20)).toBe('1d20');
    expect(addToFormula('1d20', 4)).toBe('1d20+1d4');
    expect(addToFormula('4d6kh3', 4)).toBe('4d6kh3+1d4');
    expect(addToFormula('2d6', 6, -1)).toBe('1d6');
    expect(addToFormula('Unsinn', 6)).toBe('1d6');
    expect(addBonus('1d20', 2)).toBe('1d20+2');
    expect(addBonus('4d6kh3+1', -1)).toBe('4d6kh3');
    expect(addBonus('4d6kh3', -2)).toBe('4d6kh3-2');
  });
});
describe('dice on the table', () => {
  it('splits a d100 into two d10', () => {
    expect(shownDice([{ dice: [{ sides: 100, value: 100 }] }])).toEqual([{ sides: 100, value: 0, part: 'zehner', dropped: undefined }, { sides: 100, value: 0, part: 'einer', dropped: undefined }]);
    expect(shownDice([{ dice: [{ sides: 100, value: 7 }] }]).map((d) => d.value)).toEqual([0, 7]);
    expect(shownDice([{ dice: [{ sides: 100, value: 42 }] }]).map((d) => d.value)).toEqual([40, 2]);
  });
  it('shows at most twelve, the kept ones first', () => {
    const dice = Array.from({ length: 30 }, (_, i) => ({ sides: 6, value: 1 + (i % 6), dropped: i < 20 }));
    const s = shownDice([{ dice }]);
    expect(s).toHaveLength(12); expect(s.filter((d) => !d.dropped)).toHaveLength(10);
  });
});
describe('group', () => {
  const c = { abilities: { str: 8, dex: 16, con: 12, int: 10, wis: 14, cha: 10 }, skills: { heimlichkeit: 2, wahrnehmung: 1, athletik: 0.5 }, saves: ['dex' as const], derived: { ac: 14, initiative: 5, passive: 14, pb: 3, level: 5 } };
  it('takes proficiency, expertise and saves', () => {
    expect(characterBonus(c, { kind: 'skill', id: 'heimlichkeit', ability: 'dex' })).toBe(9);
    expect(characterBonus(c, { kind: 'skill', id: 'wahrnehmung', ability: 'wis' })).toBe(5);
    expect(characterBonus(c, { kind: 'skill', id: 'athletik', ability: 'str' })).toBe(0);
    expect(characterBonus(c, { kind: 'save', ability: 'dex' })).toBe(6);
    expect(characterBonus(c, { kind: 'save', ability: 'str' })).toBe(-1);
    expect(characterBonus(c, { kind: 'initiative' })).toBe(5);
    expect(characterBonus({}, { kind: 'ability', ability: 'wis' })).toBe(0);
  });
  it('needs half of the party', () => { expect(groupSuccess(2, 5)).toBe(false); expect(groupSuccess(3, 5)).toBe(true); expect(groupSuccess(2, 4)).toBe(true); expect(groupSuccess(0, 0)).toBe(false); });
});
describe('mass rolls', () => {
  it('counts hits, doubles dice on a 20 and misses on a 1', () => {
    feed([20, 20], [3, 6], [4, 6], [1, 20], [11, 20], [5, 6], [10, 20]);
    const r = massAttack({ count: 4, bonus: 4, ac: 15, damage: '1d6+2', mode: 'normal' });
    expect(r.rows.map((x) => x.hit)).toEqual([true, false, true, false]);
    expect(r.rows[0].damage).toBe(3 + 4 + 2); expect(r.crits).toBe(1); expect(r.damage).toBe(9 + 7);
  });
  it('matches the odds', () => {
    expect(hitChance(4, 15, 'normal')).toBeCloseTo(0.5); expect(hitChance(4, 15, 'vorteil')).toBeCloseTo(0.75); expect(hitChance(0, 40, 'normal')).toBeCloseTo(0.05); expect(hitChance(30, 10, 'normal')).toBeCloseTo(0.95);
    let hits = 0; for (let i = 0; i < 100; i++) hits += massAttack({ count: 100, bonus: 4, ac: 15, damage: '', mode: 'vorteil' }).hits;
    expect(hits / 10000).toBeGreaterThan(0.72); expect(hits / 10000).toBeLessThan(0.78);
  });
  it('rolls area damage once for all', () => {
    feed([6, 6], [5, 6], [15, 20], [3, 20]);
    const r = massSave({ count: 2, bonus: 1, dc: 13, damage: '2d6', half: true, mode: 'normal' });
    expect(r.full).toBe(11); expect(r.rows.map((x) => x.damage)).toEqual([5, 11]); expect(r.saved).toBe(1);
  });
  it('reads the first attack of a statblock', () => {
    expect(firstAttack({ actions: [{ name: 'Mehrfachangriff', text: '' }, { name: 'Säbel', text: '', attack: { bonus: 4 }, damage: [{ dice: '1d6+2', type: 'hieb' }] }] })).toEqual({ bonus: 4, damage: '1d6+2', name: 'Säbel' });
    expect(firstAttack({})).toBeNull();
  });
});
it('statistics take kept d20 for the picture and all natural d20 for the luck', () => {
  const s = d20Stats([
    { payload: { dice: [{ sides: 20, value: 20 }], characterId: 'a' } }, { payload: { dice: [{ sides: 20, value: 1 }, { sides: 20, value: 15, dropped: true }], characterId: 'a' } },
    { payload: { dice: [{ sides: 6, value: 6 }], characterId: 'b' } }, { payload: { dice: [{ sides: 20, value: 3 }], by: 'Goblin' } }, { payload: undefined },
  ]);
  expect(s.n).toBe(3); expect(s.crits).toBe(1); expect(s.fumbles).toBe(1); expect(s.mean).toBeCloseTo(8);
  expect(s.people.map((p) => p.id)).toEqual(['a', 'name:Goblin']); expect(s.people[0].n).toBe(3); expect(s.people[0].luck).toBeCloseTo(1.5);
});
