import type { Entity, Id } from '@/core/types';
import { type File, weightOf } from './akte';

/** Lays the threads of the story over the sessions: whoever shares an evening runs through the same knot. */
export interface Thread { entity: Entity<any>; points: { col: number; y: number; in: boolean }[]; /** column of the last evening played */ last: number; planned: boolean; tone: number }
export interface Cloth { cols: Entity<'session'>[]; threads: Thread[]; knots: { col: number; top: number; bottom: number; n: number }[]; height: number }
const ROW = 30, GAP = 42;

export function weave(f: File, kind: 'npc' | 'place' | 'character', max = 14): Cloth {
  const who = f.all.filter((e) => e.kind === kind && (f.seen.get(e.id)?.length ?? 0) > 0).sort((a, b) => weightOf(f, b.id) - weightOf(f, a.id)).slice(0, max), n = f.cols.length;
  const at = new Map<Id, Set<number>>(who.map((e) => [e.id, new Set(f.seen.get(e.id)!.map((a) => a.col))])), first = (id: Id) => Math.min(...at.get(id)!), last = (id: Id) => Math.max(...at.get(id)!);
  const y = new Map<Id, number>(), rows: Map<Id, number>[] = [], knots: Cloth['knots'] = []; let lo = 0, hi = 0;
  who.sort((a, b) => first(a.id) - first(b.id) || last(b.id) - last(a.id));
  for (let c = 0; c < n; c++) {
    // whoever stays away hangs on as a loose thread until today, the dead do not
    const live = who.filter((e) => first(e.id) <= c && (last(e.id) >= c || (e.data.status !== 'tot' && c < Math.max(f.played.length, 1)))), here = live.filter((e) => at.get(e.id)!.has(c)), away = live.filter((e) => !at.get(e.id)!.has(c)), pos = (e: Entity) => y.get(e.id) ?? 0;
    // newcomers come in from below, everybody else keeps the order of before
    here.sort((a, b) => (y.has(a.id) ? pos(a) : 1e4) - (y.has(b.id) ? pos(b) : 1e4)); away.sort((a, b) => pos(a) - pos(b));
    const row = new Map<Id, number>(), h = (here.length - 1) * ROW; here.forEach((e, i) => row.set(e.id, i * ROW - h / 2));
    const up = away.filter((e, i) => pos(e) < 0 || (pos(e) === 0 && i % 2 === 0)), down = away.filter((e) => !up.includes(e));
    up.reverse().forEach((e, i) => row.set(e.id, -h / 2 - GAP - ROW * i)); down.forEach((e, i) => row.set(e.id, h / 2 + GAP + ROW * i));
    for (const [id, v] of row) { y.set(id, v); lo = Math.min(lo, v); hi = Math.max(hi, v); } rows.push(row); knots.push({ col: c, top: -h / 2, bottom: h / 2, n: here.length });
  }
  const threads = who.map((e, i) => ({ entity: e, tone: i % 7, last: Math.max(...[...at.get(e.id)!].filter((c) => c < f.played.length), -1), planned: !!f.next && at.get(e.id)!.has(n - 1), points: rows.flatMap((r, col) => (r.has(e.id) ? [{ col, y: r.get(e.id)! - lo, in: at.get(e.id)!.has(col) }] : [])) }));
  return { cols: f.cols, threads, knots: knots.map((k) => ({ ...k, top: k.top - lo, bottom: k.bottom - lo })), height: hi - lo };
}
