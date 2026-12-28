import { createEntity, db, newId, updateEntity } from '@/core/db';
import { listEntities } from '@/core/hooks';
import type { Entity, Id, MapData } from '@/core/types';
import { bake, saveDoc, thumb } from './backen';
import type { GenResult } from './gen/common';
import { mapDataOf, tokensFor } from './karte';

/** Several maps that lie above each other: decks of a ship, storeys of a house. Each one knows all the others through `levels`. */
export type Level = NonNullable<MapData['levels']>[number];
const decksOf = (res: GenResult) => (res.decks?.length ? res.decks : [{ title: '', res }]);
/** Points every stairs mark at the deck it leads to. */
export function linkStairs(res: GenResult, ids: Id[]) { for (const { res: q } of decksOf(res)) for (const s of q.stairs ?? []) { const m = q.doc.marks.find((k) => k.id === s.mark); if (m && ids[s.to]) { m.targetMapId = ids[s.to]; m.targetXY = s.at; } } }

export async function createDecks(res: GenResult, name: string, campaignId: Id | null, cr: [number, number] | null, more: Partial<MapData> = {}): Promise<{ maps: Entity<'map'>[]; foes: number; empty: boolean }> {
  const decks = decksOf(res), ids = decks.map(() => newId()), levels: Level[] = decks.map((d, i) => ({ id: `d${i}`, name: d.title, mapId: ids[i] })), wants = !!cr && decks.some((d) => d.res.spawns.length), monsters = wants ? await listEntities('monster', campaignId) : [], maps: Entity<'map'>[] = []; let foes = 0;
  linkStairs(res, ids);
  for (const [i, d] of decks.entries()) {
    const title = d.title && decks.length > 1 ? `${name}: ${d.title}` : name, data: MapData = { ...mapDataOf(d.res), ...more, ...(decks.length > 1 ? { levels } : {}) }; data.tokens = cr ? tokensFor(d.res.spawns, monsters, cr, (d.res.doc.gen?.seed ?? 1) + i, d.res.folk) : []; foes += data.tokens.length;
    const pic = await bake(d.res.doc, title); data.background = { assetId: pic.assetId }; data.cell = pic.cell; maps.push(await createEntity('map', { id: ids[i], name: title, campaignId, data, image: await thumb(d.res.doc, title), source: 'eigen' } as any));
  }
  return { maps, foes, empty: wants && !foes };
}
/** Paints the same decks once more, for example after a battle. Figures, fog and things somebody put there stay. */
export async function redrawDecks(maps: Entity<'map'>[], res: GenResult) {
  const decks = decksOf(res); linkStairs(res, maps.map((m) => m.id));
  for (const [i, m] of maps.entries()) {
    const d = decks[i]?.res.doc; if (!d) continue; const drawn = new Set(((m.data.editor?.marks ?? []) as { id: Id }[]).map((k) => k.id)), own = (m.data.objects ?? []).filter((o) => !drawn.has(o.id)), lamps = m.data.lights.filter((l) => !l.tokenId && !(m.data.editor?.lights ?? []).some((k: { id: Id }) => k.id === l.id));
    await saveDoc(m.id, d, m.name); const image = await thumb(d, m.name), old = m.image; await updateEntity<'map'>(m.id, (e) => { e.image = image; e.data.objects = [...(e.data.objects ?? []), ...own]; e.data.lights = [...e.data.lights, ...lamps]; }, { version: false }); if (old && old !== image) await db.assets.delete(old);
  }
}
