import { tempo } from '@/core/gestalt';
import type { CharacterData, CombatState, Entity, MapData, Pt, Token } from '@/core/types';
import { blocksMove, clearLine } from '@/core/visibility';

/** Walking on the map. Pure, used by the phone (to show where you can go) and by the game master's browser (to check it). */
export interface Schritt { x: number; y: number; d: number }
const key = (i: number, j: number) => `${i},${j}`;
const inPoly = (p: Pt, poly: Pt[]) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > p[1]) !== (poly[j][1] > p[1]) && p[0] < ((poly[j][0] - poly[i][0]) * (p[1] - poly[i][1])) / (poly[j][1] - poly[i][1]) + poly[i][0]) on = !on; return on; };

/** Every place within `max` cells, around walls. Diagonal steps count one, difficult ground counts two. */
export function erreichbar(m: Pick<MapData, 'w' | 'h' | 'walls' | 'zones'>, from: Pt, max: number): Map<string, Schritt> {
  const out = new Map<string, Schritt>([[key(0, 0), { x: from[0], y: from[1], d: 0 }]]);
  if (max < 1) return out;
  const r = max + 1.5;
  const walls = (m.walls ?? []).filter((w) => blocksMove(w) && Math.min(w.a[0], w.b[0]) <= from[0] + r && Math.max(w.a[0], w.b[0]) >= from[0] - r && Math.min(w.a[1], w.b[1]) <= from[1] + r && Math.max(w.a[1], w.b[1]) >= from[1] - r);
  const rough = (m.zones ?? []).filter((z) => z.type === 'schwierig' || z.type === 'wasser');
  // buckets by distance: all steps cost 1 or 2
  const queue: [number, number][][] = Array.from({ length: Math.floor(max) + 3 }, () => []);
  queue[0].push([0, 0]);
  for (let d = 0; d <= max; d++) for (const [i, j] of queue[d]) {
    const at = out.get(key(i, j))!;
    if (at.d !== d) continue;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const x = from[0] + i + di, y = from[1] + j + dj;
      if (x < 0 || y < 0 || x > m.w || y > m.h) continue;
      const cost = d + (rough.some((z) => inPoly([x, y], z.points)) ? 2 : 1), k = key(i + di, j + dj), old = out.get(k);
      if (cost > max || (old && old.d <= cost) || !clearLine(walls, [at.x, at.y], [x, y], blocksMove)) continue;
      out.set(k, { x, y, d: cost });
      queue[cost].push([i + di, j + dj]);
    }
  }
  return out;
}
/** Snaps the wish to a step and says whether it can be reached. */
export function pruefeZug(m: Pick<MapData, 'w' | 'h' | 'walls' | 'zones'>, from: Pt, to: Pt, max: number): Schritt | null {
  const i = Math.round(to[0] - from[0]), j = Math.round(to[1] - from[1]);
  if (!Number.isFinite(i) || !Number.isFinite(j)) return null;
  return erreichbar(m, from, max).get(key(i, j)) ?? null;
}

const STEHT = new Set(['festgesetzt', 'gepackt', 'gelaehmt', 'bewusstlos', 'versteinert', 'betaeubt']);
/** Cells a hero may walk right now, with the reason when it is none. */
type Gaenger = Pick<CharacterData, 'hp' | 'speed' | 'conditions'> & Partial<CharacterData>;
/** `fremd`: a companion, for the wording. In a shape the shape's legs count, on a mount those of the mount. */
export function reichweite(m: MapData, token: Token, c: Gaenger, combat?: Entity<'combat'> | null, fremd = false): { max: number; grund?: string } {
  const unit = m.grid?.unit || 1.5, state = combat?.data as CombatState | undefined;
  const stopped = c.conditions?.find((x) => STEHT.has(x.id));
  if (c.hp <= 0) return { max: 0, grund: fremd ? `${token.name} liegt am Boden.` : 'Du liegst am Boden.' };
  if (stopped) return { max: 0, grund: fremd ? `${token.name} hängt fest.` : 'Dein Zustand hält dich fest.' };
  let speed = c.gestalt?.block ? tempo(c.gestalt.block) : c.speed || 9;
  if (c.conditions?.some((x) => x.id === 'liegend')) speed /= 2;
  if (c.rules === '2024' && c.exhaustion) speed -= c.exhaustion * 1.5;
  const fighter = state?.status === 'laeuft' ? state.combatants.find((x) => x.tokenId === token.id || (!!x.entityId && x.entityId === token.entityId)) : undefined;
  if (fighter) {
    if (state!.combatants[state!.turn]?.id !== fighter.id) return { max: 0, grund: fremd ? `${token.name} ist noch nicht dran.` : 'Du bist noch nicht dran.' };
    speed -= fighter.used?.bewegung ?? 0;
  }
  const max = Math.max(0, Math.floor(speed / unit + 1e-6));
  return max ? { max } : { max: 0, grund: `${fremd ? 'Die' : 'Deine'} Bewegung ist für diese Runde verbraucht.` };
}
