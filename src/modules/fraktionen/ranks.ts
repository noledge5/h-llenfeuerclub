import { emit } from '@/core/bus';
import { createEntity, db, newId, updateEntity } from '@/core/db';
import type { Entity, Id } from '@/core/types';

export type Faction = Entity<'faction'>;
export interface Rank { at: number; name: string; gain: string }
/** `at` = lowest reputation of the rank. A faction may rename them and note what they bring (data.ranks). */
export const RANKS: Rank[] = [
  { at: -100, name: 'Todfeind', gain: 'Wird gejagt. Kein Gespräch ohne Waffen.' }, { at: -70, name: 'Verfeindet', gain: 'Keine Dienste, doppelte Preise bei Mittelsleuten.' }, { at: -40, name: 'Unerwünscht', gain: 'Wird beobachtet und abgewiesen.' },
  { at: -10, name: 'Unbekannt', gain: 'Niemand hilft, niemand stört.' }, { at: 15, name: 'Geduldet', gain: 'Kleine Aufträge und offene Ohren.' }, { at: 40, name: 'Angesehen', gain: 'Unterkunft, faire Preise, Hinweise.' }, { at: 70, name: 'Verbündet', gain: 'Hilfe in der Not, Zugang zu Verborgenem.' }, { at: 90, name: 'Ehrenmitglied', gain: 'Stimme im inneren Kreis.' },
];
export const clampRep = (n: number) => Math.max(-100, Math.min(100, Math.round(n)));
export const ranksOf = (f?: { data: Record<string, any> }): Rank[] => RANKS.map((r, i) => ({ at: r.at, name: f?.data.ranks?.[i]?.name || r.name, gain: f?.data.ranks?.[i]?.gain ?? r.gain }));
export function rankAt(rep: number, ranks: Rank[] = RANKS) {
  let i = 0;
  ranks.forEach((r, n) => { if (rep >= r.at) i = n; });
  const next = ranks[i + 1];
  return { index: i, rank: ranks[i], next, missing: next ? next.at - rep : 0 };
}
export const repColor = (n: number) => (n <= -40 ? 'var(--blut)' : n < -10 ? 'var(--glut)' : n < 15 ? 'var(--text-3)' : n < 40 ? 'var(--gruenspan)' : 'var(--gut)');

/** Changes the standing of the party, writes the history and tells the bus. */
export async function changeReputation(id: Id, delta: number, why?: string) {
  const f = (await db.entities.get(id)) as Faction | undefined;
  if (!f) return;
  const from = f.data.reputation ?? 0, value = clampRep(from + delta), real = value - from;
  if (!real) return;
  const c = f.campaignId ? ((await db.entities.get(f.campaignId)) as Entity<'campaign'> | undefined) : undefined;
  await updateEntity<'faction'>(id, (e) => { e.data.reputation = value; e.data.history = [{ id: newId(), time: c?.data.time ?? 0, text: why || 'Ruf geändert', delta: real }, ...(e.data.history ?? [])].slice(0, 200); });
  emit('faction.reputation', { factionId: id, name: f.name, reputation: value, delta: real }, f.campaignId);
}

// ------------------------------------------------------------------ diplomacy
export const STANCES = [
  { value: -80, label: 'Krieg', color: 'var(--blut)' }, { value: -40, label: 'Gespannt', color: 'var(--glut)' }, { value: 0, label: 'Neutral', color: 'var(--text-3)' }, { value: 40, label: 'Freundlich', color: 'var(--gruenspan)' }, { value: 80, label: 'Bündnis', color: 'var(--gut)' },
];
export const stance = (v: number) => STANCES.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a));
export const relationTo = (f: Faction, to: Id) => f.data.relations?.find((r) => r.to === to);
export async function setRelation(a: Id, b: Id, value: number, note: string | undefined, both: boolean) {
  const put = (x: Id, y: Id) => updateEntity<'faction'>(x, (e) => { const rest = (e.data.relations ?? []).filter((r) => r.to !== y); e.data.relations = value === 0 && !note ? rest : [...rest, { to: y, value, note }]; });
  await put(a, b); if (both) await put(b, a);
}

// ------------------------------------------------------------------ clocks (trackers linked to the faction)
export const createClock = (f: Faction, name: string, max: number) => createEntity('tracker', { name, campaignId: f.campaignId, data: { value: 0, max, style: 'uhr', category: 'Fraktion', thresholds: [{ at: max, text: `${f.name}: ${name} ist vollendet.` }] }, links: [{ to: f.id, rel: 'fraktion' }] });
export async function setClock(id: Id, value: number) {
  const t = (await db.entities.get(id)) as Entity<'tracker'> | undefined;
  if (!t) return;
  const v = Math.max(0, Math.min(t.data.max, value)), hit = (t.data.thresholds ?? []).filter((x) => !x.done && v >= x.at && t.data.value < x.at);
  await updateEntity<'tracker'>(id, (e) => { e.data.value = v; e.data.thresholds = (e.data.thresholds ?? []).map((x) => (v >= x.at ? { ...x, done: true } : { ...x, done: false })); });
  emit('tracker.changed', { trackerId: id, name: t.name, value: v, max: t.data.max }, t.campaignId);
  for (const h of hit) emit('tracker.reached', { trackerId: id, name: t.name, at: h.at, text: h.text }, t.campaignId);
}
