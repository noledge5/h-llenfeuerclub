import { describe, expect, it } from 'vitest';
import { awards, d20s, distance, evenings, hours, inSpan, numbers, publicLog, stageText } from './stats';

const heroes = [{ id: 'r', name: 'Runa' }, { id: 'b', name: 'Bodo' }];
let at = 0;
const ev = (type: string, payload: any = {}, marked?: boolean) => ({ at: ++at * 10, type, payload, marked });
const d20 = (value: number, extra: any = {}) => ev('dice.rolled', { expr: '1d20', total: value + 3, dice: [{ sides: 20, value }], characterId: 'r', ...extra });

describe('numbers', () => {
  it('counts the d20 that mattered', () => {
    expect(d20s({ dice: [{ sides: 20, value: 4, dropped: true }, { sides: 20, value: 17 }, { sides: 6, value: 6 }] })).toEqual([17]);
    const n = numbers([d20(20), d20(1), d20(12, { characterId: undefined, by: 'Bodo' }), d20(9, { characterId: undefined, by: 'Ork', secret: true }), ev('dice.rolled', { dice: [{ sides: 6, value: 3 }], total: 3, characterId: 'r' })], heroes);
    expect(n).toMatchObject({ rolls: 5, secretRolls: 1, d20: 4, twenties: 1, ones: 1, average: 10.5 }); expect(n.faces[12]).toBe(1);
  });
  it('separates persons from the game master', () => {
    const log = [d20(20), d20(5, { characterId: undefined, by: 'bodo' }), d20(7, { characterId: undefined, by: 'Ork' })];
    expect(numbers(log, heroes, 'r').rolls).toBe(1); expect(numbers(log, heroes, 'b').faces[5]).toBe(1); expect(numbers(log, heroes, 'leitung').faces[7]).toBe(1);
  });
  const fight = [ev('combat.started'), ev('creature.damaged', { name: 'Goblin 1', amount: 9, hp: 0, by: 'Runa' }), ev('creature.damaged', { name: 'Goblin 2', amount: 4, hp: 3 }), ev('creature.damaged', { entityId: 'b', name: 'Bodo', amount: 6, hp: 0, by: 'Goblin 2' }), ev('creature.healed', { entityId: 'b', name: 'Bodo', amount: 5, hp: 5 }), ev('creature.healed', { name: 'Goblin 2', amount: 2 }), ev('creature.defeated', { name: 'Goblin 1', side: 'gegner' }), ev('creature.defeated', { name: 'Goblin 2', side: 'gegner' }), ev('creature.defeated', { name: 'Bodo', side: 'held' }), ev('combat.ended', { rounds: 3, victory: true })];
  it('knows who dealt and who took damage', () => {
    expect(numbers(fight, heroes)).toMatchObject({ fights: 1, rounds: 3, won: 1, dealt: 13, taken: 6, healed: 5, defeated: 2, downs: 1, foes: [{ name: 'Goblin', n: 2 }] });
    expect(numbers(fight, heroes, 'r')).toMatchObject({ dealt: 9, taken: 0, finishers: 1, fights: 0, biggestHit: { amount: 9 } }); expect(numbers(fight, heroes, 'b')).toMatchObject({ dealt: 0, taken: 6, healed: 5, downs: 1 });
  });
  it('adds up the rest and leaves consequences out of decisions', () => {
    const n = numbers([ev('gold.changed', { amount: 40 }), ev('gold.changed', { amount: -15 }), ev('party.moved', { name: 'A' }), ev('party.moved', { name: 'A' }), ev('party.moved', { name: 'B' }), ev('party.moved', { name: 'A' }), ev('scene.started', { sceneId: 's' }), ev('scene.completed', { sceneId: 's' }), ev('quest.completed', { name: 'Q' }), ev('note.logged', { text: 'Nur so' }), ev('note.logged', { text: 'Gnade' }, true), ev('note.logged', { text: 'Folge aus „X“: geheim' }, true)], heroes);
    expect(n).toMatchObject({ gained: 40, spent: 15, scenes: 1, quests: ['Q'], places: [{ name: 'A', n: 2 }, { name: 'B', n: 1 }] }); expect(n.decisions.map((d) => d.text)).toEqual(['Gnade']);
  });
  it('respects the span', () => { const log = [d20(3), d20(4)]; expect(numbers(log, heroes, 'alle', { from: log[1].at, to: Infinity }).rolls).toBe(1); });
});

describe('sessions', () => {
  const s = (id: string, data: any, deletedAt: number | null = null) => ({ id, name: id, deletedAt, data: { number: 1, ...data } }) as any;
  it('counts played time without breaks and without plans', () => {
    const l = evenings([s('neu', { status: 'laeuft', startedAt: 5e6, pausedMs: 60_000 }), s('a', { status: 'fertig', startedAt: 1e6, endedAt: 1e6 + 120 * 60_000, durationMin: 100 }), s('b', { status: 'geplant', date: 9e9 }), s('c', { status: 'fertig', date: 2e6 }, 1)], 5e6 + 11 * 60_000);
    expect(l.map((e) => [e.id, e.minutes])).toEqual([['a', 100], ['neu', 10]]); expect(inSpan(l, { from: 2e6, to: Infinity })).toHaveLength(1); expect(hours(100)).toBe('1 Std. 40 Min.');
  });
  it('sums the travel days', () => { expect(distance([{ data: { log: [{ km: 36 }, { km: 9.5 }] } }, { data: {} }, { data: { log: [{ km: 100 }] }, deletedAt: 5 }] as any)).toBe(45.5); });
});

describe('awards for the players', () => {
  it('never uses secret rolls or notes', () => {
    const log = [d20(20, { characterId: 'b', secret: true }), d20(20, { characterId: 'b', blind: true, secret: true }), d20(20), ev('note.logged', { text: 'Alwine lügt' }, true)];
    expect(publicLog(log)).toHaveLength(1);
    const a = awards(log, heroes); expect(a.find((x) => x.id === 'glueck')).toMatchObject({ hero: 'Runa', why: 'einmal die 20' });
    const t = stageText(a, 90, numbers(publicLog(log), heroes)); expect(t).toContain('1 Std. 30 Min. gespielt · 1 offene Würfe'.replace('1 offene Würfe', '1 offener Wurf')); expect(t).toContain('Liebling der Würfel: Runa'); expect(t).not.toMatch(/Bodo|lügt/);
  });
  it('shares ties, but not among everybody, and gives nothing for nothing', () => {
    expect(awards([], heroes)).toEqual([]); expect(awards([d20(20), d20(20, { characterId: 'b' })], heroes)[0].hero).toBe('Runa und Bodo');
    expect(awards([d20(20), d20(20, { characterId: 'b' }), d20(20, { characterId: 'x' })], [...heroes, { id: 'x', name: 'Xara' }]).some((a) => a.id === 'glueck')).toBe(false);
  });
});
