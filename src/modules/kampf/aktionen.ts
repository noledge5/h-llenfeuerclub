import { tokenImageOf } from '@/core/portrait';
import { nanoid } from 'nanoid';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { emit } from '@/core/bus';
import { createEntity, db, updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { useCampaignId, useSetting } from '@/core/hooks';
import { figurMit, kaempferMit } from '@/core/gestalt';
import { mod, SIZES } from '@/core/rules';
import type { Combatant, CombatState, Entity, Id, MonsterData, Token } from '@/core/types';
import * as L from './logik';
import type { Reserve } from './typen';
import { trefferAus } from './film';
import { film, filmZurueck } from './filmTaten';

/** Applies the pure rules to the database, writes through to characters and tokens, tells the bus. */
export type Tat = (s: CombatState) => L.Schritt | CombatState;
export const UNDO_MAX = 30;

export async function tu(id: Id, tat: Tat, o: { undo?: boolean } = {}): Promise<L.Schritt | undefined> {
  let out: L.Schritt | undefined, campaign: Id | null = null;
  await db.transaction('rw', db.entities, db.versions, async () => {
    const e = (await db.entities.get(id)) as Entity<'combat'> | undefined;
    if (!e) return;
    campaign = e.campaignId;
    const r = tat(e.data), step: L.Schritt = 'state' in r ? r : { state: r, events: [], hints: [] };
    if (step.state === e.data) return;
    if (o.undo !== false) await merke(e);
    await db.entities.put({ ...e, data: step.state, updatedAt: Date.now() });
    await schreibeDurch(e.data, step.state);
    out = step;
  });
  if (out) void film(id, { treffer: (out as L.Schritt).events.map((ev) => trefferAus(ev.type, ev.payload)).filter((t) => !!t) });
  if (out) for (const ev of (out as L.Schritt).events) emit(ev.type, { combatId: id, ...ev.payload } as any, campaign);
  return out;
}

// ------------------------------------------------------------------ undo: one row per step in the versions table
async function merke(e: Entity<'combat'>) {
  await db.versions.add({ entityId: e.id, at: Date.now(), snapshot: { ...e, data: { ...e.data, log: [], logLen: e.data.log.length } as any } });
  const keys = await db.versions.where('entityId').equals(e.id).primaryKeys();
  if (keys.length > UNDO_MAX) await db.versions.bulkDelete(keys.sort((a, b) => a - b).slice(0, keys.length - UNDO_MAX));
}
export async function rueckgaengig(id: Id): Promise<boolean> {
  let ab = 0;
  const ok = await db.transaction('rw', db.entities, db.versions, async () => {
    const e = (await db.entities.get(id)) as Entity<'combat'> | undefined;
    const last = (await db.versions.where('entityId').equals(id).sortBy('id')).pop();
    if (!e || !last) return false;
    const { logLen, ...data } = last.snapshot.data as any;
    const next: CombatState = { ...data, log: e.data.log.slice(0, logLen) };
    await db.entities.put({ ...e, data: next, updatedAt: Date.now() });
    await db.versions.delete(last.id!);
    ab = last.at;
    await schreibeDurch(e.data, next);
    for (const c of e.data.combatants) if (c.gestalt?.kostet && c.entityId && next.combatants.find((x) => x.id === c.id)?.gestalt?.id !== c.gestalt.id && !(last.snapshot.data as any).combatants.some((x: Combatant) => x.gestalt?.id === c.gestalt!.id))
      await updateEntity<'character'>(c.entityId, (h) => { h.data.resources = h.data.resources?.map((r) => (r.id === 'wilde-gestalt' ? { ...r, used: Math.max(0, r.used - 1) } : r)); });
    return true;
  });
  if (ok) await filmZurueck(id, ab);
  return ok;
}
export const useUndoZahl = (id?: Id) => useLiveQuery(() => (id ? db.versions.where('entityId').equals(id).count() : 0), [id]) ?? 0;

// ------------------------------------------------------------------ write through and back
const gleich = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
async function schreibeDurch(alt: CombatState, neu: CombatState) {
  const tokens: Combatant[] = [];
  for (const c of neu.combatants) {
    const v = alt.combatants.find((x) => x.id === c.id);
    if (v && v.hp === c.hp && v.tempHp === c.tempHp && v.maxHp === c.maxHp && !!v.dead === !!c.dead && gleich(v.conditions, c.conditions) && gleich(v.deathSaves, c.deathSaves) && gleich(v.concentration, c.concentration) && gleich(v.gestalt, c.gestalt)) continue;
    if (c.kind === 'character' && c.entityId) await updateEntity<'character'>(c.entityId, { data: { hp: c.hp, maxHp: c.maxHp, tempHp: c.tempHp, conditions: c.conditions.map(({ id, rounds }) => ({ id, rounds })), deathSaves: c.deathSaves ?? { success: 0, fail: 0 }, concentration: c.concentration ?? null, ...(c.gestalt || v?.gestalt ? { gestalt: c.gestalt ?? null } : {}) } });
    if (c.kind === 'npc' && c.begleiterVon && c.entityId) await updateEntity<'npc'>(c.entityId, (e) => { if (e.data.begleiter) e.data.begleiter = { ...e.data.begleiter, hp: c.hp, maxHp: c.maxHp }; });
    if (c.tokenId) tokens.push(c);
  }
  if (tokens.length && neu.mapId) await updateEntity<'map'>(neu.mapId, (m) => { for (const c of tokens) { const t = m.data.tokens?.find((x) => x.id === c.tokenId); if (t) figurMit(t, c.gestalt), Object.assign(t, { hp: c.hp, maxHp: c.maxHp, dead: !!c.dead, conditions: c.conditions.map((z) => z.id) }); } }, { version: false });
}
/** Changes made on the character sheet or on the map during the fight come back into the fight. Reads both sides in one transaction. */
export async function gleicheAb(id: Id) {
  await db.transaction('rw', db.entities, async () => {
    const e = (await db.entities.get(id)) as Entity<'combat'> | undefined;
    if (!e || e.data.status === 'fertig') return;
    const map = e.data.mapId ? ((await db.entities.get(e.data.mapId)) as Entity<'map'> | undefined) : undefined;
    let changed = false;
    const combatants = await Promise.all(e.data.combatants.map(async (c) => {
      let n = c;
      if (c.kind === 'character' && c.entityId) {
        const d = ((await db.entities.get(c.entityId)) as Entity<'character'> | undefined)?.data;
        if (d) {
          if ((d.gestalt?.id ?? null) !== (c.gestalt?.id ?? null)) n = c = kaempferMit(c, d.gestalt), changed = true;
          const ac = c.acHand ? c.ac : d.gestalt ? d.gestalt.block.ac + (Number(d.acBonus) || 0) : d.derived?.ac ?? c.ac;
          const cond = (d.conditions ?? []).map((z) => ({ id: z.id, rounds: z.rounds ?? null, source: c.conditions.find((x) => x.id === z.id)?.source }));
          if (d.hp !== c.hp || d.maxHp !== c.maxHp || (d.tempHp ?? 0) !== c.tempHp || !gleich(cond.map((z) => [z.id, z.rounds]), c.conditions.map((z) => [z.id, z.rounds ?? null])) || !gleich(d.concentration, c.concentration) || ac !== c.ac)
            n = { ...c, hp: d.hp, maxHp: d.maxHp, tempHp: d.tempHp ?? 0, conditions: cond, concentration: d.concentration ?? null, ac, dead: d.hp > 0 ? false : c.dead, stable: d.hp > 0 ? false : c.stable };
        }
      } else if (c.kind === 'npc' && c.begleiterVon && c.entityId) {
        const b = ((await db.entities.get(c.entityId)) as Entity<'npc'> | undefined)?.data.begleiter;
        if (b && (b.hp !== c.hp || b.maxHp !== c.maxHp)) n = { ...c, hp: b.hp, maxHp: b.maxHp, dead: b.hp <= 0 };
      } else if (c.tokenId && map) {
        const t = map.data.tokens?.find((x) => x.id === c.tokenId);
        if (t && typeof t.hp === 'number' && t.hp !== c.hp) n = { ...c, hp: t.hp, dead: t.hp <= 0 ? true : t.dead ?? false };
      }
      if (n !== c) changed = true;
      return n;
    }));
    if (changed) await db.entities.put({ ...e, data: { ...e.data, combatants }, updatedAt: Date.now() });
  });
}
export function useAbgleich(e?: Entity<'combat'>) {
  const ids = (e?.data.combatants ?? []).filter((c) => c.kind === 'character' || (c.kind === 'npc' && c.begleiterVon)).map((c) => c.entityId!).join(' ');
  const stamp = useLiveQuery(async () => {
    const rows = await db.entities.bulkGet([...ids.split(' ').filter(Boolean), ...(e?.data.mapId ? [e.data.mapId] : [])]);
    return rows.map((r) => `${r?.updatedAt ?? 0}:${(r?.data as any)?.derived?.ac ?? ''}`).join();
  }, [ids, e?.data.mapId]);
  const id = e?.id, live = e && e.data.status !== 'fertig';
  useEffect(() => { if (id && live && stamp) void gleicheAb(id); }, [id, live, stamp]);
}

// ------------------------------------------------------------------ options, every suggestion can be switched off
export interface Optionen { treffer: boolean; schadenDirekt: boolean; vorteil: boolean; konzentration: boolean; dauern: boolean; wellen: boolean; moral: boolean; klug: boolean; gruppen: boolean; aufnehmen: boolean; zugzeit: number }
export const OPTIONEN: Optionen = { treffer: true, schadenDirekt: true, vorteil: true, konzentration: true, dauern: true, wellen: true, moral: true, klug: true, gruppen: true, aufnehmen: true, zugzeit: 0 };
export function useOptionen(): [Optionen, (p: Partial<Optionen>) => void] {
  const [o, set] = useSetting<Partial<Optionen>>('kampf-optionen', {});
  return [{ ...OPTIONEN, ...o }, (p) => set({ ...o, ...p })];
}
export async function optionen(): Promise<Optionen> { return { ...OPTIONEN, ...((await db.kv.get('kampf-optionen'))?.value ?? {}) }; }

// ------------------------------------------------------------------ finding and starting fights
export async function aktiverKampf(campaignId: Id | null): Promise<Entity<'combat'> | undefined> {
  const rows = (await db.entities.where('kind').equals('combat').toArray()) as Entity<'combat'>[];
  return rows.filter((e) => !e.deletedAt && e.campaignId === campaignId && e.data.status !== 'fertig').sort((a, b) => b.updatedAt - a.updatedAt)[0];
}
export function useAktiverKampf() {
  const campaign = useCampaignId();
  return useLiveQuery(() => aktiverKampf(campaign), [campaign]);
}

export interface GegnerZeile { id?: Id; monsterId: Id; count: number; wave?: number; hidden?: boolean; behaviour?: MonsterData['behaviour'] }
export interface StartOptionen {
  campaignId: Id | null;
  name?: string;
  encounter?: Entity<'encounter'>;
  gegner: GegnerZeile[];
  party: Id[];
  mapId?: Id | null;
  /** put missing figures on the map */
  figuren?: boolean;
  /** roll initiative for the heroes too */
  heldenWuerfeln?: boolean;
}
const cells = (size?: string) => SIZES.find((s) => s.id === size)?.cells ?? 1;

/** Builds the fight in the state „vorbereitung“: foes have rolled, heroes type in their initiative. */
export async function bereiteKampf(o: StartOptionen): Promise<Entity<'combat'>> {
  const opt = await optionen();
  const d = o.encounter?.data;
  const helden = ((await db.entities.bulkGet(o.party)) as (Entity<'character'> | undefined)[]).filter((e): e is Entity<'character'> => !!e && !e.deletedAt);
  const list: Combatant[] = helden.map((h) => { const c = L.ausCharakter(h); const b = h.data.derived?.initiative ?? c.dex ?? 0; return o.heldenWuerfeln ? { ...c, initiative: roll(`1d20${plus(b)}`, { silent: true }).total } : c; });
  // whoever travels with a hero comes along
  const nah = (await db.entities.where('kind').equals('npc').filter((e) => { const b = (e.data as any).begleiter; return !e.deletedAt && !!b?.dabei && b.hp > 0 && o.party.includes(b.von); }).toArray()) as Entity<'npc'>[];
  for (const e of nah) {
    const block = (e.data.statblockId ? await db.entities.get(e.data.statblockId) : undefined)?.data as any ?? {}, c = L.ausBegleiter(e, block, list.find((h) => h.entityId === e.data.begleiter!.von));
    list.push(c.nach ? c : { ...c, initiative: roll(`1d20${plus(c.dex ?? 0)}`, { silent: true }).total });
  }
  const wellen = new Map<number, Combatant[]>();
  let vorhanden: Combatant[] = [];
  for (const g of o.gegner) {
    const m = (await db.entities.get(g.monsterId)) as Entity<'monster'> | undefined;
    if (!m) continue;
    const gemeinsam = roll(`1d20${plus(mod(m.data.abilities?.dex ?? 10))}`, { silent: true }).total;
    const neue = L.nummeriere(Array.from({ length: Math.max(1, g.count) }, () => L.ausStatblock({ id: m.id, name: m.name, kind: m.kind, data: m.data }, {
      foeId: g.id, wave: g.wave, hidden: g.hidden || undefined, behaviour: g.behaviour ?? m.data.behaviour, initiative: opt.gruppen ? gemeinsam : roll(`1d20${plus(mod(m.data.abilities?.dex ?? 10))}`, { silent: true }).total,
    })), vorhanden);
    vorhanden = [...vorhanden, ...neue];
    const w = g.wave ?? 1;
    wellen.set(w, [...(wellen.get(w) ?? []), ...neue]);
  }
  const erste = Math.min(...wellen.keys(), 1);
  const reserve: Reserve[] = [...wellen].filter(([w]) => w > erste).sort((a, b) => a[0] - b[0]).map(([wave, combatants]) => { const p = d?.waves?.find((x) => x.n === wave); return { wave, round: p ? p.round : wave, text: p?.text, combatants }; });
  const gegner = wellen.get(erste) ?? [];
  let combatants = [...list, ...gegner];
  if (o.mapId) combatants = await setzeFiguren(o.mapId, combatants, o.encounter, o.figuren !== false);
  const state: Partial<CombatState> = {
    status: 'vorbereitung', encounterId: o.encounter?.id ?? null, mapId: o.mapId ?? null, round: 0, turn: 0, combatants: L.sortiert(combatants), log: [], reserve,
    boss: combatants.some((c) => c.boss) || reserve.some((r) => r.combatants.some((c) => c.boss)), goal: d?.goal, timeLimit: d?.timeLimit, flee: d?.flee, hazards: d?.hazards, loot: d?.loot,
  };
  return createEntity('combat', { name: o.name || o.encounter?.name || (gegner.length ? L.zusammengefasst(gegner) : 'Kampf'), campaignId: o.campaignId, data: state, links: o.encounter ? [{ to: o.encounter.id, rel: 'aus Begegnung' }] : [] });
}
const plus = (n: number) => (n < 0 ? String(n) : `+${n}`);

/** Free cells around a point, the nearest first. */
export function plaetzeUm(start: { x: number; y: number }, n: number, belegt: { x: number; y: number }[], w: number, h: number): [number, number][] {
  const out: [number, number, number][] = [];
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = start.x + dx, y = start.y + dy; if (x < 0 || y < 0 || x > w || y > h || belegt.some((b) => Math.abs(b.x - x) < 0.9 && Math.abs(b.y - y) < 0.9)) continue; out.push([x, y, Math.hypot(dx, dy * 1.2)]); }
  return out.sort((a, b) => a[2] - b[2]).slice(0, n).map(([x, y]) => [x, y]);
}
/** Links figures that stand on the map already and adds the missing ones: foes at their planned place, heroes at theirs or at the lower edge. */
async function setzeFiguren(mapId: Id, list: Combatant[], encounter: Entity<'encounter'> | undefined, neu: boolean): Promise<Combatant[]> {
  const ents = new Map((await db.entities.bulkGet([...new Set(list.map((c) => c.entityId).filter(Boolean) as Id[])])).filter(Boolean).map((e) => [e!.id, e!]));
  const lauf = new Map<string, number>();
  let out = list;
  await updateEntity<'map'>(mapId, (m) => {
    m.data.tokens ??= [];
    const used = new Set<Id>();
    let held = 0, frei = 0; const start = encounter?.data.heroStart, gruppe = start ? plaetzeUm(start, list.length, [...m.data.tokens.filter((t) => !t.dead), ...(encounter?.data.placements ?? [])], m.data.w, m.data.h) : [];
    out = list.map((c) => {
      const da = c.kind === 'character' || c.begleiterVon ? m.data.tokens.find((t) => !used.has(t.id) && t.entityId === c.entityId) : m.data.tokens.find((t) => !used.has(t.id) && !t.dead && t.side === 'gegner' && t.entityId === c.entityId);
      if (da) { used.add(da.id); figurMit(da, c.gestalt); Object.assign(da, { hp: c.hp, maxHp: c.maxHp, dead: false }); return { ...c, tokenId: da.id }; }
      if (!neu) return c;
      const e = ents.get(c.entityId ?? ''), n = lauf.get(c.foeId ?? '') ?? 0;
      lauf.set(c.foeId ?? '', n + 1);
      const p = c.foeId ? encounter?.data.placements?.find((x) => x.foeId === c.foeId && x.n === n) : undefined;
      const size = cells((e?.data as any)?.begleiter?.size ?? (e?.data as any)?.size);
      const [x, y] = p ? [p.x, p.y] : (c.side === 'held' || c.begleiterVon) && gruppe[held] ? gruppe[held++] : c.side === 'held' || c.begleiterVon ? [m.data.w / 2 - 2.5 + (held % 6), m.data.h - 1.5 - Math.floor(held++ / 6)] : [Math.max(1, m.data.w / 2 - 4) + (frei % 8), 1.5 + Math.floor(frei++ / 8)];
      const t: Token = { id: nanoid(10), x, y, size, name: c.name, entityId: c.entityId, image: tokenImageOf(e), figureId: (e?.data as any)?.figureId ?? null, side: c.side, hidden: c.hidden, hp: c.hp, maxHp: c.maxHp, conditions: c.conditions.map((z) => z.id), ...(c.begleiterVon ? { begleiterVon: c.begleiterVon } : {}) };
      figurMit(t, c.gestalt); m.data.tokens.push(t); used.add(t.id);
      return { ...c, tokenId: t.id };
    });
  }, { version: false });
  return out;
}

// ------------------------------------------------------------------ after the fight
export interface Verteilung { xp: number; helden: Id[]; gold: number; goldAn?: Id | null; gegenstaende: { itemId: Id; characterId: Id }[] }
export async function verteile(combatId: Id, v: Verteilung) {
  const c = (await db.entities.get(combatId)) as Entity<'combat'> | undefined;
  if (!c) return;
  for (const id of v.helden) if (v.xp > 0) await updateEntity<'character'>(id, (e) => { e.data.xp = (e.data.xp ?? 0) + v.xp; });
  if (v.gold > 0) {
    if (v.goldAn) await updateEntity<'character'>(v.goldAn, (e) => { e.data.coins = { ...e.data.coins, gm: (e.data.coins?.gm ?? 0) + v.gold }; });
    else if (c.campaignId) await updateEntity<'campaign'>(c.campaignId, (e) => { e.data.gold = (e.data.gold ?? 0) + v.gold; });
    emit('gold.changed', { amount: v.gold, reason: `Beute: ${c.name}` }, c.campaignId);
  }
  for (const g of v.gegenstaende) {
    const item = await db.entities.get(g.itemId);
    if (!item) continue;
    await updateEntity<'character'>(g.characterId, (e) => { e.data.inventory = [...(e.data.inventory ?? []), { id: nanoid(10), itemId: item.id, name: item.name, qty: 1 }]; });
    emit('item.gained', { itemId: item.id, name: item.name, characterId: g.characterId }, c.campaignId);
  }
  await tu(combatId, (s) => ({ ...s, handedOut: true }), { undo: false });
}
export async function beendeKampf(id: Id, sieg: boolean) {
  const r = await tu(id, (s) => L.beende(s, sieg), { undo: false });
  const enc = r?.state.encounterId;
  if (enc) await updateEntity<'encounter'>(enc, { data: { playedAt: Date.now() } });
  return r;
}
