import { liveQuery } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { on } from '@/core/bus';
import { db } from '@/core/db';
import { campaignId } from '@/core/store';
import type { Entity, Id, MapData } from '@/core/types';
import { sceneryOf } from '@/core/visibility';
import * as F from './film';

/**
 * Records running fights into the settings table. The keys carry the campaign and the fight, so backups, copies,
 * snapshots of settings and the final delete of a campaign take the films along without knowing them.
 */
export const filmKey = (c: Id | null | undefined, id: Id) => `kampf-film:${c ?? 'ohne'}:${id}`;
export const kulissenKey = (c: Id | null | undefined, id: Id) => `kampf-kulisse:${c ?? 'ohne'}:${id}`;
/** Only the game master's window records. The beamer window runs the same code and stays quiet. */
const zuschauer = () => typeof location !== 'undefined' && location.hash.startsWith('#/spieler');

let kette: Promise<unknown> = Promise.resolve();
const nacheinander = <T,>(job: () => Promise<T>): Promise<T | undefined> => { const p = kette.then(job).catch((e) => { console.error('Aufzeichnung', e); return undefined; }); kette = p; return p; };
const erlaubt = async () => (await db.kv.get('kampf-optionen'))?.value?.aufnehmen !== false;
/** For tests and for whoever wants to show the film right now: everything reported so far is written. */
export const filmFertig = () => kette;

/** Compares the fight and its map with the last picture and adds what is new. */
export const film = (id: Id, m: Pick<F.Meldung, 'treffer'> = {}) => (zuschauer() ? Promise.resolve(undefined) : nacheinander(() => db.transaction('rw', db.entities, db.kv, async () => {
  const e = (await db.entities.get(id)) as Entity<'combat'> | undefined;
  if (!e || e.deletedAt || e.data.status === 'vorbereitung') return;
  if (!(await erlaubt())) return;
  const key = filmKey(e.campaignId, id), alt = (await db.kv.get(key))?.value as F.Film | undefined;
  if (!alt && e.data.status === 'fertig') return;
  if (alt?.voll || alt?.jetzt.fertig) return;
  const karte = e.data.mapId ? ((await db.entities.get(e.data.mapId)) as Entity<'map'> | undefined) : undefined, map = karte && !karte.deletedAt ? karte.data : undefined;
  let bild = F.bildVon(e.data, map);
  // the map is gone: everybody stays where they were
  if (alt && !map) bild = { ...bild, mapId: alt.jetzt.mapId, figuren: alt.jetzt.figuren, tueren: alt.jetzt.tueren, flaechen: alt.jetzt.flaechen };
  const zeilen = e.data.log.map(({ id, text, type }) => ({ id, text, type }));
  if (map && (!alt || alt.jetzt.mapId !== bild.mapId)) await db.kv.put({ key: kulissenKey(e.campaignId, id), value: F.kulisse(map, sceneryOf(map)) });
  // a fight that is already going on starts with its present state, a new one with its first line
  const f = alt ?? F.beginne(id, e.name, bild, e.data.log.length > 1 ? e.data.log.at(-1)!.id : null), neu = F.nimmAuf(f, bild, { ...m, zeilen });
  if (neu === f && alt) return;
  await db.kv.put({ key, value: neu });
})));
export const filmZurueck = (id: Id, ab: number) => (zuschauer() ? Promise.resolve(undefined) : nacheinander(async () => {
  const e = (await db.entities.get(id)) as Entity<'combat'> | undefined, key = filmKey(e?.campaignId, id), f = (await db.kv.get(key))?.value as F.Film | undefined;
  if (e && f) await db.kv.put({ key, value: F.schneide(f, ab, e.data.log.at(-1)?.id) });
}).then(() => film(id)));
export const loescheFilm = (e: Pick<Entity<'combat'>, 'id' | 'campaignId'>) => db.kv.bulkDelete([filmKey(e.campaignId, e.id), kulissenKey(e.campaignId, e.id)]);

const laufend = async (): Promise<Entity<'combat'> | undefined> => ((await db.entities.where('kind').equals('combat').toArray()) as Entity<'combat'>[]).filter((e) => !e.deletedAt && e.campaignId === campaignId() && (e.data.status === 'laeuft' || e.data.status === 'pause')).sort((a, b) => b.updatedAt - a.updatedAt)[0];
export function bootFilm() {
  if (zuschauer()) return;
  // whatever does not go through the fight: figures on the map, hit points on a sheet
  let uhr: ReturnType<typeof setTimeout> | undefined, jetzt: { id: Id; name: Set<string>; mapId?: Id | null } | null = null;
  liveQuery(async () => {
    const e = await laufend(); if (!e) return null;
    const m = e.data.mapId ? await db.entities.get(e.data.mapId) : undefined;
    return { id: e.id, mapId: e.data.mapId, name: e.data.combatants.map((c) => c.name), stand: `${e.updatedAt}:${m?.updatedAt ?? 0}` };
  }).subscribe({ next: (r) => { jetzt = r && { id: r.id, mapId: r.mapId, name: new Set(r.name) }; clearTimeout(uhr); if (r) uhr = setTimeout(() => void film(r.id), 160); }, error: (e) => console.error('Aufzeichnung', e) });
  const dazu = (tat: (f: F.Film) => F.Film) => { const id = jetzt?.id; if (id && !zuschauer()) void nacheinander(async () => { if (!(await erlaubt())) return; const e = await db.entities.get(id), key = filmKey(e?.campaignId, id), f = (await db.kv.get(key))?.value as F.Film | undefined; if (f && !f.voll && !f.jetzt.fertig) await db.kv.put({ key, value: tat(f) }); }); };
  on('dice.rolled', (p) => {
    // only rolls of those who fight here; the game master also rolls for loot and weather meanwhile
    const von = p.by && jetzt?.name.has(p.by) ? p.by : [...(jetzt?.name ?? [])].find((n) => p.label?.startsWith(`${n}:`)), at = Date.now();
    if (von) dazu((f) => F.nimmWurf(f, { total: p.total, von, expr: p.expr, ...(p.label ? { label: p.label } : {}), ...(p.crit ? { krit: p.crit } : {}), ...(p.secret || p.blind ? { geheim: true } : {}) }, at));
  });
  on('fx.play', (p) => { const at = Date.now(); if (jetzt?.mapId && p.mapId === jetzt.mapId) dazu((f) => F.nimmEffekt(f, { effect: p.effect, ...(p.from ? { from: p.from } : {}), ...(p.to ? { to: p.to } : {}), ...(p.size ? { size: p.size } : {}) }, at)); });
}

// ------------------------------------------------------------------ reading
export const hatFilm = async (e: Pick<Entity<'combat'>, 'id' | 'campaignId'>) => !!(await db.kv.where('key').equals(filmKey(e.campaignId, e.id)).count());
export const useHatFilm = (e?: Pick<Entity<'combat'>, 'id' | 'campaignId'>) => useLiveQuery(() => (e ? hatFilm(e) : false), [e?.id, e?.campaignId]);
export interface Fertigfilm { film: F.Film; bilder: F.Bild[]; kulisse?: MapData; momente: F.Moment[]; leistung: F.Leistung[] }
/** undefined = still loading, null = there is none. */
export function useFilm(id?: Id | null): Fertigfilm | null | undefined {
  const roh = useLiveQuery(async () => {
    const e = id ? ((await db.entities.get(id)) as Entity<'combat'> | undefined) : undefined; if (!e || e.deletedAt) return null;
    const [film, k] = await db.kv.bulkGet([filmKey(e.campaignId, e.id), kulissenKey(e.campaignId, e.id)]); if (!film) return null;
    const f = film.value as F.Film, map = f.jetzt.mapId ? ((await db.entities.get(f.jetzt.mapId)) as Entity<'map'> | undefined) : undefined, kulisse = k?.value as MapData | undefined;
    // fog is what the group has uncovered by now, not at the time
    return { film: f, kulisse: kulisse && map && !map.deletedAt ? { ...kulisse, fog: map.data.fog } : kulisse };
  }, [id]);
  return useMemo(() => { if (!roh) return roh; const bilder = F.bilder(roh.film); return { ...roh, bilder, ...F.rueckblick(roh.film, bilder) }; }, [roh]);
}
