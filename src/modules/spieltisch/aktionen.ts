import { tokenImageOf } from '@/core/portrait';
import { emit } from '@/core/bus';
import { saveAsset } from '@/core/assets';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { conditionName, SIZES } from '@/core/rules';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import type { Combatant, ConditionId, Entity, Gestalt, Id, MapData, Pt, Token } from '@/core/types';
import { figurMit, kaempferMit, treffe } from '@/core/gestalt';
import { cutTo, gridOf, wholeCells } from '@/core/gitter';
import { heroToken } from './beispiel';
import { FOREIGN, readForeign } from './fremdkarte';
import { snap } from './raster';
import { LIGHTS } from './tisch';
import { change, inLine, remember } from './verlauf';

/** Library entry becomes a figure on the table. */
export function tokenFor(e: Entity<any>, at: Pt, others: Token[]): Token {
  if (e.kind === 'character') return heroToken(e, at);
  const d = e.data, b = e.kind === 'npc' ? e.data.begleiter : null, twins = others.filter((t) => t.entityId === e.id).length;
  const size = SIZES.find((s) => s.id === (b?.size ?? d.size))?.cells ?? 1, hp = b?.hp ?? (typeof d.hp === 'number' ? d.hp : undefined);
  return {
    id: newId(), name: e.kind === 'monster' ? `${e.name} ${twins + 1}` : e.name, x: at[0], y: at[1], size, side: e.kind === 'monster' ? 'gegner' : b || (d.attitude ?? 0) >= 40 ? 'verbuendet' : 'neutral',
    entityId: e.id, image: tokenImageOf(e), figureId: d.figureId, hp, maxHp: b?.maxHp ?? hp, vision: { range: 60, dark: (d.senses?.dunkelsicht ?? 0) / 1.5 }, dead: d.status === 'tot' || undefined, ...(b ? { begleiterVon: b.von } : {}),
  };
}
/** Next free place around a point. */
export function freeSpot(m: MapData, at: Pt, size: number): Pt {
  const g = m.grid.type, taken = (p: Pt) => m.tokens.some((t) => Math.hypot(t.x - p[0], t.y - p[1]) < (t.size + size) / 2 - 0.2);
  const inMap = (p: Pt): Pt => [Math.max(size / 2, Math.min(m.w - size / 2, p[0])), Math.max(size / 2, Math.min(m.h - size / 2, p[1]))];
  for (let r = 0; r < 8; r++) for (let i = 0; i < Math.max(1, r * 8); i++) { const a = (i / Math.max(1, r * 8)) * Math.PI * 2, p = inMap(snap(g, at[0] + Math.cos(a) * r * size, at[1] + Math.sin(a) * r * size, size)); if (!taken(p)) return p; }
  return inMap(snap(g, at[0], at[1], size));
}
export async function place(mapId: Id, e: Entity<any>, at: Pt): Promise<Id | undefined> {
  let id: Id | undefined;
  // heroes and their companions stand on the table only once
  await change(mapId, `${e.name} aufgestellt`, (m) => {
    const there = e.kind === 'character' || e.data.begleiter ? m.tokens.find((t) => t.entityId === e.id) : undefined;
    const t = there ?? tokenFor(e, at, m.tokens); [t.x, t.y] = freeSpot({ ...m, tokens: m.tokens.filter((k) => k !== there) }, at, t.size); id = t.id;
    if (!there) m.tokens.push(t);
  });
  return id;
}

interface Body { hp: number; temp: number; dead: boolean; saves?: { success: number; fail: number }; /** only when the hit ends a shape or brings it back */ top?: number; shape?: Gestalt | null }
/** From one state to the other on the map, on the sheet and in the fight. What somebody else changed in between is kept: only the difference counts. */
async function setBody(mapId: Id, tokenId: Id, from: Body, to: Body, top?: number) {
  let hp = to.hp, dead = to.dead, maxHp = top, entityId: Id | null | undefined;
  // runs inside the queue of the history (`inLine`), therefore not through change()
  await updateEntity<'map'>(mapId, (m) => {
    const k = m.data.tokens.find((q) => q.id === tokenId); if (!k) return;
    if (to.top) { maxHp = to.top; figurMit(k, to.shape); }
    maxHp ??= k.maxHp ?? to.hp; entityId = k.entityId;
    hp = Math.max(0, Math.min(maxHp, (k.hp ?? from.hp) + to.hp - from.hp)); dead = hp <= 0 && k.side !== 'held' && (to.dead || !!k.dead);
    Object.assign(k, { hp, maxHp, dead });
  }, { version: false });
  const sheet = entityId ? ((await db.entities.get(entityId)) as Entity<any> | undefined) : undefined, temp = (now: number | undefined) => Math.max(0, (now ?? from.temp) + to.temp - from.temp);
  if (sheet?.kind === 'character') await updateEntity(sheet.id, (e: Entity<any>) => { Object.assign(e.data, { hp, tempHp: temp(e.data.tempHp), ...(to.saves ? { deathSaves: to.saves } : {}), ...(to.top ? { maxHp: to.top, gestalt: to.shape ?? null } : {}) }); });
  if (sheet?.kind === 'npc' && sheet.data.begleiter) await updateEntity(sheet.id, (e: Entity<any>) => { e.data.begleiter = { ...e.data.begleiter, hp }; });
  const fight = await fightOn(mapId);
  if (fight) await updateEntity<'combat'>(fight.id, (e) => { const i = e.data.combatants.findIndex((q) => q.tokenId === tokenId), k = e.data.combatants[i]; if (k) e.data.combatants[i] = { ...(to.top ? kaempferMit(k, to.shape) : k), hp, tempHp: temp(k.tempHp), dead, ...(to.top ? { maxHp: to.top } : {}) }; });
}
/** Hit points of a figure. Writes through to the character sheet and the running fight, and tells everybody. */
export async function hit(mapId: Id, tokenId: Id, delta: number) {
  if (!delta) return;
  const map = (await db.entities.get(mapId)) as Entity<'map'> | undefined, t = map?.data.tokens.find((k) => k.id === tokenId);
  if (!map || !t) return;
  const sheet = t.entityId ? ((await db.entities.get(t.entityId)) as Entity<any> | undefined) : undefined, hero = sheet?.kind === 'character';
  const fight = await fightOn(mapId), c = fight?.data.combatants.find((k) => k.tokenId === tokenId);
  const maxHp = t.maxHp ?? c?.maxHp ?? 10, before = t.hp ?? c?.hp ?? maxHp;
  const tempHp = c?.tempHp ?? (hero ? sheet!.data.tempHp ?? 0 : 0), shape: Gestalt | null = (hero ? sheet!.data.gestalt : c?.gestalt) ?? null, r = treffe({ hp: before, maxHp, tempHp, gestalt: shape }, -delta), changed = delta < 0 && (r.leib.gestalt ?? null) !== shape;
  const temp = delta < 0 ? r.leib.tempHp : tempHp, hp = delta < 0 ? r.leib.hp : Math.min(maxHp, before + delta), dead = hp <= 0 && !hero && !(r.wartet && shape?.tp === 'tausch');
  const was: Body = { hp: before, temp: tempHp, dead: !!t.dead, ...(changed ? { top: maxHp, shape } : {}), ...(hero ? { saves: sheet!.data.deathSaves } : {}) }, now: Body = { hp, temp, dead, ...(changed ? { top: r.leib.maxHp, shape: r.leib.gestalt ?? null } : {}), ...(hero ? { saves: hp > 0 ? { success: 0, fail: 0 } : sheet!.data.deathSaves } : {}) };
  await inLine(() => setBody(mapId, tokenId, was, now, changed ? undefined : maxHp));
  if (r.beendet && delta < 0) toast(`${t.name} ist wieder in der eigenen Gestalt.`);
  remember(mapId, `${t.name}: ${delta < 0 ? '−' : '+'}${delta < 0 ? -delta : hp - before} TP`, (back) => (back ? setBody(mapId, tokenId, now, was) : setBody(mapId, tokenId, was, now)));
  const who = { combatId: fight?.id, combatantId: c?.id, entityId: t.entityId, tokenId, name: t.name };
  if (delta < 0) emit('creature.damaged', { ...who, amount: -delta, hp, maxHp: r.leib.maxHp }); else emit('creature.healed', { ...who, amount: hp - before, hp, maxHp });
  if (dead && before > 0) { emit('creature.defeated', { ...who, side: t.side, xp: sheet?.data.xp, cr: sheet?.data.cr }); }
}
export async function setConditions(mapId: Id, t: Token, id: ConditionId) {
  const on = !t.conditions?.includes(id);
  await inLine(() => writeCondition(mapId, t.id, id, on));
  remember(mapId, `${t.name}: ${conditionName(id)}${on ? '' : ' vorbei'}`, (back) => writeCondition(mapId, t.id, id, back ? !on : on));
  emit('creature.condition', { entityId: t.entityId, tokenId: t.id, name: t.name, condition: id, on });
}
async function writeCondition(mapId: Id, tokenId: Id, id: ConditionId, on: boolean) {
  const t = ((await db.entities.get(mapId)) as Entity<'map'> | undefined)?.data.tokens.find((k) => k.id === tokenId);
  if (!t || !!t.conditions?.includes(id) === on) return;
  const next = on ? [...(t.conditions ?? []), id] : (t.conditions ?? []).filter((k) => k !== id);
  await updateEntity<'map'>(mapId, (m) => { const k = m.data.tokens.find((q) => q.id === t.id); if (k) k.conditions = next; }, { version: false });
  const merge = (old: { id: ConditionId; rounds?: number | null }[] = []) => next.map((c) => old.find((o) => o.id === c) ?? { id: c });
  const sheet = t.entityId ? ((await db.entities.get(t.entityId)) as Entity<any> | undefined) : undefined;
  if (sheet?.kind === 'character') await updateEntity(sheet.id, (e: Entity<any>) => { e.data.conditions = merge(e.data.conditions); });
  const fight = await fightOn(mapId);
  if (fight) await updateEntity<'combat'>(fight.id, (e) => { const k = e.data.combatants.find((q) => q.tokenId === t.id); if (k) k.conditions = merge(k.conditions); });
}

/** The fight that belongs to a map and is not over. */
export async function fightOn(mapId: Id): Promise<Entity<'combat'> | undefined> {
  const rows = (await db.entities.where('kind').equals('combat').toArray()) as Entity<'combat'>[];
  return rows.filter((c) => !c.deletedAt && c.data.mapId === mapId && c.data.status !== 'fertig').sort((a, b) => b.updatedAt - a.updatedAt)[0];
}
async function combatantFor(t: Token): Promise<Combatant> {
  const e = t.entityId ? ((await db.entities.get(t.entityId)) as Entity<any> | undefined) : undefined, stat = e?.kind === 'npc' && e.data.statblockId ? ((await db.entities.get(e.data.statblockId)) as Entity<any> | undefined) : e, d = stat?.data ?? {};
  const hp = t.hp ?? d.hp ?? 10, maxHp = t.maxHp ?? d.maxHp ?? d.hp ?? 10;
  return kaempferMit<Combatant>({
    id: newId(), name: t.name, entityId: t.entityId ?? null, kind: e?.kind === 'character' || e?.kind === 'monster' || e?.kind === 'npc' ? e.kind : 'frei', side: t.side, initiative: null, hp, maxHp, tempHp: d.tempHp ?? 0, ac: d.derived?.ac ?? d.ac ?? 10,
    conditions: e?.kind === 'character' ? e.data.conditions ?? [] : (t.conditions ?? []).map((id) => ({ id })), concentration: null, used: {}, hidden: t.hidden, dead: t.dead, tokenId: t.id, morale: d.morale, behaviour: d.behaviour, ...(t.begleiterVon ? { begleiterVon: t.begleiterVon, nach: e?.data.begleiter?.nach ?? true } : {}),
  }, e?.kind === 'character' ? e.data.gestalt : null);
}
/** Opens the fight of this map, or makes one from the figures on the table. */
export async function startCombat(map: Entity<'map'>, ids: Id[]) {
  const old = await fightOn(map.id), chosen = map.data.tokens.filter((t) => !t.dead && (ids.length > 1 ? ids.includes(t.id) : t.side !== 'neutral'));
  if (old) {
    const fresh = ids.length ? await Promise.all(map.data.tokens.filter((t) => ids.includes(t.id) && !t.dead && !old.data.combatants.some((c) => c.tokenId === t.id)).map(combatantFor)) : [];
    if (fresh.length) await updateEntity<'combat'>(old.id, (e) => { e.data.combatants.push(...fresh); });
    location.hash = `#/m/kampf/${old.id}`; return;
  }
  if (!chosen.length) { toast('Stell zuerst Figuren auf den Tisch.', { tone: 'warnung' }); return; }
  const c = await createEntity('combat', { name: `Kampf: ${map.name}`, campaignId: map.campaignId, data: { status: 'vorbereitung', mapId: map.id, round: 0, turn: 0, combatants: await Promise.all(chosen.map(combatantFor)), log: [] } });
  location.hash = `#/m/kampf/${c.id}`;
}

/** Picture as a map. The printed grid gives the size; without one the usual 70 px do, and the size stays adjustable. Files of other map programs bring walls, doors and lights. */
export async function mapFromPicture(file: File, campaignId: Id | null) {
  const name = file.name.replace(/\.[^.]+$/, '');
  if (FOREIGN.test(file.name)) {
    const f = readForeign(await file.text()), a = await saveAsset(f.image, { name, tags: ['karte'], max: 5000 }), m = f.data;
    const e = await createEntity('map', { name, campaignId, image: a.id, data: { ...m, cell: (a.w ?? m.w * m.cell) / m.w, background: { assetId: a.id } } });
    const doors = m.walls!.filter((x) => x.kind === 'tuer').length; const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`; toast(`Karte übernommen: ${n(m.walls!.length - doors, 'Wand', 'Wände')}, ${n(doors, 'Tür', 'Türen')}, ${n(m.lights!.length, 'Licht', 'Lichter')}`, { tone: 'gut' });
    return e;
  }
  const found = await pictureWithGrid(file);
  if (found) {
    const a = await saveAsset(found.image, { name, tags: ['karte'], max: 5000 });
    toast(`Raster erkannt: ${found.w} × ${found.h} Felder`, { tone: 'gut' });
    return createEntity('map', { name, campaignId, image: a.id, data: { w: found.w, h: found.h, cell: (a.w ?? found.w * 70) / found.w, grid: { type: 'quadrat', visible: false, unit: 1.5 }, background: { assetId: a.id } } });
  }
  const a = await saveAsset(file, { tags: ['karte'], max: 5000 }), long = Math.max(a.w ?? 2100, a.h ?? 1400), cell = long > 5600 ? 140 : 70;
  const w = Math.max(5, Math.min(120, Math.round((a.w ?? 2100) / cell))), h = Math.max(1, Math.round((w * (a.h ?? 1400)) / (a.w ?? 2100)));
  return createEntity('map', { name, campaignId, image: a.id, data: { w, h, cell: (a.w ?? 2100) / w, background: { assetId: a.id } } });
}
/** The picture cut to whole cells, or null when no grid is printed on it. */
export async function pictureWithGrid(file: Blob): Promise<{ image: Blob; w: number; h: number } | null> {
  try {
    const f = await gridOf(file); if (!f) return null;
    const c = wholeCells(f, f.w, f.h); if (c.cols < 4 || c.rows < 3 || c.cols > 200 || c.rows > 200) return null;
    return { image: c.cut ? await cutTo(file, c) : file, w: c.cols, h: c.rows };
  } catch { return null; /* a picture the browser cannot read shows its own error when it is saved */ }
}
/** For a map that is already on the table. */
export async function fitGrid(map: Entity<'map'>): Promise<string | null> {
  const id = map.data.background?.assetId, a = id ? await db.assets.get(id) : undefined, f = a && (await pictureWithGrid(a.blob));
  if (!f) return null;
  const n = f.image === a!.blob ? a! : await saveAsset(f.image, { name: a!.name, tags: a!.tags, max: 5000 });
  await change(map.id, 'Raster aus dem Bild', (d) => { d.w = f.w; d.h = f.h; d.cell = (n.w ?? f.w * 70) / f.w; d.background = { ...d.background, assetId: n.id }; d.grid = { ...d.grid, type: 'quadrat', visible: false }; });
  return `${f.w} × ${f.h} Felder`;
}
export function carryLight(mapId: Id, t: Token, preset: string | null) {
  const q = LIGHTS.find((l) => l.id === preset);
  return change(mapId, q ? `${q.name} angezündet` : 'Licht gelöscht', (m) => { m.lights = m.lights.filter((l) => l.tokenId !== t.id); if (q) m.lights.push({ id: newId(), x: t.x, y: t.y, bright: q.bright, dim: q.dim, color: q.color, flicker: q.flicker, on: true, tokenId: t.id }); });
}
export async function toggleDoor(mapId: Id, wallId: Id, force = false) {
  let open: boolean | null = null, secret = false;
  await change(mapId, 'Tür', (m) => { const w = m.walls.find((k) => k.id === wallId); if (!w || (w.locked && !w.open && !force)) return; if (force) w.locked = false; w.open = !w.open; open = w.open; secret = w.kind === 'geheimtuer'; });
  if (open === null) { toast('Diese Tür ist verschlossen.', { action: { label: 'Aufschließen', run: () => void toggleDoor(mapId, wallId, true) } }); return; }
  sound.sfx('tuer'); emit('map.door', { mapId, wallId, open });
  if (secret && open) toast('Die Geheimtür ist jetzt für alle sichtbar.');
}
