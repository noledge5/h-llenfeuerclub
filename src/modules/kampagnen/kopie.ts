import { db, newId } from '@/core/db';
import type { Entity, Id } from '@/core/types';

const TOKEN = /[\w-]{6,}/g;
/** Exchanges ids everywhere: as a value, as an object key and inside texts (addresses like #/m/welt/<id>). */
export function remapValue<T>(value: T, map: ReadonlyMap<Id, Id>): T {
  if (typeof value === 'string') return (map.get(value) ?? value.replace(TOKEN, (t) => map.get(t) ?? t)) as T;
  if (Array.isArray(value)) return value.map((v) => remapValue(v, map)) as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([k, v]) => [map.get(k) ?? k, remapValue(v, map)])) as T;
  return value;
}

/** Deep copy of a closed set of entities with new ids. References out of the set (library, pictures) stay. Pure. */
export function remapEntities(rows: Entity<any>[], make: () => Id = newId): { entities: Entity<any>[]; map: Map<Id, Id> } {
  const map = new Map(rows.map((e) => [e.id, make()]));
  return { entities: rows.map((e) => remapValue(e, map)), map };
}

export const entitiesOf = (campaignId: Id): Promise<Entity<any>[]> =>
  db.entities.where('campaignId').equals(campaignId).or('id').equals(campaignId).toArray();

/** Settings that belong to one campaign carry its id in their key. */
export const settingsOf = (campaignId: Id) => db.kv.filter((r) => r.key.includes(campaignId) && !isSnapshotKey(r.key)).toArray();
export const isSnapshotKey = (key: string) => key.startsWith('zeitpunkt');

export interface CopyOptions { name: string; /** false: only the preparation, without what was played */ branch?: boolean }
export async function copyCampaign(id: Id, o: CopyOptions): Promise<Id> {
  const rows = (await entitiesOf(id)).filter((e) => !e.deletedAt);
  const { entities, map } = remapEntities(rows);
  const target = map.get(id)!, now = Date.now();
  const main = entities.find((e) => e.id === target)!;
  main.name = o.name;
  main.createdAt = main.updatedAt = now;
  main.data.archived = false;
  if (o.branch) { main.data.parentId = id; main.data.branchedAt = now; main.data.branchTime = main.data.time; } else { delete main.data.parentId; delete main.data.branchedAt; delete main.data.branchTime; }
  const settings = (await settingsOf(id)).map((r) => ({ key: remapValue(r.key, map).replace(id, target), value: remapValue(r.value, map) }));
  const log = o.branch ? (await db.log.where('campaignId').equals(id).toArray()).map(({ id: _, ...l }) => remapValue(l, map)) : [];
  await db.transaction('rw', db.entities, db.kv, db.log, async () => {
    await db.entities.bulkPut(entities);
    await db.kv.bulkPut(settings);
    if (log.length) await db.log.bulkAdd(log);
  });
  return target;
}

/** The whole campaign goes into the trash under one timestamp, so that it also comes back as a whole. */
export async function trashCampaign(id: Id): Promise<number> {
  const at = Date.now();
  await db.entities.where('campaignId').equals(id).or('id').equals(id).modify((e) => { if (!e.deletedAt) e.deletedAt = at; });
  return at;
}
export async function restoreCampaign(id: Id) {
  const at = (await db.entities.get(id))?.deletedAt;
  if (at) await db.entities.where('campaignId').equals(id).or('id').equals(id).modify((e) => { if (e.deletedAt === at) e.deletedAt = null; });
}
/** For good: entries, versions, log, snapshots and settings. Pictures are cleaned up under "Speicher". */
export async function purgeCampaign(id: Id) {
  const ids = (await entitiesOf(id)).map((e) => e.id);
  await db.transaction('rw', db.entities, db.versions, db.log, db.kv, async () => {
    await db.entities.bulkDelete(ids);
    await db.versions.where('entityId').anyOf(ids).delete();
    await db.log.where('campaignId').equals(id).delete();
    await db.kv.filter((r) => r.key.includes(id)).delete();
  });
}
