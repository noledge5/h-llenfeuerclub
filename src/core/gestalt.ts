import { mod } from './rules';
import type { Ability, Combatant, Gestalt, StatBlock, Token } from './types';

/**
 * Another body: wild shape, polymorph and curses, for characters, fighters and figures alike. Pure.
 * While somebody wears a shape, `hp` and `maxHp` are the numbers on the table right now, so every
 * other module may go on counting as usual. What belongs to the owner waits in `gestalt.eigen`.
 */
export interface Leib { hp: number; maxHp: number; tempHp: number; gestalt?: Gestalt | null }
export type NeueGestalt = Omit<Gestalt, 'eigen'> & { /** temporary hit points that come with it */ temp?: number };

const PHYSISCH: Ability[] = ['str', 'dex', 'con'];
const BLOCK = ['size', 'type', 'ac', 'acNote', 'hp', 'speed', 'abilities', 'saves', 'skills', 'senses', 'resistances', 'immunities', 'vulnerabilities', 'conditionImmunities', 'cr', 'pb', 'traits', 'actions', 'bonusActions', 'reactions'] as const;
/** Only what a borrowed body needs. Legendary actions and lairs never come along. */
export const blockAus = (d: Record<string, any>): Gestalt['block'] => structuredClone(Object.fromEntries(BLOCK.filter((k) => d[k] !== undefined).map((k) => [k, d[k]]))) as Gestalt['block'];
export const tempo = (b: Pick<StatBlock, 'speed'>) => Math.max(b.speed?.gehen ?? 0, b.speed?.fliegen ?? 0) || Math.max(0, ...Object.values(b.speed ?? {}).map(Number));
const ZELLEN: Record<string, number> = { winzig: 0.5, klein: 1, mittel: 1, gross: 2, riesig: 3, gigantisch: 4 };
export const zellen = (size?: string) => ZELLEN[size ?? ''] ?? 1;

// ------------------------------------------------------------------ into the shape and back
/** Puts the shape on. An older one falls off first, so the owner's own hit points are never lost. */
export function inGestalt(jetzt: Leib, neu: NeueGestalt): Leib & { gestalt: Gestalt } {
  const l = jetzt.gestalt ? zurueck(jetzt) : jetzt, { temp = 0, ...g } = neu, eigen = { hp: l.hp, maxHp: l.maxHp, tempHp: l.tempHp };
  const gestalt: Gestalt = { ...g, eigen };
  if (g.tp === 'tausch') return { hp: g.block.hp, maxHp: g.block.hp, tempHp: l.tempHp, gestalt };
  return { hp: l.hp, maxHp: l.maxHp, tempHp: Math.max(l.tempHp, g.tp === 'puffer' ? g.block.hp : temp), gestalt };
}
/** The own body again. `ueber` is damage the shape could not swallow. */
export function zurueck(l: Leib, ueber = l.gestalt?.ueber ?? 0): Leib {
  const g = l.gestalt;
  if (!g) return l;
  if (g.tp === 'tausch') return { hp: Math.max(0, g.eigen.hp - ueber), maxHp: g.eigen.maxHp, tempHp: l.tempHp, gestalt: null };
  return { hp: l.hp, maxHp: l.maxHp, tempHp: g.tp === 'puffer' ? 0 : l.tempHp, gestalt: null };
}
export interface Treffer { leib: Leib; /** the shape that ended with this hit */ beendet: Gestalt | null; /** damage left over at 0 hit points, decides about instant death */ uebrig: number; /** used up, but waits for the game master */ wartet: boolean }
/** Damage of any size to any body: temporary hit points, then the shape, then the owner. */
export function treffe(l: Leib, betrag: number): Treffer {
  const n = Math.max(0, Math.floor(betrag)), temp = Math.min(l.tempHp, n), rest = n - temp, g = l.gestalt, tempHp = l.tempHp - temp;
  const hp = Math.max(0, l.hp - rest), zuviel = Math.max(0, rest - l.hp), leib: Leib = { ...l, hp, tempHp };
  if (!g || !n) return { leib, beendet: null, uebrig: zuviel, wartet: false };
  if (g.tp === 'tausch') {
    if (hp > 0) return { leib, beendet: null, uebrig: 0, wartet: false };
    const ueber = (g.ueber ?? 0) + zuviel;
    if (!g.auto) return { leib: { ...leib, gestalt: { ...g, ueber } }, beendet: null, uebrig: 0, wartet: true };
    return { leib: zurueck({ ...leib, gestalt: g }, ueber), beendet: g, uebrig: Math.max(0, ueber - g.eigen.hp), wartet: false };
  }
  const aus = hp === 0 || (g.tp === 'puffer' && tempHp === 0);
  if (!aus) return { leib, beendet: null, uebrig: zuviel, wartet: false };
  return g.auto ? { leib: zurueck(leib), beendet: g, uebrig: zuviel, wartet: false } : { leib, beendet: null, uebrig: zuviel, wartet: true };
}

// ------------------------------------------------------------------ numbers of the shape
/** Wild shape keeps the mind, any other shape takes everything. */
export const attribute = (eigene: Record<Ability, number>, g?: Gestalt | null): Record<Ability, number> => (!g ? eigene : g.art === 'wild' ? { ...eigene, ...Object.fromEntries(PHYSISCH.map((a) => [a, g.block.abilities[a]])) } : { ...g.block.abilities });
/** Saving throw in the shape: training stays in a wild shape, the better number counts. */
export function rettungIn(g: Gestalt, a: Ability, eigene: Record<Ability, number>, geuebt: boolean, pb: number) {
  const eigen = mod(attribute(eigene, g)[a] ?? 10) + (g.art === 'wild' && geuebt ? pb : 0), tier = g.block.saves?.[a];
  return tier === undefined ? eigen : g.art === 'wild' ? Math.max(eigen, tier) : tier;
}

// ------------------------------------------------------------------ fighters and figures
const KAMPF = ['ac', 'acHand', 'speed', 'dex', 'conSave', 'resist', 'immune', 'vulnerable', 'immuneConditions'] as const;
type Kaempfer = Combatant & Record<string, any>;
const werteVon = (c: Kaempfer) => Object.fromEntries(KAMPF.map((k) => [k, c[k]]));
/** Armour class, speed and resistances of the shape. Hit points are the caller's business. */
export function kaempferIn<C extends Combatant>(c: C, g: Gestalt): C {
  const alt = c.gestalt ? kaempferZurueck(c) : c, b = g.block;
  return { ...alt, gestalt: { ...g, eigen: { ...g.eigen, ...werteVon(alt as Kaempfer) } }, ac: b.ac, acHand: false, speed: tempo(b), dex: mod(b.abilities.dex), conSave: b.saves?.con ?? mod(b.abilities.con), resist: b.resistances, immune: b.immunities, vulnerable: b.vulnerabilities, immuneConditions: b.conditionImmunities };
}
export function kaempferZurueck<C extends Combatant>(c: C): C {
  const e = c.gestalt?.eigen;
  return e ? { ...c, ...(('ac' in e) ? Object.fromEntries(KAMPF.map((k) => [k, e[k]])) : {}), gestalt: null } : c;
}
/** Dresses or undresses a fighter so that it wears exactly this shape. */
export const kaempferMit = <C extends Combatant>(c: C, g?: Gestalt | null): C => (!g ? (c.gestalt ? kaempferZurueck(c) : c) : c.gestalt?.id === g.id ? { ...c, gestalt: { ...c.gestalt, ...g, eigen: { ...c.gestalt.eigen, ...g.eigen } } } : kaempferIn(c, g));

/** Size, picture and eyes of a figure on the map. Changes the figure in place and says whether something happened. */
export function figurMit(t: Token, g?: Gestalt | null): boolean {
  if ((t.gestalt?.id ?? null) === (g?.id ?? null)) return false;
  if (t.gestalt) { const { shift, ...alt } = t.gestalt.vorher; Object.assign(t, alt); t.x -= shift; t.y -= shift; t.gestalt = null; }
  if (g) {
    const size = zellen(g.block.size), breit = (n: number) => Math.max(1, Math.round(n));
    // an even number of cells is centred on a corner, an odd one in a cell
    const shift = (breit(size) - breit(t.size)) % 2 ? 0.5 : 0;
    t.gestalt = { id: g.id, name: g.name, monsterId: g.monsterId ?? null, vorher: { size: t.size, image: t.image ?? null, figureId: t.figureId ?? null, vision: t.vision, shift } };
    Object.assign(t, { size, image: g.image ?? t.image ?? null, figureId: g.image ? null : t.figureId, x: t.x + shift, y: t.y + shift, vision: { range: t.vision?.range ?? 60, dark: (g.block.senses?.dunkelsicht ?? 0) / 1.5 } });
  }
  return true;
}

// ------------------------------------------------------------------ riding
/** The others of a pair of rider and mount. */
export const gespann = (tokens: Token[], id: string) => { const t = tokens.find((k) => k.id === id); return tokens.filter((k) => k.id !== id && (k.reitet === id || (!!t?.reitet && (k.id === t.reitet || k.reitet === t.reitet)))); };
/** After a move: whoever sits on a moved mount follows, and a moved rider brings the mount along. */
export function zieheMit(tokens: Token[], ids: string[]) {
  const weg = new Set(ids);
  for (const id of ids) { const t = tokens.find((k) => k.id === id); if (t) for (const k of gespann(tokens, id)) if (!weg.has(k.id)) { k.x = t.x; k.y = t.y; weg.add(k.id); } }
}
