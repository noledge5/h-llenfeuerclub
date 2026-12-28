import { describe, expect, it } from 'vitest';
import { drawTrip, TRIPS } from './fahrt';
import { afterDuel, duel, type Duel, ESCAPED, foeOrder, FOES, lootOf, partyOf, volley } from './gefecht';
import { publicShip } from './public';
import { applyShipFx, craft, CRAFT, daysFor, freshShip, gun, kmPerDay, monthsDue, repairCost, valuesOf } from './schiff';

const dice = (n = 1) => { let x = n * 7919; const next = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; const die = (s: number) => 1 + Math.floor(next() * s); return { get ours() { return die(20); }, get theirs() { return die(20); }, die }; };
const start = (type = 'segler', foe = FOES[1], range = 3): Duel => { const a = freshShip(type), t = { ...freshShip(foe.type), crew: foe.crew, skill: foe.skill, guns: foe.guns, refits: foe.refits ?? [] }; const b: Duel = { round: 0, range, ours: partyOf('Wir', a), theirs: partyOf(foe.name, t), log: [], deeds: [] }; b.ours.order = 'breitseite'; b.theirs.order = foeOrder(b); return b; };

describe('Schiff', () => {
  it('kennt die Werte aus dem SRD', () => { expect([craft('segler').hull, craft('segler').ac, craft('segler').threshold, craft('luftschiff').ac, craft('galeere').hull]).toEqual([300, 15, 15, 13, 500]); });
  it('wird mit zerfetzten Segeln, wenig Leuten und Übergewicht langsamer', () => {
    const d = freshShip('segler'), v = valuesOf(d).kmh; expect(valuesOf({ ...d, sail: 0 }).kmh).toBeLessThan(v / 2); expect(valuesOf({ ...d, crew: 3 }).kmh).toBeLessThan(v); expect(valuesOf({ ...d, cargo: [{ id: 'x', name: 'Blei', tons: 300, value: 1 }] }).kmh).toBeLessThan(v);
    expect(valuesOf({ ...d, refits: ['sturmtuch', 'eisen'] })).toMatchObject({ kmh: 4, ac: 16, threshold: 20 });
  });
  it('fährt zu Wasser Tag und Nacht, auf der Straße nur bei Licht', () => { expect(kmPerDay(freshShip('segler'))).toBe(77); expect(kmPerDay(freshShip('planwagen'))).toBe(32); expect(kmPerDay(freshShip('segler'), 'sturm')).toBeLessThan(40); expect(daysFor(100, 77)).toBe(2); });
  it('rechnet Heuer und Werft', () => { const d = { ...freshShip('segler'), settled: 10 }; expect([monthsDue(d, 39), monthsDue(d, 40), monthsDue(d, 101), monthsDue({ ...d, state: 'fremd' }, 101)]).toEqual([0, 1, 3, 0]); expect(repairCost(d)).toBe(0); expect(repairCost({ ...d, hull: 100, sail: 50 })).toBeGreaterThan(500); });
  it('nimmt Folgen in Grenzen', () => { const d = applyShipFx({ ...freshShip('kielboot'), voyage: { to: 'X', km: 50, done: 40, aboard: true } }, { hull: -500, mood: 90, km: 80, crew: -99 }); expect([d.hull, d.mood, d.voyage?.done, d.crew]).toEqual([1, 100, 50, 0]); });
});
describe('Fahrt', () => {
  it('hat für jede Art zu reisen genug Ereignisse und zieht keines doppelt', () => { for (const c of CRAFT) { const fit = TRIPS.filter((t) => t.realms.includes(c.realm)); expect(fit.length).toBeGreaterThanOrEqual(10); } let past: string[] = [], n = 0; while (n++ < 10) { const e = drawTrip({ ...freshShip('segler'), past }, 'see', () => (n * 0.37) % 1); expect(past).not.toContain(e.id); past = [e.id, ...past]; } });
  it('lässt immer eine Wahl', () => { expect(TRIPS.every((t) => t.ways.length >= 2)).toBe(true); expect(new Set(TRIPS.map((t) => t.id)).size).toBe(TRIPS.length); });
});
describe('Gefecht', () => {
  it('Treffer unter der Schadensschwelle tun nichts', () => { const b = start(); const v = volley(b.ours, { ...b.theirs, threshold: 999 }, 30, 2, 1, false, () => 10); expect(v.hull).toBe(0); expect(v.shots).toBeGreaterThan(0); });
  it('Geschütze brauchen Hände und Reichweite', () => { const b = start(); expect(volley({ ...b.ours, crew: 2 }, b.theirs, 30, 2, 1, false, () => 10).shots).toBe(0); expect(volley({ ...b.ours, guns: [{ id: 'feuerrohr', count: 3 }] }, b.theirs, 30, 3, 1, false, () => 5).shots).toBe(0); expect(gun('balliste').reach).toBe(3); });
  it('geht nach höchstens vierzig Runden zu Ende, meistens deutlich früher', () => {
    const rounds: number[] = [], ends = new Set<string>();
    for (let i = 1; i <= 60; i++) { const f = FOES[i % 5]; let b = start(['segler', 'langschiff', 'kriegsschiff'][i % 3], f, 3); const d = dice(i); while (!b.over && b.round < 40) { const mirror = foeOrder({ ...b, ours: b.theirs, theirs: b.ours }); b = { ...b, ours: { ...b.ours, order: mirror }, theirs: { ...b.theirs, order: foeOrder(b) } }; b = duel(b, d); } rounds.push(b.round); if (b.over) ends.add(b.over); }
    rounds.sort((a, b) => a - b); expect(rounds[30]).toBeGreaterThanOrEqual(3); expect(rounds[30]).toBeLessThanOrEqual(14); expect(rounds.filter((r) => r >= 40).length).toBeLessThan(6); expect(ends.size).toBeGreaterThanOrEqual(3);
  });
  it('wer schneller ist, entkommt', () => { let b = start('galeere', FOES[0], 3); const d = dice(3); for (let i = 0; i < 8 && !b.over; i++) b = duel({ ...b, ours: { ...b.ours, order: 'fliehen' }, theirs: { ...b.theirs, order: 'naehern' } }, d); expect(b.over).toBe('entkommen'); expect(b.range).toBe(ESCAPED); });
  it('entert nur Seite an Seite', () => { const b = start('langschiff', FOES[0], 3), far = duel({ ...b, ours: { ...b.ours, order: 'entern' }, theirs: { ...b.theirs, order: 'flicken' } }, dice(2)); expect(far.theirs.crew).toBe(b.theirs.crew); const near = duel({ ...b, range: 0, ours: { ...b.ours, order: 'entern' }, theirs: { ...b.theirs, order: 'flicken' } }, dice(2)); expect(near.theirs.crew).toBeLessThan(b.theirs.crew); });
  it('trägt danach Schäden, Verluste und Beute ein', () => { const d = freshShip('segler'), b = { ...start(), round: 5, over: 'gekapert' as const, ours: { ...start().ours, hull: 120, sail: 40.4, crew: 20 } }, n = afterDuel(d, b); expect([n.hull, n.sail, n.battle]).toEqual([120, 40, null]); expect(n.crew).toBeGreaterThan(20); expect(n.crew).toBeLessThan(d.crew); expect(n.mood).toBeGreaterThan(d.mood); expect(lootOf(b)).toBeGreaterThan(100); });
  it('der Gegner flieht, wenn es schlecht steht', () => { const b = start(); expect(foeOrder({ ...b, theirs: { ...b.theirs, hull: 30 } })).toBe('fliehen'); expect(foeOrder({ ...b, theirs: { ...b.theirs, fire: 3 } })).toBe('flicken'); });
});
describe('Was Spielende sehen', () => {
  it('zeigt Löcher, keine Zahlen, und nichts vom Gegner', () => {
    const d = { ...freshShip('segler'), hull: 70, notes: 'GEHEIM', battle: { ...start(), log: ['GEHEIM'], theirs: { ...start().theirs, name: 'GEHEIM' } }, cargo: [{ id: 'x', name: 'GEHEIM', tons: 1, value: 9 }] };
    const v = publicShip({ id: 's', kind: 'ship', name: 'Hilde', secret: 'GEHEIM', data: d } as any); expect(JSON.stringify(v)).not.toContain('GEHEIM'); expect(v?.place).toBe('gefecht'); expect(v?.foe?.type).toBe('segler'); expect(JSON.stringify(v)).not.toContain('crew');
  });
});
