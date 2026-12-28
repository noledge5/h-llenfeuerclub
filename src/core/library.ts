import { db, updateEntity } from './db';
import { campaignId } from './store';
import type { Entity, Id } from './types';

/**
 * Library entries belong to everybody (`campaignId: null`), but what a group knows about a goblin and what the game master
 * marked with a star belong to one campaign. These marks lie next to the entries, in one row per campaign. `useEntity` and
 * `useEntities` lay them over the entry, so readers see `favorite`, `visibility` and `lore[].known` as usual.
 */
export interface Marks { fav: Id[]; monsters: Record<Id, { open?: boolean; facts: string[] }> }
export const marksKey = (campaign: Id) => `bibliothek:${campaign}`;
const EMPTY: Marks = { fav: [], monsters: {} };
export const loadMarks = async (campaign?: Id | null): Promise<Marks | null> => (campaign ? ((await db.kv.get(marksKey(campaign)))?.value as Marks | undefined) ?? EMPTY : null);

/** Pure. Without a campaign the entry shows its own flags. */
export function withMarks<E extends Entity<any>>(e: E, m: Marks | null): E {
  if (!m || e.campaignId !== null || e.kind === 'campaign') return e;
  const next: E = { ...e, favorite: m.fav.includes(e.id) };
  if (e.kind === 'monster') {
    const k = m.monsters[e.id];
    next.visibility = k?.open ? 'players' : 'dm';
    if (e.data.lore) next.data = { ...e.data, lore: e.data.lore.map((l: { text: string }) => ({ ...l, known: !!k?.facts.includes(l.text) })) };
  }
  return next;
}
async function changeMarks(campaign: Id, fn: (m: Marks) => void) {
  await db.transaction('rw', db.kv, async () => {
    const m: Marks = structuredClone(((await db.kv.get(marksKey(campaign)))?.value as Marks | undefined) ?? EMPTY);
    fn(m);
    await db.kv.put({ key: marksKey(campaign), value: m });
  });
}
const shared = (e: Entity<any>) => (e.campaignId === null && e.kind !== 'campaign' ? campaignId() : null);

/** The star. For library entries it counts only in the active campaign. */
export async function setFavorite(e: Entity<any>, on = !e.favorite) {
  const c = shared(e);
  if (!c) { await updateEntity(e.id, { favorite: on }, { version: false }); return; }
  await changeMarks(c, (m) => { m.fav = on ? [...new Set([...m.fav, e.id])] : m.fav.filter((x) => x !== e.id); });
}
/** A fact the group has learned. Releasing one opens the monster for the players. */
export async function setFact(e: Entity<'monster'>, text: string, known: boolean) {
  const c = shared(e);
  if (!c) { await updateEntity<'monster'>(e.id, (x) => { for (const l of x.data.lore ?? []) if (l.text === text) l.known = known; if (known) x.visibility = 'players'; }); return; }
  await changeMarks(c, (m) => { const k = (m.monsters[e.id] ??= { facts: [] }); k.facts = known ? [...new Set([...k.facts, text])] : k.facts.filter((x) => x !== text); if (known) k.open = true; });
}
export async function setMonsterOpen(e: Entity<'monster'>, open: boolean) {
  const c = shared(e);
  if (!c) { await updateEntity(e.id, { visibility: open ? 'players' : 'dm' }); return; }
  await changeMarks(c, (m) => { (m.monsters[e.id] ??= { facts: [] }).open = open; });
}

/** Library monsters this campaign has opened for its players, already with the marks on them. */
export async function openMonsters(campaign?: Id | null): Promise<Entity<'monster'>[]> {
  const m = await loadMarks(campaign), ids = Object.entries(m?.monsters ?? {}).filter(([, k]) => k.open).map(([id]) => id);
  return ((await db.entities.bulkGet(ids)) as (Entity<'monster'> | undefined)[]).filter((e): e is Entity<'monster'> => !!e && !e.deletedAt && e.campaignId === null).map((e) => withMarks(e, m));
}

/** Older versions wrote the flags into the entry itself. Campaigns without marks take them over, then the entries are clean. */
export async function adoptMarks(campaigns: Id[]) {
  const flagged = (e: Entity<any>) => !!e.favorite || (e.kind === 'monster' && (e.visibility === 'players' || !!e.data.lore?.some((l: any) => l.known)));
  const rows = await db.entities.filter((e) => e.campaignId === null && e.kind !== 'campaign' && flagged(e)).toArray();
  if (!rows.length) return;
  const old: Marks = { fav: rows.filter((e) => e.favorite).map((e) => e.id), monsters: {} };
  for (const e of rows) if (e.kind === 'monster') old.monsters[e.id] = { open: e.visibility === 'players', facts: (e.data.lore ?? []).filter((l: any) => l.known).map((l: any) => l.text) };
  await db.transaction('rw', db.entities, db.kv, async () => {
    for (const c of campaigns) if (!(await db.kv.get(marksKey(c)))) await db.kv.put({ key: marksKey(c), value: old });
    for (const e of rows) await db.entities.put({ ...e, favorite: false, ...(e.kind === 'monster' ? { visibility: 'dm' as const, data: { ...e.data, ...(e.data.lore ? { lore: e.data.lore.map(({ known: _, ...l }: any) => l) } : {}) } } : {}) });
  });
}
