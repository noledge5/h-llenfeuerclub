import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db, getSetting } from '@/core/db';
import type { Entity } from '@/core/types';
import { ANTRAEGE } from './boot';
import { werte } from './projektion';
import type { Antrag } from './tat';
import { bestaetige, entscheide, tuTat, verwirf } from './taten';

const zauber = (id: string, data: object) => createEntity('spell', { id, name: id, visibility: 'players', data: { level: 1, castingTime: '1 Aktion', range: '18 m', duration: 'Sofort', components: {}, damage: [{ dice: '1d8', type: 'kaelte' }], save: 'con', halfOnSave: true, ...data } as any });
let held: Entity<'character'>, kampf: Entity<'combat'>;
const los = async (w: object, sichtbar = ['g', 'h']) => { const h = (await db.entities.get(held.id)) as Entity<'character'>; return tuTat({ a: 'tat', id: 'Frost', ziele: ['g'], stufe: 1, ...w } as any, { von: 'p', held: h, werte: werte(h, new Map()), kampf: (await db.entities.get(kampf.id)) as Entity<'combat'>, sichtbar: new Set(sichtbar) }); };
const liste = () => getSetting<Antrag[]>(ANTRAEGE, []), bogen = async () => ((await db.entities.get(held.id)) as Entity<'character'>).data, tp = async (id: string) => ((await db.entities.get(kampf.id)) as Entity<'combat'>).data.combatants.find((c) => c.id === id)!.hp;
beforeEach(async () => {
  await db.entities.clear(); await db.kv.clear(); await zauber('Frost', {}); await zauber('Bann', { concentration: true });
  held = await createEntity('character', { name: 'Mira', data: { classes: [{ id: 'magier', name: 'Magierin', level: 3, hitDie: 6 }], hp: 10, maxHp: 10, concentration: 'Licht', abilities: { str: 8, dex: 14, con: 12, int: 16, wis: 10, cha: 10 }, spells: [{ spellId: 'Frost', name: 'Frost', level: 1, prepared: true }, { spellId: 'Bann', name: 'Bann', level: 1, prepared: true }] } as any });
  const b = { tempHp: 0, conditions: [], used: {}, concentration: null, ac: 12 };
  kampf = await createEntity('combat', { name: 'Kampf', data: { status: 'laeuft', round: 1, turn: 0, mapId: null, log: [], combatants: [{ ...b, id: 'h', name: 'Mira', kind: 'character', side: 'held', entityId: held.id, initiative: 9, hp: 10, maxHp: 10 }, { ...b, id: 'g', name: 'Goblin', kind: 'monster', side: 'gegner', initiative: 5, hp: 40, maxHp: 40 }] } as any });
});
describe('Taten: Die Spielleitung hat das letzte Wort', () => {
  it('wartet auf das Ja und zählt es nur einmal', async () => {
    expect(await los({})).toBeNull(); let [a] = await liste(); expect(await tp('g')).toBe(40); expect((await bogen()).slotsUsed[1]).toBe(1);
    await entscheide(a, 'g', true); [a] = await liste(); await Promise.all([bestaetige(a, 7), bestaetige(a, 7)]); expect(await tp('g')).toBe(33);
    await verwirf(a); expect((await bogen()).slotsUsed[1]).toBe(1); // too late to take it back this way
  });
  it('nimmt alles zurück: Zauberplatz und Konzentration', async () => {
    await los({ id: 'Bann' }); expect((await bogen()).concentration).toBe('Bann'); const [a] = await liste(); await Promise.all([verwirf(a), verwirf(a)]);
    const d = await bogen(); expect([d.slotsUsed[1], d.concentration, await tp('g')]).toEqual([0, 'Licht', 40]);
  });
  it('weist ab, was nicht geht, und verbraucht dabei nichts', async () => {
    expect(await los({ ziele: ['g'] }, ['h'])).toMatch(/Ziel/); expect(await los({ id: 'Feuerball' })).toMatch(/Bogen/); expect(await los({ stufe: 9 })).toMatch(/Zauberplatz/);
    expect(await liste()).toHaveLength(0); expect((await bogen()).slotsUsed?.[1] ?? 0).toBe(0);
  });
});
