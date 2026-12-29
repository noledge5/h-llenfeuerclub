import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import type { Entity, Id } from './types';

/** The red thread: which scene is on now or comes next. Everything called "Spielen" leads there. */
type Scene = Entity<'scene'>;
/** Where a story begins: chosen by hand, else the leftmost scene that nothing leads to. */
export function startScene(scenes: Scene[], chosen?: Id | null): Scene | undefined {
  const picked = chosen ? scenes.find((s) => s.id === chosen) : undefined;
  if (picked) return picked;
  const ids = new Set(scenes.map((s) => s.id)), targets = new Set(scenes.flatMap((s) => (s.data.next ?? []).filter((n) => n.to !== s.id && ids.has(n.to)).map((n) => n.to)));
  const byPlace = [...scenes].sort((a, b) => a.data.x - b.data.x || a.data.y - b.data.y), roots = byPlace.filter((s) => !targets.has(s.id));
  return roots.find((s) => s.data.next?.length && !s.data.trigger) ?? roots.find((s) => !s.data.trigger) ?? byPlace[0];
}
export interface Faden { scene?: Scene; running?: Id; /** there is a story at all */ any: boolean }
/** The running scene, else the one the group chose, else the next open scene of the adventure being played. */
export async function findNext(campaignId: Id): Promise<Faden> {
  const c = (await db.entities.get(campaignId)) as Entity<'campaign'> | undefined, running = c?.data.currentSceneId as Id | undefined;
  for (const id of [running, c?.data.nextSceneId as Id | undefined]) { const s = id ? ((await db.entities.get(id)) as Scene | undefined) : undefined; if (s && !s.deletedAt) return { scene: s, running, any: true }; }
  const rows = (await db.entities.where('[campaignId+kind]').anyOf([[campaignId, 'adventure'], [campaignId, 'scene']]).toArray()).filter((e) => !e.deletedAt);
  const rank: Record<string, number> = { laeuft: 0, bereit: 1, entwurf: 2 };
  const adventures = rows.filter((e) => e.kind === 'adventure' && e.data.status !== 'fertig').sort((a, b) => (rank[a.data.status] ?? 2) - (rank[b.data.status] ?? 2) || (a.data.order ?? 0) - (b.data.order ?? 0)) as Entity<'adventure'>[];
  for (const a of adventures) {
    const list = rows.filter((e) => e.kind === 'scene' && e.data.adventureId === a.id) as Scene[], start = startScene(list, a.data.startId);
    if (start && !start.data.done) return { scene: start, any: true };
    const reached = list.filter((s) => s.data.done).flatMap((s) => s.data.next.filter((n) => !s.data.chosen || n.id === s.data.chosen).map((n) => n.to)), open = list.find((s) => reached.includes(s.id) && !s.data.done);
    if (open) return { scene: open, any: true };
  }
  return { any: rows.length > 0 };
}
export const useFaden = (campaignId?: Id | null) => useLiveQuery(async () => (campaignId ? await findNext(campaignId) : { any: false } as Faden), [campaignId]);
export const spielHref = (sceneId: Id) => `#/m/abenteuer/${encodeURIComponent(sceneId)}/spielen`;
