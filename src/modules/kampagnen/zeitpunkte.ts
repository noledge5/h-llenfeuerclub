import { strFromU8, strToU8, unzlibSync, zlibSync } from 'fflate';
import { on } from '@/core/bus';
import { db, newId } from '@/core/db';
import { campaignId } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { entitiesOf } from './kopie';
import { fromJson, toJson } from './packen';

/** Snapshots of a whole campaign: a small row for the list, the compressed entries in a second one. */
export type SnapshotKind = 'hand' | 'sitzung' | 'tag' | 'sicherheit';
export interface Snapshot { id: Id; campaignId: Id; at: number; name: string; kind: SnapshotKind; count: number; size: number; time: number }
export const KEEP = 15;
const infoKey = (c: Id, id = '') => `zeitpunkt:${c}:${id}`;
const dataKey = (c: Id, id: Id) => `zeitpunkt-daten:${c}:${id}`;

export const pack = (rows: Entity<any>[]) => zlibSync(strToU8(toJson(rows)), { level: 6 });
export const unpack = (bytes: Uint8Array): Entity<any>[] => fromJson(strFromU8(unzlibSync(bytes)));

/** Newest first. */
export const listSnapshots = async (c: Id): Promise<Snapshot[]> => (await db.kv.where('key').startsWith(infoKey(c)).toArray()).map((r) => r.value as Snapshot).sort((a, b) => b.at - a.at);
export async function takeSnapshot(c: Id, kind: SnapshotKind, name: string): Promise<Snapshot | undefined> {
  const rows = await entitiesOf(c), main = rows.find((e) => e.id === c);
  if (!main || main.deletedAt) return undefined;
  const bytes = pack(rows);
  const info: Snapshot = { id: newId(), campaignId: c, at: Date.now(), name, kind, count: rows.filter((e) => !e.deletedAt).length, size: bytes.length, time: main.data.time ?? 0 };
  await db.kv.bulkPut([{ key: infoKey(c, info.id), value: info }, { key: dataKey(c, info.id), value: bytes }]);
  for (const old of (await listSnapshots(c)).slice(KEEP)) await deleteSnapshot(c, old.id);
  return info;
}
export const deleteSnapshot = (c: Id, id: Id) => db.kv.bulkDelete([infoKey(c, id), dataKey(c, id)]);
export async function readSnapshot(c: Id, id: Id): Promise<Entity<any>[] | undefined> {
  const row = await db.kv.get(dataKey(c, id));
  return row && unpack(row.value as Uint8Array);
}
/** Back to that state. The present one is kept as a snapshot first, so this can be undone. */
export async function rewind(c: Id, id: Id): Promise<Snapshot | undefined> {
  const rows = await readSnapshot(c, id);
  if (!rows) return undefined;
  const safety = await takeSnapshot(c, 'sicherheit', 'Vor dem Zurückspulen');
  const keep = new Set(rows.map((e) => e.id));
  await db.transaction('rw', db.entities, async () => {
    await db.entities.bulkDelete((await entitiesOf(c)).map((e) => e.id).filter((x) => !keep.has(x)));
    await db.entities.bulkPut(rows);
  });
  return safety;
}

const DAY_MS = 86_400_000;
export async function dailySnapshot(c: Id | null = campaignId(), now = Date.now()) {
  if (!c) return;
  const last = (await listSnapshots(c)).find((s) => s.kind === 'tag' || s.kind === 'sitzung');
  const main = await db.entities.get(c);
  if (!main || main.data.archived || (last && now - last.at < DAY_MS)) return;
  if (last && !(await db.entities.where('campaignId').equals(c).filter((e) => e.updatedAt > last.at).count())) return;
  await takeSnapshot(c, 'tag', 'Tägliche Sicherung');
}
export function watchSnapshots() {
  on('session.started', (p, m) => { if (m.campaignId) void takeSnapshot(m.campaignId, 'sitzung', `Beginn von Sitzung ${p.number}`); });
  setTimeout(() => void dailySnapshot(), 15_000);
  setInterval(() => void dailySnapshot(), 3_600_000);
}
