import { useLiveQuery } from 'dexie-react-hooks';
import { emit, on } from '@/core/bus';
import { advanceTime, campaignCalendar, DAY, DEFAULT_CALENDAR, formatDuration, formatTime, gameDate } from '@/core/clock';
import { db, updateEntity } from '@/core/db';
import { useCampaign } from '@/core/hooks';
import { campaignId, toast } from '@/core/store';
import type { CalendarData, Entity, Id, Weather } from '@/core/types';
import { type ClimateId, climateFrom, seedOf, weatherFor } from './weather';

/** The campaign's own climate wins, then the place where the party is, then its parents. */
export async function campaignClimate(c?: Entity<'campaign'>): Promise<{ climate: ClimateId; from: 'hand' | 'ort' | 'standard'; place?: string }> {
  if (c?.data.climate) return { climate: c.data.climate as ClimateId, from: 'hand' };
  let id = c?.data.locationId as Id | null | undefined;
  for (let i = 0; id && i < 8; i++) {
    const p = (await db.entities.get(id)) as Entity<'place'> | undefined;
    const climate = climateFrom(p?.data.climate);
    if (p && climate) return { climate, from: 'ort', place: p.name };
    id = p?.data.parentId;
  }
  return { climate: 'gemaessigt', from: 'standard' };
}
export const weatherSeed = (c: Entity<'campaign'>) => (c.data.weatherSeed as number | undefined) ?? seedOf(c.id);

/** Campaign, its calendar and climate in one hook. */
export function useSky() {
  const campaign = useCampaign();
  const cal: CalendarData = useLiveQuery(() => campaignCalendar(campaign), [campaign?.id, campaign?.data.calendarId]) ?? DEFAULT_CALENDAR;
  const climate = useLiveQuery(() => campaignClimate(campaign), [campaign?.id, campaign?.data.locationId, campaign?.data.climate]) ?? { climate: 'gemaessigt' as ClimateId, from: 'standard' as const };
  return { campaign, cal, climate, time: campaign?.data.time ?? 0 };
}

/** Rolls the weather of the current day into the campaign. `force` also replaces weather set by hand. */
export async function applyWeather(id: Id, force = false) {
  const c = (await db.entities.get(id)) as Entity<'campaign'> | undefined;
  if (!c || (!force && c.data.weatherAuto === false)) return;
  const day = Math.floor(c.data.time / DAY), old = c.data.weather;
  if (!force && old?.day === day) return;
  // weather with a text that came with a campaign has no day yet: it is told for today and stays until tomorrow
  if (!force && old?.text && old.day === undefined) { await updateEntity<'campaign'>(id, { data: { weather: { ...old, day } } }, { version: false }); return; }
  const cal = await campaignCalendar(c), { climate } = await campaignClimate(c);
  await setWeather(id, weatherFor(day, gameDate(c.data.time, cal).season, climate, weatherSeed(c)));
}
export async function setWeather(id: Id, weather: Weather) {
  await updateEntity<'campaign'>(id, { data: { weather } }, { version: false });
  emit('weather.changed', { kind: weather.kind, temperature: weather.temperature }, id);
}

/** Moves time and offers the way back. */
export async function passTime(id: Id, minutes: number, cal: CalendarData, what?: string) {
  await advanceTime(id, minutes);
  const c = (await db.entities.get(id)) as Entity<'campaign'>;
  toast(`${what ? `${what}: ` : ''}${formatDuration(Math.abs(minutes))} ${minutes < 0 ? 'zurück' : 'vergangen'}, es ist ${formatTime(c.data.time, cal)} Uhr`, { action: { label: 'Rückgängig', run: () => void advanceTime(id, -minutes) } });
}
export async function rest(c: Entity<'campaign'>, kind: 'kurz' | 'lang', cal: CalendarData) {
  const since = Date.now(), { longRest, shortRest } = await import('../charaktere/regeln'), minutes = kind === 'kurz' ? 60 : 480;
  const party = ((await db.entities.bulkGet(c.data.party ?? [])) as (Entity<'character'> | undefined)[]).filter((e): e is Entity<'character'> => !!e && !e.deletedAt), before = party.map((e) => structuredClone(e.data));
  // nobody at 0 hit points gains anything from a rest: that is for the game master to solve first
  const down = kind === 'lang' ? party.filter((e) => e.data.hp <= 0) : [], rested = party.filter((e) => !down.includes(e));
  await advanceTime(c.id, minutes);
  for (const e of rested) await updateEntity<'character'>(e.id, (x) => { x.data = kind === 'lang' ? longRest(x.data) : shortRest(x.data, 0, 0); });
  emit(kind === 'kurz' ? 'rest.short' : 'rest.long', { characterIds: rested.map((e) => e.id) }, c.id);
  const now = (await db.entities.get(c.id)) as Entity<'campaign'>, names = down.map((e) => e.name).join(' und ');
  const text = !rested.length ? '' : kind === 'lang' ? ' Alle sind ausgeruht.' : ' Trefferwürfel gibt jeder auf dem Charakterbogen aus.';
  toast(`${kind === 'kurz' ? 'Kurze' : 'Lange'} Rast, es ist ${formatTime(now.data.time, cal)} Uhr.${names ? ` ${names} ${down.length > 1 ? 'liegen' : 'liegt'} bei 0 TP und ${down.length > 1 ? 'erholen' : 'erholt'} sich nicht.` : text}`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void (async () => { await advanceTime(c.id, -minutes); for (const [i, e] of party.entries()) if (rested.includes(e)) await updateEntity<'character'>(e.id, (x) => { x.data = before[i]; }); await db.log.where('campaignId').equals(c.id).filter((l) => l.at >= since && l.at < since + 5000 && /^(rest|time)\./.test(l.type)).delete(); })() } });
}

// ------------------------------------------------------------------ listeners
export interface AutoClock { on: boolean; /** ingame minutes per real minute */ factor: number }
export function bootCalendar() {
  if (typeof window === 'undefined') return;
  const player = () => location.hash.startsWith('#/spieler');
  on('time.advanced', (p, msg) => { if (msg.campaignId && Math.floor(p.time / DAY) !== Math.floor(p.oldTime / DAY)) void applyWeather(msg.campaignId); });
  on('party.moved', (_p, msg) => { if (msg.campaignId) void db.entities.get(msg.campaignId).then((c) => { if (c && !(c as Entity<'campaign'>).data.weather?.manual) void applyWeather(msg.campaignId!, (c as Entity<'campaign'>).data.weatherAuto !== false); }); });
  // remember on which ingame days a session was played, the month view shows it
  on('session.started', (p, msg) => { void stamp(p.sessionId, 'ingameStart', msg.campaignId); });
  on('session.ended', (p, msg) => { void stamp(p.sessionId, 'ingameEnd', msg.campaignId); });
  const tick = async (minutes: number) => {
    const id = campaignId();
    if (!id || player()) return;
    const c = (await db.entities.get(id)) as Entity<'campaign'> | undefined, auto = c?.data.autoClock as AutoClock | undefined;
    if (!c || !auto?.on) return;
    const running = await db.entities.where('[campaignId+kind]').equals([id, 'session']).filter((s) => !s.deletedAt && s.data.status === 'laeuft').count();
    if (running) await advanceTime(id, minutes * auto.factor);
  };
  const run = () => new Promise<void>(() => { let last = Date.now(); setInterval(() => { const m = Math.floor((Date.now() - last) / 60_000); if (m < 1) return; last += m * 60_000; void tick(Math.min(m, 10)); }, 5000); });
  // several windows may be open: only the one with the lock moves the clock
  if (navigator.locks) void navigator.locks.request('hfc-uhr', run).catch(() => {}); else void run();
}
async function stamp(sessionId: Id, key: string, id: Id | null) {
  const c = id ? ((await db.entities.get(id)) as Entity<'campaign'> | undefined) : undefined;
  if (c) await updateEntity(sessionId, { data: { [key]: c.data.time } }, { version: false });
}
