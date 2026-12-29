import type { Id } from '@/core/types';

/** Where the names of the figures go, so that none covers another one or somebody's face. Pure, in screen pixels. */
export interface Wer { id: Id; x: number; y: number; /** radius of the figure */ r: number; text: string; /** chosen, under the pointer or acting: always the full text */ hot?: boolean }
export interface Schild { id: Id; x: number; y: number; w: number; h: number; text: string; size: number }
type Mass = (text: string, size: number) => number;

/** "Goblin-Krieger 2" -> "Goblin 2", "Oma Wurzelzahn" -> "Oma" */
export function kurzname(name: string): string {
  const n = / (\d+)$/.exec(name)?.[1], base = n ? name.slice(0, -n.length - 1) : name, first = base.split(/[\s-]+/).find((w) => w.length > 2 && !/^(der|die|das|ein|eine|alte[rs]?|junge[rs]?|große[rs]?|kleine[rs]?)$/i.test(w)) ?? base;
  return n ? `${first} ${n}` : first;
}
/** Cuts in the middle, the number at the end stays: it tells twins apart. */
export function kuerze(name: string, max: number, breite: (t: string) => number): string {
  if (breite(name) <= max) return name;
  const n = / \d+$/.exec(name)?.[0] ?? '', base = n ? name.slice(0, -n.length) : name;
  for (let i = base.length - 1; i > 1; i--) { const t = `${base.slice(0, i).trimEnd()}.${n}`; if (breite(t) <= max) return t; }
  return n.trim();
}
const hit = (a: Schild, b: Schild) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 1;
/** Does the label lie on this figure? */
const covers = (s: Schild, o: Wer) => { const dx = Math.max(Math.abs(o.x - s.x) - s.w / 2, 0), dy = Math.max(Math.abs(o.y - s.y) - s.h / 2, 0); return Math.hypot(dx, dy) < o.r * 0.9; };

export function legeSchilder(list: Wer[], size: number, mass: Mass): Schild[] {
  const out: Schild[] = [], h = (z: number) => z * 1.5, box = (o: Wer, y: number, text: string, z: number): Schild => ({ id: o.id, x: o.x, y, w: mass(text, z) + z, h: h(z), text, size: z });
  const order = [...list].sort((a, b) => Number(!!b.hot) - Number(!!a.hot) || a.y - b.y || a.x - b.x);
  for (const o of order) {
    const away = Math.max(o.r * 1.24, o.r * 0.78 + 9.5) + size * 0.75, low = o.y + away, high = o.y - away, short = kurzname(o.text);
    const free = (s: Schild) => !out.some((q) => hit(s, q)) && !list.some((q) => q !== o && covers(s, q));
    const full = [box(o, low, o.text, size), box(o, high, o.text, size)], tries = o.hot ? full : [...full, ...(short !== o.text ? [box(o, low, short, size), box(o, high, short, size)] : [])];
    const ok = tries.find(free);
    if (ok) { out.push(ok); continue; }
    if (o.hot) { out.push(full.find((s) => !out.some((q) => hit(s, q))) ?? full[0]); continue; }
    // no room around: a small one on the own lower rim, wider than the figure only if nobody stands beside it
    const z = Math.max(11, Math.min(size - 1, o.r * 0.5)), wide = [o.text, short].map((t) => box(o, o.y + o.r * 0.78, t, z)).find((s) => free(s) && !list.some((q) => q !== o && Math.abs(q.y - o.y) < o.r && Math.abs(q.x - o.x) < s.w / 2 + q.r + 2));
    if (wide && o.r >= 15) { out.push(wide); continue; }
    const text = kuerze(short, o.r * 1.96 - z * 0.6, (t) => mass(t, z)), s = { ...box(o, o.y + o.r * 0.78, text, z), w: mass(text, z) + z * 0.6 };
    if (text && o.r >= 15 && !out.some((q) => hit(s, q))) out.push(s);
  }
  // the chosen ones are painted last and therefore lie on top
  return out.reverse();
}
