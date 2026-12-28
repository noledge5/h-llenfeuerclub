import type { Id } from '@/core/types';
import type { ShipSpec } from '@/modules/karteneditor/gen/schiff';
import { hashText } from '@/modules/karteneditor/rng';
import type { Duel } from './gefecht';
import { craft, type ShipData, valuesOf } from './schiff';

/** From ship data to its decks, and from heads on a deck back to a crew. Pure. */
export const seedOf = (id: Id) => (hashText(id) % 999_983) + 1;
type Body = Pick<ShipData, 'type' | 'guns' | 'hull' | 'sail'> & Partial<Pick<ShipData, 'refits' | 'cargo'>>;
const flat = (guns: ShipData['guns']) => guns.flatMap((g) => Array.from({ length: g.count }, () => g.id));
export function specOf(id: Id, d: ShipData, danger = false): ShipSpec {
  const v = valuesOf(d); return { type: craft(d.type).id, seed: seedOf(id), guns: flat(d.guns), refits: d.refits, cargo: d.cargo.map((c) => ({ name: c.name, tons: c.tons })), load: d.cargo.length ? Math.min(1, 0.25 + 0.75 * (v.tons / (v.maxTons || 1))) : 0.12, hull: d.hull / v.maxHull, sail: d.sail / 100, danger };
}
/** The other craft of a battle has no page of its own, only what the battle knows. */
export const partySpec = (p: Duel['ours'], seed: number, more: Partial<Body> = {}): ShipSpec => ({ type: craft(p.type).id, seed, guns: flat(p.guns), refits: more.refits ?? [...(p.ram ? ['sporn'] : []), ...(p.board ? ['enterhaken'] : [])], load: 0.3, hull: Math.max(0, p.hull / p.maxHull), sail: p.sail / 100 });

/** A crew as figures: at most eight, one hit point is one person. */
export const GROUPS = 8;
export function groups(crew: number, max = GROUPS): number[] { const n = Math.min(max, Math.max(0, Math.round(crew))); return Array.from({ length: n }, (_, i) => Math.floor(crew / n) + (i < crew % n ? 1 : 0)); }
/** Brings the heads of the figures in line with the crew: losses hit the last groups first, healing stops at their full number. */
export function spread(list: { hp: number; max: number }[], crew: number): number[] {
  const out = list.map((g) => g.hp); let diff = Math.round(crew) - out.reduce((a, b) => a + b, 0);
  for (let i = out.length - 1; i >= 0 && diff < 0; i--) { const k = Math.min(out[i], -diff); out[i] -= k; diff += k; }
  for (let i = 0; i < out.length && diff > 0; i++) { const k = Math.min(list[i].max - out[i], diff); out[i] += k; diff -= k; }
  return out;
}
export interface Heads { ours: number; theirs: number }
export function headsOn(tokens: { bord?: string; hp?: number; dead?: boolean }[]): Heads { const sum = (k: string) => tokens.reduce((n, t) => n + (t.bord === k && !t.dead ? Math.max(0, Math.round(t.hp ?? 0)) : 0), 0); return { ours: sum('ours'), theirs: sum('theirs') }; }
/** What the fight on deck means for the battle. Lost people cost courage, an empty deck decides. */
export function afterDeck(b: Duel, h: Heads): Duel {
  const hit = (p: Duel['ours'], crew: number) => ({ ...p, crew, morale: Math.max(0, Math.min(100, Math.round(p.morale - (Math.max(0, p.crew - crew) / p.crewStart) * 60))) }), ours = hit(b.ours, h.ours), theirs = hit(b.theirs, h.theirs), over = !theirs.crew ? 'gekapert' : !ours.crew ? 'geentert' : null;
  const lost = (p: Duel['ours'], n: number) => `${p.name} verliert ${n === 0 ? 'niemanden' : n === 1 ? 'eine Person' : `${n} Leute`}`;
  return { ...b, ours, theirs, over, log: [`An Deck: ${lost(b.ours, Math.max(0, b.ours.crew - ours.crew))}, ${lost(b.theirs, Math.max(0, b.theirs.crew - theirs.crew))}.${over === 'gekapert' ? ` ${b.theirs.name} streicht die Flagge.` : over === 'geentert' ? ` ${b.ours.name} muss sich ergeben.` : ''}`, ...b.log].slice(0, 60) };
}
