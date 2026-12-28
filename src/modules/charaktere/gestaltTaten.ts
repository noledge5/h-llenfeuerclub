import { liveQuery } from 'dexie';
import { emit, on } from '@/core/bus';
import { createEntity, db, deleteEntity, getSetting, restoreEntity, updateEntity } from '@/core/db';
import { figurMit, zieheMit, zurueck } from '@/core/gestalt';
import { toast } from '@/core/store';
import type { Begleiter, Combatant, Entity, Gestalt, Id, Token } from '@/core/types';
import { begleiterAus, gestaltAus, verwandle, WILD, wildGrenzen } from './gestaltRegeln';
import { edition } from './regeln';

/** Shapes and companions in the database: sheet, figures on all maps and running fights always tell the same story. */
type Hero = Entity<'character'>;
export interface GestaltOptionen { /** back again at 0 hit points without asking */ auto: boolean; /** reminder when the time is up */ dauer: boolean }
export const GESTALT_OPTIONEN: GestaltOptionen = { auto: true, dauer: true };
export const gestaltOptionen = async (): Promise<GestaltOptionen> => ({ ...GESTALT_OPTIONEN, ...(await getSetting<Partial<GestaltOptionen>>('gestalt-optionen', {})) });

const kaempfe = async (test: (c: Combatant) => boolean) => ((await db.entities.where('kind').equals('combat').toArray()) as Entity<'combat'>[]).filter((e) => !e.deletedAt && e.data.status !== 'fertig' && e.data.combatants.some(test)).sort((a, b) => b.updatedAt - a.updatedAt);
const karten = async (test: (t: Token) => boolean) => ((await db.entities.where('kind').equals('map').toArray()) as Entity<'map'>[]).filter((e) => !e.deletedAt && e.data.tokens?.some(test)).sort((a, b) => b.updatedAt - a.updatedAt);

// ------------------------------------------------------------------ shapes
export interface Wahl { art: Gestalt['art']; stunden?: number; auto?: boolean; kostet?: boolean }
export async function werdeZu(heroId: Id, m: Entity<'monster'>, w: Wahl): Promise<void> {
  const { creaturePicture } = await import('@/modules/bestiarium/muenze');
  const bild = await creaturePicture(m), hero = (await db.entities.get(heroId)) as Hero | undefined;
  if (!hero) return;
  const zeit = hero.campaignId ? (await db.entities.get(hero.campaignId))?.data as any : undefined;
  const g = gestaltAus(m, { art: w.art, edition: edition(hero.data), auto: w.auto ?? (await gestaltOptionen()).auto, bild, bis: w.stunden && zeit?.time != null ? zeit.time + w.stunden * 60 : null, temp: w.art === 'wild' ? wildGrenzen(hero.data)?.temp : undefined });
  const vor = hero.data;
  const e = await updateEntity<'character'>(heroId, (x) => { x.data = verwandle(x.data, g, w.kostet ?? w.art === 'wild'); });
  if (!e) return;
  await zeigeGestalt(e);
  const { emitPowers } = await import('@/core/homebrew'); emitPowers(e, vor, e.data);
  await wirbel(heroId);
  toast(`${e.name} ist jetzt: ${m.name}.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void updateEntity<'character'>(heroId, (x) => { if (x.data.gestalt?.id === g.id) Object.assign(x.data, { hp: vor.hp, maxHp: vor.maxHp, tempHp: vor.tempHp, gestalt: vor.gestalt ?? null, resources: x.data.resources.map((r) => (r.id === WILD ? { ...r, used: vor.resources.find((y) => y.id === WILD)?.used ?? r.used } : r)) }); }).then((x) => x && zeigeGestalt(x)) } });
}
/** A swirl on the map where the figure stands, if it stands anywhere. */
async function wirbel(heroId: Id) { const m = (await karten((t) => t.entityId === heroId))[0], t = m?.data.tokens.find((k) => k.entityId === heroId); if (m && t) emit('fx.play', { effect: 'teleport', mapId: m.id, from: [t.x, t.y], to: [t.x, t.y], size: t.size }); }
export async function werdeWieder(heroId: Id): Promise<void> {
  let name = '';
  const e = await updateEntity<'character'>(heroId, (x) => {
    if (!x.data.gestalt) return;
    name = x.data.gestalt.name; Object.assign(x.data, zurueck(x.data));
    if (x.data.hp <= 0) { x.data.concentration = null; x.data.deathSaves = { success: 0, fail: 0 }; }
  });
  if (!e || !name) return;
  await zeigeGestalt(e); toast(`${e.name} ist wieder in der eigenen Gestalt.`);
}
/** Carries the shape of a sheet to every figure and every running fight. */
export async function zeigeGestalt(e: Hero): Promise<void> {
  const g = e.data.gestalt ?? null, alt = (t: Token) => t.entityId === e.id && (t.gestalt?.id ?? null) !== (g?.id ?? null);
  for (const m of await karten(alt)) await updateEntity<'map'>(m.id, (x) => { for (const t of x.data.tokens) if (alt(t)) { figurMit(t, g); zieheMit(x.data.tokens, [t.id]); t.hp = e.data.hp; t.maxHp = e.data.maxHp; } }, { version: false });
  const list = await kaempfe((c) => c.entityId === e.id && (c.gestalt?.id ?? null) !== (g?.id ?? null));
  if (list.length) { const { gleicheAb } = await import('@/modules/kampf/aktionen'); for (const f of list) await gleicheAb(f.id); }
}
/** Whoever changed the sheet, the figures follow. Also ends a shape that somebody set to 0 by hand. */
export function folgeGestalten() {
  const bekannt = new Map<Id, string | null>(); let kette: Promise<unknown> = Promise.resolve();
  liveQuery(() => db.entities.where('kind').equals('character').toArray()).subscribe({ next: (rows) => { kette = kette.then(async () => {
    for (const e of rows as Hero[]) {
      const g = e.data.gestalt, key = g?.id ?? null, neu = bekannt.has(e.id) ? bekannt.get(e.id) !== key : !!key;
      bekannt.set(e.id, key);
      if (neu && !e.deletedAt) await zeigeGestalt(e);
      if (g?.auto && g.tp === 'tausch' && e.data.hp <= 0 && g.ueber === undefined) await werdeWieder(e.id);
    }
  }).catch((x) => console.error('Gestalt', x)); }, error: (x) => console.error('Gestalt', x) });
  on('time.advanced', (p, msg) => { void (async () => {
    if (!(await gestaltOptionen()).dauer) return;
    for (const e of (await db.entities.where('kind').equals('character').toArray()) as Hero[]) { const bis = e.data.gestalt?.bis; if (!e.deletedAt && e.campaignId === msg.campaignId && bis && bis <= p.time && bis > p.oldTime) toast(`${e.name}: Die Zeit als ${e.data.gestalt!.name} ist um.`, { tone: 'warnung', action: { label: 'Zurückverwandeln', run: () => void werdeWieder(e.id) } }); }
  })(); });
}

// ------------------------------------------------------------------ companions
export const begleiterVon = async (heroId: Id) => ((await db.entities.where('kind').equals('npc').toArray()) as Entity<'npc'>[]).filter((e) => !e.deletedAt && e.data.begleiter?.von === heroId).sort((a, b) => a.createdAt - b.createdAt);
export async function neuerBegleiter(hero: Hero, art: Begleiter['art'], m: Entity<'monster'>, name: string): Promise<Entity<'npc'>> {
  const { creaturePicture } = await import('@/modules/bestiarium/muenze');
  return createEntity('npc', { name: name.trim() || m.name, summary: `${m.name}, gehört zu ${hero.name}`, campaignId: hero.campaignId, image: (await creaturePicture(m)) ?? undefined, tags: ['Begleiter'], visibility: 'players',
    data: { species: m.name, attitude: 90, status: 'lebt', statblockId: m.id, begleiter: begleiterAus(hero.id, art, m.data) }, links: [{ to: hero.id, rel: 'Begleiter von' }] });
}
/** An own person of the campaign joins a hero. */
export async function schliesseAn(hero: Hero, npc: Entity<'npc'>, art: Begleiter['art']) {
  const b = npc.data.statblockId ? await db.entities.get(npc.data.statblockId) : undefined;
  await updateEntity<'npc'>(npc.id, (e) => { e.data.begleiter = begleiterAus(hero.id, art, (b?.data as any) ?? { hp: 4, ac: 10, size: 'mittel' }); });
}
export async function aendereBegleiter(id: Id, p: Partial<Begleiter>) {
  const e = await updateEntity<'npc'>(id, (x) => { if (x.data.begleiter) x.data.begleiter = { ...x.data.begleiter, ...p }; }), b = e?.data.begleiter;
  if (!b || (p.hp === undefined && p.maxHp === undefined)) return;
  for (const m of await karten((t) => t.entityId === id)) await updateEntity<'map'>(m.id, (x) => { for (const t of x.data.tokens) if (t.entityId === id) Object.assign(t, { hp: b.hp, maxHp: b.maxHp, dead: b.hp <= 0 }); }, { version: false });
  for (const f of await kaempfe((c) => c.entityId === id)) await updateEntity<'combat'>(f.id, (x) => { for (const c of x.data.combatants) if (c.entityId === id) Object.assign(c, { hp: b.hp, maxHp: b.maxHp, dead: b.hp <= 0 }); });
}
export async function trennen(e: Entity<'npc'>, name: string) {
  const b = e.data.begleiter;
  await updateEntity<'npc'>(e.id, (x) => { x.data.begleiter = null; });
  toast(`${e.name} geht eigene Wege und bleibt unter Personen erhalten.`, { action: { label: 'Rückgängig', run: () => void updateEntity<'npc'>(e.id, (x) => { x.data.begleiter = b; }).then(() => toast(`${e.name} ist wieder bei ${name}.`)) } });
}
export async function loesche(e: Entity<'npc'>) { await deleteEntity(e.id); toast(`${e.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }

/** Where the hero stands right now: the map of the running fight, else the one touched last. */
export async function ortVon(heroId: Id): Promise<{ map?: Entity<'map'>; kampf?: Entity<'combat'>; held?: Combatant }> {
  const kampf = (await kaempfe((c) => c.entityId === heroId))[0], list = await karten((t) => t.entityId === heroId);
  return { kampf, map: list.find((m) => m.id === kampf?.data.mapId) ?? list[0], held: kampf?.data.combatants.find((c) => c.entityId === heroId) };
}
async function inDenKampf(kampf: Entity<'combat'>, neue: Combatant[]) { const { tu } = await import('@/modules/kampf/aktionen'), L = await import('@/modules/kampf/logik'); await tu(kampf.id, (s) => L.dazu(s, neue)); }
/** Puts a companion next to its hero, on the map and into the fight. */
export async function stelleAuf(heroId: Id, e: Entity<'npc'>) {
  const { map, kampf, held } = await ortVon(heroId), at = map?.data.tokens.find((t) => t.entityId === heroId);
  if (!map && !kampf) { toast('Stell zuerst die Heldenfigur auf eine Karte oder starte einen Kampf.', { tone: 'warnung' }); return; }
  let tokenId: Id | undefined;
  if (map && at) { const { place } = await import('@/modules/spieltisch/aktionen'); tokenId = await place(map.id, e, [at.x + (at.size + 1) / 2, at.y]); }
  if (kampf && !kampf.data.combatants.some((c) => c.entityId === e.id)) {
    const L = await import('@/modules/kampf/logik'), block = (e.data.statblockId ? await db.entities.get(e.data.statblockId) : undefined)?.data as any ?? {}, c = L.ausBegleiter(e, block, held);
    await inDenKampf(kampf, [{ ...c, initiative: c.initiative ?? held?.initiative ?? null, tokenId: kampf.data.mapId === map?.id ? tokenId ?? null : null }]);
  }
  toast(`${e.name} steht ${map ? `auf „${map.name}“` : 'im Kampf'}.`, { tone: 'gut' });
}
/** Creatures called for a while: figures and fighters only, no entry of their own. */
export async function beschwoere(hero: Hero, m: Entity<'monster'>, anzahl: number) {
  const { map, kampf, held } = await ortVon(hero.id), at = map?.data.tokens.find((t) => t.entityId === hero.id), n = Math.max(1, Math.min(16, Math.round(anzahl)));
  if (!map && !kampf) { toast('Stell zuerst die Heldenfigur auf eine Karte oder starte einen Kampf.', { tone: 'warnung' }); return; }
  const { creaturePicture } = await import('@/modules/bestiarium/muenze'), bild = await creaturePicture(m), figuren: { id: Id; name: string }[] = [];
  if (map && at) {
    const { tokenFor, freeSpot } = await import('@/modules/spieltisch/aktionen'), { change } = await import('@/modules/spieltisch/verlauf');
    await change(map.id, `${m.name} beschworen`, (d) => { for (let i = 0; i < n; i++) { const t: Token = { ...tokenFor(m, [at.x, at.y], d.tokens), side: 'verbuendet', begleiterVon: hero.id, image: bild }; if (n === 1 && !d.tokens.some((k) => k.name === m.name)) t.name = m.name; [t.x, t.y] = freeSpot(d, [at.x, at.y], t.size); d.tokens.push(t); figuren.push({ id: t.id, name: t.name }); } });
  }
  if (kampf) {
    const L = await import('@/modules/kampf/logik'), hier = kampf.data.mapId === map?.id;
    const neu = Array.from({ length: n }, (_, i) => L.ausStatblock({ id: m.id, name: figuren[i]?.name ?? m.name, kind: 'monster', data: m.data }, { side: 'verbuendet', xp: 0, begleiterVon: hero.id, nach: true, initiative: held?.initiative ?? null, tokenId: hier ? figuren[i]?.id ?? null : null }));
    await inDenKampf(kampf, figuren.length ? neu : L.nummeriere(neu, kampf.data.combatants));
  }
  toast(`${n > 1 ? `${n} × ` : ''}${m.name} ${n > 1 ? 'stehen' : 'steht'} ${hero.name} bei.`, { tone: 'gut' });
}
const beschworen = (heroId: Id) => (x: { begleiterVon?: Id | null; entityId?: Id | null; kind?: string }) => x.begleiterVon === heroId && !!x.entityId?.length;
/** Summoned creatures on maps and in fights. Companions with an entry of their own do not count. */
export async function beschworene(heroId: Id): Promise<number> {
  const eigene = new Set((await begleiterVon(heroId)).map((e) => e.id)), test = (x: any) => beschworen(heroId)(x) && !eigene.has(x.entityId);
  const ids = new Set<Id>(); for (const m of await karten(test)) m.data.tokens.filter(test).forEach((t) => ids.add(t.id)); for (const f of await kaempfe(test)) f.data.combatants.filter(test).forEach((c) => ids.add(c.tokenId ?? c.id));
  return ids.size;
}
export async function entlasse(heroId: Id) {
  const eigene = new Set((await begleiterVon(heroId)).map((e) => e.id)), test = (x: any) => beschworen(heroId)(x) && !eigene.has(x.entityId);
  for (const f of await kaempfe(test)) { const { tu } = await import('@/modules/kampf/aktionen'), L = await import('@/modules/kampf/logik'); await tu(f.id, (s) => L.notiere(s.combatants.filter(test).reduce((x, c) => L.entferne(x, c.id), s), 'Die beschworenen Wesen verschwinden.', 'gestalt')); }
  const { change } = await import('@/modules/spieltisch/verlauf');
  for (const m of await karten(test)) await change(m.id, 'Beschworene entlassen', (d) => { d.tokens = d.tokens.filter((t) => !test(t)); });
}
/** Up on the horse and down again. */
export async function reite(heroId: Id, e: Entity<'npc'>): Promise<void> {
  const { map } = await ortVon(heroId), held = map?.data.tokens.find((t) => t.entityId === heroId);
  if (!map || !held) { toast('Stell zuerst die Heldenfigur auf eine Karte.', { tone: 'warnung' }); return; }
  if (!map.data.tokens.some((t) => t.entityId === e.id)) await stelleAuf(heroId, e);
  const { change } = await import('@/modules/spieltisch/verlauf');
  let auf = false;
  await change(map.id, `${held.name} und ${e.name}`, (d) => {
    const h = d.tokens.find((t) => t.entityId === heroId), r = d.tokens.find((t) => t.entityId === e.id); if (!h || !r) return;
    auf = h.reitet !== r.id;
    if (auf) { h.reitet = r.id; h.x = r.x; h.y = r.y; h.elevation = 1.5; } else { h.reitet = null; h.elevation = 0; h.x = Math.min(d.w - 0.5, r.x + (r.size + 1) / 2); h.y = Math.floor(r.y) + 0.5; }
  });
  toast(auf ? `${held.name} sitzt auf ${e.name}.` : `${held.name} steigt ab.`);
}
