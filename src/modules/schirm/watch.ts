/** Stopwatch and timer. Only timestamps are stored, so it keeps running while the window is closed. */
export interface Watch { mode: 'auf' | 'ab'; running: boolean; since: number; acc: number; target: number; rang?: boolean }
export const WATCH: Watch = { mode: 'ab', running: false, since: 0, acc: 0, target: 5 * 60_000 };
export const elapsed = (w: Watch, now: number) => w.acc + (w.running ? Math.max(0, now - w.since) : 0);
export const shown = (w: Watch, now: number) => (w.mode === 'auf' ? elapsed(w, now) : Math.max(0, w.target - elapsed(w, now)));
export const isOver = (w: Watch, now: number) => w.mode === 'ab' && elapsed(w, now) >= w.target;
export const toggle = (w: Watch, now: number): Watch => (w.running ? { ...w, running: false, acc: elapsed(w, now) } : isOver(w, now) ? { ...w, running: true, since: now, acc: 0, rang: false } : { ...w, running: true, since: now });
export const reset = (w: Watch, patch: Partial<Watch> = {}): Watch => ({ ...w, running: false, acc: 0, rang: false, ...patch });
export function clockText(ms: number, up = false) {
  const s = up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
}
