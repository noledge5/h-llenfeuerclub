import { rettungIn } from '@/core/gestalt';
import { mod } from '@/core/rules';
import type { Ability, Action, Combatant, Entity, ItemData, SpellData, StatBlock } from '@/core/types';

export type Quelle = 'aktion' | 'bonus' | 'reaktion' | 'legendaer';
export interface Zeile { a: Action; quelle: Quelle; spellId?: string; cost?: number }
/** Everything a creature can do, grouped for the action buttons. */
export function ausWerten(d: Partial<StatBlock>): Zeile[] {
  return [
    ...(d.actions ?? []).map((a) => ({ a, quelle: 'aktion' as const })), ...(d.bonusActions ?? []).map((a) => ({ a, quelle: 'bonus' as const })), ...(d.reactions ?? []).map((a) => ({ a, quelle: 'reaktion' as const })),
    ...(d.legendary?.actions ?? []).map((a) => ({ a, quelle: 'legendaer' as const, cost: (a as any).cost ?? Number(/kostet (\d)/i.exec(a.name)?.[1] ?? 1) })),
  ];
}
const mitPlus = (dice: string, n: number) => (n ? `${dice}${n > 0 ? '+' : ''}${n}` : dice);
/** Attacks of a character: equipped weapons and prepared spells with numbers. */
export function ausBogen(e: Entity<'character'>, items: Entity<'item'>[], spells: Entity<'spell'>[]): Zeile[] {
  const d = e.data, pb = d.derived?.pb ?? 2, out: Zeile[] = [];
  const m = (a: Ability) => mod(d.abilities?.[a] ?? 10);
  for (const i of d.inventory ?? []) {
    const w = (items.find((x) => x.id === i.itemId)?.data as ItemData | undefined)?.weapon;
    if (!w || (!i.equipped && !/haupthand|nebenhand|beidhaendig/.test(i.slot ?? ''))) continue;
    const finesse = w.properties?.some((p) => /finesse/i.test(p));
    const b = w.ability ? m(w.ability) : w.ranged ? m('dex') : finesse ? Math.max(m('str'), m('dex')) : m('str');
    const extra = Number((items.find((x) => x.id === i.itemId)?.data as ItemData).bonus?.attack ?? 0), dm = Number((items.find((x) => x.id === i.itemId)?.data as ItemData).bonus?.damage ?? 0);
    out.push({ quelle: 'aktion', a: { name: i.name, text: w.properties?.join(', ') ?? '', attack: { bonus: b + pb + extra, kind: w.ranged ? 'fern' : 'nah', range: w.range }, damage: [{ dice: mitPlus(w.damage, b + dm), type: w.type }] } });
  }
  out.push({ quelle: 'aktion', a: { name: 'Waffenloser Schlag', text: 'Faust, Tritt oder Kopfstoß.', attack: { bonus: m('str') + pb, kind: 'nah' }, damage: [{ dice: String(Math.max(1, 1 + m('str'))), type: 'wucht' }] } });
  for (const z of d.spells ?? []) {
    const sp = spells.find((x) => x.id === z.spellId), s = sp?.data as SpellData | undefined;
    if (!s || (!s.damage?.length && !s.save && !s.attack) || (s.level > 0 && z.prepared === false)) continue;
    out.push({ quelle: /bonus/i.test(s.castingTime) ? 'bonus' : 'aktion', spellId: sp!.id, a: { name: sp!.name, text: sp!.summary ?? '', attack: s.attack ? { bonus: d.derived?.spellAttack ?? pb + m(d.spellAbility ?? 'int'), kind: s.attack === 'fern' ? 'fern' : 'zauber' } : undefined, damage: s.damage, save: s.save ? { ability: s.save, dc: d.derived?.spellDc ?? 8 + pb + m(d.spellAbility ?? 'int'), half: s.halfOnSave } : undefined, area: s.area, effect: s.effect, sound: s.sound } });
  }
  return out;
}
/** Saving throw bonus of anybody in the fight. */
export function rettung(e: Entity<any> | undefined, c: Combatant, a: Ability): number {
  if (c.gestalt) return rettungIn(c.gestalt, a, e?.data?.abilities ?? c.gestalt.block.abilities, !!(e?.kind === 'character' && e.data.saves?.includes(a)), e?.data?.derived?.pb ?? 2);
  if (e?.kind === 'character') return mod(e.data.abilities?.[a] ?? 10) + (e.data.saves?.includes(a) ? e.data.derived?.pb ?? 2 : 0);
  return e?.data?.saves?.[a] ?? (e?.data?.abilities ? mod(e.data.abilities[a] ?? 10) : a === 'dex' ? c.dex ?? 0 : a === 'con' ? c.conSave ?? 0 : 0);
}

export type Rettungsstand = 'offen' | 'geschafft' | 'misslungen';
/** Damage after a hit that hangs on a saving throw, like the poison of a bite: all of it, half or nothing. */
export const nachRettung = (betrag: number, stand: Rettungsstand, half?: boolean) => (stand === 'misslungen' ? betrag : stand === 'geschafft' && half ? Math.floor(betrag / 2) : 0);
