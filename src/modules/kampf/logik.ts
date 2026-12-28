import { nanoid } from 'nanoid';
import type { BusEventName, BusEvents } from '@/core/bus';
import { kaempferIn, kaempferMit, kaempferZurueck, inGestalt, type NeueGestalt, treffe, zurueck } from '@/core/gestalt';
import { conditionName, damageName, mod, XP_BY_CR } from '@/core/rules';
import type { Combatant, CombatState, ConditionId, DamageType, Entity, Id, StatBlock } from '@/core/types';
import type { Reserve } from './typen';

/**
 * Pure combat rules. Every function takes a state and returns a new one plus the events it caused.
 * Invariant: `combatants` is always in initiative order, `combatants[turn]` is the one who acts.
 */
export type Ereignis = { [E in BusEventName]: { type: E; payload: Omit<BusEvents[E], 'combatId'> } }[BusEventName];
export interface Hinweis { art: 'konzentration' | 'todeswurf' | 'moral' | 'immun' | 'welle' | 'zustand' | 'gestalt'; id: Id; text: string; sg?: number }
export interface Schritt { state: CombatState; events: Ereignis[]; hints: Hinweis[] }
export interface Teil { betrag: number; typ?: DamageType }

const nur = (state: CombatState): Schritt => ({ state, events: [], hints: [] });
const LOG_MAX = 400;
/** States in which a creature cannot act at all, they end concentration. */
export const UNFAEHIG: ConditionId[] = ['betaeubt', 'bewusstlos', 'gelaehmt', 'kampfunfaehig', 'versteinert'];

export const notiere = (s: CombatState, text: string, type?: string, at = Date.now()): CombatState => ({ ...s, log: [...s.log.slice(-LOG_MAX + 1), { id: nanoid(8), at, round: s.round, text, type }] });
export const aktiv = (s: CombatState): Combatant | undefined => s.combatants[s.turn];
export const finde = (s: CombatState, id?: Id | null) => s.combatants.find((c) => c.id === id);
export const lebt = (c: Combatant) => !c.dead && !c.fled;
export const amBoden = (c: Combatant) => c.hp <= 0 && !c.dead && c.kind === 'character';
export const istHeld = (c: Combatant) => c.side === 'held';
export const unfaehig = (c: Combatant) => c.conditions.some((z) => UNFAEHIG.includes(z.id));
export const verfeindet = (a: Combatant, b: Combatant) => (a.side === 'gegner') !== (b.side === 'gegner');
const aendere = (s: CombatState, id: Id, f: (c: Combatant) => Combatant): CombatState => ({ ...s, combatants: s.combatants.map((c) => (c.id === id ? f(c) : c)) });

// ------------------------------------------------------------------ order
const FERN = Number.MAX_SAFE_INTEGER;
const vergleiche = (a: Combatant, b: Combatant) =>
  (b.initiative ?? -999) - (a.initiative ?? -999) || (a.rank ?? FERN) - (b.rank ?? FERN) || (b.dex ?? 0) - (a.dex ?? 0)
  || Number(a.side === 'gegner') - Number(b.side === 'gegner') || a.name.localeCompare(b.name, 'de', { numeric: true });
/** Companions stand right behind their hero as long as both have the same initiative. */
export function sortiert(list: Combatant[]): Combatant[] {
  const alle = [...list].sort(vergleiche), folgt = (c: Combatant) => !!c.nach && alle.some((h) => h !== c && h.entityId === c.begleiterVon && h.initiative === c.initiative);
  return alle.filter((c) => !folgt(c)).flatMap((c) => [c, ...alle.filter((b) => folgt(b) && b.begleiterVon === c.entityId)]);
}
/** New list, same creature stays active. */
function mitListe(s: CombatState, list: Combatant[]): CombatState {
  const id = aktiv(s)?.id, i = list.findIndex((c) => c.id === id);
  return { ...s, combatants: list, turn: i >= 0 ? i : Math.max(0, Math.min(s.turn, list.length - 1)) };
}
export function setzeInitiative(s: CombatState, id: Id, wert: number | null): CombatState {
  const held = finde(s, id), mit = (c: Combatant) => c.id === id || (!!c.nach && !!held?.entityId && c.begleiterVon === held.entityId);
  const list = sortiert(s.combatants.map((c) => (mit(c) ? { ...c, initiative: wert, rank: undefined } : c)));
  return s.status === 'vorbereitung' ? { ...s, combatants: list, turn: 0 } : mitListe(s, list);
}
/** Manual order: the creature moves to index `ziel` and takes the initiative of its new neighbour. */
export function verschiebe(s: CombatState, id: Id, ziel: number): CombatState {
  const von = s.combatants.findIndex((c) => c.id === id);
  const to = Math.max(0, Math.min(s.combatants.length - 1, ziel));
  if (von < 0 || von === to) return s;
  const list = [...s.combatants], [c] = list.splice(von, 1);
  const nachbar = to < von ? list[to] : list[to - 1];
  const init = nachbar?.initiative ?? c.initiative;
  list.splice(to, 0, { ...c, initiative: init });
  let n = 0;
  return mitListe(s, list.map((x) => (x.initiative === init ? { ...x, rank: n++ } : x)));
}

// ------------------------------------------------------------------ turns and rounds
const frisch = (c: Combatant): Combatant => ({ ...c, used: { aktion: false, bonus: false, reaktion: false, bewegung: 0, legendaer: 0 } });
export interface ZugOptionen { /** durations of conditions run down */ dauern?: boolean; /** waves join by themselves */ wellen?: boolean }

function beginneZug(s: CombatState, i: number, now: number, events: Ereignis[], hints: Hinweis[]): CombatState {
  const c = s.combatants[i];
  events.push({ type: 'combat.turn', payload: { combatantId: c.id, name: c.name, side: c.side } });
  if (amBoden(c) && !c.stable) hints.push({ art: 'todeswurf', id: c.id, text: `${c.name} liegt am Boden: Rettungswurf gegen den Tod.` });
  return aendere({ ...s, turn: i, turnAt: now }, c.id, frisch);
}
export function starte(s: CombatState, now = Date.now()): Schritt {
  const events: Ereignis[] = [], hints: Hinweis[] = [];
  const list = sortiert(s.combatants);
  const first = Math.max(0, list.findIndex(lebt));
  let st: CombatState = { ...s, combatants: list, status: 'laeuft', round: 1, turn: first, startedAt: now, endedAt: null, pausedMs: 0, pausedAt: null };
  st = notiere(st, 'Der Kampf beginnt.', 'runde', now);
  events.push({ type: 'combat.started', payload: { encounterId: s.encounterId, mapId: s.mapId, boss: !!s.boss || list.some((c) => c.boss) } }, { type: 'combat.round', payload: { round: 1, encounterId: s.encounterId } });
  if (list.length) st = beginneZug(st, first, now, events, hints);
  return { state: st, events, hints };
}
/** End of a turn: durations of the acting creature run down, zero means gone. */
function dauernAb(s: CombatState, id: Id, events: Ereignis[], hints: Hinweis[]): CombatState {
  const c = finde(s, id);
  if (!c?.conditions.some((z) => z.rounds != null)) return s;
  const next = c.conditions.map((z) => (z.rounds == null ? z : { ...z, rounds: z.rounds - 1 }));
  const weg = next.filter((z) => z.rounds != null && z.rounds <= 0);
  let st = aendere(s, id, (x) => ({ ...x, conditions: next.filter((z) => z.rounds == null || z.rounds > 0) }));
  for (const z of weg) {
    events.push({ type: 'creature.condition', payload: { entityId: c.entityId, tokenId: c.tokenId, name: c.name, condition: z.id, on: false } });
    hints.push({ art: 'zustand', id, text: `${c.name} ist nicht mehr ${conditionName(z.id).toLowerCase()}.` });
    st = notiere(st, `${c.name} ist nicht mehr ${conditionName(z.id).toLowerCase()}.`, 'zustand');
  }
  return st;
}
export function naechster(s: CombatState, now = Date.now(), o: ZugOptionen = {}): Schritt {
  if (!s.combatants.some(lebt)) return nur(s);
  const events: Ereignis[] = [], hints: Hinweis[] = [];
  let st = s;
  const cur = aktiv(st);
  if (cur && o.dauern !== false) st = dauernAb(st, cur.id, events, hints);
  let i = st.combatants.findIndex((c, k) => k > st.turn && lebt(c));
  if (i < 0) {
    st = { ...st, round: st.round + 1 };
    events.push({ type: 'combat.round', payload: { round: st.round, encounterId: st.encounterId } });
    st = notiere(st, `Runde ${st.round}`, 'runde', now);
    for (const w of (st.reserve ?? []).filter((w) => w.round != null && w.round <= st.round)) {
      if (o.wellen === false) hints.push({ art: 'welle', id: String(w.wave), text: w.text || `Welle ${w.wave} ist fällig.` });
      else { const r = welleDazu(st, w.wave); st = r.state; events.push(...r.events); hints.push(...r.hints); }
    }
    i = Math.max(0, st.combatants.findIndex(lebt));
  }
  return { state: beginneZug(st, i, now, events, hints), events, hints };
}
/** One turn back. Changes no hit points and no conditions, that is what undo is for. */
export function voriger(s: CombatState, now = Date.now()): Schritt {
  const before = s.combatants.map((c, i) => ({ c, i })).filter((x) => x.i < s.turn && lebt(x.c)).pop();
  const last = before ?? (s.round > 1 ? s.combatants.map((c, i) => ({ c, i })).filter((x) => lebt(x.c)).pop() : undefined);
  if (!last) return nur(s);
  return { state: { ...s, turn: last.i, round: before ? s.round : s.round - 1, turnAt: now }, events: [{ type: 'combat.turn', payload: { combatantId: last.c.id, name: last.c.name, side: last.c.side } }], hints: [] };
}
/** Jump to a creature (someone readied an action, the order was wrong). */
export function springeZu(s: CombatState, id: Id, now = Date.now()): Schritt {
  const i = s.combatants.findIndex((c) => c.id === id);
  if (i < 0 || i === s.turn) return nur(s);
  const events: Ereignis[] = [], hints: Hinweis[] = [];
  return { state: beginneZug(s, i, now, events, hints), events, hints };
}

// ------------------------------------------------------------------ damage and healing
export const konzentrationsSG = (schaden: number) => Math.min(30, Math.max(10, Math.floor(schaden / 2)));
/** Resistance, vulnerability and immunity of one part. Resistance first, then vulnerability. */
export function wirkung(c: Pick<Combatant, 'resist' | 'immune' | 'vulnerable' | 'conditions'>, t: Teil): { betrag: number; notiz: string[] } {
  const notiz: string[] = [];
  let b = Math.max(0, Math.floor(t.betrag));
  if (t.typ && c.immune?.includes(t.typ)) return { betrag: 0, notiz: ['immun'] };
  if ((t.typ && c.resist?.includes(t.typ)) || c.conditions.some((z) => z.id === 'versteinert')) { b = Math.floor(b / 2); notiz.push('resistent'); }
  if (t.typ && c.vulnerable?.includes(t.typ)) { b *= 2; notiz.push('verwundbar'); }
  return { betrag: b, notiz };
}
export interface SchadenOptionen { von?: string; vonId?: Id; krit?: boolean; /** saving throw made */ halb?: boolean; /** ignore resistance and so on */ roh?: boolean }
/** What would really arrive, for the preview on the button. */
export function vorschau(c: Combatant, was: number | Teil[], o: SchadenOptionen = {}): { betrag: number; notiz: string[] } {
  const teile = typeof was === 'number' ? [{ betrag: was }] : was;
  const r = teile.map((t) => { const x = { ...t, betrag: o.halb ? Math.floor(t.betrag / 2) : t.betrag }; return o.roh ? { betrag: Math.max(0, Math.floor(x.betrag)), notiz: [] } : wirkung(c, x); });
  return { betrag: r.reduce((n, x) => n + x.betrag, 0), notiz: [...new Set(r.flatMap((x) => x.notiz))] };
}
export function schaden(s: CombatState, id: Id, was: number | Teil[], o: SchadenOptionen = {}): Schritt {
  const c = finde(s, id);
  if (!c || c.dead) return nur(s);
  const teile = typeof was === 'number' ? [{ betrag: was } as Teil] : was;
  const { betrag, notiz } = vorschau(c, teile, o);
  const typ = teile.length === 1 ? teile[0].typ : undefined;
  const arten = teile.map((t) => t.typ && damageName(t.typ)).filter(Boolean).join(', ');
  const events: Ereignis[] = [], hints: Hinweis[] = [];
  const t = treffe(c, betrag), { gestalt, ...leib } = t.leib, hp = leib.hp, drueber = t.uebrig;
  let n: Combatant = { ...(t.beendet ? kaempferZurueck(c) : c), ...leib, ...(gestalt ? { gestalt } : {}), lastFoe: o.vonId && o.vonId !== id ? o.vonId : c.lastFoe };
  let zusatz = t.beendet ? ` und verliert die Gestalt (${t.beendet.name})` : '';
  if (t.wartet) hints.push({ art: 'gestalt', id, text: `${c.name}: Die Gestalt (${c.gestalt!.name}) ist aufgebraucht.` });
  if (t.wartet && c.gestalt!.tp === 'tausch') zusatz = ', die Gestalt ist aufgebraucht';
  else if (betrag > 0 && c.hp <= 0 && c.kind === 'character') {
    // already down: every hit is a failed death save, a critical one counts twice
    const fail = Math.min(3, (c.deathSaves?.fail ?? 0) + (o.krit ? 2 : 1));
    n = { ...n, stable: false, deathSaves: { success: 0 + (c.stable ? 0 : c.deathSaves?.success ?? 0), fail } };
    if (fail >= 3 || betrag >= c.maxHp) { n.dead = true; zusatz = ' und stirbt'; } else zusatz = `, Fehlschlag gegen den Tod ${fail} von 3`;
  } else if (hp === 0 && c.hp > 0) {
    if (c.kind === 'character') {
      if (drueber >= n.maxHp) { n = { ...n, dead: true, deathSaves: { success: 0, fail: 3 } }; zusatz += ' und ist auf der Stelle tot'; }
      else { n = { ...n, stable: false, deathSaves: { success: 0, fail: 0 }, conditions: mitZustand(mitZustand(n.conditions, 'bewusstlos', null, '0 TP'), 'liegend', null, '0 TP') }; zusatz += ' und geht zu Boden'; events.push({ type: 'creature.condition', payload: { entityId: c.entityId, tokenId: c.tokenId, name: c.name, condition: 'bewusstlos', on: true } }); }
    } else { n = { ...n, dead: true }; zusatz += ' und ist besiegt'; }
  }
  if (n.concentration && (n.dead || hp === 0)) { n.concentration = null; hints.push({ art: 'konzentration', id, text: `${c.name} verliert die Konzentration.` }); }
  else if (n.concentration && betrag > 0) { const sg = konzentrationsSG(betrag); hints.push({ art: 'konzentration', id, sg, text: `${c.name} hält ${c.concentration}: Konstitutions-Rettungswurf SG ${sg}.` }); }
  events.unshift({ type: 'creature.damaged', payload: { combatantId: id, entityId: c.entityId, tokenId: c.tokenId, name: c.name, amount: betrag, type: typ, hp, maxHp: n.maxHp, crit: o.krit, by: o.von } });
  if (n.dead) events.push(besiegtEreignis(n));
  let st = aendere(s, id, () => n);
  const wie = [arten, o.krit && 'kritisch', o.halb && 'halbiert', ...notiz].filter(Boolean).join(', ');
  st = notiere(st, `${o.von ? `${o.von} trifft ${c.name}: ` : `${c.name}: `}${betrag} Schaden${wie ? ` (${wie})` : ''}${zusatz}.`, n.dead ? 'tod' : 'schaden');
  const m = n.dead ? null : moralGrund(st, n, c);
  if (m) hints.push({ art: 'moral', id, text: m });
  return { state: st, events, hints };
}
const besiegtEreignis = (c: Combatant): Ereignis => ({ type: 'creature.defeated', payload: { combatantId: c.id, entityId: c.entityId, tokenId: c.tokenId, name: c.name, side: c.side, xp: c.xp, cr: c.cr, boss: c.boss } });
export function heile(s: CombatState, id: Id, betrag: number, von?: string): Schritt {
  const c = finde(s, id), plus = Math.max(0, Math.floor(betrag));
  if (!c || !plus) return nur(s);
  const hp = Math.min(c.maxHp, c.hp + plus), wach = c.hp <= 0;
  const n: Combatant = { ...c, hp, dead: false, fled: false, stable: false, ...(wach ? { deathSaves: { success: 0, fail: 0 }, conditions: c.conditions.filter((z) => z.id !== 'bewusstlos') } : {}) };
  const events: Ereignis[] = [{ type: 'creature.healed', payload: { combatantId: id, entityId: c.entityId, tokenId: c.tokenId, name: c.name, amount: hp - c.hp, hp, maxHp: c.maxHp, ...(von ? { by: von } : {}) } }];
  if (wach && c.conditions.some((z) => z.id === 'bewusstlos')) events.push({ type: 'creature.condition', payload: { entityId: c.entityId, tokenId: c.tokenId, name: c.name, condition: 'bewusstlos', on: false } });
  return { state: notiere(aendere(s, id, () => n), `${von ? `${von} heilt ${c.name}` : c.name}: ${hp - c.hp} TP geheilt${wach ? ', wieder auf den Beinen' : ''}.`, 'heilung'), events, hints: [] };
}
/** Temporary hit points do not add up, the higher value counts. */
export function tempTp(s: CombatState, id: Id, wert: number): Schritt {
  const c = finde(s, id);
  if (!c) return nur(s);
  const t = Math.max(c.tempHp, Math.max(0, Math.floor(wert)));
  return nur(notiere(aendere(s, id, (x) => ({ ...x, tempHp: t })), `${c.name} hat ${t} temporäre TP.`, 'heilung'));
}
/** Set by hand, no rules, no events. */
export const setzeWerte = (s: CombatState, id: Id, w: Partial<Combatant>): Schritt => nur(aendere(s, id, (c) => ({ ...c, ...w })));
export function besiege(s: CombatState, id: Id): Schritt {
  const c = finde(s, id);
  if (!c || c.dead) return nur(s);
  const n = { ...c, hp: 0, dead: true, concentration: null };
  return { state: notiere(aendere(s, id, () => n), `${c.name} ist besiegt.`, 'tod'), events: [besiegtEreignis(n)], hints: [] };
}
export function fliehe(s: CombatState, id: Id): Schritt {
  const c = finde(s, id);
  return c ? nur(notiere(aendere(s, id, (x) => ({ ...x, fled: true, concentration: null })), `${c.name} flieht.`, 'moral')) : nur(s);
}

// ------------------------------------------------------------------ death saves
export function todeswurf(s: CombatState, id: Id, wurf: number): Schritt {
  const c = finde(s, id);
  if (!c || c.dead || c.hp > 0) return nur(s);
  if (wurf >= 20) { const r = heile(s, id, 1); return { ...r, state: notiere(r.state, `${c.name} würfelt eine 20 und kommt mit 1 TP zu sich.`, 'tod') }; }
  const d = { ...(c.deathSaves ?? { success: 0, fail: 0 }) };
  if (wurf >= 10) d.success = Math.min(3, d.success + 1); else d.fail = Math.min(3, d.fail + (wurf <= 1 ? 2 : 1));
  const dead = d.fail >= 3, stable = !dead && d.success >= 3;
  const n: Combatant = { ...c, deathSaves: d, dead, stable };
  const text = dead ? `${c.name} stirbt.` : stable ? `${c.name} ist stabil.` : `${c.name}, Wurf gegen den Tod ${wurf}: ${d.success} Erfolge, ${d.fail} Fehlschläge.`;
  return { state: notiere(aendere(s, id, () => n), text, 'tod'), events: dead ? [besiegtEreignis(n)] : [], hints: [] };
}
export const stabilisiere = (s: CombatState, id: Id): Schritt => { const c = finde(s, id); return c && c.hp <= 0 && !c.dead ? nur(notiere(aendere(s, id, (x) => ({ ...x, stable: true, deathSaves: { success: 3, fail: 0 } })), `${c.name} ist stabil.`, 'tod')) : nur(s); };

// ------------------------------------------------------------------ conditions
type Zustand = Combatant['conditions'][number];
function mitZustand(list: Zustand[], id: ConditionId, rounds?: number | null, source?: string): Zustand[] {
  const alt = list.find((z) => z.id === id);
  if (!alt) return [...list, { id, rounds: rounds ?? null, source }];
  // the same condition does not stack, the longer duration counts
  const r = alt.rounds == null || rounds == null ? null : Math.max(alt.rounds, rounds);
  return list.map((z) => (z.id === id ? { ...z, rounds: r, source: source ?? z.source } : z));
}
export function setzeZustand(s: CombatState, id: Id, zustand: ConditionId, rounds?: number | null, source?: string): Schritt {
  const c = finde(s, id);
  if (!c) return nur(s);
  const hints: Hinweis[] = [];
  if (c.immuneConditions?.includes(zustand)) hints.push({ art: 'immun', id, text: `${c.name} ist laut Werten immun gegen ${conditionName(zustand)}.` });
  let n: Combatant = { ...c, conditions: mitZustand(c.conditions, zustand, rounds, source) };
  if (n.concentration && UNFAEHIG.includes(zustand)) { hints.push({ art: 'konzentration', id, text: `${c.name} verliert die Konzentration.` }); n = { ...n, concentration: null }; }
  // SRD 5.1: a wild shape ends when the druid falls unconscious, 5.2: already when incapacitated
  if (c.gestalt?.art === 'wild' && (c.gestalt.tp === 'tausch' ? zustand === 'bewusstlos' : UNFAEHIG.includes(zustand))) hints.push({ art: 'gestalt', id, text: `${c.name} ist ${conditionName(zustand).toLowerCase()}: Die Tiergestalt endet.` });
  const st = notiere(aendere(s, id, () => n), `${c.name} ist ${conditionName(zustand).toLowerCase()}${rounds ? ` (${rounds} ${rounds === 1 ? 'Runde' : 'Runden'})` : ''}.`, 'zustand');
  return { state: st, events: [{ type: 'creature.condition', payload: { entityId: c.entityId, tokenId: c.tokenId, name: c.name, condition: zustand, on: true } }], hints };
}
export function entferneZustand(s: CombatState, id: Id, zustand: ConditionId): Schritt {
  const c = finde(s, id);
  if (!c?.conditions.some((z) => z.id === zustand)) return nur(s);
  const st = notiere(aendere(s, id, (x) => ({ ...x, conditions: x.conditions.filter((z) => z.id !== zustand) })), `${c.name} ist nicht mehr ${conditionName(zustand).toLowerCase()}.`, 'zustand');
  return { state: st, events: [{ type: 'creature.condition', payload: { entityId: c.entityId, tokenId: c.tokenId, name: c.name, condition: zustand, on: false } }], hints: [] };
}
export const setzeKonzentration = (s: CombatState, id: Id, worauf: string | null): Schritt => { const c = finde(s, id); return c ? nur(notiere(aendere(s, id, (x) => ({ ...x, concentration: worauf })), worauf ? `${c.name} konzentriert sich auf ${worauf}.` : `${c.name} hält keine Konzentration mehr.`, 'zustand')) : nur(s); };

// ------------------------------------------------------------------ shapes
/** Somebody turns into something. `von` holds the spell and concentrates on it. */
export function verwandle(s: CombatState, id: Id, g: NeueGestalt, von?: { id: Id; zauber: string }): Schritt {
  const c = finde(s, id);
  if (!c) return nur(s);
  const { gestalt, ...leib } = inGestalt(c, g);
  let st = aendere(s, id, () => ({ ...kaempferIn(c, gestalt!), ...leib, dead: false }));
  if (von) st = aendere(st, von.id, (x) => ({ ...x, concentration: von.zauber }));
  return nur(notiere(st, `${c.name} wird zu: ${g.name}.`, 'gestalt'));
}
export function verwandleZurueck(s: CombatState, id: Id): Schritt {
  const c = finde(s, id);
  if (!c?.gestalt) return nur(s);
  const { gestalt: _, ...leib } = zurueck(c), n: Combatant = { ...kaempferZurueck(c), ...leib };
  const faellt = leib.hp <= 0, st = aendere(s, id, () => (faellt && n.kind === 'character' ? { ...n, stable: false, deathSaves: { success: 0, fail: 0 }, conditions: mitZustand(mitZustand(n.conditions, 'bewusstlos', null, '0 TP'), 'liegend', null, '0 TP') } : { ...n, dead: faellt }));
  return nur(notiere(st, `${c.name} ist wieder in der eigenen Gestalt${faellt ? ' und geht zu Boden' : ''}.`, 'gestalt'));
}
/** Shapes whose caster no longer concentrates. A suggestion, the game master ends them. */
export const ohneHalt = (s: CombatState) => s.combatants.filter((c) => { const v = c.gestalt?.vonId; if (!v) return false; const w = finde(s, v); return !w || !w.concentration; });

/** The game master lets a shape stay although nobody concentrates on it. */
export const loeseHalt = (s: CombatState, id: Id): CombatState => aendere(s, id, (c) => (c.gestalt ? { ...c, gestalt: { ...c.gestalt, vonId: null } } : c));

// ------------------------------------------------------------------ action economy
export type Vorrat = 'aktion' | 'bonus' | 'reaktion';
export const verbrauche = (s: CombatState, id: Id, was: Vorrat, an?: boolean): Schritt => nur(aendere(s, id, (c) => ({ ...c, used: { ...c.used, [was]: an ?? !c.used?.[was] } })));
export const bewege = (s: CombatState, id: Id, meter: number): Schritt => nur(aendere(s, id, (c) => ({ ...c, used: { ...c.used, bewegung: Math.max(0, meter) } })));
export const legendaer = (s: CombatState, id: Id, n: number): Schritt => nur(aendere(s, id, (c) => ({ ...c, used: { ...c.used, legendaer: Math.max(0, Math.min(c.legendary ?? 0, n)) } })));

// ------------------------------------------------------------------ joining, leaving, waves
export function dazu(s: CombatState, neue: Combatant[]): CombatState {
  const list = sortiert([...s.combatants, ...neue]);
  return s.status === 'vorbereitung' ? { ...s, combatants: list, turn: 0 } : mitListe(s, list);
}
export function entferne(s: CombatState, id: Id): CombatState {
  const i = s.combatants.findIndex((c) => c.id === id);
  if (i < 0) return s;
  const list = s.combatants.filter((c) => c.id !== id);
  return { ...s, combatants: list, turn: Math.max(0, Math.min(i < s.turn ? s.turn - 1 : s.turn, list.length - 1)) };
}
export function welleDazu(s: CombatState, wave: number): Schritt {
  const w = s.reserve?.find((x) => x.wave === wave);
  if (!w) return nur(s);
  const st = dazu({ ...s, reserve: s.reserve!.filter((x) => x !== w) }, w.combatants);
  const text = w.text || `Verstärkung: ${zusammengefasst(w.combatants)}.`;
  return { state: notiere(st, text, 'welle'), events: [], hints: [{ art: 'welle', id: String(wave), text }] };
}
export const zusammengefasst = (list: Combatant[]) => {
  const n = new Map<string, number>();
  for (const c of list) { const k = c.name.replace(/ \d+$/, ''); n.set(k, (n.get(k) ?? 0) + 1); }
  return [...n].map(([k, v]) => (v > 1 ? `${v} × ${k}` : k)).join(', ');
};

// ------------------------------------------------------------------ morale
/** Own rule, 0 to 100: how likely this creature stays when things go badly. */
const MORAL: Record<string, number> = { aggressiv: 80, beschuetzend: 75, defensiv: 60, taktisch: 55, hinterhaeltig: 45, aengstlich: 30 };
export const grundMoral = (c: Combatant) => c.morale ?? MORAL[c.behaviour ?? ''] ?? 60;
export function moral(s: CombatState, c: Combatant): { wert: number; gruende: string[] } {
  const wir = s.combatants.filter((x) => x.side === c.side && x.id !== c.id), weg = wir.filter((x) => !lebt(x)).length;
  let wert = grundMoral(c);
  const gruende: string[] = [];
  if (wert < 100) {
    if (c.hp <= c.maxHp / 4) { wert -= 20; gruende.push('schwer verletzt'); } else if (c.hp <= c.maxHp / 2) { wert -= 10; gruende.push('verletzt'); }
    if (wir.length && weg >= wir.length / 2) { wert -= 15; gruende.push('die Hälfte ist gefallen'); }
    if (wir.some((x) => x.boss && !lebt(x))) { wert -= 25; gruende.push('Anführung gefallen'); }
  }
  return { wert: Math.max(0, Math.min(100, wert)), gruende };
}
function moralGrund(s: CombatState, c: Combatant, vorher: Combatant): string | null {
  if (c.side !== 'gegner' || grundMoral(c) >= 100) return null;
  const halb = vorher.hp > c.maxHp / 2 && c.hp <= c.maxHp / 2, viertel = vorher.hp > c.maxHp / 4 && c.hp <= c.maxHp / 4;
  return halb || viertel ? `${c.name} ist ${viertel ? 'schwer verletzt' : 'unter der Hälfte'}: Hält die Moral?` : null;
}

// ------------------------------------------------------------------ pause, end, summary
export const pausiere = (s: CombatState, now = Date.now()): CombatState => (s.status === 'laeuft' ? { ...s, status: 'pause', pausedAt: now } : s);
export const fortsetze = (s: CombatState, now = Date.now()): CombatState => {
  if (s.status !== 'pause') return s;
  const d = now - (s.pausedAt ?? now);
  return { ...s, status: 'laeuft', pausedAt: null, pausedMs: (s.pausedMs ?? 0) + d, turnAt: s.turnAt ? s.turnAt + d : now };
};
export const laufzeit = (s: CombatState, now = Date.now()) => (s.startedAt ? Math.max(0, (s.endedAt ?? s.pausedAt ?? now) - s.startedAt - (s.pausedMs ?? 0)) : 0);
export const zugzeit = (s: CombatState, now = Date.now()) => (s.turnAt ? Math.max(0, (s.endedAt ?? s.pausedAt ?? now) - s.turnAt) : 0);
export function beende(s: CombatState, sieg: boolean, now = Date.now()): Schritt {
  if (s.status === 'fertig') return nur(s);
  const st = notiere({ ...fortsetze(s, now), status: 'fertig', endedAt: now, victory: sieg }, sieg ? 'Der Kampf ist gewonnen.' : 'Der Kampf ist vorbei.', 'runde', now);
  return { state: st, events: [{ type: 'combat.ended', payload: { rounds: s.round, victory: sieg } }], hints: [] };
}
export function bilanz(s: CombatState) {
  const besiegt = s.combatants.filter((c) => c.side === 'gegner' && c.dead), geflohen = s.combatants.filter((c) => c.side === 'gegner' && c.fled && !c.dead);
  const helden = s.combatants.filter((c) => c.kind === 'character');
  const xp = besiegt.reduce((n, c) => n + (c.xp ?? 0), 0);
  return { runden: s.round, besiegt, geflohen, helden, xp, jeHeld: helden.length ? Math.floor(xp / helden.length) : 0, uebrig: s.combatants.filter((c) => c.side === 'gegner' && lebt(c)) };
}
/** Nobody left on one side. */
export const entschieden = (s: CombatState) => s.status === 'laeuft' && s.combatants.some((c) => c.side === 'gegner') && (!s.combatants.some((c) => c.side === 'gegner' && lebt(c)) && !s.reserve?.length ? 'sieg' : s.combatants.some(istHeld) && !s.combatants.some((c) => istHeld(c) && lebt(c) && c.hp > 0) ? 'niederlage' : null);

// ------------------------------------------------------------------ building combatants
export function ausCharakter(e: Entity<'character'>, initiative: number | null = null): Combatant {
  const d = e.data;
  const pb = d.derived?.pb ?? 2;
  return kaempferMit<Combatant>({
    id: nanoid(10), name: e.name, entityId: e.id, kind: 'character', side: 'held', initiative, hp: d.hp, maxHp: d.maxHp, tempHp: d.tempHp ?? 0, ac: d.derived?.ac ?? 10 + mod(d.abilities.dex),
    conditions: (d.conditions ?? []).map((c) => ({ id: c.id, rounds: c.rounds ?? null })), concentration: d.concentration ?? null, used: {}, deathSaves: d.deathSaves ?? { success: 0, fail: 0 },
    dex: mod(d.abilities.dex), speed: d.speed, conSave: mod(d.abilities.con) + (d.saves?.includes('con') ? pb : 0),
  }, d.gestalt);
}
/** A companion: person entry with the numbers of its stat block and its own hit points. */
export function ausBegleiter(e: Entity<'npc'>, block: Partial<StatBlock> & Record<string, any>, held?: Pick<Combatant, 'initiative'>): Combatant {
  const b = e.data.begleiter!;
  return ausStatblock({ id: e.id, name: e.name, kind: 'npc', data: block }, { side: 'verbuendet', hp: b.hp, maxHp: b.maxHp, ac: b.ac, xp: 0, begleiterVon: b.von, nach: b.nach || undefined, initiative: b.nach ? held?.initiative ?? null : null });
}
export function ausStatblock(e: { id?: Id | null; name: string; kind?: string; data: Partial<StatBlock> & Record<string, any> }, o: Partial<Combatant> = {}): Combatant {
  const d = e.data, dex = mod(d.abilities?.dex ?? 10), cr = d.cr ?? 0;
  return {
    id: nanoid(10), name: e.name, entityId: e.id ?? null, kind: e.kind === 'npc' ? 'npc' : e.id ? 'monster' : 'frei', side: 'gegner', initiative: null, hp: d.hp ?? 10, maxHp: d.hp ?? 10, tempHp: 0, ac: d.ac ?? 10, conditions: [], concentration: null, used: {},
    dex, speed: Math.max(0, ...Object.values(d.speed ?? { gehen: 9 }).map(Number)), cr, xp: d.xp ?? XP_BY_CR[cr] ?? 0, boss: !!d.legendary || undefined, legendary: d.legendary?.count, behaviour: d.behaviour, morale: moralWert(d),
    resist: d.resistances, immune: d.immunities, vulnerable: d.vulnerabilities, immuneConditions: d.conditionImmunities, conSave: d.saves?.con ?? mod(d.abilities?.con ?? 10), ...o,
  };
}
/** Undead, constructs and oozes never run away. */
const moralWert = (d: Record<string, any>) => (typeof d.morale === 'number' ? d.morale : /untot|konstrukt|schlick|schleim/i.test(d.type ?? '') ? 100 : undefined);
/** „Goblin“, „Goblin“ -> „Goblin 1“, „Goblin 2“. Counts on from names already used. */
export function nummeriere(neue: Combatant[], vorhanden: Combatant[] = []): Combatant[] {
  const basis = (n: string) => n.replace(/ \d+$/, '');
  const summe = new Map<string, number>(), lauf = new Map<string, number>();
  for (const c of [...vorhanden, ...neue]) summe.set(basis(c.name), (summe.get(basis(c.name)) ?? 0) + 1);
  for (const c of vorhanden) lauf.set(basis(c.name), Math.max(lauf.get(basis(c.name)) ?? 0, Number(c.name.match(/ (\d+)$/)?.[1] ?? 1)));
  return neue.map((c) => { const b = basis(c.name); if ((summe.get(b) ?? 0) < 2) return c; const n = (lauf.get(b) ?? 0) + 1; lauf.set(b, n); return { ...c, name: `${b} ${n}` }; });
}
export type { Reserve };
