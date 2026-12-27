import { emit, on } from '@/core/bus';
import { db, updateEntity } from '@/core/db';
import type { Entity, Id, TrackerData } from '@/core/types';
import { type Gefeuert, feuern, nachRunde, nachUhr, setzen, taktOf, zuruecksetzen } from './logic';

type Tracker = Entity<'tracker'>;
/** events that come from here must not run through the listener again */
const eigene = new WeakSet<object>();

async function aendern(id: Id, f: (d: TrackerData, e: Tracker) => Gefeuert[] | void) {
  let fired: Gefeuert[] = [], before = 0;
  const e = await updateEntity<'tracker'>(id, (x) => { before = x.data.value; fired = f(x.data, x) ?? []; });
  if (!e) return;
  if (e.data.value !== before) { const p = { trackerId: e.id, name: e.name, value: e.data.value, max: e.data.max }; eigene.add(p); emit('tracker.changed', p, e.campaignId); }
  melden(e, fired);
}
const melden = (e: Tracker, fired: Gefeuert[]) => { for (const f of fired) emit('tracker.reached', { trackerId: e.id, name: e.name, at: f.at, text: f.text || (e.data.style === 'countdown' ? `${e.name}: die Zeit ist abgelaufen` : `${e.name}: das Maß ist voll`) }, e.campaignId); };
const spielzeit = async (campaign: Id | null) => (campaign ? ((await db.entities.get(campaign)) as Entity<'campaign'> | undefined)?.data.time : undefined);

/** Set or change a tracker. Everybody who moves a tracker should use this. */
export async function setTracker(id: Id, value: number | ((old: number) => number), grund?: string) {
  const e = (await db.entities.get(id)) as Tracker | undefined;
  if (!e) return;
  const time = await spielzeit(e.campaignId);
  await aendern(id, (d) => setzen(d, typeof value === 'function' ? value(d.value) : value, { jetzt: Date.now(), spielzeit: time, grund }));
}
export async function resetTracker(id: Id) {
  const e = (await db.entities.get(id)) as Tracker | undefined, time = await spielzeit(e?.campaignId ?? null);
  await aendern(id, (d) => zuruecksetzen(d, Date.now(), time));
}
/** Any other change of the settings, keeps the clocks right. */
export async function patchTracker(id: Id, patch: Partial<TrackerData>) {
  const e = (await db.entities.get(id)) as Tracker | undefined, time = await spielzeit(e?.campaignId ?? null);
  const { stellen } = await import('./logic');
  await aendern(id, (d) => { Object.assign(d, patch); d.max = Math.max(1, d.max); d.value = Math.min(d.value, d.max); if ('takt' in patch || 'max' in patch || 'schritt' in patch) stellen(d, Date.now(), time); });
}
export const echtzeit = (id: Id, an: boolean) => aendern(id, (d) => { d.ende = an ? Date.now() + (d.max - d.value) * (d.schritt ?? 1) * 60_000 : null; });

const alle = (campaign: Id | null) => (campaign ? (db.entities.where('[campaignId+kind]').equals([campaign, 'tracker']).filter((e) => !e.deletedAt).toArray() as Promise<Tracker[]>) : Promise.resolve([]));

export function startTracker() {
  on('combat.round', (p, msg) => { void alle(msg.campaignId).then(async (list) => { for (const t of list) if (taktOf(t.data) === 'runde') await aendern(t.id, (d) => { const v = nachRunde(d, p.combatId, p.round); return v === undefined ? [] : setzen(d, v, { jetzt: Date.now(), grund: 'Kampfrunde' }); }); }); });
  on('time.advanced', (p, msg) => { void alle(msg.campaignId).then(async (list) => { for (const t of list) { const v = nachUhr(t.data, { spielzeit: p.time }); if (v !== undefined && v !== t.data.value) await aendern(t.id, (d) => setzen(d, v, { jetzt: Date.now(), grund: 'Spielzeit', uhrLaeuft: true })); } }); });
  // someone else wrote the value (automation): thresholds still have to fire
  on('tracker.changed', (p) => { if (eigene.has(p)) return; void aendern(p.trackerId, (d) => { const last = d.verlauf?.[0]?.to ?? 0; if (last !== d.value) d.verlauf = [{ at: Date.now(), from: last, to: d.value, grund: 'Automatik' }, ...(d.verlauf ?? [])].slice(0, 60); return feuern(d); }); });
  // real minutes: a timestamp is stored, so several windows and a closed app do no harm
  if (typeof window === 'undefined') return;
  setInterval(() => { void (async () => {
    const { campaignId } = await import('@/core/store');
    for (const t of await alle(campaignId())) { const v = nachUhr(t.data, { jetzt: Date.now() }); if (v !== undefined && v !== t.data.value) await aendern(t.id, (d) => { const w = nachUhr(d, { jetzt: Date.now() }); return w === undefined ? [] : setzen(d, w, { jetzt: Date.now(), grund: 'Echte Zeit', uhrLaeuft: true }); }); }
  })(); }, 5000);
}
