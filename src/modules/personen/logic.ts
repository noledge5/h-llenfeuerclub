import { emit } from '@/core/bus';
import { DAY } from '@/core/clock';
import { db, newId, updateEntity } from '@/core/db';
import type { Entity, Id, NpcData } from '@/core/types';

export type Npc = Entity<'npc'>;
export interface AttitudeLevel { from: number; name: string; color: string }
/** Colours come from the tokens, so both themes work. */
export const ATTITUDES: AttitudeLevel[] = [
  { from: -101, name: 'Hass', color: 'var(--blut)' }, { from: -70, name: 'Feindselig', color: 'var(--blut)' }, { from: -35, name: 'Misstrauisch', color: 'var(--glut)' }, { from: -10, name: 'Neutral', color: 'var(--text-3)' },
  { from: 11, name: 'Freundlich', color: 'var(--gruenspan)' }, { from: 36, name: 'Verbunden', color: 'var(--gut)' }, { from: 71, name: 'Liebe', color: 'var(--gut)' },
];
export const clampAttitude = (n: number) => Math.max(-100, Math.min(100, Math.round(n)));
export const attitudeLevel = (n: number) => { let r = ATTITUDES[0]; for (const a of ATTITUDES) if (n >= a.from) r = a; return r; };
export const signedText = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export const STATUS: { value: NpcData['status']; label: string }[] = [{ value: 'lebt', label: 'Lebt' }, { value: 'vermisst', label: 'Vermisst' }, { value: 'tot', label: 'Tot' }];
export const RELATIONS: { value: string; label: string; back: string; tone: number; color: string }[] = [
  { value: 'freund', label: 'Freundschaft', back: 'freund', tone: 1, color: 'var(--gut)' }, { value: 'familie', label: 'Familie', back: 'familie', tone: 1, color: 'var(--gold)' },
  { value: 'liebe', label: 'Liebe', back: 'liebe', tone: 1, color: 'var(--amethyst)' }, { value: 'feind', label: 'Feindschaft', back: 'feind', tone: -1, color: 'var(--blut)' },
  { value: 'schuld', label: 'Schuldet etwas', back: 'glaeubiger', tone: 0, color: 'var(--glut)' }, { value: 'glaeubiger', label: 'Hat noch etwas gut', back: 'schuld', tone: 0, color: 'var(--glut)' },
  { value: 'geheimnis', label: 'Teilt ein Geheimnis', back: 'geheimnis', tone: 0, color: 'var(--arkan)' }, { value: 'dienst', label: 'Steht im Dienst von', back: 'herr', tone: 0, color: 'var(--text-2)' }, { value: 'herr', label: 'Befiehlt', back: 'dienst', tone: 0, color: 'var(--text-2)' },
];
export const relation = (type: string) => RELATIONS.find((r) => r.value === type) ?? { value: type, label: type, back: type, tone: 0, color: 'var(--text-2)' };

// ------------------------------------------------------------------ daily schedule
export const minutesOf = (clock: string) => { const m = clock.match(/^(\d{1,2})(?::(\d{2}))?/); return m ? (Number(m[1]) % 24) * 60 + Number(m[2] ?? 0) : 0; };
/** Entry of the daily schedule at an ingame time. Entries over midnight (22:00 to 06:00) work. */
export function scheduleAt(schedule: NpcData['schedule'], time: number) {
  const now = ((time % DAY) + DAY) % DAY;
  return (schedule ?? []).find((s) => { const a = minutesOf(s.from), b = minutesOf(s.to); return a === b ? true : a < b ? now >= a && now < b : now >= a || now < b; });
}
/** Where the person is right now: schedule first, else the usual place. The dead and missing are nowhere. */
export function whereIs(n: Pick<Npc, 'data'>, time: number): { placeId: Id | null; what?: string } {
  if (n.data.status !== 'lebt') return { placeId: null };
  const s = scheduleAt(n.data.schedule, time);
  return { placeId: s?.placeId || n.data.placeId || null, what: s?.what };
}

// ------------------------------------------------------------------ changes, always reported on the bus
/** `origin`: id of the memory this one was passed on from (gossip). */
export type Memory = NonNullable<NpcData['memories']>[number] & { origin?: Id };
export interface AttitudeStep { id: Id; time: number; value: number; delta: number; why?: string }
export async function ingameTime(campaignId: Id | null): Promise<number> { const c = campaignId ? ((await db.entities.get(campaignId)) as Entity<'campaign'> | undefined) : undefined; return c?.data.time ?? 0; }

/** Changes the attitude by `delta`, keeps the history. With `remember` the person also stores a memory. */
export async function changeAttitude(id: Id, delta: number, why?: string, o: { remember?: boolean; origin?: Id } = {}) {
  const before = (await db.entities.get(id)) as Npc | undefined;
  if (!before) return;
  const from = before.data.attitude ?? 0, value = clampAttitude(from + delta), real = value - from;
  const time = await ingameTime(before.campaignId);
  await updateEntity<'npc'>(id, (e) => {
    e.data.attitude = value;
    if (real) e.data.attitudeLog = [...(e.data.attitudeLog ?? []), { id: newId(), time, value, delta: real, why }].slice(-60);
    if (o.remember && why) e.data.memories = [{ id: newId(), time, text: why, delta: real || undefined, origin: o.origin } as Memory, ...(e.data.memories ?? [])];
  });
  if (real) emit('npc.attitude', { npcId: id, name: before.name, attitude: value, delta: real }, before.campaignId);
}
export async function setStatus(id: Id, status: NpcData['status'], why?: string) {
  const before = (await db.entities.get(id)) as Npc | undefined;
  if (!before || before.data.status === status) return;
  const time = await ingameTime(before.campaignId);
  await updateEntity<'npc'>(id, (e) => { e.data.status = status; e.data.statusLog = [...(e.data.statusLog ?? []), { time, status, why }]; });
  emit('npc.status', { npcId: id, name: before.name, status }, before.campaignId);
}
/** Relation on both sides, so that the family tree is never lopsided. */
export async function relate(a: Id, b: Id, type: string, note?: string) {
  const put = (id: Id, to: Id, t: string) => updateEntity<'npc'>(id, (e) => { const rest = (e.data.relations ?? []).filter((r) => r.to !== to || r.type !== t); e.data.relations = [...rest, { to, type: t, value: relation(t).tone * 50, note }]; });
  await put(a, b, type); await put(b, a, relation(type).back);
}
export async function unrelate(a: Id, b: Id, type: string) {
  await updateEntity<'npc'>(a, (e) => { e.data.relations = (e.data.relations ?? []).filter((r) => r.to !== b || r.type !== type); });
  await updateEntity<'npc'>(b, (e) => { e.data.relations = (e.data.relations ?? []).filter((r) => r.to !== a || r.type !== relation(type).back); });
}
