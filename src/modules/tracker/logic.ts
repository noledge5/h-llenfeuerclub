import type { Id, TrackerData } from '@/core/types';

/** What moves a tracker on: the hand, combat rounds, ingame time or real time. */
export type Takt = 'hand' | 'runde' | 'spielzeit' | 'echtzeit';
export interface Verlauf { at: number; from: number; to: number; grund?: string }
declare module '@/core/types' {
  interface TrackerData {
    takt?: Takt;
    /** minutes per step: 1440 = days, 60 = hours, 1 = minutes */
    schritt?: number;
    /** real clock (ms) when it is full; null = paused */
    ende?: number | null;
    /** last combat round that counted */
    runde?: { combatId: Id; round: number } | null;
    /** newest first */
    verlauf?: Verlauf[];
    /** the full mark was announced */
    voll?: boolean;
  }
}
/**
 * All styles share one meaning: value grows from 0 to max, at max it happens.
 * A countdown only SHOWS the rest (max - value).
 */
export const taktOf = (d: TrackerData): Takt => d.takt ?? (d.dueTime != null ? 'spielzeit' : 'hand');
export const schrittOf = (d: TrackerData) => d.schritt ?? (taktOf(d) === 'echtzeit' ? 1 : 1440);
export const anteil = (d: TrackerData) => (d.max > 0 ? Math.max(0, Math.min(1, d.value / d.max)) : 0);
export const rest = (d: TrackerData) => Math.max(0, d.max - d.value);
const SINGULAR: Record<string, string> = { Runden: 'Runde', Tage: 'Tag', Nächte: 'Nacht', Monate: 'Monat', Jahre: 'Jahr', Züge: 'Zug', Schritte: 'Schritt', Stufen: 'Stufe', Sitzungen: 'Sitzung', Rasten: 'Rast', Stunden: 'Stunde', Minuten: 'Minute', Wochen: 'Woche', Punkte: 'Punkt', Kerzen: 'Kerze' };
export const mitEinheit = (n: number, unit?: string) => (unit ? `${n} ${n === 1 ? SINGULAR[unit] ?? unit : unit}` : String(n));
export function stand(d: TrackerData): string {
  if (d.style === 'countdown') return rest(d) ? `noch ${mitEinheit(rest(d), d.unit)}` : 'abgelaufen';
  if (d.style === 'prozent' || (d.unit === '%' && d.max === 100)) return `${Math.round(anteil(d) * 100)} %`;
  return `${d.value}/${d.max}${d.unit ? ` ${d.unit}` : ''}`;
}

export interface Gefeuert { at: number; text: string; voll?: boolean }
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v * 100) / 100));
/** Thresholds between old and new value fire once and stay done until the tracker is reset. Works on the data in place. */
export function feuern(d: TrackerData): Gefeuert[] {
  const out: Gefeuert[] = [];
  d.thresholds = (d.thresholds ?? []).map((t) => { if (t.done || d.value < t.at) return t; out.push({ at: t.at, text: t.text, voll: t.at >= d.max }); return { ...t, done: true }; });
  out.sort((a, b) => a.at - b.at);
  if (d.value < d.max) d.voll = false;
  else if (!d.voll && d.max > 0) { d.voll = true; if (!out.some((f) => f.voll)) out.push({ at: d.max, text: '', voll: true }); }
  return out;
}
/** Set a value: clamps, keeps the clocks in step, writes the history, fires thresholds. */
export function setzen(d: TrackerData, value: number, o: { jetzt: number; spielzeit?: number; grund?: string; uhrLaeuft?: boolean }): Gefeuert[] {
  const from = d.value, to = clamp(value, d.max);
  if (to !== from) {
    d.value = to;
    const last = d.verlauf?.[0];
    // quick taps in the same direction become one line
    if (last && o.jetzt - last.at < 8000 && last.grund === o.grund && last.to === from && Math.sign(last.to - last.from) === Math.sign(to - from)) d.verlauf = [{ ...last, at: o.jetzt, to }, ...d.verlauf!.slice(1)];
    else d.verlauf = [{ at: o.jetzt, from, to, grund: o.grund }, ...(d.verlauf ?? [])].slice(0, 60);
    if (!o.uhrLaeuft) stellen(d, o.jetzt, o.spielzeit);
  }
  return feuern(d);
}
/** After a change by hand: move the end so that the rest fits the new value. */
export function stellen(d: TrackerData, jetzt: number, spielzeit?: number) {
  const takt = taktOf(d);
  if (takt === 'spielzeit' && spielzeit !== undefined) d.dueTime = spielzeit + rest(d) * schrittOf(d);
  if (takt === 'echtzeit' && d.ende != null) d.ende = jetzt + rest(d) * schrittOf(d) * 60_000;
  if (takt !== 'spielzeit') d.dueTime = null;
  if (takt !== 'echtzeit') d.ende = null;
}
/** Value a clock-driven tracker should have now. undefined = the clock does not drive it. */
export function nachUhr(d: TrackerData, o: { spielzeit?: number; jetzt?: number }): number | undefined {
  const takt = taktOf(d), minuten = schrittOf(d);
  const soll = (left: number) => clamp(d.max - Math.ceil(Math.max(0, left) / minuten - 1e-6), d.max);
  if (takt === 'spielzeit' && d.dueTime != null && o.spielzeit !== undefined) return soll(d.dueTime - o.spielzeit);
  if (takt === 'echtzeit' && d.ende != null && o.jetzt !== undefined) return soll((d.ende - o.jetzt) / 60_000);
  return undefined;
}
/** Round 1 is the start and costs nothing. Going back a round gives it back. */
export function nachRunde(d: TrackerData, combatId: Id, round: number): number | undefined {
  if (taktOf(d) !== 'runde') return undefined;
  const before = d.runde?.combatId === combatId ? d.runde.round : Math.max(1, round - 1);
  d.runde = { combatId, round };
  return round === before ? undefined : clamp(d.value + round - before, d.max);
}
/** Back to the start: value 0, thresholds armed again. */
export function zuruecksetzen(d: TrackerData, jetzt: number, spielzeit?: number) {
  setzen(d, 0, { jetzt, spielzeit, grund: 'Zurückgesetzt' });
  d.thresholds = (d.thresholds ?? []).map((t) => ({ ...t, done: false })); d.voll = false; d.runde = null;
  stellen(d, jetzt, spielzeit);
}

export const KATEGORIEN = ['Kampf', 'Gruppe', 'Reise', 'Welt', 'Gefahr', 'Story', 'Gebäude', 'Fraktion', 'Sonstiges'];
export interface Vorlage { name: string; data: Partial<TrackerData> }
/** Starting points in the "new" dialog. */
export const VORLAGEN: Vorlage[] = [
  { name: 'Ritual der Kultisten', data: { style: 'uhr', max: 10, category: 'Gefahr', color: 'var(--glut)' } },
  { name: 'Verdacht der Stadtwache', data: { style: 'prozent', max: 100, category: 'Story', color: 'var(--arkan)' } },
  { name: 'Vertrauen des Königs', data: { style: 'punkte', max: 5, category: 'Fraktion', color: 'var(--gold)' } },
  { name: 'Ausbreitung der Seuche', data: { style: 'balken', max: 100, unit: '%', category: 'Welt', color: 'var(--gut)' } },
  { name: 'Einsturz der Höhle', data: { style: 'countdown', max: 4, unit: 'Runden', takt: 'runde', category: 'Kampf', color: 'var(--blut)' } },
  { name: 'Vollmond', data: { style: 'countdown', max: 2, unit: 'Tage', takt: 'spielzeit', schritt: 1440, category: 'Welt', color: 'var(--amethyst)' } },
  { name: 'Wiedererwachen des Drachen', data: { style: 'uhr', max: 12, category: 'Gefahr', color: 'var(--blut)' } },
];
export const FARBEN = ['var(--glut)', 'var(--blut)', 'var(--gold)', 'var(--gut)', 'var(--arkan)', 'var(--amethyst)', 'var(--gruenspan)'];
/** Units with a fixed length switch the step of time-driven trackers. */
export const SCHRITTE = [{ min: 1440 * 7, name: 'Wochen' }, { min: 1440, name: 'Tage' }, { min: 60, name: 'Stunden' }, { min: 1, name: 'Minuten' }];
