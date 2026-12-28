import { campaignCalendar, formatDate } from '@/core/clock';
import { db } from '@/core/db';
import type { CalendarData, Entity, Id } from '@/core/types';
import { mayKnow, type PublicWorld, worldForPlayers } from '@/core/visibility';
import { armsOf } from '@/modules/fraktionen/arms';
import { ancestors, placeType } from '../model';
import { currentStand, isPublic, type Macht, pack, placeAt, realmInfo, unpack } from './grenzen';

/** Raw material with all secrets. It goes into publicWorld() and nowhere else. */
export interface Weltquelle { map: Entity<any>; campaign: Entity<'campaign'>; entities: Entity<any>[]; cal: CalendarData }
export async function ladeWelt(mapId: Id | null | undefined, campaign: Entity<'campaign'> | undefined, all?: Entity<any>[]): Promise<Weltquelle | null> {
  const map = mapId ? await db.entities.get(mapId) : undefined; if (!map || map.deletedAt || !campaign) return null;
  return { map, campaign, cal: await campaignCalendar(campaign), entities: all ?? (await db.entities.where('[campaignId+kind]').anyOf(['place', 'faction'].map((k) => [campaign.id, k])).toArray()) };
}
/** The only way the political map leaves the game master: moments that are past and open, realms and places the group knows. */
export function publicWorld(q: Weltquelle | null | undefined, standId: Id | null | undefined, characterId?: Id | null): PublicWorld | null {
  const m = q?.map.data.macht as Macht | undefined; if (!q || !m) return null;
  const now = q.campaign.data.time ?? 0, s = m.staende.find((x) => x.id === standId); if (!s || !isPublic(s, now)) return null;
  const heute = currentStand(m, now)?.id === s.id, at = heute ? now : s.at, byId = new Map(q.entities.filter((e) => !e.deletedAt).map((e) => [e.id, e]));
  const known = m.realms.map((r) => ({ r, i: realmInfo(r, (id) => byId.get(id)) })).filter((x) => x.i.known), ks = new Set(known.map((x) => x.r.k)), cells = unpack(s.cells, m); let cut = false;
  for (let i = 0; i < cells.length; i++) if (cells[i] && !ks.has(cells[i])) { cells[i] = 0; cut = true; }
  // a realm that owns nothing at this moment is not mentioned either
  const there = new Set(cells), places = q.entities.filter((e) => e.kind === 'place' && !e.deletedAt);
  const pinned = places.filter((p) => p.data.pin?.mapId === q.map.id && mayKnow(p, characterId) && placeAt(p.data, at, now).da);
  const spot = heute ? [q.campaign.data.locationId, ...ancestors(places, q.campaign.data.locationId).map((p) => p.id).reverse()].map((id) => pinned.find((p) => p.id === id)).find(Boolean) : undefined;
  return worldForPlayers(q.map, {
    gw: m.gw, gh: m.gh, cells: cut ? pack(cells) : s.cells,
    realms: known.filter(({ r }) => there.has(r.k)).map(({ r, i }) => { const f = i.faction; return { k: r.k, name: i.name, color: r.color, ...(f ? { arms: { ...armsOf(f), seed: undefined }, image: f.image } : {}) }; }),
    pins: pinned.map((p) => ({ id: p.id, x: p.data.pin.x, y: p.data.pin.y, name: p.name, type: placeType(p.data.type).id, state: placeAt(p.data, at, now).state })),
    party: spot ? { x: spot.data.pin.x, y: spot.data.pin.y } : null, stand: { id: s.id, name: s.name, text: s.text, date: heute ? 'Heute' : formatDate(s.at, q.cal) },
  });
}
