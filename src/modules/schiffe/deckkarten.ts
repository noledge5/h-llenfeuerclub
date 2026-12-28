import { saveAsset } from '@/core/assets';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import type { Entity, Id, MapData, Token } from '@/core/types';
import { bake, thumb } from '@/modules/karteneditor/backen';
import { createDecks, redrawDecks } from '@/modules/karteneditor/decks';
import { boarding, shipDecks } from '@/modules/karteneditor/gen/schiff';
import { mapDataOf } from '@/modules/karteneditor/karte';
import { heroToken } from '@/modules/spieltisch/beispiel';
import { groups, partySpec, seedOf, specOf, spread } from './decks';
import type { Duel } from './gefecht';
import { craft, type Ship, shipOf } from './schiff';

type MapE = Entity<'map'>;
export const deckMaps = async (ids: Id[] | undefined): Promise<MapE[]> => ((await db.entities.bulkGet(ids ?? [])) as (MapE | undefined)[]).filter((m): m is MapE => !!m && !m.deletedAt);
/** Draws the decks of this very ship: its guns, its cargo, its scars. Known decks are painted over, figures on them stay. */
export async function drawDecks(s: Ship, danger: boolean): Promise<{ maps: MapE[]; fresh: boolean }> {
  const d = shipOf(s), res = shipDecks(specOf(s.id, d, d.decks?.length ? !!d.guarded : danger)), old = await deckMaps(d.decks), n = res.decks?.length ?? 1;
  if (old.length === n && d.decks?.length === n) { await redrawDecks(old, res); return { maps: await deckMaps(d.decks), fresh: false }; }
  const { maps } = await createDecks(d.decks?.length ? shipDecks(specOf(s.id, d, danger)) : res, s.name, s.campaignId ?? null, danger ? [0, 2] : null, { back: { href: `#/m/schiffe/${s.id}?ansicht=schiff`, label: s.name } });
  await updateEntity<'ship'>(s.id, (e) => { if (!e.data.mapId || e.data.decks?.includes(e.data.mapId)) e.data.mapId = maps[0].id; e.data.decks = maps.map((m) => m.id); e.data.guarded = danger; }, { version: false }); return { maps, fresh: true };
}

/** Three heads with scarves in the colour of the flag, seen from the front. */
async function crewPicture(color: string, n: number, seed: number): Promise<Id> {
  const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d')!, skin = ['#d9a77f', '#a8714a', '#f0c9a4', '#7a4e33'], shirt = ['#e9dfc6', '#c9b48a', '#8fa3a8'];
  const g = x.createRadialGradient(80, 60, 10, 80, 80, 110); g.addColorStop(0, '#5a4a70'); g.addColorStop(1, '#1d1629'); x.fillStyle = g; x.fillRect(0, 0, 160, 160); x.fillStyle = color; x.globalAlpha = 0.35; x.fillRect(0, 0, 160, 160); x.globalAlpha = 1;
  const at: [number, number, number][] = n < 2 ? [[80, 74, 1.5]] : n < 3 ? [[50, 70, 1.15], [110, 78, 1.2]] : [[42, 62, 0.95], [118, 62, 0.95], [80, 84, 1.3]];
  at.forEach(([px, py, s], i) => {
    const k = seed + i; x.save(); x.translate(px, py); x.scale(s, s); x.strokeStyle = '#1b110c'; x.lineWidth = 3; const shape = (f: string, p: () => void) => { x.fillStyle = f; x.beginPath(); p(); x.fill(); x.stroke(); };
    shape(shirt[k % 3], () => x.ellipse(0, 58, 36, 34, 0, 0, 7)); x.save(); x.beginPath(); x.ellipse(0, 58, 34, 32, 0, 0, 7); x.clip(); x.fillStyle = color; for (const y of [36, 50, 64]) x.fillRect(-40, y, 80, 6); x.restore();
    shape(skin[k % 4], () => x.arc(0, 8, 21, 0, 7)); shape(color, () => { x.arc(0, 4, 22, Math.PI, 0); x.quadraticCurveTo(0, -4, -22, 4); }); shape(color, () => { x.moveTo(20, 2); x.lineTo(34, 8); x.lineTo(24, 14); x.closePath(); }); x.fillStyle = '#1b110c'; for (const e of [-8, 8]) { x.beginPath(); x.arc(e, 9, 2.6, 0, 7); x.fill(); } if (k % 2) { x.beginPath(); x.moveTo(-10, 19); x.quadraticCurveTo(0, 26, 10, 19); x.stroke(); } else { x.fillStyle = '#4a3020'; x.beginPath(); x.arc(0, 18, 13, 0, Math.PI); x.fill(); } x.restore();
  });
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Bild fehlt'))), 'image/webp', 0.9)); return (await saveAsset(blob, { name: 'Mannschaft.webp', tags: ['Schiff'], folder: 'Schiffe' })).id;
}
/** Both craft side by side on one map, planks between them, the crews as groups and the heroes in front. */
export async function boardingMap(s: Ship, b: Duel): Promise<Id> {
  const d = shipOf(s), seed = seedOf(s.id), name = `${b.ours.name} gegen ${b.theirs.name}`, { res, ours, theirs } = boarding({ ...partySpec(b.ours, seed, d), seed }, partySpec(b.theirs, seed + 7), seed + b.round), data: MapData = mapDataOf(res), tokens: Token[] = [];
  const camp = s.campaignId ? ((await db.entities.get(s.campaignId)) as Entity<'campaign'> | undefined) : undefined, heroes = ((await db.entities.bulkGet(camp?.data.party ?? [])) as (Entity<'character'> | undefined)[]).filter((h): h is Entity<'character'> => !!h && !h.deletedAt && h.data.hp > 0), a = [...ours], e = [...theirs];
  for (const h of heroes) { const at = a.shift(); if (at) tokens.push(heroToken(h, at)); }
  for (const [p, cells, side] of [[b.ours, a, 'ours'], [b.theirs, e, 'theirs']] as const) {
    const list = groups(p.crew, Math.min(8, cells.length)), pic = list.length ? await crewPicture(p.color, Math.min(3, list[0]), seed + side.length) : null;
    list.forEach((n, i) => { const [x, y] = cells[i]; tokens.push({ id: newId(), name: `${p.name.slice(0, 22)} ${i + 1}`, x, y, size: 1, side: side === 'ours' ? 'verbuendet' : 'gegner', image: pic, color: p.color, hp: n, maxHp: n, vision: null, bord: side } as Token); });
  }
  const pic = await bake(res.doc, name); Object.assign(data, { tokens, cell: pic.cell, background: { assetId: pic.assetId }, plainLook: true, back: { href: `#/m/schiffe/${s.id}?ansicht=gefecht`, label: 'Zum Gefecht' } } satisfies Partial<MapData>);
  const map = await createEntity('map', { name, campaignId: s.campaignId, image: await thumb(res.doc, name), tags: ['Gefecht', craft(b.ours.type).name], data, source: 'eigen' });
  await updateEntity<'ship'>(s.id, (q) => { if (q.data.battle) q.data.battle = { ...q.data.battle, mapId: map.id }; }, { version: false }); return map.id;
}
/** After a round the figures on deck show who is left. */
export async function pushCrew(b: Duel) {
  const m = b.mapId ? ((await db.entities.get(b.mapId)) as MapE | undefined) : undefined; if (!m || m.deletedAt) return;
  await updateEntity<'map'>(m.id, (e) => { for (const [k, p] of [['ours', b.ours], ['theirs', b.theirs]] as const) { const mine = e.data.tokens.filter((t) => t.bord === k), hp = spread(mine.map((t) => ({ hp: t.dead ? 0 : t.hp ?? 0, max: t.maxHp ?? 0 })), p.crew); mine.forEach((t, i) => { t.hp = hp[i]; t.dead = hp[i] <= 0; }); } }, { version: false });
}
