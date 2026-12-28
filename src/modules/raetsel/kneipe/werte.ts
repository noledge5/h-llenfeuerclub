import { db } from '@/core/db';
import { faceOf } from '@/core/portrait';
import type { Ability, Entity, Id, StatBlock } from '@/core/types';
import { deriveCharacter, itemMap } from '@/modules/charaktere/regeln';
import type { GameId, Seat } from './regeln';

const mod = (v: number | undefined) => Math.floor(((v ?? 10) - 10) / 2);
/** What a game asks for. A skill of the sheet, a saving throw or the better of strength and dexterity for the knife. */
const SKILL: Partial<Record<GameId, string>> = { becher: 'motiv-erkennen', arm: 'athletik', rennen: 'auftreten' };
const FROM: Record<string, Ability> = { 'motiv-erkennen': 'wis', athletik: 'str', auftreten: 'cha', taeuschen: 'cha' };
const PLAIN = { bonus: 2, guard: 12 };
export function blockValues(game: GameId, b: Partial<StatBlock>): { bonus: number; guard: number } {
  const skill = (id: string) => b.skills?.[id] ?? mod(b.abilities?.[FROM[id]]), pb = b.pb ?? 2;
  return { guard: 10 + skill('taeuschen'), bonus: SKILL[game] ? skill(SKILL[game]!) : game === 'suppe' ? b.saves?.con ?? mod(b.abilities?.con) : game === 'messer' ? Math.max(mod(b.abilities?.dex), mod(b.abilities?.str)) + pb : 0 };
}
export async function valuesOf(game: GameId, id?: Id | null): Promise<{ bonus: number; guard: number }> {
  const e = id ? ((await db.entities.get(id)) as Entity<any> | undefined) : undefined;
  if (e?.kind === 'character') {
    const items = await db.entities.bulkGet((e.data.inventory ?? []).map((i: any) => i.itemId).filter(Boolean) as Id[]), d = deriveCharacter(e, itemMap(items.filter((i): i is Entity<'item'> => i?.kind === 'item')));
    return { guard: 10 + d.skills.taeuschen.value, bonus: SKILL[game] ? d.skills[SKILL[game]!].value : game === 'suppe' ? d.saves.con.value : game === 'messer' ? Math.max(d.mods.dex, d.mods.str) + d.pb : 0 };
  }
  const block = e?.kind === 'npc' && e.data.statblockId ? ((await db.entities.get(e.data.statblockId)) as Entity<any> | undefined)?.data : null;
  return block?.abilities ? blockValues(game, block) : PLAIN;
}
/** The face of today: own picture first, then the painted figure. */
export async function pictureOf(id?: Id | null): Promise<Id | null> {
  const e = id ? await db.entities.get(id) : undefined, f = (e?.data as any)?.figureId ? await db.entities.get((e!.data as any).figureId) : undefined;
  return faceOf(e as any) ?? (f?.data as any)?.tokenAsset ?? (f?.data as any)?.portraitAsset ?? null;
}
export const refresh = async (game: GameId, s: Seat): Promise<Seat> => (s.entityId ? { ...s, image: await pictureOf(s.entityId), ...(await valuesOf(game, s.entityId)) } : s);
