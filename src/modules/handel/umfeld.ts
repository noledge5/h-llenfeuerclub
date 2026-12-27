import { db } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import type { ShopData } from './markt';

/** Everything the prices of a shop depend on, read from the database: owner, faction, places upwards, goods. */
export async function umfeld(e?: Entity<any>): Promise<(id?: Id | null) => Entity<any> | undefined> {
  const all = new Map<Id, Entity<any>>(), take = async (id?: Id | null) => { const x = id ? await db.entities.get(id) : undefined; if (x) all.set(x.id, x); return x; };
  if (e?.kind === 'shop') {
    const d = e.data as ShopData, owner = await take(d.ownerId); await take(owner?.data.factionId);
    for (let p = await take(d.placeId), n = 0; p?.data?.parentId && n < 12; n++) p = await take(p.data.parentId);
    for (const i of await db.entities.bulkGet((d.stock ?? []).map((w) => w.itemId).filter(Boolean) as Id[])) if (i) all.set(i.id, i);
  }
  return (id) => (id ? all.get(id) : undefined);
}
