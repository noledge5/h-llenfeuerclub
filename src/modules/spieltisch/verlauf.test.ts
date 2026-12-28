import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEntity, db } from '@/core/db';
import { hit, setConditions } from './aktionen';
import { redo, undo } from './verlauf';
import { lookOf } from './zeichnen';

const tok = async (map: string) => (await db.entities.get(map))!.data.tokens[0];
describe('Trefferpunkte im Verlauf', () => {
  beforeEach(async () => { await db.entities.clear(); });
  const setup = async () => {
    const h = await createEntity('character', { name: 'Thora', data: { hp: 30, maxHp: 30, tempHp: 4 } as any });
    const m = await createEntity('map', { name: 'Karte', data: { tokens: [{ id: 't', name: 'Thora', x: 1, y: 1, size: 1, side: 'held', entityId: h.id, hp: 30, maxHp: 30 }] } as any });
    return { h: h.id, m: m.id };
  };
  it('nimmt Schaden auf Karte und Bogen zurück, auch die temporären TP', async () => {
    const { h, m } = await setup();
    await hit(m, 't', -10);
    expect((await tok(m)).hp).toBe(24); expect((await db.entities.get(h))!.data).toMatchObject({ hp: 24, tempHp: 0 });
    expect(await undo(m)).toBe('Thora: −10 TP');
    expect((await tok(m)).hp).toBe(30); expect((await db.entities.get(h))!.data).toMatchObject({ hp: 30, tempHp: 4 });
    await redo(m);
    expect((await tok(m)).hp).toBe(24);
  });
  it('lässt stehen, was inzwischen anderswo geschah', async () => {
    const { m } = await setup();
    await hit(m, 't', -14); // 20 left
    const e = (await db.entities.get(m))!; e.data.tokens[0].hp = 15; await db.entities.put(e);
    await undo(m);
    expect((await tok(m)).hp).toBe(25);
  });
  it('nimmt Zustände zurück', async () => {
    const { h, m } = await setup();
    await setConditions(m, await tok(m), 'vergiftet');
    expect((await db.entities.get(h))!.data.conditions).toHaveLength(1);
    await undo(m);
    expect((await tok(m)).conditions).toEqual([]); expect((await db.entities.get(h))!.data.conditions).toHaveLength(0);
  });
});
describe('Aussehen', () => {
  it('folgt Wunden und Zuständen', () => {
    expect(lookOf({ hp: 9, maxHp: 10 }).wound).toBe(0);
    expect(lookOf({ hp: 5, maxHp: 10 }).wound).toBe(1);
    expect(lookOf({ hp: 0, maxHp: 10 })).toMatchObject({ wound: 2, down: true, lying: true });
    expect(lookOf({ hurt: 0 })).toMatchObject({ wound: 2, down: false }); // players know quarters only: nearly down is not down
    expect(lookOf({ hp: 0, maxHp: 10, dead: true }).lying).toBeFalsy();
  });
});
