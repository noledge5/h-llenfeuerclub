import { db } from '@/core/db';
import { conditionName, CONDITIONS } from '@/core/rules';
import type { StageState } from '@/core/stage';
import type { Ability, Action, Combatant, ConditionId, Entity, Id, StatBlock } from '@/core/types';
import { auftritteVon } from './auftritt';
import type { Runde, Teilnehmer } from './typen';

/**
 * The game master's own phone as a remote control. It joins the relay like a player, but proves with a key out of a
 * QR code on the game master's screen that it belongs to them. Only then does it get this projection, with secrets.
 * The key works once, and there is one remote control at a time.
 */
export const neuerSchluessel = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Pure. Returns the same round when the key does not fit. A new remote control replaces the old one. */
export function koppeln(r: Runde, von: string, key: unknown): Runde {
  const t = r.teilnehmer[von];
  if (!t || !r.fernKey || typeof key !== 'string' || key.length !== r.fernKey.length || key !== r.fernKey) return r;
  const rest = Object.fromEntries(Object.entries(r.teilnehmer).filter(([id, x]) => id === von || !x.fern));
  return { ...r, fernKey: null, teilnehmer: { ...rest, [von]: { ...t, characterId: null, hand: null, fern: true } } };
}
export const fernVon = (r?: Runde | null): Teilnehmer | undefined => Object.values(r?.teilnehmer ?? {}).find((t) => t.fern);

export interface FernWesen { id: Id; name: string; side: Combatant['side']; hp: number; maxHp: number; tempHp: number; ac: number; ini: number | null; zustaende: { id: ConditionId; rounds?: number | null }[]; konzentration?: string | null; tot?: boolean; geflohen?: boolean; verborgen?: boolean; /** key into the stat blocks */ block?: Id | null }
export interface FernBlock { tempo: string; werte: Record<Ability, number>; sinne?: string; immun?: string; taten: { name: string; text: string; bonus?: number; schaden?: string }[] }
export interface TeilFern {
  kampagne: string; kampf: { id: Id; name: string; runde: number; status: string; dran: Id | null; wesen: FernWesen[] } | null;
  buehne: { mode: StageState['mode']; mapId?: Id | null; film?: Id | null };
  karten: { id: Id; name: string }[]; auftritte: { id: Id; titel: string }[];
  haende: { id: string; name: string }[]; spielende: number;
  klang: { musik: string | null; titel: string | null; umgebung: Id[]; stumm: boolean; laut: number };
  wurf: { id: string; label: string; total: number; augen: string } | null;
}
export interface FernQuelle { runde: Runde; campaign?: Entity<any>; stage: StageState; combat?: Entity<'combat'>; maps: Entity<any>[]; bloecke: Record<Id, FernBlock> }
export const CONDITION_IDS = CONDITIONS.map((c) => c.id as ConditionId);

/** What the phone shows. Pure. Built only for the participant that is the remote control. */
export function fernFuer(q: FernQuelle, klang: TeilFern['klang'], wurf: TeilFern['wurf']): TeilFern {
  const c = q.combat?.data, leute = Object.values(q.runde.teilnehmer).filter((t) => !t.fern);
  return {
    kampagne: q.campaign?.name ?? 'Runde',
    kampf: c && q.combat ? { id: q.combat.id, name: q.combat.name, runde: c.round, status: c.status, dran: c.combatants[c.turn]?.id ?? null, wesen: c.combatants.map((x) => ({
      id: x.id, name: x.name, side: x.side, hp: x.hp, maxHp: x.maxHp, tempHp: x.tempHp, ac: x.ac, ini: x.initiative, zustaende: x.conditions.map((z) => ({ id: z.id, rounds: z.rounds })), konzentration: x.concentration, tot: x.dead, geflohen: x.fled, verborgen: x.hidden, block: x.entityId && q.bloecke[x.entityId] ? x.entityId : null })) } : null,
    buehne: { mode: q.stage.mode, mapId: q.stage.mapId, film: q.stage.film?.id ?? null },
    karten: q.maps.map((m) => ({ id: m.id, name: m.name })).sort((a, b) => a.name.localeCompare(b.name, 'de')).slice(0, 60),
    auftritte: auftritteVon(q.campaign).map((a) => ({ id: a.id, titel: a.titel || 'Ohne Titel' })),
    haende: leute.filter((t) => t.hand && t.online).sort((a, b) => a.hand! - b.hand!).map((t) => ({ id: t.id, name: t.name })), spielende: leute.filter((t) => t.online).length,
    klang, wurf,
  };
}
const TEMPO: Record<string, string> = { gehen: '', fliegen: 'fliegen ', schwimmen: 'schwimmen ', klettern: 'klettern ', graben: 'graben ' };
const ohneMarkup = (s: string) => s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b ?? a).replace(/\*+/g, '');
export function blockVon(d: Partial<StatBlock>): FernBlock {
  const tat = (vor: string) => (a: Action) => ({ name: vor + a.name, text: ohneMarkup(a.text ?? ''), bonus: a.attack?.bonus, schaden: a.damage?.map((x) => x.dice).join(' + ') || undefined });
  return {
    tempo: Object.entries(d.speed ?? {}).filter(([, n]) => n).map(([k, n]) => `${TEMPO[k] ?? ''}${n} m`).join(', '), werte: d.abilities ?? ({} as any), sinne: d.senses ? `Passive Wahrnehmung ${d.senses.passiv}${d.senses.dunkelsicht ? `, Dunkelsicht ${d.senses.dunkelsicht} m` : ''}` : undefined,
    immun: d.conditionImmunities?.length ? d.conditionImmunities.map(conditionName).join(', ') : undefined,
    taten: [...(d.actions ?? []).map(tat('')), ...(d.bonusActions ?? []).map(tat('Bonus: ')), ...(d.reactions ?? []).map(tat('Reaktion: ')), ...(d.legendary?.actions ?? []).map(tat('Legendär: ')), ...(d.traits ?? []).map((t) => ({ name: t.name, text: ohneMarkup(t.text ?? '') }))],
  };
}
export async function ladeBloecke(combat?: Entity<'combat'>): Promise<Record<Id, FernBlock>> {
  const ids = [...new Set((combat?.data.combatants ?? []).filter((c) => c.kind !== 'character').map((c) => c.entityId).filter(Boolean))] as Id[], list = (await db.entities.bulkGet(ids)) as (Entity<any> | undefined)[];
  // a person without own values fights with those of a monster and has no block of its own
  return Object.fromEntries(list.filter((e) => e && (e.data.actions || e.data.abilities)).map((e) => [e!.id, blockVon(e!.data)]));
}

/** What the remote control may ask for. */
export type FernWunsch =
  | { k: 'naechster' } | { k: 'voriger' } | { k: 'zurueck' }
  | { k: 'schaden' | 'heilung'; id: Id; n: number } | { k: 'zustand'; id: Id; z: ConditionId; an: boolean }
  | { k: 'buehne'; m: 'titel' | 'pause' | 'schwarz' } | { k: 'karte'; id: Id } | { k: 'auftritt'; id: Id }
  | { k: 'musik'; id: string | null } | { k: 'umgebung'; id: string; an: boolean } | { k: 'stumm'; an: boolean } | { k: 'laut'; n: number }
  | { k: 'wurf'; expr: string; label?: string } | { k: 'hand'; id: string } | { k: 'ruf' };
