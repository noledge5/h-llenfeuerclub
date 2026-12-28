import type { Entity } from '@/core/types';
import type { PublicCraft, PublicShip } from '@/core/visibility';
import { craft, shipOf } from './schiff';
import type { Duel, Party } from './gefecht';

const quarter = (n: number) => Math.max(0, Math.min(1, Math.ceil(n * 4) / 4));
const outside = (p: Party, refits: string[] = []): PublicCraft => ({ type: p.type, color: p.color, hull: quarter(p.hull / p.maxHull), sail: quarter(p.sail / 100), fire: p.fire || undefined, ram: p.ram > 0 || undefined, figure: refits.includes('galion') || undefined });
/** What anybody sees from the shore. The other captain keeps their name, crew and guns to themselves. */
export function publicShip(e: Entity<any> | undefined): PublicShip | undefined {
  if (e?.kind !== 'ship' || e.deletedAt) return undefined;
  const d = shipOf(e), b = d.battle as Duel | null | undefined, base = { id: e.id, name: e.name, motto: d.motto };
  if (b) return { ...outside(b.ours, d.refits), ...base, place: 'gefecht', foe: outside(b.theirs), range: b.range, round: b.round, flash: b.flash, over: b.over };
  return { ...base, type: d.type, color: d.color, hull: quarter(d.hull / craft(d.type).hull), sail: quarter(d.sail / 100), ram: d.refits.includes('sporn') || undefined, figure: d.refits.includes('galion') || undefined, place: d.voyage ? 'fahrt' : 'hafen' };
}
