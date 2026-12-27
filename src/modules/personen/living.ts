import { type BusEvents, type BusEventName, on } from '@/core/bus';
import { DAY } from '@/core/clock';
import { createEntity, db, updateEntity } from '@/core/db';
import type { Entity, Id, ProposalData } from '@/core/types';
import { changeReputation } from '../fraktionen/ranks';
import { changeAttitude, type Memory, type Npc, relation, setStatus, signedText } from './logic';

/** Living persons: every rule only suggests. Action types match the module `automatik`, so its inbox can run them too. */
export type Suggestion = ProposalData['actions'][number];
export const isLiving = (c?: Entity<'campaign'>) => !!c && c.data.livingNpcs !== false;

const mood = (n: Npc, delta: number, grund: string, extra: Record<string, any> = {}): Suggestion => ({ type: 'haltung', params: { id: n.id, delta, grund, ...extra }, text: `${n.name}: Haltung ${signedText(delta)} (${grund})`, on: true });
const alive = (n: Npc) => n.data.status !== 'tot';
const tie = (a: Npc, b: Id) => (a.data.relations ?? []).find((r) => r.to === b);

/** A person or a member of a faction fell. Party members falling move nobody here. */
export function afterDefeat(npcs: Npc[], p: { entityId?: Id | null; name: string; side: string }, factionId?: Id | null): Suggestion[] {
  if (p.side === 'held') return [];
  const victim = npcs.find((n) => n.id === p.entityId), out: Suggestion[] = [];
  const fid = victim?.data.factionId ?? factionId, foe = p.side === 'gegner';
  if (victim && alive(victim)) out.push({ type: 'npc.status', params: { id: victim.id, status: 'tot' }, text: `${victim.name}: Zustand auf „Tot“ setzen`, on: true });
  for (const n of npcs) {
    if (n.id === victim?.id || !alive(n)) continue;
    const t = victim ? tie(n, victim.id) ?? tie(victim, n.id) : undefined, tone = t ? relation(t.type).tone : 0;
    if (tone > 0 && foe) out.push(mood(n, -30, `Trauert um ${p.name}`));
    else if (tone < 0 && foe) out.push(mood(n, 15, `Ist froh, dass ${p.name} besiegt ist`));
    else if (fid && n.data.factionId === fid && foe) out.push(mood(n, -10, `Die Gruppe hat ${p.name} besiegt`));
  }
  if (fid && foe) out.push({ type: 'ruf', params: { id: fid, delta: -5 }, text: `Ruf bei der Fraktion von ${p.name} −5`, on: true });
  return out;
}
export function afterQuest(npcs: Npc[], q: { name: string; giverId?: Id | null; factionId?: Id | null }): Suggestion[] {
  const g = npcs.find((n) => n.id === q.giverId), out: Suggestion[] = [];
  if (g && alive(g)) out.push(mood(g, 15, `Die Gruppe hat „${q.name}“ erledigt`));
  const fid = q.factionId ?? g?.data.factionId;
  if (fid) out.push({ type: 'ruf', params: { id: fid, delta: 5 }, text: 'Ruf bei der Fraktion +5', on: true });
  return out;
}
export function afterReputation(npcs: Npc[], p: { factionId: Id; name: string; delta: number }): Suggestion[] {
  const d = Math.trunc(p.delta / 2);
  if (Math.abs(p.delta) < 5) return [];
  return npcs.filter((n) => alive(n) && n.data.factionId === p.factionId).map((n) => mood(n, d, d > 0 ? `${p.name} spricht gut über die Gruppe` : `${p.name} spricht schlecht über die Gruppe`));
}
/** News walk from person to person: half as strong with each step, turned around between enemies, forgotten after ten days. */
export function gossip(npcs: Npc[], time: number, max = 6): Suggestion[] {
  const out: Suggestion[] = [], told = new Set<string>();
  for (const a of npcs) {
    if (a.data.status !== 'lebt') continue;
    for (const m of (a.data.memories ?? []) as Memory[]) {
      if (!m.delta || Math.abs(m.delta) < 6 || time - m.time > 10 * DAY) continue;
      const root = m.origin ?? m.id, news = m.text.replace(/^Von .+? gehört: /, '');
      for (const b of npcs) {
        if (b.id === a.id || b.data.status !== 'lebt') continue;
        const t = tie(a, b.id) ?? tie(b, a.id);
        if (!t || told.has(b.id + root)) continue;
        if (((b.data.memories ?? []) as Memory[]).some((x) => (x.origin ?? x.id) === root || x.text.includes(news))) continue;
        const d = Math.trunc(m.delta / 2) * (relation(t.type).tone < 0 ? -1 : 1);
        told.add(b.id + root);
        out.push(mood(b, d, `Von ${a.name} gehört: ${news}`, { origin: root }));
        if (out.length >= max) return out;
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------ proposals
const OWN = new Set(['haltung', 'npc.status', 'ruf']);
export const isOurs = (p: Entity<'proposal'>) => p.data.status === 'offen' && p.data.actions.length > 0 && p.data.actions.every((a) => OWN.has(a.type));
async function propose(campaignId: Id, name: string, actions: Suggestion[], reason: string, merge = false) {
  if (!actions.length) return;
  if (merge) {
    const open = (await db.entities.where('[campaignId+kind]').equals([campaignId, 'proposal']).toArray()).find((e) => !e.deletedAt && e.name === name && e.data.status === 'offen') as Entity<'proposal'> | undefined;
    if (open) { const known = new Set(open.data.actions.map((a) => a.text)), fresh = actions.filter((a) => !known.has(a.text)); if (fresh.length) await updateEntity<'proposal'>(open.id, { data: { actions: [...open.data.actions, ...fresh].slice(0, 12) } }); return; }
  }
  await createEntity('proposal', { name, campaignId, data: { actions, status: 'offen', reason } });
}
export async function answerProposal(id: Id, yes: boolean) {
  const p = (await db.entities.get(id)) as Entity<'proposal'> | undefined;
  if (!p || p.data.status !== 'offen') return;
  await updateEntity<'proposal'>(id, { data: { status: yes ? 'angenommen' : 'abgelehnt' } });
  if (!yes) return;
  for (const a of p.data.actions) if (a.on) {
    if (a.type === 'haltung') await changeAttitude(a.params.id, a.params.delta, a.params.grund, { remember: true, origin: a.params.origin });
    else if (a.type === 'npc.status') await setStatus(a.params.id, a.params.status, p.data.reason);
    else if (a.type === 'ruf') await changeReputation(a.params.id, a.params.delta, p.data.reason);
  }
}

const npcsOf = async (cid: Id) => (await db.entities.where('[campaignId+kind]').equals([cid, 'npc']).toArray()).filter((e) => !e.deletedAt) as Npc[];
let day: any;
/** Listeners on the bus, once at boot. */
export function listenLiving() {
  const rule = <E extends BusEventName>(type: E, run: (p: BusEvents[E], cid: Id) => Promise<void>) => on(type, (p, msg) => { const cid = msg.campaignId; if (cid) void (async () => { const c = (await db.entities.get(cid)) as Entity<'campaign'> | undefined; if (isLiving(c)) await run(p, cid); })().catch((e) => console.error('living npcs', e)); });
  rule('creature.defeated', async (p, cid) => { const e = p.entityId ? await db.entities.get(p.entityId) : undefined; await propose(cid, `Nach dem Tod von ${p.name}`, afterDefeat(await npcsOf(cid), p, e?.data.factionId), `${p.name} wurde besiegt`); });
  rule('quest.completed', async (p, cid) => { const q = (await db.entities.get(p.questId)) as Entity<'quest'> | undefined; await propose(cid, `Dank für „${p.name}“`, afterQuest(await npcsOf(cid), { name: p.name, giverId: q?.data.giverId, factionId: q?.data.factionId }), `Quest „${p.name}“ erledigt`); });
  rule('faction.reputation', async (p, cid) => propose(cid, `Stimmung bei ${p.name}`, afterReputation(await npcsOf(cid), p), `Der Ruf bei ${p.name} hat sich geändert`));
  // a journey reports many days at once: one round of gossip is enough
  on('time.day', (p, msg) => { clearTimeout(day); const cid = msg.campaignId; if (cid) day = setTimeout(async () => { const c = (await db.entities.get(cid)) as Entity<'campaign'> | undefined; if (isLiving(c)) await propose(cid, 'Es wird geredet', gossip(await npcsOf(cid), p.time), 'Neuigkeiten machen die Runde', true); }, 400); });
}
