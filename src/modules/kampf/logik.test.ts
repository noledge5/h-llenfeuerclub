import { describe, expect, it } from 'vitest';
import type { Combatant, CombatState } from '@/core/types';
import { kritisch, mehrfach, rat, vorteil } from './klug';
import * as L from './logik';

const c = (id: string, p: Partial<Combatant> = {}): Combatant => ({ id, name: id, kind: 'monster', side: 'gegner', initiative: 10, hp: 20, maxHp: 20, tempHp: 0, ac: 12, conditions: [], ...p });
const held = (id: string, p: Partial<Combatant> = {}) => c(id, { kind: 'character', side: 'held', deathSaves: { success: 0, fail: 0 }, ...p });
const st = (list: Combatant[], p: Partial<CombatState> = {}): CombatState => ({ status: 'laeuft', round: 1, turn: 0, combatants: L.sortiert(list), log: [], ...p });
const ids = (s: CombatState) => s.combatants.map((x) => x.id).join('');
const typen = (r: L.Schritt) => r.events.map((e) => e.type);

describe('Reihenfolge', () => {
  it('sorts by initiative, ties by DEX, open values last', () => expect(ids(st([c('a', { dex: 1 }), c('b', { dex: 3 }), c('d', { initiative: null }), c('e', { initiative: 18 })]))).toBe('ebad'));
  it('moves by hand and keeps the active creature', () => {
    const s = L.verschiebe(st([c('a', { initiative: 15 }), c('b', { initiative: 12 }), c('d', { initiative: 5 })], { turn: 1 }), 'd', 0);
    expect(ids(s)).toBe('dab'); expect(L.aktiv(s)?.id).toBe('b'); expect(L.sortiert(s.combatants).map((x) => x.id).join('')).toBe('dab');
    expect(ids(L.verschiebe(s, 'd', 2))).toBe('abd');
  });
  it('a joining creature does not steal the turn', () => expect(L.aktiv(L.dazu(st([c('a'), c('b', { initiative: 5 })], { turn: 1 }), [c('z', { initiative: 20 })]))?.id).toBe('b'));
  it('removing before the active one keeps the turn', () => expect(L.aktiv(L.entferne(st([c('a', { initiative: 15 }), c('b')], { turn: 1 }), 'a'))?.id).toBe('b'));
  it('numbers equal names on', () => expect(L.nummeriere([c('Wolf'), c('Wolf')], [c('Wolf 3')]).map((x) => x.name)).toEqual(['Wolf 4', 'Wolf 5']));
});
describe('Züge und Runden', () => {
  it('starts with events', () => { const r = L.starte(st([c('a'), held('h', { initiative: 20 })], { status: 'vorbereitung' })); expect(typen(r)).toEqual(['combat.started', 'combat.round', 'combat.turn']); expect(L.aktiv(r.state)?.id).toBe('h'); });
  it('skips the dead, counts rounds, resets counters', () => {
    const s = st([c('a', { initiative: 15, legendary: 3, used: { reaktion: true, legendaer: 2 } }), c('b', { dead: true }), c('d', { initiative: 5 })]);
    const one = L.naechster(s); expect(L.aktiv(one.state)?.id).toBe('d');
    const two = L.naechster(one.state); expect(two.state.round).toBe(2); expect(typen(two)).toContain('combat.round'); expect(L.aktiv(two.state)?.used).toMatchObject({ reaktion: false, legendaer: 0 });
    expect(L.voriger(two.state).state).toMatchObject({ round: 1, turn: 2 });
  });
  it('durations run down at the end of the own turn', () => {
    let s = L.setzeZustand(st([c('a', { initiative: 15 }), c('b')]), 'a', 'vergiftet', 1).state;
    const r = L.naechster(s); expect(L.finde(r.state, 'a')!.conditions).toEqual([]); expect(typen(r)).toContain('creature.condition');
    s = L.setzeZustand(s, 'b', 'blind', 2).state; expect(L.finde(L.naechster(s).state, 'b')!.conditions[0].rounds).toBe(2);
    expect(L.finde(L.naechster(s, 0, { dauern: false }).state, 'a')!.conditions).toHaveLength(1);
  });
  it('waves join at their round, or only as a hint', () => {
    const s = st([c('a')], { reserve: [{ wave: 2, round: 2, combatants: [c('w', { initiative: 20 })] }] });
    const r = L.naechster(s); expect(ids(r.state)).toBe('wa'); expect(L.aktiv(r.state)?.id).toBe('w'); expect(r.state.reserve).toEqual([]);
    const q = L.naechster(s, 0, { wellen: false }); expect(ids(q.state)).toBe('a'); expect(q.hints[0].art).toBe('welle');
  });
  it('pause does not count', () => { const s = L.starte(st([c('a')], { status: 'vorbereitung' }), 1000).state; const p = L.fortsetze(L.pausiere(s, 5000), 9000); expect(L.laufzeit(p, 10000)).toBe(5000); expect(L.zugzeit(p, 10000)).toBe(5000); });
});
describe('Schaden', () => {
  it('temporary hit points first', () => expect(L.finde(L.schaden(st([c('a', { tempHp: 5 })]), 'a', 8).state, 'a')).toMatchObject({ hp: 17, tempHp: 0 }));
  it('resistance, vulnerability, immunity per part', () => {
    const x = c('a', { resist: ['feuer'], vulnerable: ['kaelte'], immune: ['gift'] });
    expect(L.vorschau(x, [{ betrag: 9, typ: 'feuer' }, { betrag: 3, typ: 'kaelte' }, { betrag: 50, typ: 'gift' }]).betrag).toBe(10);
    expect(L.vorschau(c('b', { resist: ['feuer'], vulnerable: ['feuer'] }), [{ betrag: 9, typ: 'feuer' }]).betrag).toBe(8);
    expect(L.vorschau(x, [{ betrag: 9, typ: 'feuer' }], { halb: true }).betrag).toBe(2);
  });
  it('defeat sends xp, cr and boss', () => { const r = L.schaden(st([c('a', { xp: 50, cr: 0.25, boss: true })]), 'a', 99); expect(typen(r)).toEqual(['creature.damaged', 'creature.defeated']); expect(r.events[1].payload).toMatchObject({ xp: 50, cr: 0.25, boss: true }); });
  it('concentration DC: half the damage, 10 to 30', () => { expect([5, 22, 100].map(L.konzentrationsSG)).toEqual([10, 11, 30]); expect(L.schaden(st([held('h', { hp: 60, maxHp: 60, concentration: 'Segnen' })]), 'h', 30).hints[0]).toMatchObject({ art: 'konzentration', sg: 15 }); });
  it('heroes fall, bleed and die', () => {
    let r = L.schaden(st([held('h')]), 'h', 25); expect(L.finde(r.state, 'h')).toMatchObject({ hp: 0 }); expect(L.finde(r.state, 'h')!.dead).toBeFalsy(); expect(L.finde(r.state, 'h')!.conditions.map((z) => z.id)).toContain('bewusstlos');
    r = L.schaden(r.state, 'h', 3, { krit: true }); expect(L.finde(r.state, 'h')!.deathSaves!.fail).toBe(2);
    r = L.schaden(r.state, 'h', 3); expect(L.finde(r.state, 'h')!.dead).toBe(true); expect(typen(r)).toContain('creature.defeated');
    expect(L.finde(L.schaden(st([held('h')]), 'h', 40).state, 'h')!.dead).toBe(true);
  });
  it('healing wakes up and caps at the maximum', () => { const s = L.schaden(st([held('h')]), 'h', 20).state, r = L.heile(s, 'h', 99); expect(L.finde(r.state, 'h')).toMatchObject({ hp: 20, deathSaves: { success: 0, fail: 0 } }); expect(L.finde(r.state, 'h')!.conditions.map((z) => z.id)).not.toContain('bewusstlos'); });
  it('temporary hit points do not add up', () => expect(L.finde(L.tempTp(st([c('a', { tempHp: 8 })]), 'a', 5).state, 'a')!.tempHp).toBe(8));
});
describe('Rettungswürfe gegen den Tod', () => {
  const s = st([held('h', { hp: 0 })]);
  it('20 wakes, 1 counts twice, three successes are stable', () => {
    expect(L.finde(L.todeswurf(s, 'h', 20).state, 'h')!.hp).toBe(1); expect(L.finde(L.todeswurf(s, 'h', 1).state, 'h')!.deathSaves!.fail).toBe(2);
    let x = s; for (let i = 0; i < 3; i++) x = L.todeswurf(x, 'h', 12).state; expect(L.finde(x, 'h')!.stable).toBe(true);
  });
});
describe('Zustände, Moral, Ende', () => {
  it('incapacity ends concentration', () => expect(L.finde(L.setzeZustand(st([c('a', { concentration: 'Netz' })]), 'a', 'gelaehmt').state, 'a')!.concentration).toBeNull());
  it('the longer duration counts', () => { let s = L.setzeZustand(st([c('a')]), 'a', 'blind', 3).state; s = L.setzeZustand(s, 'a', 'blind', 1).state; expect(L.finde(s, 'a')!.conditions).toMatchObject([{ rounds: 3 }]); });
  it('morale sinks with wounds, losses and a fallen leader', () => { const s = st([c('a', { hp: 4, morale: 80 }), c('b', { dead: true, boss: true })]); expect(L.moral(s, s.combatants.find((x) => x.id === 'a')!).wert).toBe(20); });
  it('summary shares the xp', () => { const s = st([held('h'), held('i'), c('a', { dead: true, xp: 101 }), c('b', { xp: 500 })]); expect(L.bilanz(s)).toMatchObject({ xp: 101, jeHeld: 50 }); expect(L.entschieden(s)).toBeNull(); });
  it('ends once', () => { const r = L.beende(st([c('a')]), true); expect(typen(r)).toEqual(['combat.ended']); expect(L.beende(r.state, true).events).toEqual([]); });
});
describe('Kluge Gegner', () => {
  const biss = { name: 'Biss', text: '', attack: { bonus: 5 }, damage: [{ dice: '2d6', type: 'stich' as const }] }, klauen = { name: 'Klauen', text: '', attack: { bonus: 5 }, damage: [{ dice: '1d6', type: 'hieb' as const }] };
  it('reads multiattack texts', () => expect(mehrfach({ actions: [{ name: 'Mehrfachangriff', text: 'Dann führt er drei Angriffe aus: einen Biss- und zwei Klauenangriffe.' }, biss, klauen] }).map((x) => [x.action.name, x.count])).toEqual([['Biss', 1], ['Klauen', 2]]));
  it('tactical foes break concentration, tricky ones hunt the weak', () => {
    const s = st([c('a', { behaviour: 'taktisch' }), held('h', { concentration: 'Segnen' }), held('i', { hp: 3 })]), a = s.combatants.find((x) => x.id === 'a')!;
    expect(rat(s, a, { actions: [biss] })?.zielId).toBe('h'); expect(rat(s, { ...a, behaviour: 'hinterhaeltig' }, { actions: [biss] })?.zielId).toBe('i');
  });
  it('advantage and crit dice', () => { expect(vorteil(c('a'), c('b', { conditions: [{ id: 'liegend' }] })).mode).toBe('vorteil'); expect(vorteil(c('a'), c('b', { conditions: [{ id: 'liegend' }] }), true).mode).toBe('nachteil'); expect(kritisch('2d6+d4+3')).toBe('4d6+2d4+3'); });
});
