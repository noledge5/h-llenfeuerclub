import type { Id, Token } from '@/core/types';
import type { Battle, Side } from './schlacht';

/** What the figures on the table mean for the battle: heads are hit points, places are advantages. Distances in cells of ten metres. */
export interface Spot { x: number; y: number }
export interface Advice { bonus: number; why: string[] }
export const FIELD = { w: 40, h: 24, unit: 10 };
const SHOOT = ['schuetzen', 'geschuetz'], TOUCH = 4.4, near = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
export const wallAt = (inside: Battle['inside']) => (inside === 'ours' ? 14 : inside === 'theirs' ? 26 : null);

/** Two lines facing each other, shooters behind, everybody of the besieged behind the wall. */
export function lineUp(s: Side, left: boolean, inside: boolean): Map<Id, Spot> {
  const out = new Map<Id, Spot>(), live = s.regiments.filter((r) => r.count > 0), front = live.filter((r) => !SHOOT.includes(r.unit)), back = live.filter((r) => SHOOT.includes(r.unit)), x0 = inside ? 11 : 13;
  const put = (l: typeof live, x: number) => l.forEach((r, i) => { const row = Math.floor(i / 6), n = Math.min(6, l.length - row * 6), k = i % 6, dx = x - row * 3.4; out.set(r.id, { x: left ? dx : FIELD.w - dx, y: FIELD.h / 2 + (k - (n - 1) / 2) * 3.6 }); });
  put(front.length ? front : back, x0); if (front.length) put(back, x0 - 4 - Math.floor((front.length - 1) / 6) * 3.4); return out;
}
/** Heads as they stand on the table. A figure that is gone or down counts nothing. */
export function readHeads(b: Battle, tokens: Token[]): Battle {
  const by = new Map(tokens.map((t) => [t.id, t])), side = (s: Side): Side => ({ ...s, regiments: s.regiments.map((r) => { const t = by.get(r.id), n = !t || t.dead ? 0 : Math.max(0, Math.round(t.hp ?? r.count)); return { ...r, count: n, start: Math.max(r.start, n) }; }) });
  return { ...b, ours: side(b.ours), theirs: side(b.theirs) };
}
export function advise(b: Battle, tokens: Token[]): { ours: Advice; theirs: Advice; apart: boolean } {
  const by = new Map(tokens.filter((t) => !t.dead).map((t) => [t.id, t])), list = (s: Side) => s.regiments.filter((r) => r.count > 0 && by.has(r.id)).map((r) => ({ r, p: by.get(r.id)! as Spot })), A = list(b.ours), B = list(b.theirs), wall = b.walls > 0 ? wallAt(b.inside) : null;
  const split = (p: Spot, q: Spot) => wall !== null && (p.x < wall) !== (q.x < wall);
  const judge = (me: typeof A, foe: typeof A): Advice => {
    const why: string[] = []; let bonus = 0; const add = (n: number, t: string) => { bonus += n; why.push(t); };
    for (const f of foe) { const at = me.filter((m) => near(m.p, f.p) <= TOUCH && !split(m.p, f.p)), wide = at.some((m, i) => at.slice(i + 1).some((o) => { const d = Math.abs(Math.atan2(m.p.y - f.p.y, m.p.x - f.p.x) - Math.atan2(o.p.y - f.p.y, o.p.x - f.p.x)); return Math.min(d, Math.PI * 2 - d) > 1.75; })); if (wide) add(2, `${f.r.name} in der Zange`); }
    for (const m of me) {
      const close = foe.some((f) => near(m.p, f.p) <= TOUCH && !split(m.p, f.p));
      if (SHOOT.includes(m.r.unit)) { if (close) add(-1, `${m.r.name} im Nahkampf`); else if (foe.some((f) => near(m.p, f.p) <= 14)) add(1, `${m.r.name}: freies Schussfeld`); }
      else if (m.r.unit === 'reiter' && foe.some((f) => SHOOT.includes(f.r.unit) && near(m.p, f.p) <= TOUCH && !split(m.p, f.p))) add(2, `${m.r.name} fällt über die Schützen her`);
    }
    return { bonus: Math.max(-3, Math.min(6, bonus)), why };
  };
  const apart = !A.length || !B.length || Math.min(...A.flatMap((a) => B.map((f) => near(a.p, f.p)))) > 14;
  return { ours: judge(A, B), theirs: judge(B, A), apart };
}
