import { db, getSetting, setSetting } from '@/core/db';
import type { Entity, Id, MapData } from '@/core/types';

/** A television lies flat on the table and shows the map in true size: real miniatures stand on its cells. */
export interface Tischmass { an: boolean; /** CSS pixels per centimetre of that screen, null = not measured yet */ ppc: number | null; /** centimetres per cell */ feld: number; /** quarter turns */ drehung: number; mitte?: { mapId: Id; x: number; y: number } | null }
export const TISCH = 'spieler:tisch', TISCHMASS: Tischmass = { an: false, ppc: null, feld: 2.5, drehung: 0, mitte: null };
/** Where to begin: the middle of the heroes, as far as they stand on the map. */
export function heldenMitte(m: Pick<MapData, 'w' | 'h' | 'tokens'>) { const l = m.tokens.filter((t) => t.side === 'held' && !t.hidden); return l.length ? { x: l.reduce((s, t) => s + t.x, 0) / l.length, y: l.reduce((s, t) => s + t.y, 0) / l.length } : { x: m.w / 2, y: m.h / 2 }; }
export const platz = (e: Entity<'map'>) => ({ id: e.id, w: e.data.w, h: e.data.h, start: heldenMitte(e.data) });
export type Platz = ReturnType<typeof platz>;
export const KARTE_CM = 8.56;

/** From the diagonal in inches as printed on the box. */
export const ppcAusZoll = (zoll: number, w: number, h: number) => Math.hypot(w, h) / (zoll * 2.54);
/** What the screen shows: size of the turned frame in px, cells across, and the middle, which never leaves the map. */
export function ausschnitt(t: Tischmass, w: number, h: number, map: Platz) {
  const quer = t.drehung % 2 !== 0, W = quer ? h : w, H = quer ? w : h, px = (t.ppc ?? 38) * t.feld, cols = W / px, rows = H / px;
  const fit = (v: number, size: number, seen: number) => (seen >= size ? size / 2 : Math.max(seen / 2, Math.min(size - seen / 2, v)));
  const m = t.mitte?.mapId === map.id ? t.mitte : map.start;
  return { W, H, cols, rows, x: fit(m.x, map.w, cols), y: fit(m.y, map.h, rows) };
}
export const setzeTisch = (p: Partial<Tischmass>) => db.transaction('rw', db.kv, async () => { const t = { ...TISCHMASS, ...(await getSetting<Partial<Tischmass>>(TISCH, {})) }; await setSetting(TISCH, { ...t, ...p }); });
/** Moves the part of the map, seen from the people who look at the turned screen. */
export async function schiebeTisch(map: Platz, dx: number, dy: number) {
  const t = { ...TISCHMASS, ...(await getSetting<Partial<Tischmass>>(TISCH, {})) }, m = t.mitte?.mapId === map.id ? t.mitte : map.start;
  await setzeTisch({ mitte: { mapId: map.id, x: Math.max(0, Math.min(map.w, m.x + dx)), y: Math.max(0, Math.min(map.h, m.y + dy)) } });
}
