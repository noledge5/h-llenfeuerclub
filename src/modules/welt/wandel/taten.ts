import { on } from '@/core/bus';
import { createEntity, db, deleteEntity, getSetting, newId, updateEntity } from '@/core/db';
import { setStage, STAGE_DEFAULT, type StageState } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id, Pt } from '@/core/types';
import { tincture, armsOf } from '@/modules/fraktionen/arms';
import { ancestors, type StateLog } from '../model';
import { isPublic, type Macht, MAX_REALMS, PALETTE, pack, rasterFor, type Realm, type Stand } from './grenzen';

export const machtOf = (map?: Entity<any> | null) => map?.data.macht as Macht | undefined;

// ------------------------------------------------------------------ change with a way back
const steps = new Map<Id, { back: (Macht | undefined)[]; fwd: (Macht | undefined)[] }>();
const stepsOf = (id: Id) => { if (!steps.has(id)) steps.set(id, { back: [], fwd: [] }); return steps.get(id)!; };
export const canUndo = (id: Id) => !!steps.get(id)?.back.length;
export const canRedo = (id: Id) => !!steps.get(id)?.fwd.length;
/** Every change of borders, realms and moments goes through here. */
export async function change(mapId: Id, f: (m: Macht) => void, opts: { /** typing and colours need no step of their own */ still?: boolean } = {}): Promise<Macht | undefined> {
  let old: Macht | undefined, next: Macht | undefined;
  await updateEntity(mapId, (e: Entity<any>) => { old = e.data.macht; next = structuredClone(old ?? { ...rasterFor(e.data.w, e.data.h), realms: [], staende: [] }) as Macht; f(next); e.data.macht = next; }, { version: false });
  if (next && !opts.still) { const s = stepsOf(mapId); s.back.push(old); if (s.back.length > 60) s.back.shift(); s.fwd = []; }
  return next;
}
export async function step(mapId: Id, dir: 'back' | 'fwd') {
  const s = stepsOf(mapId), from = s[dir], to = s[dir === 'back' ? 'fwd' : 'back']; if (!from.length) return;
  const m = from.pop();
  await updateEntity(mapId, (e: Entity<any>) => { to.push(e.data.macht); e.data.macht = m ?? null; }, { version: false });
}

// ------------------------------------------------------------------ realms
const far = (a: string, b: string) => { const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b); return Math.hypot(...x.map((v, i) => v - y[i])); };
/** The colour of the coat of arms, unless a neighbour has nearly the same one. */
export function colorFor(m: Pick<Macht, 'realms'>, faction?: Entity<any>): string {
  const used = m.realms.map((r) => r.color), free = (c: string, d = 70) => used.every((u) => far(u, c) > d);
  if (faction) { const own = faction.data.color, a = armsOf(faction), c = own?.startsWith('#') ? own : [a.a, a.b, a.chargeColor].map(tincture).find((t) => !t.metal && t.value !== 'schwarz')?.color; if (c && free(c)) return c; }
  return PALETTE.find((c) => free(c)) ?? PALETTE[used.length % PALETTE.length];
}
/** Adds a realm to `m` and returns its number, or the number it already has. 0 = no room left. */
export function putRealm(m: Macht, r: { name: string; faction?: Entity<any>; /** a kingdom; `faction` then is the power that rules it */ place?: Entity<any> }): number {
  const old = m.realms.find((x) => (r.place ? x.placeId === r.place.id : !!r.faction && !x.placeId && x.factionId === r.faction.id)); if (old) return old.k;
  const k = Array.from({ length: MAX_REALMS }, (_, i) => i + 1).find((i) => !m.realms.some((x) => x.k === i)); if (!k) return 0;
  m.realms.push({ k, name: r.name, color: colorFor(m, r.faction), factionId: r.faction?.id ?? null, placeId: r.place?.id ?? null });
  return k;
}
/** The strongest faction that sits inside a kingdom gives it its coat of arms. */
export const rulerOf = (reich: Entity<any>, places: Entity<any>[], factions: Entity<any>[]) => factions.filter((f) => f.data.seatId === reich.id || ancestors(places, f.data.seatId).some((a) => a.id === reich.id)).sort((a, b) => (b.data.influence ?? 0) - (a.data.influence ?? 0))[0] as Entity<any> | undefined;
/** Pinned places from which a realm grows: the seat of a faction, everything inside a kingdom. */
export function seatsOf(r: Realm, places: Entity<any>[], mapId: Id, faction?: Entity<any>): Entity<any>[] {
  const pinned = (p?: Entity<any>) => !!p && p.data.pin?.mapId === mapId;
  if (r.placeId) { const l = places.filter((p) => pinned(p) && (p.id === r.placeId || ancestors(places, p.id).some((a) => a.id === r.placeId))); if (l.length) return l; }
  const seat = places.find((p) => p.id === faction?.data.seatId); if (!seat) return [];
  const at = [seat, ...ancestors(places, seat.id).reverse()].find(pinned);
  return at ? [at] : [];
}

// ------------------------------------------------------------------ moments
export interface NeuerStand { at: number; name: string; text?: string; cells: Uint8Array | string; geplant?: boolean; geheim?: boolean; eventId?: Id | null }
/** A new moment, with an entry in the timeline if wanted. Undo takes both away again. */
export async function addStand(map: Entity<any>, s: NeuerStand, o: { event?: { placeId?: Id | null; type?: string }; quiet?: boolean } = {}): Promise<Stand> {
  const ev = o.event && !s.eventId ? await createEntity('event', { name: s.name, summary: s.text, campaignId: map.campaignId, data: { time: s.at, type: (s.geplant ? 'geplant' : o.event.type ?? 'geschichte') as any, placeId: o.event.placeId ?? null, done: !s.geplant } }) : undefined;
  const neu: Stand = { id: newId(), at: s.at, name: s.name, text: s.text || undefined, cells: typeof s.cells === 'string' ? s.cells : pack(s.cells), ...(s.geplant ? { geplant: true } : {}), ...(s.geheim ? { geheim: true } : {}), eventId: s.eventId ?? ev?.id ?? null };
  await change(map.id, (m) => { m.staende.push(neu); });
  if (!o.quiet) toast(s.geplant ? `Eingeplant: ${s.name}.` : `Neuer Stand: ${s.name}.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void (async () => { await change(map.id, (m) => { m.staende = m.staende.filter((x) => x.id !== neu.id); }); if (ev) await deleteEntity(ev.id); })() } });
  return neu;
}
export const setStand = (mapId: Id, id: Id, p: Partial<Stand>, still = false) => change(mapId, (m) => { const s = m.staende.find((x) => x.id === id); if (s) Object.assign(s, p); }, { still });
export async function removeStand(map: Entity<any>, s: Stand) {
  await change(map.id, (m) => { m.staende = m.staende.filter((x) => x.id !== s.id); });
  toast(`Stand „${s.name}“ entfernt.`, { action: { label: 'Rückgängig', run: () => void change(map.id, (m) => { if (!m.staende.some((x) => x.id === s.id)) m.staende.push(s); }) } });
}
/** What was planned has happened. It takes effect now, also in the timeline. */
export async function comesTrue(map: Entity<any>, s: Stand, now: number) {
  const at = Math.min(s.at, now); await setStand(map.id, s.id, { geplant: false, at });
  const e = s.eventId ? await db.entities.get(s.eventId) : undefined, plan = e?.data.type === 'geplant' && !e.deletedAt;
  if (plan) await updateEntity(e.id, { data: { type: 'geschichte', done: true, time: at } });
  toast(`${s.name}: Das gilt jetzt auf der Weltkarte.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void (async () => { await setStand(map.id, s.id, { geplant: true, at: s.at }); if (plan) await updateEntity(e.id, { data: { type: 'geplant', done: false, time: e.data.time } }); })() } });
}
/** State of a place at a time. In the past only the history changes, today the place itself too. */
export async function setStateAt(id: Id, state: string, at: number, now: number, text?: string) {
  await updateEntity(id, (e: Entity<any>) => {
    const log: StateLog[] = e.data.stateLog ?? []; if (!log.length && e.data.state && at >= now) log.push({ id: newId(), at: Math.max(e.data.seit ?? 0, at - 1), state: e.data.state, text: 'Ausgangslage' });
    e.data.stateLog = [...log.filter((l) => at >= now || l.at !== at), { id: newId(), at, state, text: text?.trim() || undefined }].sort((a, b) => a.at - b.at); if (at >= now) e.data.state = state;
  });
}

// ------------------------------------------------------------------ stage and clock
export const showStand = (mapId: Id, stand: Id) => setStage({ mode: 'welt', welt: { mapId, stand }, entityId: null, assetId: null, title: undefined, text: undefined, camera: null });
/** The world as it is today, from the desk of the game master. false = there is nothing to show yet. */
export async function zeigeWelt(campaignId: Id | null): Promise<boolean> {
  const c = campaignId ? ((await db.entities.get(campaignId)) as Entity<'campaign'> | undefined) : undefined, id = c?.data.atlasMapId as Id | undefined, map = id ? await db.entities.get(id) : undefined, m = machtOf(map), now = c?.data.time ?? 0;
  const s = [...(m?.staende ?? [])].filter((x) => isPublic(x, now)).sort((a, b) => a.at - b.at).pop(); if (!map || map.deletedAt || !s) return false;
  await showStand(map.id, s.id); return true;
}
/** Which moment the group looks at right now, if it looks at this map. */
export const shownStand = (stage: StageState, mapId: Id) => (stage.mode === 'welt' && stage.welt?.mapId === mapId ? stage.welt.stand : null);
export async function takeDown() { const s = await getSetting<StageState>('stage', STAGE_DEFAULT); if (s.mode === 'welt') await setStage({ mode: 'titel', welt: null }); }

/** Planned borders whose hour has come: a message, nothing moves by itself. */
export function bootWandel() {
  on('time.advanced', async ({ time, oldTime }, msg) => {
    if (time <= oldTime || !msg.campaignId) return;
    const c = (await db.entities.get(msg.campaignId)) as Entity<'campaign'> | undefined, map = c?.data.atlasMapId ? await db.entities.get(c.data.atlasMapId) : undefined; if (!map || map.deletedAt) return;
    for (const s of (machtOf(map)?.staende ?? []).filter((x) => x.geplant && x.at > oldTime && x.at <= time).slice(0, 2)) toast(`Auf der Weltkarte fällig: ${s.name}`, { tone: 'warnung', action: { label: 'Ansehen', run: () => { location.hash = `#/m/welt?ansicht=karte&stand=${s.id}`; } } });
  });
}
/** From cells of the map to cells of the raster */
export const toRaster = (m: Pick<Macht, 'gw' | 'gh'>, map: Entity<any>, p: { x: number; y: number }): Pt => [(p.x / map.data.w) * m.gw, (p.y / map.data.h) * m.gh];

