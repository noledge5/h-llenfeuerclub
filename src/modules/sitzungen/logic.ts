import { emit } from '@/core/bus';
import { createEntity, db, getSetting, newId, setSetting, updateEntity } from '@/core/db';
import { setStage, STAGE_DEFAULT, type StageState } from '@/core/stage';
import type { Entity, Id, Kind, LogEntry, SessionData } from '@/core/types';

export type Session = Entity<'session'>;
export type Todo = Entity<'todo'>;
export type Check = { id: Id; text: string; done: boolean };

// ------------------------------------------------------------------ clock
export interface Clock { startedAt?: number | null; endedAt?: number | null; pausedAt?: number | null; pausedMs?: number }
/** Played time in ms, without breaks. Lives in the entity, so it survives a reload. */
export function played(d: Clock, now: number) {
  if (!d.startedAt) return 0;
  return Math.max(0, (d.endedAt ?? d.pausedAt ?? now) - d.startedAt - (d.pausedMs ?? 0));
}
export const breakTime = (d: Clock, now: number) => (d.pausedMs ?? 0) + (d.pausedAt ? now - d.pausedAt : 0);
export const clock = (ms: number) => { const s = Math.floor(ms / 1000), p = (n: number) => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
export const minutesText = (min: number) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} Std.${m ? ` ${m} Min.` : ''}` : `${m} Min.`; };

/** Until an evening is over, durationMin is the plan of whoever created it. */
export const planned = (d: SessionData): number => d.plannedMin ?? (d.status !== 'fertig' && d.durationMin ? d.durationMin : 180);
export async function startSession(s: Session) {
  const now = Date.now();
  await updateEntity<'session'>(s.id, { data: { status: 'laeuft', startedAt: now, endedAt: null, pausedAt: null, pausedMs: 0, date: s.data.date ?? now } });
  emit('session.started', { sessionId: s.id, number: s.data.number }, s.campaignId);
}
export const togglePause = (id: Id, on?: boolean) => updateEntity<'session'>(id, (s) => {
  const now = Date.now(), pause = on ?? !s.data.pausedAt;
  if (pause && !s.data.pausedAt) s.data.pausedAt = now;
  if (!pause && s.data.pausedAt) { s.data.pausedMs = (s.data.pausedMs ?? 0) + now - s.data.pausedAt; s.data.pausedAt = null; }
}, { version: false });
export async function endSession(s: Session): Promise<() => Promise<void>> {
  const now = Date.now(), minutes = Math.round(played(s.data, now) / 60_000);
  const { pausedAt, pausedMs } = s.data;
  await updateEntity<'session'>(s.id, { data: { status: 'fertig', endedAt: now, pausedMs: breakTime(s.data, now), pausedAt: null, durationMin: minutes } });
  emit('session.ended', { sessionId: s.id, number: s.data.number, minutes }, s.campaignId);
  return async () => { await updateEntity<'session'>(s.id, { data: { status: 'laeuft', endedAt: null, pausedAt, pausedMs, durationMin: s.data.durationMin } }); await db.log.where('at').aboveOrEqual(now).filter((e) => e.type === 'session.ended' && e.payload?.sessionId === s.id).delete(); };
}
/** The log of a session is what happened between its start and its end. */
export async function sessionLog(s: Session): Promise<LogEntry[]> {
  if (!s.data.startedAt) return [];
  return db.log.where('at').between(s.data.startedAt, s.data.endedAt ?? Infinity, true, true).filter((e) => e.campaignId === s.campaignId).sortBy('at');
}

// ------------------------------------------------------------------ preparing
export const TEMPLATES: { id: string; label: string; items: string[] }[] = [
  { id: 'standard', label: 'Normaler Abend', items: ['Zusammenfassung der letzten Sitzung lesen', 'Starken Anfang überlegen: Was passiert als Erstes?', 'Drei Geheimnisse oder Hinweise bereitlegen', 'Namen für spontane Personen notieren', 'Musik auswählen', 'Spielerbildschirm testen'] },
  { id: 'kampf', label: 'Großer Kampf', items: ['Begegnung prüfen: Schwierigkeit und Wellen', 'Karte und Figuren aufstellen', 'Ziel des Kampfes neben „alle besiegen“ festlegen', 'Fluchtweg und Aufgabe der Gegner klären', 'Beute festlegen', 'Bossmusik bereitlegen'] },
  { id: 'erste', label: 'Erste Sitzung', items: ['Sitzung null: Grenzen und Tischregeln besprechen', 'X-Karte erklären', 'Charakterbögen fertig machen', 'Warum kennen sich die Figuren?', 'Würfel, Stifte, Snacks', 'Kurze Probe und kurzer Übungskampf'] },
  { id: 'schule', label: 'Schulgruppe', items: ['Raum und Beamer reservieren', 'Steckdosen und Ton prüfen', 'Ende der Stunde einplanen: 10 Minuten Puffer', 'Jede Figur hat eine Szene zum Glänzen', 'Eltern-Info und Termin verschicken', 'Kurze Rückmeldung zum Schluss'] },
];
export const checks = (texts: string[]): Check[] => texts.map((text) => ({ id: newId(), text, done: false }));

const NEED: Kind[] = ['npc', 'encounter', 'map', 'handout', 'place', 'item', 'puzzle', 'trap', 'dialogue'];
/** Everything the planned scenes point at: fields, links, and the map of an encounter. */
export function needsOf(scenes: Pick<Entity, 'data' | 'links'>[], byId: Map<Id, Entity>, extra: Id[] = []): Map<Kind, Id[]> {
  const out = new Map<Kind, Id[]>(), seen = new Set<Id>();
  const add = (id?: Id | null) => { const e = id ? byId.get(id) : undefined; if (!e || e.deletedAt || seen.has(e.id) || !NEED.includes(e.kind)) return; seen.add(e.id); out.set(e.kind, [...(out.get(e.kind) ?? []), e.id]); if (e.kind === 'encounter') add((e.data as any).mapId); };
  for (const s of scenes) { const d = s.data as any; [d.placeId, d.encounterId, d.mapId, ...(d.npcIds ?? []), ...s.links.map((l) => l.to)].forEach(add); }
  extra.forEach(add);
  return new Map(NEED.filter((k) => out.has(k)).map((k) => [k, out.get(k)!]));
}

export const upcoming = (list: Session[], now = Date.now()) => list.find((s) => s.data.status === 'laeuft') ?? [...list].filter((s) => s.data.status === 'geplant').sort((a, b) => (a.data.date ?? Infinity) - (b.data.date ?? Infinity) || a.data.number - b.data.number).find((s) => (s.data.date ?? Infinity) > now - 864e5) ?? list.find((s) => s.data.status === 'geplant');
/** Days between two calendar dates, daylight saving does not matter. */
export function daysUntil(date: number, now = Date.now()) { const d = (t: number) => { const x = new Date(t); return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5; }; return d(date) - d(now); }
export function whenText(date: number, now = Date.now()) { const n = daysUntil(date, now); return n === 0 ? 'heute' : n === 1 ? 'morgen' : n === 2 ? 'übermorgen' : n > 0 ? `in ${n} Tagen` : n === -1 ? 'gestern' : `vor ${-n} Tagen`; }

/** What stays open moves on: unfinished scenes, unanswered questions, unchecked points, the same people a week later. */
export function carryOver(s: Session, doneScenes: Set<Id>, number: number): Partial<SessionData> {
  const d = s.data;
  let date: number | null = null;
  if (d.date) { const x = new Date(d.date); do x.setDate(x.getDate() + 7); while (x.getTime() < Date.now()); date = x.getTime(); }
  const open = (l?: Check[]) => (l ?? []).filter((c) => !c.done).map((c) => ({ ...c, id: newId() }));
  return { number, status: 'geplant', date, plannedMin: planned(d), place: d.place, participants: d.participants ?? [], checklist: open(d.checklist), questions: open(d.questions), sceneIds: (d.sceneIds ?? []).filter((id) => !doneScenes.has(id)), extraIds: [] };
}
export const createSession = (campaignId: Id, list: Session[], data: Partial<SessionData> = {}) => {
  const number = data.number ?? Math.max(0, ...list.map((s) => s.data.number)) + 1;
  return createEntity('session', { name: `Sitzung ${number}`, campaignId, data: { status: 'geplant', checklist: [], sceneIds: [], participants: [], plannedMin: 180, ...data, number } });
};

// ------------------------------------------------------------------ after
/** Experience of defeated foes that no combat has handed out yet. */
export function openXp(log: LogEntry[], handedOut: Set<Id>) {
  return log.filter((e) => e.type === 'creature.defeated' && e.payload?.side === 'gegner' && !(e.payload.combatId && handedOut.has(e.payload.combatId))).reduce((s, e) => s + (e.payload.xp ?? 0), 0);
}
export async function giveXp(heroes: Id[], each: number): Promise<() => Promise<void>> {
  const add = (n: number) => Promise.all(heroes.map((id) => updateEntity<'character'>(id, (e) => { e.data.xp = Math.max(0, (e.data.xp ?? 0) + n); })));
  await add(each);
  return async () => { await add(-each); };
}

// ------------------------------------------------------------------ X card
/** What the players saw before the card was raised. Set = the card is up. */
export const X_KEY = 'sitzung:vor-x-karte';
/** Stops everything the players see at once. Returns the way back to what was shown. */
export async function xCard(sessionId?: Id | null): Promise<() => Promise<void>> {
  const before = await getSetting<StageState>('stage', STAGE_DEFAULT);
  const s = sessionId ? ((await db.entities.get(sessionId)) as Session | undefined) : undefined;
  const paused = !!s && s.data.status === 'laeuft' && !s.data.pausedAt;
  if (before.mode !== 'pause') await setSetting(X_KEY, before);
  await setStage({ mode: 'pause' });
  if (paused) await togglePause(s!.id, true);
  return () => resume(paused ? s!.id : null);
}
/** Play on: the clock runs, and if the X card had stopped the players' screen, it shows what was there before. */
export async function resume(sessionId?: Id | null) {
  const before = await getSetting<StageState | null>(X_KEY, null);
  if (before) { if ((await getSetting('stage', STAGE_DEFAULT)).mode === 'pause') await setStage(before); await setSetting(X_KEY, null); }
  if (sessionId) await togglePause(sessionId, false);
}

// ------------------------------------------------------------------ todos
export const byOrder = (a: Todo, b: Todo) => Number(a.data.done) - Number(b.data.done) || (a.data.order ?? a.createdAt) - (b.data.order ?? b.createdAt);
/** New order value between the neighbours, so one drag writes one row. */
export function orderAt(list: Todo[], from: number, to: number): number {
  const rest = list.filter((_, i) => i !== from), v = (t?: Todo) => (t ? (t.data.order ?? t.createdAt) : undefined);
  const a = v(rest[to - 1]), b = v(rest[to]);
  return a === undefined ? (b ?? 0) - 1000 : b === undefined ? a + 1000 : (a + b) / 2;
}
