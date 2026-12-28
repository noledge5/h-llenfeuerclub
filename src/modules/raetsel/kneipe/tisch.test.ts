import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db } from '@/core/db';
import { setRandom } from '@/core/dice';
import type { Id } from '@/core/types';
import { GAMES, type GameId, RULES, type Seat } from './regeln';
import { balance, book, broke, due, editTable, endOf, goOn, loadTable, movedTable, openTable, playMove, publicGame, resultText, startTable, stakeText, type Table, takeBack, turnOf } from './tisch';
import { blockValues, valuesOf } from './werte';

const seat = (id: string, o: Partial<Seat> = {}): Seat => ({ id, name: id.toUpperCase(), auto: false, mut: '1', bonus: 3, guard: 12, ...o });
const four = [seat('a', { entityId: 'ha', hero: true }), seat('b', { entityId: 'hb', hero: true }), seat('c', { auto: true, mut: '2' }), seat('d', { auto: true })];
const table = (game: GameId, seats = four, gold = 5): Table => openTable({ campaignId: 'c', game, seats: seats.slice(0, RULES[game].seats[1]), stake: { gold, text: '' } });

describe('am Tisch', () => {
  it('ohne Zutun spielen nur die Gäste, und jedes Spiel kommt mit ihnen ans Ende', () => {
    for (const { id } of GAMES) { let t = table(id, four.map((s) => ({ ...s, auto: true }))), i = 0; while (!endOf(t)) { const d = due(t); if (!d || ++i > 3000) throw new Error(`${id} steht still`); expect(d.ms).toBeGreaterThan(300); t = d.run()!.t; } expect(due(t)).toBe(null); expect(resultText(t)).toMatch(/:/); expect(t.past.length).toBeLessThanOrEqual(24); }
    const t = table('auge'); expect(turnOf(t)).toEqual(['a']); expect(due(t)).toBe(null); expect(movedTable(t, 'b', { t: 'wurf' })).toBe(null); expect(movedTable(t, 'a', 'wurf')).toBe(null); expect(movedTable(t, 'a', null)).toBe(null);
  });
  it('was verborgen ist, sieht nur der eigene Platz', () => {
    const t = table('becher'); t.s.dice = { a: [1, 2, 2, 6], b: [3, 3, 4, 4], c: [5, 5, 5, 5], d: [6, 6, 6, 1] };
    const mine = publicGame(t, 'ha')!, all = publicGame(t)!; expect(mine.me).toBe('a'); expect(mine.board.mine).toEqual([1, 2, 2, 6]); expect(all.board.mine).toBe(null); for (const x of [mine, all]) expect(JSON.stringify(x)).not.toMatch(/3,3,4,4|5,5,5,5|6,6,6,1|"auto"|"mut"|"bonus"|"guard"|"past"|entityId/);
    expect(publicGame(t, 'fremd')!.me).toBe(null); expect(publicGame(null)).toBe(null);
    const n = movedTable(table('narr'), 'a', { t: 'karte', k: 6 })!.t; expect(JSON.stringify(publicGame(n, 'hb'))).not.toMatch(/König|"played"|"deck"|"hands"/); expect(publicGame(n, 'hb')!.board.hand).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const arm = movedTable(table('arm'), 'a', { t: 'alles' })!.t; expect(JSON.stringify(publicGame(arm, 'hb'))).not.toContain('alles'); expect(publicGame(arm, 'ha')!.board.mine).toBe('alles');
  });
  it('Topf und Quote', () => {
    const t = table('auge'); expect(balance(t)).toEqual([]); t.s.over = true; expect(balance(t).map((r) => r.gold)).toEqual([15, -5, -5, -5]); expect(stakeText(t)).toBe('5 GM'); expect(stakeText({ stake: { gold: 2.5, text: 'den Abwasch' } })).toBe('2,5 GM und den Abwasch');
    const s = table('suppe', four.slice(0, 3), 1); s.s.over = ['a', 'b']; expect(balance(s).map((r) => r.gold)).toEqual([0.5, 0.5, -1]); expect(resultText(s)).toBe('Höllensuppe: A und B gewinnen gegen C.');
    const r = table('rennen'); r.s = { ...r.s, bets: { a: 0, b: 1, c: 2, d: 0 }, first: 0 }; expect(balance(r).map((x) => x.gold)).toEqual([7.5, -5, -5, 7.5]); r.s.first = 4; expect(endOf(r)).toEqual([]); expect(balance(r).every((x) => x.gold === -5)).toBe(true); expect(resultText(r)).toMatch(/Wirt behält/);
  });
});
describe('in der Datenbank', () => {
  let c: Id; const coins = async (id: Id) => ((await db.entities.get(id))!.data as any).coins;
  beforeEach(async () => { await db.entities.clear(); await db.kv.clear(); c = (await createEntity('campaign', { name: 'K' })).id; await createEntity('character', { id: 'ha', name: 'Mira', campaignId: c, data: { coins: { gm: 10, sm: 5, km: 0 } } as any }); await createEntity('character', { id: 'hb', name: 'Borin', campaignId: c, data: { coins: { gm: 3, sm: 0, km: 0 } } as any }); });
  const end = async (gold: number) => { const t = await startTable({ campaignId: c, game: 'auge', seats: four, stake: { gold, text: '' } }); await editTable(c, t.id, (x) => ({ s: { ...x.s, pot: 50 } })); await playMove(c, t.id, 'a', { t: 'sichern' }); return t.id; };
  it('Züge zählen einmal, auch wenn zwei Fenster dasselbe wollen, und lassen sich zurücknehmen', async () => {
    setRandom(() => 0.5); const t = await startTable({ campaignId: c, game: 'auge', seats: four, stake: { gold: 1, text: '' } }); await playMove(c, t.id, 'a', { t: 'wurf' }); let x = (await loadTable(c))!; expect(x.s.pot).toBe(8); expect(await playMove(c, t.id, 'b', { t: 'wurf' })).toBe(null); expect(await playMove(c, 'alt', 'a', { t: 'wurf' })).toBe(null);
    await playMove(c, t.id, 'a', { t: 'sichern' }); await playMove(c, t.id, 'b', { t: 'wurf' }); await playMove(c, t.id, 'b', { t: 'sichern' }); x = (await loadTable(c))!; const both = await Promise.all([goOn(c, t.id, x.n), goOn(c, t.id, x.n)]); expect(both.filter(Boolean)).toHaveLength(1);
    await takeBack(c, t.id); const y = (await loadTable(c))!; expect(y.s).toEqual(x.s); expect(y.auto).toBe(false); expect(await goOn(c, t.id, y.n)).toBe(null); expect(await goOn(c, t.id)).toBeTruthy(); setRandom(null);
  });
  it('Gold wandert erst beim Verbuchen, nur einmal und nur ganz', async () => {
    const id = await end(2); expect(await coins('ha')).toMatchObject({ gm: 10 }); expect(await book(c, id)).toBe(null); expect(await coins('ha')).toMatchObject({ gm: 16, sm: 5 }); expect(await coins('hb')).toMatchObject({ gm: 1 }); expect(await book(c, id)).toMatch(/schon verbucht/); expect(await takeBack(c, id)).toBe(null);
    const more = await end(5); expect(await book(c, more)).toBe('B hat nicht genug Gold dabei.'); expect(await coins('ha')).toMatchObject({ gm: 16 }); expect((await loadTable(c))!.booked).toBeFalsy();
    expect(broke(four, 4, (await db.entities.toArray()).filter((e) => e.kind === 'character'))).toEqual(['Borin']);
  });
  it('Werte vom Bogen und aus dem Bestiarium', async () => {
    await createEntity('character', { id: 'hc', name: 'Thora', campaignId: c, data: { classes: [{ id: 'kaempfer', name: 'Kämpfer', level: 1, hitDie: 10 }], abilities: { str: 16, dex: 12, con: 14, int: 8, wis: 10, cha: 8 }, skills: { athletik: 1 }, saves: ['str', 'con'] } as any });
    expect((await valuesOf('arm', 'hc')).bonus).toBeGreaterThanOrEqual(3); expect((await valuesOf('suppe', 'hc')).bonus).toBeGreaterThanOrEqual(2); expect((await valuesOf('messer', 'hc')).bonus).toBe(5); expect(await valuesOf('arm', null)).toEqual({ bonus: 2, guard: 12 });
    expect(blockValues('arm', { abilities: { str: 18, dex: 10, con: 16, int: 8, wis: 8, cha: 12 }, skills: { athletik: 6 } } as any)).toEqual({ bonus: 6, guard: 11 }); expect(blockValues('suppe', { abilities: { con: 16 } } as any).bonus).toBe(3);
  });
});
