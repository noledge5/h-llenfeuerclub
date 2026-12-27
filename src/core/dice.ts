import { nanoid } from 'nanoid';
import { emit } from './bus';
import type { Id } from './types';

/**
 * Dice notation: 2d6+3, 1w20 (German W works too), 4d6kh3 / kl1, 2d20kh1 (advantage), 6d6! (exploding), 1d6r1 (reroll once).
 * roll() computes at once and tells the bus; the dice tray shows it.
 */
export interface Die { sides: number; value: number; dropped?: boolean; exploded?: boolean }
export interface RollResult { id: string; expr: string; total: number; dice: Die[]; bonus: number; label?: string; crit?: 'treffer' | 'patzer'; at: number; by?: string; secret?: boolean; characterId?: Id }
export interface RollOptions { label?: string; mode?: 'normal' | 'vorteil' | 'nachteil'; secret?: boolean; by?: string; characterId?: Id; silent?: boolean; /** fixed results of real dice */ manual?: number[] }

let rng: () => number = () => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] / 2 ** 32; };
/** Tests only. */
export const setRandom = (f: (() => number) | null) => { rng = f ?? Math.random; };
export const randomInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

const TERM = /([+-]?)\s*(?:(\d*)[dw](\d+|%)((?:kh|kl|dh|dl)\d+)?(!)?(r\d+)?|(\d+))/gi;
export function isDice(expr: string) { return !!expr.trim() && expr.replace(TERM, '').trim() === ''; }

export function evaluate(expr: string, mode: RollOptions['mode'] = 'normal', manual?: number[]): Omit<RollResult, 'id' | 'at'> {
  const text = expr.replace(/−/g, '-');
  if (!isDice(text)) throw new Error(`Würfelformel nicht verstanden: ${expr}`);
  const dice: Die[] = [];
  const fixed = [...(manual ?? [])];
  let bonus = 0, total = 0, d20Done = false;
  let crit: RollResult['crit'];
  for (const m of text.matchAll(TERM)) {
    const sign = m[1] === '-' ? -1 : 1;
    if (m[7] !== undefined) { bonus += sign * Number(m[7]); continue; }
    const sides = m[3] === '%' ? 100 : Number(m[3]);
    let count = Math.min(500, m[2] ? Number(m[2]) : 1);
    let keep = m[4]?.toLowerCase();
    if (sides === 20 && count === 1 && !keep && !d20Done && mode !== 'normal') { count = 2; keep = mode === 'vorteil' ? 'kh1' : 'kl1'; }
    const group: Die[] = [];
    for (let i = 0; i < count; i++) {
      let v = fixed.length ? fixed.shift()! : randomInt(1, sides);
      if (m[6] && v <= Number(m[6].slice(1))) v = randomInt(1, sides);
      group.push({ sides, value: v });
      if (m[5] && v === sides && sides > 1 && group.length < 200) { group[group.length - 1].exploded = true; count++; }
    }
    if (keep) {
      const n = Number(keep.slice(2));
      const order = [...group].sort((a, b) => a.value - b.value);
      const drop = keep.startsWith('kh') ? order.slice(0, Math.max(0, group.length - n)) : keep.startsWith('kl') ? order.slice(n) : keep.startsWith('dl') ? order.slice(0, n) : order.slice(group.length - n);
      drop.forEach((d) => { d.dropped = true; });
    }
    const kept = group.filter((d) => !d.dropped);
    if (sides === 20 && kept.length === 1 && !d20Done) { d20Done = true; crit = kept[0].value === 20 ? 'treffer' : kept[0].value === 1 ? 'patzer' : undefined; }
    total += sign * kept.reduce((s, d) => s + d.value, 0);
    dice.push(...group);
  }
  return { expr, dice, bonus, total: total + bonus, crit };
}

export function roll(expr: string, o: RollOptions = {}): RollResult {
  const r: RollResult = { ...evaluate(expr, o.mode, o.manual), id: nanoid(8), at: Date.now(), label: o.label, by: o.by, secret: o.secret, characterId: o.characterId };
  if (!o.silent) emit('dice.rolled', { id: r.id, expr, total: r.total, label: o.label, by: o.by, secret: o.secret, crit: r.crit, dice: r.dice, characterId: o.characterId });
  return r;
}
/** Average of a formula, for encounter building. */
export function average(expr: string): number {
  let sum = 0;
  for (const m of expr.replace(/−/g, '-').matchAll(TERM)) {
    const sign = m[1] === '-' ? -1 : 1;
    if (m[7] !== undefined) sum += sign * Number(m[7]);
    else { const n = m[2] ? Number(m[2]) : 1; const s = m[3] === '%' ? 100 : Number(m[3]); const k = m[4] ? (m[4].startsWith('k') ? Number(m[4].slice(2)) : n - Number(m[4].slice(2))) : n; sum += sign * k * (s + 1) / 2; }
  }
  return sum;
}
