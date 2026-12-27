import { nanoid } from 'nanoid';
import { emit } from './bus';
import type { Id } from './types';

/**
 * Dice notation, German W and English d are the same:
 *   2d6+3, W20, 1d%          groups may be added and subtracted: 2d6+1d8-1d4+3
 *   4d6kh3 / kl1             keep highest / lowest          4d6dl1 / dh1  drop lowest / highest
 *   2d20kh1                  advantage (or `mode: 'vorteil'` for a single d20)
 *   6d6!                     exploding: the highest face rolls again
 *   1d6r1 / 1d6rr2           reroll results up to 1 once / until they are above 2
 * roll() computes at once and tells the bus; the dice tray shows it.
 */
export interface Die { sides: number; value: number; dropped?: boolean; exploded?: boolean; /** first result before a reroll */ before?: number; /** belongs to a subtracted group */ minus?: boolean }
export interface RollResult { id: string; expr: string; total: number; dice: Die[]; bonus: number; label?: string; crit?: 'treffer' | 'patzer'; at: number; by?: string; secret?: boolean; blind?: boolean; characterId?: Id }
export interface RollOptions { label?: string; mode?: 'normal' | 'vorteil' | 'nachteil'; /** players never see it */ secret?: boolean; /** players see that something was rolled, not what. Always counts as secret too. */ blind?: boolean; by?: string; characterId?: Id; silent?: boolean; /** fixed results of real dice */ manual?: number[] }

const strong = () => { const b = new Uint32Array(1); crypto.getRandomValues(b); return b[0] / 2 ** 32; };
let rng: () => number = strong;
/** Tests only. null = back to real randomness. */
export const setRandom = (f: (() => number) | null) => { rng = f ?? strong; };
export const randomInt = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

export interface DiceTerm { sign: 1 | -1; /** plain number, then the other fields are empty */ flat?: number; count: number; sides: number; keep?: 'kh' | 'kl' | 'dh' | 'dl'; keepN: number; explode?: boolean; reroll?: number; rerollAlways?: boolean }
export const MAX_DICE = 500;
const TERM = /\s*([+-]?)\s*(?:(\d*)\s*[dw]\s*(\d+|%)((?:(?:kh|kl|dh|dl)\d*|rr?\d+|!)*)|(\d+))\s*/iy;

/** null = not understood. */
export function parseDice(expr: string): DiceTerm[] | null {
  const text = expr.replace(/[−–]/g, '-').trim();
  if (!text) return null;
  const out: DiceTerm[] = [];
  let pos = 0;
  while (pos < text.length) {
    TERM.lastIndex = pos;
    const m = TERM.exec(text);
    if (!m || (out.length && !m[1])) return null;
    pos = TERM.lastIndex;
    const sign = m[1] === '-' ? -1 : 1;
    if (m[5] !== undefined) { out.push({ sign, flat: Number(m[5]), count: 0, sides: 0, keepN: 0 }); continue; }
    const t: DiceTerm = { sign, count: Math.min(MAX_DICE, m[2] ? Number(m[2]) : 1), sides: m[3] === '%' ? 100 : Number(m[3]), keepN: 0 };
    if (t.sides < 1 || t.sides > 10000) return null;
    for (const s of (m[4] ?? '').toLowerCase().match(/(?:kh|kl|dh|dl)\d*|rr?\d+|!/g) ?? []) {
      if (s === '!') t.explode = t.sides > 1;
      else if (s[0] === 'r') { t.rerollAlways = s[1] === 'r'; t.reroll = Math.min(Number(s.replace(/r/g, '')), t.sides - 1); }
      else { t.keep = s.slice(0, 2) as DiceTerm['keep']; t.keepN = s.length > 2 ? Number(s.slice(2)) : 1; }
    }
    out.push(t);
  }
  return out;
}
export function isDice(expr: string) { return parseDice(expr) !== null; }

/** '2d6+3' -> '2W6+3', for everything people read. Leaves unknown text alone. */
export function showDice(expr: string): string {
  const terms = parseDice(expr);
  if (!terms) return expr;
  return terms.map((t, i) => {
    const sign = t.sign < 0 ? '−' : i ? '+' : '';
    if (t.flat !== undefined) return sign + t.flat;
    const n = t.keepN === 1 ? '' : t.keepN;
    const keep = t.keep ? { kh: ` (${n ? `${n} beste` : 'bester'})`, kl: ` (${n ? `${n} schlechteste` : 'schlechtester'})`, dh: ` (ohne ${n ? `${n} beste` : 'besten'})`, dl: ` (ohne ${n ? `${n} schlechteste` : 'schlechtesten'})` }[t.keep] : '';
    return `${sign}${t.count}W${t.sides}${t.explode ? '!' : ''}${t.reroll ? ` (≤${t.reroll} neu)` : ''}${keep}`;
  }).join('');
}

const keptCount = (t: DiceTerm, n: number) => (!t.keep ? n : t.keep[0] === 'k' ? Math.min(n, t.keepN) : Math.max(0, n - t.keepN));
const keepsHigh = (t: DiceTerm) => t.keep === 'kh' || t.keep === 'dl';

export function evaluate(expr: string, mode: RollOptions['mode'] = 'normal', manual?: number[]): Omit<RollResult, 'id' | 'at'> {
  const terms = parseDice(expr);
  if (!terms) throw new Error(`Würfelformel nicht verstanden: ${expr}`);
  const dice: Die[] = [];
  const fixed = [...(manual ?? [])];
  let bonus = 0, total = 0, d20Done = false, modeDone = false;
  let crit: RollResult['crit'];
  for (const term of terms) {
    if (term.flat !== undefined) { bonus += term.sign * term.flat; continue; }
    const t = { ...term };
    // advantage and disadvantage: the first single d20 is rolled twice
    if (t.sides === 20 && t.count === 1 && !t.keep && !modeDone && mode !== 'normal') { modeDone = true; t.count = 2; t.keep = mode === 'vorteil' ? 'kh' : 'kl'; t.keepN = 1; }
    const group: Die[] = [];
    for (let i = 0; i < t.count; i++) {
      const real = fixed.length > 0;
      const d: Die = { sides: t.sides, value: real ? Math.min(t.sides, Math.max(1, Math.round(fixed.shift()!))) : randomInt(1, t.sides) };
      if (!real && t.reroll && d.value <= t.reroll) { d.before = d.value; do d.value = randomInt(1, t.sides); while (t.rerollAlways && d.value <= t.reroll); }
      if (t.sign < 0) d.minus = true;
      group.push(d);
      if (t.explode && d.value === t.sides && group.length < MAX_DICE) { d.exploded = true; t.count++; }
    }
    if (t.keep) {
      const n = keptCount(t, group.length), order = [...group].sort((a, b) => a.value - b.value);
      (keepsHigh(t) ? order.slice(0, group.length - n) : order.slice(n)).forEach((d) => { d.dropped = true; });
    }
    const kept = group.filter((d) => !d.dropped);
    if (t.sides === 20 && kept.length === 1 && !d20Done) { d20Done = true; crit = kept[0].value === 20 ? 'treffer' : kept[0].value === 1 ? 'patzer' : undefined; }
    total += t.sign * kept.reduce((s, d) => s + d.value, 0);
    dice.push(...group);
  }
  return { expr, dice, bonus, total: total + bonus, crit };
}

export function roll(expr: string, o: RollOptions = {}): RollResult {
  const secret = o.secret || o.blind || undefined, blind = o.blind || undefined;
  const r: RollResult = { ...evaluate(expr, o.mode, o.manual), id: nanoid(8), at: Date.now(), label: o.label, by: o.by, secret, blind, characterId: o.characterId };
  if (!o.silent) emit('dice.rolled', { id: r.id, expr, total: r.total, label: o.label, by: o.by, secret, blind, crit: r.crit, dice: r.dice, characterId: o.characterId });
  return r;
}

/** A critical hit doubles the dice, not the bonus: 2d6+3 -> 4d6+3. */
export function doubleDice(expr: string): string {
  const terms = parseDice(expr);
  if (!terms) return expr;
  return terms.map((t, i) => {
    const sign = t.sign < 0 ? '-' : i ? '+' : '';
    if (t.flat !== undefined) return sign + t.flat;
    return `${sign}${t.count * 2}d${t.sides}${t.keep ? `${t.keep}${t.keep[0] === 'k' ? t.keepN * 2 : t.keepN}` : ''}${t.explode ? '!' : ''}${t.reroll ? `${t.rerollAlways ? 'rr' : 'r'}${t.reroll}` : ''}`;
  }).join('');
}

/** Lowest and highest total (exploding dice count once). */
export function range(expr: string): [number, number] {
  let lo = 0, hi = 0;
  for (const t of parseDice(expr) ?? []) {
    const n = t.flat !== undefined ? 1 : keptCount(t, t.count);
    const a = t.flat !== undefined ? t.flat : n * (t.rerollAlways && t.reroll ? t.reroll + 1 : 1), b = t.flat !== undefined ? t.flat : n * t.sides;
    if (t.sign > 0) { lo += a; hi += b; } else { lo -= b; hi -= a; }
  }
  return [lo, hi];
}

/** Average of a formula, for encounter building. Exact for keep and drop, exploding and reroll. */
export function average(expr: string): number {
  let sum = 0;
  for (const t of parseDice(expr) ?? []) {
    if (t.flat !== undefined) { sum += t.sign * t.flat; continue; }
    const s = t.sides, n = t.count, k = keptCount(t, n);
    let mean = k * (s + 1) / 2;
    if (t.keep && k < n) {
      // expected sum of the best k of n: count for each face how many of them reach it
      let best = 0;
      for (let face = 1; face <= s; face++) {
        const p = (s - face + 1) / s;
        let choose = 1;
        for (let i = 0; i <= n; i++) { best += Math.min(i, k) * choose * p ** i * (1 - p) ** (n - i); choose = choose * (n - i) / (i + 1); }
      }
      mean = keepsHigh(t) ? best : k * (s + 1) - best;
    } else if (t.reroll) {
      const above = (t.reroll + 1 + s) / 2, low = t.reroll / s;
      mean = k * (t.rerollAlways ? above : low * (s + 1) / 2 + (1 - low) * above);
    }
    if (t.explode) mean *= s / (s - 1);
    sum += t.sign * mean;
  }
  return sum;
}
