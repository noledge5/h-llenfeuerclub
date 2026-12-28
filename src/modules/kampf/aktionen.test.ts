import { beforeEach, describe, expect, it } from 'vitest';
import { on } from '@/core/bus';
import { createEntity, db, updateEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { bereiteKampf, gleicheAb, rueckgaengig, tu, UNDO_MAX, verteile, plaetzeUm } from './aktionen';
import { nachRettung } from './aktionswerte';
import * as L from './logik';

const get = async (id: string) => (await db.entities.get(id)) as Entity<any>;
describe('Kampf in der Datenbank', () => {
  beforeEach(async () => { await db.entities.clear(); await db.versions.clear(); });
  const bau = async () => {
    const camp = await createEntity('campaign', { id: 'c1', name: 'K', campaignId: 'c1' });
    const held = await createEntity('character', { name: 'Mira', campaignId: 'c1', data: { hp: 12, maxHp: 12 } });
    const m = await createEntity('monster', { name: 'Goblin', data: { hp: 7, cr: 0.25, xp: 50 } });
    const map = await createEntity('map', { name: 'Karte', campaignId: 'c1' });
    const enc = await createEntity('encounter', { name: 'Hinterhalt', campaignId: 'c1', data: { mapId: map.id, foes: [{ id: 'f', monsterId: m.id, count: 2, hidden: true }, { id: 'g', monsterId: m.id, count: 1, wave: 2 }], placements: [{ foeId: 'f', n: 1, x: 4.5, y: 6.5 }], waves: [{ n: 2, round: 3 }] } });
    const k = await bereiteKampf({ campaignId: camp.id, encounter: enc, gegner: enc.data.foes, party: [held.id], mapId: map.id });
    return { held, map, k };
  };
  it('builds foes, waves and figures', async () => {
    const { k, map } = await bau();
    expect(k.data.combatants.map((c) => c.name).sort()).toEqual(['Goblin 1', 'Goblin 2', 'Mira']); expect(k.data.reserve).toMatchObject([{ wave: 2, round: 3 }]); expect(k.data.reserve![0].combatants[0].name).toBe('Goblin 3');
    const t = (await get(map.id)).data.tokens; expect(t).toHaveLength(3); expect(t.find((x: any) => x.name === 'Goblin 2')).toMatchObject({ x: 4.5, y: 6.5, hidden: true, side: 'gegner' });
  });
  it('gathers the party around its place, on free cells only', async () => {
    const pl = plaetzeUm({ x: 0.5, y: 0.5 }, 4, [{ x: 1.5, y: 0.5 }], 10, 10); expect(pl).toHaveLength(4); expect(pl[0]).toEqual([0.5, 0.5]); expect(pl).not.toContainEqual([1.5, 0.5]); expect(pl.every(([x, y]) => x > 0 && y > 0)).toBe(true);
    const { map, held } = await bau(); await updateEntity<'map'>(map.id, { data: { tokens: [] } }); const m = await createEntity('encounter', { name: 'Tor', campaignId: 'c1', data: { mapId: map.id, foes: [], heroStart: { x: 7.5, y: 3.5 } } });
    await bereiteKampf({ campaignId: 'c1', encounter: m, gegner: [], party: [held.id], mapId: map.id }); expect((await get(map.id)).data.tokens).toMatchObject([{ name: 'Mira', x: 7.5, y: 3.5 }]);
  });
  it('writes through to character and token, undo takes it back', async () => {
    const { k, held, map } = await bau();
    const heard: string[] = []; const off = on('*', (_p, m) => heard.push(m.type));
    const mira = k.data.combatants.find((c) => c.name === 'Mira')!, gob = k.data.combatants.find((c) => c.name === 'Goblin 1')!;
    await tu(k.id, (s) => L.schaden(s, mira.id, 5)); await tu(k.id, (s) => L.schaden(s, gob.id, 9)); off();
    expect((await get(held.id)).data.hp).toBe(7); expect((await get(map.id)).data.tokens.find((t: any) => t.id === gob.tokenId)).toMatchObject({ hp: 0, dead: true }); expect(heard).toEqual(['creature.damaged', 'creature.damaged', 'creature.defeated']);
    await rueckgaengig(k.id); await rueckgaengig(k.id);
    expect((await get(held.id)).data.hp).toBe(12); expect((await get(map.id)).data.tokens.find((t: any) => t.id === gob.tokenId)).toMatchObject({ hp: 7, dead: false }); expect(await rueckgaengig(k.id)).toBe(false);
  });
  it('takes over changes of the character sheet', async () => { const { k, held } = await bau(); await updateEntity(held.id, { data: { hp: 3 } }); await gleicheAb(k.id); expect((await get(k.id)).data.combatants.find((c: any) => c.name === 'Mira').hp).toBe(3); });
  it('keeps the last 30 steps', async () => { const { k } = await bau(); for (let i = 0; i < UNDO_MAX + 5; i++) await tu(k.id, (s) => L.notiere(s, String(i))); expect(await db.versions.where('entityId').equals(k.id).count()).toBe(UNDO_MAX); });
  it('hands out the rewards', async () => { const { k, held } = await bau(); const item = await createEntity('item', { name: 'Trank' }); await verteile(k.id, { xp: 50, helden: [held.id], gold: 20, gegenstaende: [{ itemId: item.id, characterId: held.id }] }); expect((await get(held.id)).data).toMatchObject({ xp: 50, inventory: [{ name: 'Trank' }] }); expect((await get('c1')).data.gold).toBe(20); });
});

describe('Schaden nach einem Rettungswurf', () => {
  it('ganz, halb oder gar nicht', () => {
    expect(nachRettung(9, 'misslungen', true)).toBe(9); expect(nachRettung(9, 'geschafft', true)).toBe(4); expect(nachRettung(9, 'geschafft')).toBe(0); expect(nachRettung(9, 'offen', true)).toBe(0);
  });
});
