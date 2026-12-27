import { evaluate, doubleDice, parseDice, type Die } from '@/core/dice';
import { mod, pbForLevel } from '@/core/rules';
import type { Ability, CharacterData, LogEntry, MonsterData } from '@/core/types';
import type { RollEvent, RollMode } from './types';

// ------------------------------------------------------------------ pool: the dice someone taps together
export const POOL_DICE = [4, 6, 8, 10, 12, 20, 100];
export type Pool = Record<number, number>;
export const poolToFormula = (pool: Pool, bonus: number): string => {
  const parts = Object.entries(pool).filter(([, n]) => n > 0).sort((a, b) => Number(b[0]) - Number(a[0])).map(([s, n]) => `${n}d${s}`);
  if (!parts.length && !bonus) return '';
  return `${parts.join('+')}${bonus ? (bonus > 0 ? (parts.length ? `+${bonus}` : `${bonus}`) : `${bonus}`) : ''}`;
};
/** null when the formula holds more than plain dice and a bonus (then the pool buttons only add to the text). */
export function formulaToPool(formula: string): { pool: Pool; bonus: number } | null {
  if (!formula.trim()) return { pool: {}, bonus: 0 };
  const terms = parseDice(formula);
  if (!terms) return null;
  const pool: Pool = {}; let bonus = 0;
  for (const t of terms) {
    if (t.flat !== undefined) { bonus += t.sign * t.flat; continue; }
    if (t.sign < 0 || t.keep || t.explode || t.reroll) return null;
    pool[t.sides] = (pool[t.sides] ?? 0) + t.count;
  }
  return { pool, bonus };
}
/** Adds one die or a bonus to any formula. */
export function addToFormula(formula: string, sides: number, count = 1): string {
  const p = formulaToPool(formula);
  if (!p) return parseDice(formula) ? `${formula}${count > 0 ? '+' : '-'}${Math.abs(count)}d${sides}` : `${count}d${sides}`;
  p.pool[sides] = Math.max(0, (p.pool[sides] ?? 0) + count);
  return poolToFormula(p.pool, p.bonus);
}
export function addBonus(formula: string, delta: number): string {
  const p = formulaToPool(formula);
  if (p) return poolToFormula(p.pool, p.bonus + delta);
  const terms = parseDice(formula);
  if (!terms) return formula;
  const m = /([+\-−])\s*(\d+)\s*$/.exec(formula);
  const flatEnd = m && terms[terms.length - 1].flat !== undefined;
  const now = flatEnd ? (m![1] === '+' ? 1 : -1) * Number(m![2]) : 0, next = now + delta;
  const base = flatEnd ? formula.slice(0, m!.index).trimEnd() : formula;
  return next ? `${base}${next > 0 ? '+' : '-'}${Math.abs(next)}` : base;
}

// ------------------------------------------------------------------ which dice lie on the table
export interface ShownDie { sides: number; value: number; dropped?: boolean; /** half of a d100 */ part?: 'zehner' | 'einer' }
export const MAX_SHOWN = 12;
/** At most twelve dice roll in 3D, kept dice first. A d100 is two d10. */
export function shownDice(rolls: Pick<RollEvent, 'dice'>[], max = MAX_SHOWN): ShownDie[] {
  const all = rolls.flatMap((r) => r.dice), out: ShownDie[] = [];
  const need = all.reduce((n, d) => n + (d.sides === 100 ? 2 : 1), 0);
  const list = need > max ? [...all].sort((a, b) => Number(!!a.dropped) - Number(!!b.dropped)) : all;
  for (const d of list) {
    if (d.sides === 100) {
      if (out.length + 2 > max) continue;
      const v = d.value % 100;
      out.push({ sides: 100, value: Math.floor(v / 10) * 10, dropped: d.dropped, part: 'zehner' }, { sides: 100, value: v % 10, dropped: d.dropped, part: 'einer' });
    } else if (out.length < max) out.push({ sides: d.sides, value: d.value, dropped: d.dropped });
  }
  return out;
}

// ------------------------------------------------------------------ group roll
export type GroupCheck = { kind: 'skill'; id: string; ability: Ability } | { kind: 'save'; ability: Ability } | { kind: 'ability'; ability: Ability } | { kind: 'initiative' };
export function characterBonus(c: Partial<CharacterData>, check: GroupCheck): number {
  const level = c.derived?.level ?? (c.classes ?? []).reduce((n, k) => n + (k.level || 0), 0);
  const pb = c.derived?.pb ?? pbForLevel(level || 1);
  if (check.kind === 'initiative') return c.derived?.initiative ?? mod(c.abilities?.dex ?? 10);
  const base = mod(c.abilities?.[check.ability] ?? 10);
  if (check.kind === 'save') return base + (c.saves?.includes(check.ability) ? pb : 0);
  if (check.kind === 'skill') return base + Math.floor(pb * (c.skills?.[check.id] ?? 0));
  return base;
}
/** Rule of the group check: it works when at least half of the party makes it. */
export const groupSuccess = (passed: number, all: number) => all > 0 && passed * 2 >= all;

// ------------------------------------------------------------------ mass rolls
export interface MassAttack { count: number; bonus: number; ac: number; damage: string; mode: RollMode }
export interface MassHit { die: number; other?: number; total: number; hit: boolean; crit: boolean; damage: number; dice: Die[] }
export interface MassResult { rows: MassHit[]; hits: number; crits: number; damage: number }
/** Natural 20 always hits and doubles the damage dice, natural 1 always misses. */
export function massAttack(a: MassAttack): MassResult {
  const rows = Array.from({ length: Math.min(200, Math.max(1, a.count)) }, (): MassHit => {
    const r = evaluate('1d20', a.mode), kept = r.dice.find((d) => !d.dropped)!, die = kept.value, total = die + a.bonus;
    const crit = die === 20, hit = crit || (die !== 1 && total >= a.ac);
    const dmg = hit && parseDice(a.damage) ? evaluate(crit ? doubleDice(a.damage) : a.damage) : null;
    return { die, other: r.dice.find((d) => d.dropped)?.value, total, hit, crit, damage: dmg ? Math.max(0, dmg.total) : 0, dice: dmg?.dice ?? [] };
  });
  return { rows, hits: rows.filter((r) => r.hit).length, crits: rows.filter((r) => r.crit).length, damage: rows.reduce((n, r) => n + r.damage, 0) };
}
/** Chance of one attack to hit, 0…1. */
export function hitChance(bonus: number, ac: number, mode: RollMode): number {
  const faces = Array.from({ length: 20 }, (_, i) => i + 1).filter((d) => d === 20 || (d !== 1 && d + bonus >= ac)).length, p = faces / 20;
  return mode === 'vorteil' ? 1 - (1 - p) ** 2 : mode === 'nachteil' ? p * p : p;
}
export interface MassSave { count: number; bonus: number; dc: number; damage: string; half: boolean; mode: RollMode }
export interface SaveResult { rows: { die: number; total: number; saved: boolean; damage: number }[]; saved: number; damage: number; full: number; dice: Die[] }
/** One damage roll for all, like the rules say for area effects. */
export function massSave(s: MassSave): SaveResult {
  const dmg = parseDice(s.damage) ? evaluate(s.damage) : null, full = Math.max(0, dmg?.total ?? 0);
  const rows = Array.from({ length: Math.min(200, Math.max(1, s.count)) }, () => {
    const die = evaluate('1d20', s.mode).dice.find((d) => !d.dropped)!.value, total = die + s.bonus, saved = total >= s.dc;
    return { die, total, saved, damage: saved ? (s.half ? Math.floor(full / 2) : 0) : full };
  });
  return { rows, saved: rows.filter((r) => r.saved).length, damage: rows.reduce((n, r) => n + r.damage, 0), full, dice: dmg?.dice ?? [] };
}
/** First attack of a statblock, to fill the mass roll. */
export function firstAttack(m: Partial<MonsterData>): { bonus: number; damage: string; name: string } | null {
  const a = (m.actions ?? []).find((x) => x.attack && x.damage?.length);
  return a ? { bonus: a.attack!.bonus, damage: a.damage!.map((d) => d.dice).join('+'), name: a.name } : null;
}

// ------------------------------------------------------------------ statistics
export interface D20Stats { n: number; counts: number[]; mean: number; crits: number; fumbles: number; people: { id: string; n: number; mean: number; luck: number; crits: number; fumbles: number }[] }
/** Natural d20 results that counted (dropped dice of advantage stay out). Luck = distance of the mean from 10.5. */
export function d20Stats(log: Pick<LogEntry, 'payload'>[]): D20Stats {
  const counts = new Array<number>(21).fill(0), people = new Map<string, number[]>();
  for (const { payload } of log) {
    const p = payload as RollEvent | undefined;
    if (!p?.dice) continue;
    const kept = p.dice.filter((d) => d.sides === 20 && !d.dropped && d.value >= 1 && d.value <= 20).map((d) => d.value);
    // advantage shifts the numbers, so the luck of a person counts plain rolls and both dice of advantage
    const natural = p.dice.filter((d) => d.sides === 20 && d.value >= 1 && d.value <= 20).map((d) => d.value);
    kept.forEach((v) => { counts[v]++; });
    const who = p.characterId ?? (p.by ? `name:${p.by}` : '');
    if (who && natural.length) people.set(who, [...(people.get(who) ?? []), ...natural]);
  }
  const n = counts.reduce((a, b) => a + b, 0), avg = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
  return {
    n, counts: counts.slice(1), mean: counts.reduce((s, c, v) => s + c * v, 0) / (n || 1), crits: counts[20], fumbles: counts[1],
    people: [...people].map(([id, v]) => ({ id, n: v.length, mean: avg(v), luck: avg(v) - 10.5, crits: v.filter((x) => x === 20).length, fumbles: v.filter((x) => x === 1).length })).sort((a, b) => b.luck - a.luck),
  };
}
