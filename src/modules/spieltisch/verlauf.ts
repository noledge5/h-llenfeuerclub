import { useSyncExternalStore } from 'react';
import { db, updateEntity } from '@/core/db';
import type { Entity, Id, MapData } from '@/core/types';

/** Undo and redo for everything that happens on a map. Steps hold only the parts of the map that changed. */
interface Step { label: string; before: Partial<MapData>; after: Partial<MapData>; /** for what does not lie on the map alone: hit points, conditions */ run?: (back: boolean) => Promise<void> }
interface Stack { past: Step[]; future: Step[]; version: number }
const stacks = new Map<Id, Stack>();
const listeners = new Set<() => void>();
const stackOf = (id: Id) => { let s = stacks.get(id); if (!s) stacks.set(id, (s = { past: [], future: [], version: 0 })); return s; };
const tell = (s: Stack) => { s.version++; listeners.forEach((l) => l()); };
/** Steps run one after the other, so two quick actions never overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();
export const inLine = <T,>(job: () => Promise<T>): Promise<T> => { const p = queue.then(job, job); queue = p.catch(() => undefined); return p; };

export function diff(before: MapData, after: MapData): Pick<Step, 'before' | 'after'> | null {
  const b: any = {}, a: any = {};
  let any = false;
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (k === 'editor' || before[k] === after[k] || JSON.stringify(before[k]) === JSON.stringify(after[k])) continue;
    b[k] = before[k]; a[k] = after[k]; any = true;
  }
  return any ? { before: b, after: a } : null;
}

/** The one way to change a map at the table. */
export function change(mapId: Id, label: string, fn: (d: MapData) => void, opts: { undo?: boolean } = {}) {
  return inLine(async () => {
    const e = (await db.entities.get(mapId)) as Entity<'map'> | undefined;
    if (!e) return;
    const next: MapData = { ...structuredClone({ ...e.data, editor: undefined }), editor: e.data.editor };
    fn(next);
    const d = diff(e.data, next);
    if (!d) return;
    await updateEntity<'map'>(mapId, { data: d.after }, { version: opts.undo !== false });
    if (opts.undo === false) return;
    const s = stackOf(mapId);
    s.past.push({ label, ...d });
    if (s.past.length > 80) s.past.shift();
    s.future = [];
    tell(s);
  });
}
/** A step that knows itself how to go back and forth. The deed is already done. */
export function remember(mapId: Id, label: string, run: (back: boolean) => Promise<void>) {
  const s = stackOf(mapId);
  s.past.push({ label, before: {}, after: {}, run });
  if (s.past.length > 80) s.past.shift();
  s.future = [];
  tell(s);
}
type Row = { id: Id; [k: string]: any };
const rows = (v: unknown): v is Row[] => Array.isArray(v) && v.every((x) => x && typeof x === 'object' && typeof x.id === 'string');
/** Goes from one side of a step to the other, but keeps what changed elsewhere in the meantime (hit points, other figures). */
export function apply(now: MapData, from: Partial<MapData>, to: Partial<MapData>): Partial<MapData> {
  const out: any = {};
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) {
    const a = from[k] ?? [], b = to[k] ?? [], cur = now[k] ?? [];
    if (!rows(a) || !rows(b) || !rows(cur)) { out[k] = to[k]; continue; }
    const next = cur.filter((r) => b.some((x) => x.id === r.id) || !a.some((x) => x.id === r.id)).map((r) => {
      const x = a.find((q) => q.id === r.id), y = b.find((q) => q.id === r.id);
      if (!x || !y) return r;
      const n: Row = { ...r };
      for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) if (JSON.stringify(x[f]) !== JSON.stringify(y[f])) n[f] = y[f];
      return n;
    });
    for (const r of b) if (!a.some((x) => x.id === r.id) && !next.some((x) => x.id === r.id)) next.push(r);
    out[k] = next;
  }
  return out;
}
const step = (mapId: Id, back: boolean) => inLine(async () => {
  const s = stackOf(mapId), it = (back ? s.past : s.future).pop();
  if (!it) return undefined;
  (back ? s.future : s.past).push(it);
  if (it.run) { await it.run(back); tell(s); return it.label; }
  const e = (await db.entities.get(mapId)) as Entity<'map'> | undefined;
  if (!e) return undefined;
  await updateEntity<'map'>(mapId, { data: back ? apply(e.data, it.after, it.before) : apply(e.data, it.before, it.after) }, { version: false });
  tell(s);
  return it.label;
});
export const undo = (mapId: Id) => step(mapId, true);
export const redo = (mapId: Id) => step(mapId, false);

export function useVerlauf(mapId?: Id | null) {
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => (mapId ? stackOf(mapId).version : 0));
  const s = mapId ? stackOf(mapId) : undefined;
  return { undo: s?.past[s.past.length - 1]?.label, redo: s?.future[s.future.length - 1]?.label };
}
