import { beforeEach, expect, test } from 'vitest';
import { createExample } from '@/beispiel';
import { createEntity, db, updateEntity } from '@/core/db';
import { collect, importBackup, preview, readBackup, toJsonFile, toZip, unusedAssets, wins } from './sicherung';
import { strToU8 } from 'fflate';

beforeEach(async () => { await Promise.all(db.tables.map((t) => t.clear())); });
const picture = (id: string, bytes: number[]) => db.assets.put({ id, name: id, type: 'image/png', size: bytes.length, blob: new Blob([new Uint8Array(bytes)], { type: 'image/png' }), tags: [], createdAt: 1 });
const wipe = () => Promise.all(db.tables.map((t) => t.clear()));

test('ZIP: hin und zurück mit Bildern, Protokoll und eigenen Bibliothekseinträgen', async () => {
  const id = await createExample();
  await picture('bild-eins-01', [1, 2, 3, 250]); await picture('bild-fremd-1', [9]);
  await updateEntity('bsp-npc-oda', { image: 'bild-eins-01', data: { raster: new Uint8Array([7, 8]) } });
  await createEntity('item', { id: 'eigen-ding-1', name: 'Eigenes', source: 'eigen' });
  await updateEntity('bsp-held-falk', (e: any) => { e.data.inventory.push({ id: 'x', itemId: 'eigen-ding-1', name: 'Eigenes', qty: 1 }); });
  await db.log.add({ at: 1, campaignId: id, type: 'dice.rolled' });
  const before = await db.entities.orderBy('id').toArray(), zip = toZip(await collect(id));
  await wipe();
  const b = readBackup(zip), p = await preview(b);
  expect([p.assets, p.fresh, p.conflicts.length, p.campaigns[0].exists]).toEqual([1, before.length, 0, false]);
  await importBackup(b, 'merge');
  expect(await db.entities.orderBy('id').toArray()).toEqual(JSON.parse(JSON.stringify(before), (_, v) => v).map((e: any) => (e.id === 'bsp-npc-oda' ? { ...e, data: { ...e.data, raster: new Uint8Array([7, 8]) } } : e)));
  const a = (await db.assets.get('bild-eins-01'))!;
  expect([a.blob.type, ...new Uint8Array(await a.blob.arrayBuffer())]).toEqual(['image/png', 1, 2, 3, 250]);
  expect(await db.log.count()).toBe(1);
});
test('Zusammenführen: der neuere Stand gewinnt. Ersetzen: wie in der Datei, mit Zeitpunkt davor. Kopie: daneben', async () => {
  const id = await createExample(), b = readBackup(toZip(await collect(null)));
  await updateEntity('bsp-npc-oda', { summary: 'neu hier' });
  await createEntity('note', { id: 'zusatz-notiz', name: 'Zusatz', campaignId: id });
  expect((await preview(b)).conflicts).toMatchObject([{ id: 'bsp-npc-oda', newer: 'hier' }]);
  await importBackup(b, 'merge');
  expect((await db.entities.get('bsp-npc-oda'))!.summary).toBe('neu hier');
  await importBackup(b, 'replace');
  expect((await db.entities.get('bsp-npc-oda'))!.summary).not.toBe('neu hier');
  expect(await db.entities.get('zusatz-notiz')).toBeUndefined();
  expect(await db.kv.where('key').startsWith(`zeitpunkt:${id}`).count()).toBe(1);
  const { campaigns } = await importBackup(readBackup(toZip(await collect(id))), 'copy');
  expect(await db.entities.where('kind').equals('campaign').count()).toBe(2);
  expect((await db.entities.get(campaigns[0]))!.name).toMatch(/Kopie/);
});
test('JSON ohne Bilder, fremde Dateien werden freundlich abgelehnt', async () => {
  const id = await createExample();
  expect(readBackup(strToU8(toJsonFile(await collect(id)))).data.entities.length).toBeGreaterThan(90);
  expect(() => readBackup(strToU8('{"a":1}'))).toThrow(/keine Sicherung/);
  expect(() => readBackup(strToU8('hallo'))).toThrow(/nicht lesen/);
});
test('Unbenutzte Dateien: benutzte und in Zeitpunkten gemerkte bleiben', async () => {
  const id = await createExample();
  await picture('bild-eins-01', [1]); await picture('bild-zwei-02', [2]);
  await updateEntity(id, { image: 'bild-eins-01' });
  expect((await unusedAssets()).map((a) => a.id)).toEqual(['bild-zwei-02']);
});
test('Neues Gerät: eigene Änderungen an Mitgebrachtem schlagen den frischen Werksstand', async () => {
  const c = await createEntity('campaign', { name: 'K', campaignId: null }), mine = { name: 'Fallgrube', source: 'eigen', campaignId: null } as const;
  await createEntity('trap', { ...mine, id: 'falle-1', createdAt: 100, updatedAt: 100 }); await createEntity('trap', { ...mine, id: 'falle-2', createdAt: 100, updatedAt: 100 });
  await updateEntity('falle-1', { summary: 'mit Säure' });
  const b = readBackup(toZip(await collect(null))); await wipe();
  const later = Date.now() + 1e6; for (const id of ['falle-1', 'falle-2']) await createEntity('trap', { ...mine, id, summary: id === 'falle-2' ? 'neue Fassung' : undefined, createdAt: later, updatedAt: later });
  expect((await preview(b)).conflicts.map((x) => [x.id, x.newer])).toEqual([['falle-1', 'datei'], ['falle-2', 'hier']]);
  await importBackup(b, 'merge'); expect([(await db.entities.get('falle-1'))!.summary, (await db.entities.get('falle-2'))!.summary, !!(await db.entities.get(c.id))]).toEqual(['mit Säure', 'neue Fassung', true]);
  const e = (await db.entities.get('falle-1'))!; expect(wins(e, undefined)).toBe(true);
});
