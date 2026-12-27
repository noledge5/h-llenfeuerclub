import { on } from '@/core/bus';
import { db } from '@/core/db';
import type { Id } from '@/core/types';
import { dueScenes, type Scene } from './logic';

/** Bus events a scene can wait for. */
export const TRIGGERS: { value: string; label: string }[] = [
  { value: 'combat.ended', label: 'Ein Kampf ist vorbei' }, { value: 'creature.defeated', label: 'Eine Kreatur ist besiegt' }, { value: 'quest.completed', label: 'Eine Quest ist erledigt' },
  { value: 'party.moved', label: 'Die Gruppe erreicht einen Ort' }, { value: 'rest.short', label: 'Kurze Rast' }, { value: 'rest.long', label: 'Lange Rast' },
  { value: 'tracker.reached', label: 'Ein Tracker schlägt an' }, { value: 'scene.completed', label: 'Eine Szene ist abgeschlossen' }, { value: 'item.gained', label: 'Ein Gegenstand wird gefunden' },
  { value: 'npc.status', label: 'Eine Person stirbt oder verschwindet' }, { value: 'weather.changed', label: 'Das Wetter schlägt um' }, { value: 'time.day', label: 'Ein neuer Tag beginnt' },
];
const waiting = async (campaignId: Id | null) => (campaignId ? ((await db.entities.where('[campaignId+kind]').equals([campaignId, 'scene']).toArray()).filter((e) => !e.deletedAt && e.data.trigger && !e.data.done) as Scene[]) : []);

export function listen() {
  on('time.advanced', async ({ oldTime, time }, msg) => {
    const due = dueScenes(await waiting(msg.campaignId), oldTime, time);
    if (!due.length || !msg.campaignId) return;
    const { addDue } = await import('./data');
    for (const kind of ['zeit', 'zufall'] as const) { const list = due.filter((s) => s.data.trigger?.kind === kind); if (list.length) await addDue(msg.campaignId, list, kind === 'zeit' ? 'die Zeit ist gekommen' : 'der Zufall will es'); }
  });
  for (const t of TRIGGERS) on(t.value as any, async (p: any, msg) => {
    const list = (await waiting(msg.campaignId)).filter((s) => { const x = s.data.trigger!; const only = String(s.data.triggerName ?? '').trim().toLowerCase(); return x.kind === 'ausloeser' && x.event === t.value && p.sceneId !== s.id && (!only || String(p.name ?? '').toLowerCase().includes(only)); });
    if (list.length && msg.campaignId) await (await import('./data')).addDue(msg.campaignId, list, p.name ? `${t.label}: ${p.name}` : t.label);
  });
}
