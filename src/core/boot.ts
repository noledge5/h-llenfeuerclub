import { on } from './bus';
import { db, getSetting, setSetting } from './db';
import { startHomebrew } from './homebrew';
import { adoptMarks } from './library';
import { MODULES } from './registry';

/** Bus events that go into the permanent log (statistics, session report). */
const LOGGED = new Set(['dice.rolled', 'scene.started', 'scene.completed', 'combat.started', 'combat.ended', 'creature.damaged', 'creature.healed', 'creature.defeated', 'spell.cast', 'party.moved', 'rest.short', 'rest.long', 'character.levelup', 'quest.completed', 'tracker.reached', 'npc.status', 'faction.reputation', 'item.gained', 'gold.changed', 'session.started', 'session.ended', 'note.logged']);

let done: Promise<void> | null = null;
export const boot = () => (done ??= run());
async function run() {
  on('*', (payload, msg) => { if (LOGGED.has(msg.type)) void db.log.add({ at: msg.at, campaignId: msg.campaignId, type: msg.type, payload, text: (payload as any).text ?? (payload as any).name, marked: (payload as any).marked }); });
  startHomebrew();
  for (const m of MODULES) { try { m.boot?.(); } catch (e) { console.error(`boot ${m.id}`, e); } }
  for (const m of MODULES) for (const s of m.seeds ?? []) {
    try {
      const key = `seed:${s.id}`;
      if ((await getSetting(key, 0)) >= s.version) continue;
      const rows = await s.load(), own = new Map((await db.entities.bulkGet(rows.map((r) => r.id))).filter((e) => (e?.data as any)?.face).map((e) => [e!.id, e as any]));
      // pictures of one's own outlive an update of the library
      for (const r of rows) { const e = own.get(r.id); if (e) Object.assign(r, { image: e.image, updatedAt: Date.now(), data: { ...r.data, face: e.data.face, faceCut: e.data.faceCut } }); }
      await db.entities.bulkPut(rows);
      await setSetting(key, s.version);
    } catch (e) { console.error(`seed ${s.id}`, e); }
  }
  try {
    if (!(await getSetting('bibliothek-umzug', false))) { await adoptMarks((await db.entities.where('kind').equals('campaign').toArray()).map((c) => c.id)); await setSetting('bibliothek-umzug', true); }
  } catch (e) { console.error('Bibliothek', e); }
}
