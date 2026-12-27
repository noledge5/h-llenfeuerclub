import { formatDate } from '@/core/clock';
import { db } from '@/core/db';
import { XP_BY_CR } from '@/core/rules';
import type { Entity, Id, ProposalData } from '@/core/types';
import { istBoss, type Kontext } from './katalog';

/**
 * The chain reaction: a boss or a known person falls, and the links of this creature say what that means for the world.
 * Only reads. Every line is a suggestion with an editable value.
 */
export type Zeile = { type: string; params: Record<string, any>; on: boolean };
type E = Entity<any>;
const klein = (s?: string) => (s ?? '').toLowerCase();
const staemme = (e: E) => [...e.name.split(/[\s,-]+/), ...e.tags, String(e.data?.type ?? '')].map(klein).filter((w) => w.length >= 4 && !['boss', 'humanoid', 'eine', 'einer', 'gegner', 'kult'].includes(w)).map((w) => w.slice(0, 5));
const TAT = /besieg|töt|erschlag|vernicht|bezwing|gegenüber|stoppe|aufhalten/;
export const zielPasst = (text: string, wesen: E) => { const t = klein(text); return staemme(wesen).some((s) => t.includes(s)) ; };
const FEIND = /feind|bekämpft|jagt|bedroh|opfer|gegner|unterdrück|fürchtet/i;
const FREUND = /verehrt|gehört|mitglied|anführ|verbünd|dient|diener|beschütz|gott|herr/i;

export function sammle(wesen: E, welt: E[], c: Pick<Kontext, 'payload' | 'campaign' | 'cal'>, nur?: string[]): Zeile[] {
  const will = (t: string) => !nur?.length || nur.includes(t), out: Zeile[] = [], p = c.payload, d = wesen.data ?? {}, kampf = !!p.combatId;
  const add = (type: string, params: Record<string, any>, on = true) => { out.push({ type, params, on }); };
  const byId = new Map(welt.map((e) => [e.id, e]));
  const ziele = new Set<Id>(wesen.links.map((l) => l.to));
  const rel = (e: E) => wesen.links.find((l) => l.to === e.id)?.rel ?? e.links.find((l) => l.to === wesen.id)?.rel;
  const verbunden = (e: E) => ziele.has(e.id) || e.links.some((l) => l.to === wesen.id) || klein(`${e.body ?? ''} ${e.secret ?? ''}`).includes(`[[${klein(wesen.name)}`) || JSON.stringify(e.data).includes(`"${wesen.id}"`);
  const art = (kind: string) => welt.filter((e) => e.kind === kind && !e.deletedAt && e.id !== wesen.id);
  // the module Personen already suggests the death of a person and the anger of the own faction
  const personen = wesen.kind === 'npc' && c.campaign?.data.livingNpcs !== false;

  if (will('musik')) add('musik', { id: 'sieg' }, !kampf || istBoss(p, wesen));
  const begegnungen = art('encounter').filter((e) => (e.data.foes ?? []).some((f: any) => f.monsterId === wesen.id)), beuteDort = new Set<Id>(begegnungen.flatMap((e) => e.data.loot?.itemIds ?? []));
  // in a fight the module Kampf hands out XP and loot of the encounter at the end: offered, but not ticked
  const xp = Number(p.xp ?? d.xp ?? XP_BY_CR[String(p.cr ?? d.cr)] ?? 0);
  if (will('ep') && xp > 0) add('ep', { xp }, !kampf);
  if (will('beute')) {
    const items = [...new Set<Id>([...wesen.links.map((l) => l.to), ...(d.itemIds ?? [])])].map((id) => byId.get(id)).filter((e): e is E => e?.kind === 'item');
    for (const i of items.slice(0, 5)) add('gegenstand', { id: i.id, qty: 1, characterId: null }, !(kampf && beuteDort.has(i.id)));
    const gold = Math.round(xp / 10) * 2; if (gold > 0) add('gold', { amount: gold }, !kampf && !beuteDort.size);
  }
  if (will('tot') && !personen && wesen.campaignId) add('besiegt', { id: wesen.id });

  const orte = art('place').filter((e) => e.id === d.placeId || rel(e)), ort = orte[0] ?? byId.get(c.campaign?.data.locationId ?? '');
  const quests: E[] = [];
  if (will('quests')) for (const q of art('quest').filter((e) => ['geruecht', 'offen', 'aktiv'].includes(e.data.status) && verbunden(e)).slice(0, 5)) {
    quests.push(q);
    const offen = (q.data.goals ?? []).filter((g: any) => !g.done && !g.optional), treffer = offen.filter((g: any) => zielPasst(g.text, wesen) || (TAT.test(klein(g.text)) && offen.length === 1));
    for (const g of treffer) add('quest.ziel', { id: q.id, ziel: g.id, text: g.text });
    add('quest.status', { id: q.id, status: 'erledigt', lohn: { xp: q.data.reward?.xp, gold: q.data.reward?.gold } }, q.data.status !== 'geruecht' && offen.length === treffer.length);
  }
  if (will('szenen')) {
    const szenen = art('scene').filter((s) => !s.data.done && (rel(s) || begegnungen.some((b) => b.id === s.data.encounterId || b.links.some((l) => l.to === s.id)))).slice(0, 2);
    for (const s of szenen) { add('szene.fertig', { id: s.id }); const next = s.data.next?.[0]?.to; if (next && byId.has(next)) add('freischalten', { id: next, tage: 0 }); }
    for (const e of art('event').filter((x) => x.data.type === 'geplant' && !x.data.done && rel(x)).slice(0, 3)) add('freischalten', { id: e.id, tage: 1 });
  }
  if (will('ruf')) for (const f of art('faction').filter((e) => rel(e) || e.id === d.factionId || e.data.leaderId === wesen.id || quests.some((q) => q.data.factionId === e.id)).slice(0, 5)) {
    const r = rel(f) ?? '', gross = istBoss(p, wesen) ? 15 : 8, eigene = f.id === d.factionId || f.data.leaderId === wesen.id || FREUND.test(r);
    if (eigene && personen && f.id === d.factionId) continue;
    // without a clear word the standing decides: friends are glad, enemies are angry
    add('ruf', { id: f.id, delta: eigene ? -gross : FEIND.test(r) || quests.some((q) => q.data.factionId === f.id) ? gross : (f.data.reputation ?? 0) < 0 ? -gross : Math.round(gross * 0.7) });
  }
  const wo = ort ? ` in ${ort.name}` : '', wann = c.campaign ? `Am ${formatDate(c.campaign.data.time, c.cal)} fiel ${wesen.name}${wo}.` : `${wesen.name} fiel${wo}.`;
  if (will('chronik')) add('chronik', { name: `${wesen.name} ist gefallen`, text: `${wann} Die Gruppe hat es vollbracht.`, tage: 0, placeId: ort?.id ?? null, links: [{ to: wesen.id, rel: 'Gefallen' }, ...quests.map((q) => ({ to: q.id, rel: 'Quest' }))] });
  if (will('journal')) add('notiz', { name: `${wesen.name} ist gefallen`, text: wann, journal: true });
  if (will('orte') && ort) {
    if (orte.length) add('ort', { id: ort.id, state: `befreit von ${wesen.name}` });
    const nah = art('place').filter((e) => e.id !== ort.id && (e.id === ort.data.parentId || (ort.data.parentId && e.data.parentId === ort.data.parentId)) && !['universum', 'ebene', 'kontinent', 'reich'].includes(e.data.type)).slice(0, 2);
    for (const n of nah) add('ort', { id: n.id, state: `atmet auf, seit ${wesen.name} fort ist` }, false);
  }
  return out;
}
export async function kette(c: Kontext, nur?: string[]): Promise<Zeile[]> {
  if (!c.wesen || !(istBoss(c.payload, c.wesen) || c.wesen.kind === 'npc') || c.payload.side === 'held') return [];
  const welt = c.campaignId ? ((await db.entities.where('campaignId').equals(c.campaignId).toArray()) as E[]).filter((e) => !e.deletedAt && !['proposal', 'automation', 'session', 'combat', 'map'].includes(e.kind)) : [];
  return sammle(c.wesen, welt, c, nur);
}
export type Aktionszeile = ProposalData['actions'][number];
