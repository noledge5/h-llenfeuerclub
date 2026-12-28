import { describe, expect, it } from 'vitest';
import { afterDeck, groups, headsOn, seedOf, specOf, spread } from './decks';
import { type Duel, partyOf } from './gefecht';
import { freshShip } from './schiff';

const duel = (): Duel => ({ round: 2, range: 0, ours: { ...partyOf('Hilde', { ...freshShip('segler'), crew: 30 }), morale: 70 }, theirs: { ...partyOf('Piraten', { ...freshShip('segler'), crew: 45 }), morale: 70 }, log: [], deeds: [] });
describe('An Deck', () => {
  it('teilt eine Mannschaft in höchstens acht Gruppen', () => { expect(groups(45)).toEqual([6, 6, 6, 6, 6, 5, 5, 5]); expect(groups(3)).toEqual([1, 1, 1]); expect(groups(0)).toEqual([]); for (const n of [1, 7, 8, 9, 150]) expect(groups(n).reduce((a, b) => a + b, 0)).toBe(n); });
  it('verteilt Verluste und Rückkehrer', () => { const g = [{ hp: 6, max: 6 }, { hp: 2, max: 6 }, { hp: 5, max: 5 }]; expect(spread(g, 8)).toEqual([6, 2, 0]); expect(spread(g, 7)).toEqual([6, 1, 0]); expect(spread(g, 15)).toEqual([6, 4, 5]); expect(spread(g, 99)).toEqual([6, 6, 5]); });
  it('zählt nur, wer noch steht und zur Mannschaft gehört', () => { expect(headsOn([{ bord: 'ours', hp: 5 }, { bord: 'ours', hp: 4, dead: true }, { bord: 'theirs', hp: 3 }, { hp: 40 }, { bord: 'theirs', hp: -2 }])).toEqual({ ours: 5, theirs: 3 }); });
  it('Verluste kosten Kampfgeist, ein leeres Deck entscheidet', () => {
    const b = afterDeck(duel(), { ours: 24, theirs: 20 }); expect([b.ours.crew, b.theirs.crew, b.over]).toEqual([24, 20, null]); expect(b.ours.morale).toBe(58); expect(b.theirs.morale).toBe(37); expect(b.log[0]).toContain('Hilde verliert 6 Leute');
    expect(afterDeck(duel(), { ours: 29, theirs: 0 }).over).toBe('gekapert'); expect(afterDeck(duel(), { ours: 0, theirs: 1 }).over).toBe('geentert'); expect(afterDeck(duel(), { ours: 29, theirs: 45 }).log[0]).toContain('verliert eine Person');
  });
  it('dasselbe Schiff hat immer denselben Grundriss', () => { const d = { ...freshShip('kriegsschiff'), guns: [{ id: 'kanone', count: 3 }], hull: 250, cargo: [{ id: 'a', name: 'Rum', tons: 100, value: 1 }] }, s = specOf('abc', d); expect(s.seed).toBe(seedOf('abc')); expect(s.guns).toEqual(['kanone', 'kanone', 'kanone']); expect(s.hull).toBe(0.5); expect(s.load).toBeCloseTo(0.625); expect(s.danger).toBe(false); });
});
