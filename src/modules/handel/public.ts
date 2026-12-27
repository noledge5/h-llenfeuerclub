import type { Entity, Id, ItemData } from '@/core/types';
import type { PublicShop } from '@/core/visibility';
import { conditions, type Getter, priceOf, type ShopData, typeOf } from './markt';
import { minimum } from './auktion';

/** What people read on the price tag. A thing nobody has identified keeps its real name with the game master. */
export const wareName = (w: { itemId: Id | null; name: string }, get: Getter) => { const u = get(w.itemId)?.data?.unidentified; return u ? u.name || 'Unbekannter Gegenstand' : w.name; };
/** What the group sees of a shop on the stage. Built field by field: no list prices, no purse of the owner, no secret limits, nothing under the counter. */
export function publicShop(e: Entity<any> | undefined, get: Getter, day: number): PublicShop | undefined {
  if (e?.kind !== 'shop' || e.deletedAt) return undefined;
  const d = e.data as ShopData, c = conditions(e as Entity<'shop'>, get, day), owner = get(d.ownerId), a = d.auction, t = typeOf(d);
  const cat = (id?: Id | null) => get(id)?.data?.category as ItemData['category'] | undefined, lot = a && (d.stock ?? []).find((w) => w.id === a.ware);
  return {
    id: e.id, name: e.name, type: d.type || t.name, color: t.color, greeting: d.greeting || t.greeting, owner: owner?.visibility === 'players' && !owner.deletedAt ? owner.name : undefined,
    wares: (d.stock ?? []).filter((w) => !w.hidden && w.qty > 0).map((w) => ({ id: w.id, name: wareName(w, get), qty: w.qty, price: priceOf(w, cat(w.itemId), c).price, category: cat(w.itemId) })),
    wishes: (d.wishes ?? []).map((w) => ({ ware: w.ware, qty: w.qty, name: w.name, heroId: w.heroId })),
    auction: a && lot ? { ware: a.ware, name: wareName(lot, get), category: cat(lot.itemId), bid: a.bid, next: minimum(a), by: a.by ? { name: a.by.name, heroId: a.by.heroId } : null, call: a.call } : undefined,
  };
}
