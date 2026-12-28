import { tokenImageOf } from '@/core/portrait';
import { treffe } from '@/core/gestalt';
import { werdeZu } from '@/modules/charaktere/gestaltTaten';
import { emit } from '@/core/bus';
import { advanceTime, DAY } from '@/core/clock';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import { roll } from '@/core/dice';
import { generate, hasGenerator } from '@/core/generate';
import { emitPowers } from '@/core/homebrew';
import { setMonsterOpen } from '@/core/library';
import { abilityName, damageName, mod, pbForLevel } from '@/core/rules';
import { sound } from '@/core/sound';
import { setStage } from '@/core/stage';
import type { Ability, Entity, Id, Kind, MapData, Token } from '@/core/types';
import { create } from 'zustand';

/** Runs the actions. Only data, bus events and the core facades, never another module. */
type Params = Record<string, any>;
export interface Lauf { campaignId: Id | null; name: string; grund?: string; protokoll: Protokoll }

/** Remembers every entity before the first change, so that a whole letter can be taken back. */
export class Protokoll {
  vorher = new Map<Id, Entity<any>>();
  erstellt: Id[] = [];
  async merke(id: Id) { if (!this.vorher.has(id) && !this.erstellt.includes(id)) { const e = await db.entities.get(id); if (e) this.vorher.set(id, structuredClone(e)); } }
  async aendern(id: Id, f: (e: Entity<any>) => void) { await this.merke(id); return updateEntity<any>(id, f); }
  async neu<K extends Kind>(kind: K, init: Parameters<typeof createEntity<K>>[1]) { const e = await createEntity(kind, init); this.erstellt.push(e.id); return e; }
}

// ---------------------------------------------------------------- slips for the game master, they stay until read
export interface Zettel { id: Id; titel: string; text: string }
export const useZettel = create<{ zettel: Zettel[]; weg: (id: Id) => void }>((set, get) => ({ zettel: [], weg: (id) => set({ zettel: get().zettel.filter((z) => z.id !== id) }) }));
export const sageDir = (titel: string, text: string) => useZettel.setState((s) => ({ zettel: [...s.zettel.slice(-3), { id: newId(), titel, text }] }));

const lade = async (id?: Id | null) => (id ? ((await db.entities.get(id)) as Entity<any> | undefined) : undefined);
const jetzt = async (l: Lauf) => ((await lade(l.campaignId))?.data.time as number | undefined) ?? 0;
const klemme = (n: number, a = -100, b = 100) => Math.max(a, Math.min(b, Math.round(n)));
export async function gruppe(campaignId: Id | null): Promise<Entity<'character'>[]> {
  const party = ((await lade(campaignId))?.data.party ?? []) as Id[];
  return ((await db.entities.bulkGet(party)) as (Entity<'character'> | undefined)[]).filter((e): e is Entity<'character'> => !!e && !e.deletedAt);
}
async function gibEp(l: Lauf, xp: number, jeder?: boolean) {
  const party = await gruppe(l.campaignId), teil = jeder ? xp : Math.floor(xp / Math.max(1, party.length));
  if (teil > 0) for (const h of party) await l.protokoll.aendern(h.id, (e) => { e.data.xp = (e.data.xp ?? 0) + teil; });
  return party.length ? teil : 0;
}
async function gibGold(l: Lauf, amount: number, reason: string) {
  if (!l.campaignId || !amount) return;
  await l.protokoll.aendern(l.campaignId, (c) => { c.data.gold = (c.data.gold ?? 0) + amount; });
  emit('gold.changed', { amount, reason }, l.campaignId);
}
/** Walls near a point hide nothing here: the rule says who shows up, the game master confirms it. */
export const naheFiguren = (m: MapData, x: number, y: number, r: number, hidden: boolean): Token[] => m.tokens.filter((t) => !!t.hidden === hidden && t.side !== 'held' && Math.hypot(t.x - x, t.y - y) <= r + t.size / 2);

/** Somebody without a sheet: the hit points lie on the map and in the running fight. */
async function trifftGegner(p: Params, l: Lauf, n: number) {
  const kampf = await lade(p.combatId), wer = kampf?.data.combatants?.find((c: any) => c.id === p.combatantId), mapId = kampf?.data.mapId ?? p.mapId, tokenId = wer?.tokenId ?? p.tokenId;
  let hp: number | undefined, maxHp = 0, name = wer?.name ?? '', dead = false, vor = 0;
  const neu = (x: { hp?: number; maxHp?: number; tempHp?: number }) => { const top = x.maxHp ?? x.hp ?? 0, puffer = p.heilen ? 0 : Math.min(x.tempHp ?? 0, n); vor = x.hp ?? top; maxHp = top; return p.heilen ? Math.min(top, vor + n) : Math.max(0, vor - (n - puffer)); };
  if (wer) await l.protokoll.aendern(kampf!.id, (e) => { const c = e.data.combatants.find((x: any) => x.id === wer.id); hp = neu(c); dead = hp <= 0; Object.assign(c, { hp, dead, tempHp: p.heilen ? c.tempHp : Math.max(0, (c.tempHp ?? 0) - n) }); });
  if (mapId && tokenId) await l.protokoll.aendern(mapId, (e) => { const t = (e.data.tokens as Token[]).find((x) => x.id === tokenId); if (!t) return; hp ??= neu(t); name ||= t.name; dead = hp <= 0; Object.assign(t, { hp, maxHp: t.maxHp ?? maxHp, dead }); });
  if (hp === undefined) { sageDir(l.name, `${n} ${p.heilen ? 'Heilung' : 'Schaden'}, von Hand eintragen: Dieses Wesen steht gerade weder im Kampf noch auf einer Karte.`); return; }
  const ziel = { combatId: kampf?.id, combatantId: wer?.id, tokenId, entityId: p.entityId, name, hp, maxHp };
  if (p.heilen) emit('creature.healed', { ...ziel, amount: hp - vor }, l.campaignId); else emit('creature.damaged', { ...ziel, amount: n, type: p.type || undefined }, l.campaignId);
  if (dead && vor > 0) emit('creature.defeated', { ...ziel, side: wer?.side ?? 'gegner' }, l.campaignId);
}

const LAUF: Record<string, (p: Params, l: Lauf) => Promise<void> | void> = {
  musik: (p) => sound.music(p.id || null),
  klang: (p) => emit('sfx.play', { sound: p.sound }),
  effekt: (p) => emit('fx.play', { effect: p.effect, mapId: p.mapId, to: p.to, size: p.size }),
  async wetter(p, l) {
    if (!l.campaignId) return;
    const c = await l.protokoll.aendern(l.campaignId, (e) => { e.data.weather = { ...e.data.weather, kind: p.kind, temperature: p.temperature === undefined || p.temperature === '' ? e.data.weather?.temperature ?? 12 : Number(p.temperature), text: undefined, manual: true }; });
    if (c) emit('weather.changed', { kind: p.kind, temperature: c.data.weather.temperature }, l.campaignId);
  },
  async buehne(p) {
    const e = await lade(p.id), basis = { title: p.title || e?.name, text: p.text || undefined, camera: null };
    if (e?.kind === 'map') await setStage({ ...basis, mode: 'karte', mapId: e.id, entityId: null, assetId: null });
    else if (e?.kind === 'handout') await setStage({ ...basis, mode: 'handout', entityId: e.id, assetId: null });
    else if (e?.kind === 'puzzle') await setStage({ ...basis, mode: 'raetsel', entityId: e.id, assetId: null });
    else if (e?.kind === 'shop' || e?.kind === 'stronghold' || e?.kind === 'ship') await setStage({ ...basis, mode: e.kind === 'shop' ? 'laden' : e.kind === 'ship' ? 'schiff' : 'festung', entityId: e.id, assetId: null });
    else if (e?.kind === 'npc') await setStage({ ...basis, mode: 'dialog', entityId: e.id, assetId: e.image ?? null });
    else await setStage({ ...basis, mode: e?.image ? 'bild' : 'titel', entityId: e?.id ?? null, assetId: e?.image ?? null });
  },
  async 'figur.zeigen'(p, l) {
    const m = await lade(p.mapId); if (!m) return;
    const ids = new Set(p.wo === 'eine' ? [p.tokenId] : p.wo === 'alle' ? (m.data as MapData).tokens.filter((t) => t.side !== 'held').map((t) => t.id) : naheFiguren(m.data, p.x ?? 0, p.y ?? 0, Number(p.radius ?? 8), !p.verstecken).map((t) => t.id));
    await l.protokoll.aendern(m.id, (e) => { for (const t of e.data.tokens as Token[]) if (ids.has(t.id)) t.hidden = !!p.verstecken; });
  },
  async tuer(p, l) {
    let anders = false;
    await l.protokoll.aendern(p.mapId, (e) => { const w = (e.data as MapData).walls.find((x) => x.id === p.wallId); if (w && !!w.open === !!p.zu) { w.open = !p.zu; anders = true; } });
    if (anders) emit('map.door', { mapId: p.mapId, wallId: p.wallId, open: !p.zu }, l.campaignId);
  },
  async rettungswurf(p, l) {
    const was = `Rettungswurf auf ${abilityName((p.ability ?? 'dex') as Ability)}, SG ${p.dc ?? 13}`, folge = p.folge ? ` Bei Misslingen: ${p.folge}` : '';
    if (!p.wuerfeln) { sageDir(l.name, `${was}.${folge}`); return; }
    const alle = await gruppe(l.campaignId), wer = p.wer === 'ausloeser' ? alle.filter((h) => h.id === p.characterId) : alle, a = (p.ability ?? 'dex') as Ability;
    const zeilen = (wer.length ? wer : alle).map((h) => { const pb = h.data.derived?.pb ?? pbForLevel(h.data.classes.reduce((s, c) => s + c.level, 0) || 1), b = mod(h.data.abilities[a]) + (h.data.saves.includes(a) ? pb : 0), r = roll(`1d20${b < 0 ? b : `+${b}`}`, { label: `${h.name}: ${was}`, by: h.name, characterId: h.id }); return `${h.name} ${r.total} ${r.total >= Number(p.dc ?? 13) ? 'geschafft' : 'misslungen'}`; });
    sageDir(was, `${zeilen.join(', ')}.${folge}`);
  },
  async schaden(p, l) {
    const ganze = await gruppe(l.campaignId), opfer = p.wer === 'ausloeser' ? await lade(p.characterId ?? p.entityId) : undefined, r = roll(p.expr || '2d6', { label: l.name }), n = Math.max(0, r.total);
    if (p.wer === 'ausloeser' && opfer?.kind !== 'character') return trifftGegner(p, l, n);
    for (const h of opfer ? [opfer as Entity<'character'>] : ganze) {
      let hp = 0, vor = 0;
      await l.protokoll.aendern(h.id, (e) => { const d = e.data; vor = d.hp; const leib = p.heilen ? { hp: Math.min(d.maxHp, d.hp + n) } : treffe({ hp: d.hp, maxHp: d.maxHp, tempHp: d.tempHp ?? 0, gestalt: d.gestalt }, n).leib; Object.assign(d, leib); hp = d.hp; if (hp > 0) d.deathSaves = { success: 0, fail: 0 }; });
      const wer = { entityId: h.id, name: h.name, hp, maxHp: h.data.maxHp };
      if (p.heilen) emit('creature.healed', { ...wer, amount: hp - vor }, l.campaignId); else emit('creature.damaged', { ...wer, amount: n, type: p.type || undefined }, l.campaignId);
    }
    sageDir(l.name, `${n} ${p.heilen ? 'Trefferpunkte geheilt' : p.type ? `${damageName(p.type)}schaden` : 'Schaden'}: ${opfer ? opfer.name : ganze.map((h) => h.name).join(', ')}.`);
  },
  async kraft(p, l) {
    const wer = p.wer === 'ausloeser' ? [await lade(p.characterId ?? p.entityId)].filter((e) => e?.kind === 'character') as Entity<'character'>[] : await gruppe(l.campaignId), ohne: string[] = [];
    for (const h of wer) {
      if (!h.data.resources?.some((r) => r.id === p.powerId)) { ohne.push(h.name); continue; }
      let vor = h.data;
      const e = await l.protokoll.aendern(h.id, (x) => { vor = structuredClone(x.data); for (const r of x.data.resources) if (r.id === p.powerId) r.used = Math.max(0, Math.min(r.max, r.used - (Number(p.delta ?? 1) || 0))); });
      if (e) emitPowers(e, vor, e.data);
    }
    if (ohne.length) sageDir(l.name, `${ohne.join(', ')} ${ohne.length > 1 ? 'haben' : 'hat'} diese Kraft nicht auf dem Bogen.`);
  },
  wuerfeln: (p, l) => { const r = roll(p.expr || '2d6', { label: p.label || l.name, secret: !!p.secret }); sageDir(p.label || l.name, `${String(p.expr || '2d6').replace(/d/g, 'W')} ergibt ${r.total}.`); },
  meldung: (p, l) => sageDir(l.name, p.text),
  phase: (p, l) => sageDir(l.name, p.text),
  async verwandeln(p, l) {
    const npc = await lade(p.id), m = await lade(p.monsterId); if (!npc || !m) return;
    // a hero under a curse keeps the own sheet and wears the shape on top
    if (npc.kind === 'character') { await l.protokoll.merke(npc.id); await werdeZu(npc.id, m as Entity<'monster'>, { art: 'verwandlung' }); return; }
    await l.protokoll.aendern(npc.id, (e) => { e.data.formerStatblockId = e.data.statblockId ?? null; e.data.statblockId = m.id; });
    const cells = { winzig: 0.5, klein: 1, mittel: 1, gross: 2, riesig: 3, gigantisch: 4 }[m.data.size as string] ?? 1;
    for (const k of await db.entities.where('kind').equals('map').filter((e) => !e.deletedAt && (e.data as MapData).tokens?.some((t) => t.entityId === npc.id)).toArray())
      await l.protokoll.aendern(k.id, (e) => { for (const t of e.data.tokens as Token[]) if (t.entityId === npc.id) Object.assign(t, { name: `${npc.name} (${m.name})`, size: cells, hp: m.data.hp, maxHp: m.data.hp, side: 'gegner', image: tokenImageOf(m) ?? t.image }); });
  },
  async ep(p, l) { const teil = await gibEp(l, Number(p.xp) || 0, p.jeder); if (teil) emit('note.logged', { text: `${teil} EP für jeden: ${l.name}` }, l.campaignId); },
  gold: (p, l) => gibGold(l, Number(p.amount) || 0, l.name),
  async gegenstand(p, l) {
    const item = await lade(p.id), wer = (await lade(p.characterId)) ?? (await gruppe(l.campaignId))[0], name = item?.name ?? p.name; if (!wer || !name) return;
    await l.protokoll.aendern(wer.id, (e) => { e.data.inventory = [...(e.data.inventory ?? []), { id: newId(), itemId: item?.id ?? null, name, qty: Math.max(1, Number(p.qty) || 1) }]; });
    emit('item.gained', { itemId: item?.id, name, characterId: wer.id }, l.campaignId);
  },
  async tabelle(p, l) {
    const t = await lade(p.id); let text = '';
    if (t) { const rows = t.data.rows as { weight: number; text: string }[], sum = rows.reduce((s, r) => s + (r.weight || 1), 0); let n = Math.random() * sum; text = (rows.find((r) => (n -= r.weight || 1) < 0) ?? rows[0])?.text ?? ''; text = text.replace(/\[\[([^\]]+)\]\]/g, (a, f) => { try { return String(roll(f, { silent: true }).total); } catch { return a; } }); }
    else if (hasGenerator('schatz')) { const r = await generate<any>('schatz'); text = typeof r === 'string' ? r : r?.text ?? r?.body ?? r?.summary ?? r?.name ?? ''; }
    if (text) sageDir(t?.name ?? 'Schatz', text);
    if (text) await l.protokoll.neu('note', { name: `${t?.name ?? 'Schatz'}: ${l.name}`, campaignId: l.campaignId, body: text, tags: ['Fund'] });
  },
  async 'szene.start'(p, l) {
    const s = await lade(p.id); if (!s) return;
    if (s.data.done) await l.protokoll.aendern(s.id, (e) => { e.data.done = false; });
    if (l.campaignId) await l.protokoll.aendern(l.campaignId, (c) => { c.data.currentSceneId = s.id; c.data.nextSceneId = null; if (s.data.placeId) c.data.locationId = s.data.placeId; });
    if (s.data.mapId) await setStage({ mode: 'karte', mapId: s.data.mapId, title: undefined, text: undefined, entityId: null, assetId: null, camera: null });
    emit('scene.started', { sceneId: s.id, name: s.name }, l.campaignId);
    const ort = await lade(s.data.placeId); if (ort) emit('party.moved', { placeId: ort.id, name: ort.name }, l.campaignId);
  },
  async 'szene.fertig'(p, l) {
    const s = await lade(p.id), time = await jetzt(l); if (!s || s.data.done) return;
    await l.protokoll.aendern(s.id, (e) => { e.data.done = true; e.data.outcome = { at: Date.now(), time, consequence: e.data.consequence }; });
    if (l.campaignId) await l.protokoll.aendern(l.campaignId, (c) => { if (c.data.currentSceneId === s.id) c.data.currentSceneId = null; });
    emit('scene.completed', { sceneId: s.id, name: s.name }, l.campaignId);
  },
  async freischalten(p, l) {
    const e = await lade(p.id), time = await jetzt(l); if (!e) return;
    if (e.kind === 'scene' && l.campaignId) await l.protokoll.aendern(l.campaignId, (c) => { c.data.nextSceneId = e.id; });
    else if (e.kind === 'event') await l.protokoll.aendern(e.id, (x) => { x.data.time = time + Math.max(0, Number(p.tage) || 0) * DAY; x.data.done = false; });
  },
  async 'quest.status'(p, l) {
    const q = await lade(p.id); if (!q || q.data.status === p.status) return;
    const fertig = p.status === 'erledigt', lohn = q.data.reward ?? {}, time = await jetzt(l);
    await l.protokoll.aendern(q.id, (e) => { e.data.status = p.status; if (fertig) { e.data.goals = (e.data.goals ?? []).map((g: any) => (g.optional ? g : { ...g, done: true, hidden: false })); e.data.completedAt = time; e.data.timesDone = (e.data.timesDone ?? 0) + 1; } });
    const teil = fertig && lohn.xp ? await gibEp(l, lohn.xp) : 0, party = teil ? (await gruppe(l.campaignId)).length : 0;
    if (fertig) for (const id of (q.data.nextQuestIds ?? []) as Id[]) { const n = await lade(id); if (n && n.data.status === 'geruecht') { await l.protokoll.aendern(id, (e) => { e.data.status = 'offen'; if (q.visibility === 'players' && e.data.type !== 'geheim') e.visibility = 'players'; }); emit('quest.updated', { questId: id, name: n.name, status: 'offen' }, l.campaignId); } }
    emit('quest.updated', { questId: q.id, name: q.name, status: p.status }, l.campaignId);
    if (fertig) { emit('quest.completed', { questId: q.id, name: q.name, xp: teil * party || undefined, gold: lohn.gold || undefined }, l.campaignId); await gibGold(l, lohn.gold ?? 0, `Quest „${q.name}“`); }
  },
  async 'quest.ziel'(p, l) {
    const such = String(p.ziel ?? '').toLowerCase();
    const q = await l.protokoll.aendern(p.id, (e) => { for (const g of e.data.goals ?? []) if (!such || g.id === p.ziel || g.text.toLowerCase().includes(such)) { g.done = true; g.hidden = false; } });
    if (q) emit('quest.updated', { questId: q.id, name: q.name, status: q.data.status }, l.campaignId);
  },
  async 'quest.neu'(p, l) { const q = await l.protokoll.neu('quest', { name: p.name, campaignId: l.campaignId, body: p.text, data: { status: p.status ?? 'geruecht' } }); emit('quest.updated', { questId: q.id, name: q.name, status: q.data.status }, l.campaignId); },
  async tracker(p, l) {
    const t = await lade(p.id); if (!t) return;
    const value = klemme(p.modus === 'setzen' ? Number(p.wert) || 0 : t.data.value + Number(p.wert ?? 1), 0, t.data.max);
    if (value === t.data.value) return;
    await l.protokoll.aendern(t.id, (e) => { e.data.value = value; });
    emit('tracker.changed', { trackerId: t.id, name: t.name, value, max: t.data.max }, l.campaignId);
  },
  async notiz(p, l) {
    if (p.journal && l.campaignId) await l.protokoll.aendern(l.campaignId, (c) => { c.data.journal = [...(Array.isArray(c.data.journal) ? c.data.journal : []), { id: newId(), at: Date.now(), text: [p.name, p.text].filter(Boolean).join('\n') }]; });
    else await l.protokoll.neu('note', { name: p.name, body: p.text, campaignId: l.campaignId, tags: ['Automatik'], data: { time: await jetzt(l) } });
  },
  async ruf(p, l) {
    const f = await lade(p.id); if (!f) return;
    const von = f.data.reputation ?? 0, neu = klemme(von + (Number(p.delta) || 0)), delta = neu - von, time = await jetzt(l); if (!delta) return;
    await l.protokoll.aendern(f.id, (e) => { e.data.reputation = neu; e.data.history = [{ id: newId(), time, text: l.grund || l.name, delta }, ...(e.data.history ?? [])].slice(0, 200); });
    emit('faction.reputation', { factionId: f.id, name: f.name, reputation: neu, delta }, l.campaignId);
  },
  async haltung(p, l) {
    const n = await lade(p.id); if (!n) return;
    const von = n.data.attitude ?? 0, neu = klemme(von + (Number(p.delta) || 0)), delta = neu - von, time = await jetzt(l), text = p.grund || l.grund || l.name;
    await l.protokoll.aendern(n.id, (e) => { e.data.attitude = neu; if (delta) e.data.attitudeLog = [...(e.data.attitudeLog ?? []), { id: newId(), time, value: neu, delta, why: text }].slice(-60); e.data.memories = [{ id: newId(), time, text, delta: delta || undefined, origin: p.origin }, ...(e.data.memories ?? [])]; });
    if (delta) emit('npc.attitude', { npcId: n.id, name: n.name, attitude: neu, delta }, l.campaignId);
  },
  async 'npc.status'(p, l) {
    const n = await lade(p.id), time = await jetzt(l); if (!n || n.data.status === p.status) return;
    await l.protokoll.aendern(n.id, (e) => { e.data.status = p.status; e.data.statusLog = [...(e.data.statusLog ?? []), { time, status: p.status, why: l.grund }]; });
    emit('npc.status', { npcId: n.id, name: n.name, status: p.status }, l.campaignId);
  },
  async besiegt(p, l) {
    const e = await lade(p.id), time = await jetzt(l); if (!e) return;
    if (e.kind === 'npc') return LAUF['npc.status']({ id: e.id, status: 'tot' }, l);
    await l.protokoll.aendern(e.id, (x) => { x.data.defeatedAt = time; if (!x.tags.includes('Besiegt')) x.tags = [...x.tags, 'Besiegt']; });
  },
  async chronik(p, l) { const time = (await jetzt(l)) + Math.max(0, Number(p.tage) || 0) * DAY; await l.protokoll.neu('event', { name: p.name, body: p.text, summary: String(p.text ?? '').split('\n')[0].slice(0, 140) || undefined, campaignId: l.campaignId, links: (p.links ?? []) as { to: Id; rel: string }[], data: { time, type: Number(p.tage) > 0 ? 'geplant' : 'gruppe', placeId: p.placeId ?? null } }); },
  async ort(p, l) { await l.protokoll.aendern(p.id, (e) => { e.data.state = p.state; }); },
  async zeit(p, l) { if (l.campaignId) { await l.protokoll.merke(l.campaignId); await advanceTime(l.campaignId, Math.max(1, Number(p.minuten) || 60)); } },
  async sichtbar(p, l) { const e = await lade(p.id); if (e?.kind === 'monster' && e.campaignId === null) { await setMonsterOpen(e, true); return; } await l.protokoll.aendern(p.id, (e) => { e.visibility = 'players'; }); },
};
export const kannAusfuehren = (type: string) => type in LAUF;
export async function fuehreAus(type: string, params: Params, l: Lauf) { await LAUF[type]?.(params ?? {}, l); }
