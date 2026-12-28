import { beforeEach, expect, test } from 'vitest';
import { createExample, EXAMPLE_ID, exampleEntities } from '@/beispiel';
import { createEntity, db, updateEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { ITEM_IDS, SPELL_IDS } from '@/beispiel/srd';
import items from '../gegenstaende/srd.json';
import spells from '../zauber/srd.json';
import { copyCampaign, entitiesOf, purgeCampaign, remapEntities, restoreCampaign, trashCampaign } from './kopie';
import { compare } from './unterschied';
import { KEEP, listSnapshots, readSnapshot, rewind, takeSnapshot } from './zeitpunkte';

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });
const count = (rows: Entity[], kind: string) => rows.filter((e) => e.kind === kind).length;

test('Beispiel: jede Referenz und jeder [[Name]] existiert, die Mengen stimmen', () => {
  const rows = exampleEntities(), ids = new Set(rows.map((e) => e.id)), names = new Set(rows.map((e) => e.name.toLowerCase()));
  expect(ids.size).toBe(rows.length);
  expect(rows.every((e) => e.source === 'beispiel' && e.campaignId === EXAMPLE_ID)).toBe(true);
  const text = JSON.stringify(rows);
  expect([...new Set(text.match(/bsp-[\w-]+/g))].filter((x) => !ids.has(x))).toEqual([]);
  expect([...new Set([...text.matchAll(/\[\[([^\]|]+)/g)].map((m) => m[1].toLowerCase()))].filter((n) => !names.has(n))).toEqual([]);
  expect(text).not.toMatch(/[—–]/);
  expect(Object.fromEntries(['scene', 'npc', 'place', 'faction', 'lore', 'event', 'quest', 'tracker', 'character', 'encounter', 'handout', 'session', 'todo', 'shop', 'stronghold', 'ship', 'warrant'].map((k) => [k, count(rows, k)]))).toEqual({ scene: 12, npc: 10, place: 15, faction: 5, lore: 8, event: 8, quest: 6, tracker: 7, character: 5, encounter: 3, handout: 2, session: 4, todo: 6, shop: 3, stronghold: 2, ship: 2, warrant: 2 });
});
test('Beispiel: Verweise in die Bibliothek gibt es dort', () => {
  const lib = new Set([...items, ...spells].map((e: any) => e.id));
  expect([...Object.values(ITEM_IDS), ...Object.values(SPELL_IDS)].filter((x) => !lib.has(x))).toEqual([]);
});
test('Beispiel zweimal laden überschreibt nichts', async () => {
  const a = await createExample(), b = await createExample();
  expect(a).toBe(EXAMPLE_ID);
  expect(b).not.toBe(a);
  const second = (await entitiesOf(b)).map(({ source: _, ...e }) => e);
  expect(second.length).toBe(exampleEntities().length);
  expect(JSON.stringify(second)).not.toContain('bsp-');
});
test('Umschreiben: Werte, Schlüssel, Texte und Adressen, fremde ids bleiben', () => {
  const rows = [
    { id: 'aaaaaaaaaaaa', campaignId: 'cccccccccccc', links: [{ to: 'bbbbbbbbbbbb', rel: 'x' }], body: 'Siehe #/m/welt/bbbbbbbbbbbb.', data: { pos: { bbbbbbbbbbbb: 1 }, lib: 'srd-ding-seil', deep: [{ to: ['bbbbbbbbbbbb'] }] } },
    { id: 'bbbbbbbbbbbb', campaignId: 'cccccccccccc', links: [], data: {} }, { id: 'cccccccccccc', campaignId: 'cccccccccccc', links: [], data: {} },
  ] as any[];
  let n = 0;
  const { entities: [a, b, c] } = remapEntities(rows, () => `neu-${++n}-xxxx`);
  expect(a.campaignId).toBe(c.id);
  expect(a.links[0].to).toBe(b.id);
  expect(a.body).toBe(`Siehe #/m/welt/${b.id}.`);
  expect(a.data).toEqual({ pos: { [b.id]: 1 }, lib: 'srd-ding-seil', deep: [{ to: [b.id] }] });
  expect(rows[0].links[0].to).toBe('bbbbbbbbbbbb');
});
test('Kopie und Zeitlinie sind eigenständig', async () => {
  const id = await createExample();
  await db.kv.put({ key: `schirm:${id}`, value: { pin: 'bsp-npc-oda' } });
  const copy = await copyCampaign(id, { name: 'Zweite Gruppe' }), branch = await copyCampaign(id, { name: 'Was wäre wenn', branch: true });
  const rows = await entitiesOf(copy);
  expect(JSON.stringify(rows)).not.toContain('bsp-');
  const main = rows.find((e) => e.id === copy)!;
  expect(main.name).toBe('Zweite Gruppe');
  expect(main.data.party.every((p: string) => rows.some((e) => e.id === p && e.kind === 'character'))).toBe(true);
  expect((await db.kv.get(`schirm:${copy}`))?.value.pin).toBe(rows.find((e) => e.name === 'Novizin Oda')!.id);
  expect((await db.entities.get(branch))?.data.parentId).toBe(id);
});
test('Papierkorb: die Kampagne kommt als Ganzes zurück, früher Gelöschtes bleibt gelöscht', async () => {
  const id = await createExample();
  await db.entities.update('bsp-notiz-tisch', { deletedAt: 5 });
  await trashCampaign(id);
  expect((await entitiesOf(id)).every((e) => e.deletedAt)).toBe(true);
  await restoreCampaign(id);
  expect((await entitiesOf(id)).filter((e) => e.deletedAt).map((e) => e.id)).toEqual(['bsp-notiz-tisch']);
  await takeSnapshot(id, 'hand', 'x');
  await purgeCampaign(id);
  expect(await db.entities.count()).toBe(0);
  expect(await db.kv.count()).toBe(0);
});
test('Zeitpunkte: vergleichen, zurückspulen, höchstens 15', async () => {
  const id = await createExample(), snap = (await takeSnapshot(id, 'hand', 'Vorher'))!;
  await updateEntity('bsp-tracker-ritual', { data: { value: 9 } });
  await db.entities.delete('bsp-npc-wanda');
  const extra = await createEntity('note', { name: 'Neu', campaignId: id });
  const d = compare((await readSnapshot(id, snap.id))!, await entitiesOf(id));
  expect(d.added.map((e) => e.name)).toEqual(['Neu']);
  expect(d.removed.map((e) => e.name)).toEqual(['Wanda Kesselflick']);
  expect(d.changed.map((c) => [c.after.name, c.fields[0].label, c.fields[0].before, c.fields[0].after])).toEqual([['Ritual der Kultisten', 'Wert', '7', '9']]);
  await rewind(id, snap.id);
  expect((await db.entities.get('bsp-tracker-ritual'))!.data.value).toBe(7);
  expect(await db.entities.get('bsp-npc-wanda')).toBeTruthy();
  expect(await db.entities.get(extra.id)).toBeUndefined();
  for (let i = 0; i < KEEP + 3; i++) await takeSnapshot(id, 'hand', `Nr. ${i}`);
  expect((await listSnapshots(id)).length).toBe(KEEP);
  expect(await db.kv.count()).toBe(KEEP * 2);
});
