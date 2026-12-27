import { emit } from '@/core/bus';
import { db, newId, updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Entity, Id, InventoryEntry } from '@/core/types';
import { add, type Items, move, refuse, shareGold } from './logic';

/** Who carries things: a hero (inventory) or the campaign itself (stash). */
export type Bearer = Entity<'character'> | Entity<'campaign'>;
export const listOf = (b: Bearer): InventoryEntry[] => (b.kind === 'campaign' ? b.data.stash : (b.data as any).inventory) ?? [];
const change = (id: Id, f: (list: InventoryEntry[]) => InventoryEntry[]) => updateEntity(id, (e: Entity<any>) => { const k = e.kind === 'campaign' ? 'stash' : 'inventory'; e.data[k] = f(e.data[k] ?? []); });
export const patchEntry = (bearer: Id, id: Id, p: Partial<InventoryEntry>) => change(bearer, (l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
export const changeList = change;
/** What players read as long as a thing is not identified (same words as core/visibility). */
export const veiledName = (d?: Entity<'item'>['data']) => d?.unidentified?.name || 'Unbekannter Gegenstand';

export async function give(item: Entity<'item'>, to: Bearer, qty: number, hidden: boolean, items: Items) {
  const e: InventoryEntry = { id: newId(), itemId: item.id, name: item.name, qty, unidentified: hidden, parentId: null };
  await change(to.id, (l) => add(l, e, items));
  emit('item.gained', { itemId: item.id, name: hidden ? veiledName(item.data) : item.name, ...(to.kind === 'character' ? { characterId: to.id } : {}) });
  sound.sfx('truhe');
  toast(`${qty > 1 ? `${qty} × ` : ''}${item.name}: ${to.kind === 'character' ? `bei ${to.name}` : 'in der Gruppenkasse'}.`);
}
/** Moves between bearers in one step, so nothing is lost or doubled. */
export async function carry(from: Id, to: Id, id: Id, target: Id | null, items: Items, qty?: number): Promise<boolean> {
  const why = await db.transaction('rw', db.entities, db.versions, async () => {
    const a = (await db.entities.get(from)) as Bearer | undefined, b = from === to ? a : ((await db.entities.get(to)) as Bearer | undefined);
    if (!a || !b) return 'Das Ziel ist nicht mehr da.';
    const la = listOf(a), lb = from === to ? la : listOf(b), no = refuse(la, lb, id, target, items, qty);
    if (no) return no;
    const r = move(la, lb, id, target, items, newId, qty);
    await change(from, () => r.from);
    if (from !== to) await change(to, () => r.to);
    return null;
  });
  if (why) toast(why);
  return !why;
}
export async function changeGold(campaign: Id, amount: number, reason?: string) {
  if (!amount) return;
  await updateEntity<'campaign'>(campaign, (e) => { e.data.gold = Math.max(0, Math.round(((e.data.gold ?? 0) + amount) * 100) / 100); });
  emit('gold.changed', { amount, reason });
  sound.sfx('muenzen');
}
export async function shareOut(campaign: Entity<'campaign'>, heroes: Entity<'character'>[]) {
  const { each } = shareGold(campaign.data.gold ?? 0, heroes.length);
  if (!each) return;
  await db.transaction('rw', db.entities, db.versions, async () => {
    for (const h of heroes) await updateEntity<'character'>(h.id, (e) => { e.data.coins = { ...e.data.coins, gm: (e.data.coins?.gm ?? 0) + each }; });
    await updateEntity<'campaign'>(campaign.id, (e) => { e.data.gold = Math.round(((e.data.gold ?? 0) - each * heroes.length) * 100) / 100; });
  });
  sound.sfx('muenzen');
  toast(`Jeder Held erhält ${each} GM.`);
}
/** Drinks one healing potion: rolls, heals, takes it out of the bag. */
export async function drink(hero: Entity<'character'>, e: InventoryEntry, heal: string) {
  const r = roll(heal, { label: `${e.name}, ${hero.name}`, characterId: hero.id });
  let hp = 0, max = 0, gain = 0;
  await updateEntity<'character'>(hero.id, (h) => {
    max = h.data.maxHp; gain = Math.max(0, Math.min(max, h.data.hp + r.total) - h.data.hp); hp = h.data.hp += gain;
    h.data.inventory = h.data.inventory.flatMap((x) => (x.id !== e.id ? [x] : x.qty > 1 ? [{ ...x, qty: x.qty - 1 }] : []));
  });
  emit('creature.healed', { entityId: hero.id, name: hero.name, amount: gain, hp, maxHp: max });
  sound.sfx('heilung');
  toast(`${hero.name} erhält ${gain} Trefferpunkte (${hp} von ${max}).`);
}
