import { rettungIn } from '@/core/gestalt';
import { mod } from '@/core/rules';
import type { Ability, Action, Combatant, Entity, SpellData, StatBlock } from '@/core/types';
import { deriveCharacter, itemOf } from '@/modules/charaktere/regeln';

export type Quelle = 'aktion' | 'bonus' | 'reaktion' | 'legendaer';
export interface Zeile { a: Action; quelle: Quelle; spellId?: string; cost?: number }
/** Everything a creature can do, grouped for the action buttons. */
export function ausWerten(d: Partial<StatBlock>): Zeile[] {
  return [
    ...(d.actions ?? []).map((a) => ({ a, quelle: 'aktion' as const })), ...(d.bonusActions ?? []).map((a) => ({ a, quelle: 'bonus' as const })), ...(d.reactions ?? []).map((a) => ({ a, quelle: 'reaktion' as const })),
    ...(d.legendary?.actions ?? []).map((a) => ({ a, quelle: 'legendaer' as const, cost: (a as any).cost ?? Number(/kostet (\d)/i.exec(a.name)?.[1] ?? 1) })),
  ];
}
/** Attacks of a character: equipped weapons and prepared spells with numbers. */
export function ausBogen(e: Entity<'character'>, items: Entity<'item'>[], spells: Entity<'spell'>[]): Zeile[] {
  const d = e.data, pb = d.derived?.pb ?? 2, out: Zeile[] = [];
  const m = (a: Ability) => mod(d.abilities?.[a] ?? 10);
  // the sheet does the sums, so the same weapon has the same numbers here, on the sheet and on the phone
  const map = new Map(items.map((x) => [x.id, x]));
  for (const x of deriveCharacter(e, map).attacks) {
    const i = (d.inventory ?? []).find((y) => y.id === x.id), w = i && itemOf(i, map)?.weapon;
    out.push({ quelle: 'aktion', a: { name: x.name, text: w ? w.properties?.join(', ') ?? '' : 'Faust, Tritt oder Kopfstoß.', attack: { bonus: x.bonus, kind: w?.ranged ? 'fern' : 'nah', range: w?.range }, damage: [{ dice: x.damage, type: x.type ?? 'wucht' }] } });
  }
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
