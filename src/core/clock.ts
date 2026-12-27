import { emit } from './bus';
import { db, updateEntity } from './db';
import type { CalendarData, Entity, Id } from './types';

export const DAY = 1440;
export const DEFAULT_CALENDAR: CalendarData = {
  months: [
    { name: 'Frostklaue', days: 30, season: 'winter' }, { name: 'Eisherz', days: 30, season: 'winter' }, { name: 'Tauwind', days: 30, season: 'fruehling' },
    { name: 'Saatlicht', days: 30, season: 'fruehling' }, { name: 'Blütenruf', days: 30, season: 'fruehling' }, { name: 'Hochsonne', days: 30, season: 'sommer' },
    { name: 'Glutatem', days: 30, season: 'sommer' }, { name: 'Erntegold', days: 30, season: 'sommer' }, { name: 'Nebelkuss', days: 30, season: 'herbst' },
    { name: 'Rabenflug', days: 30, season: 'herbst' }, { name: 'Sturmwacht', days: 30, season: 'herbst' }, { name: 'Winterruh', days: 30, season: 'winter' },
  ],
  weekdays: ['Mondtag', 'Feuertag', 'Flusstag', 'Donnertag', 'Sterntag', 'Markttag', 'Ruhetag'],
  moons: [{ name: 'Selun', cycle: 28, shift: 0, color: '#e8e4ff' }],
  holidays: [{ name: 'Fest der ersten Flamme', month: 0, day: 1 }, { name: 'Lange Nacht', month: 11, day: 21 }],
  yearName: 'n. d. Fall',
  sun: { fruehling: [6, 19], sommer: [5, 21], herbst: [7, 18], winter: [8, 16] },
};
export type Season = 'fruehling' | 'sommer' | 'herbst' | 'winter';
export interface GameDate { year: number; month: number; monthName: string; day: number; weekday: string; hour: number; minute: number; season: Season; dayIndex: number; /** 0 new moon … 0.5 full … 1 */ moon: number; daylight: number; night: boolean }

export function gameDate(time: number, cal: CalendarData = DEFAULT_CALENDAR): GameDate {
  const yearDays = cal.months.reduce((s, m) => s + m.days, 0) || 360;
  const dayIndex = Math.floor(time / DAY);
  const inDay = time - dayIndex * DAY;
  const year = Math.floor(dayIndex / yearDays);
  let d = dayIndex - year * yearDays, month = 0;
  while (d >= cal.months[month].days) { d -= cal.months[month].days; month++; }
  const season = cal.months[month].season ?? 'sommer';
  const hour = Math.floor(inDay / 60);
  const [rise, set] = (cal.sun ?? DEFAULT_CALENDAR.sun!)[season];
  const h = inDay / 60;
  const ramp = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const daylight = ramp(rise - 1, rise + 1, h) * (1 - ramp(set - 1, set + 1, h));
  const m = cal.moons[0];
  const moon = m ? ((((dayIndex + m.shift) % m.cycle) + m.cycle) % m.cycle) / m.cycle : 0.5;
  const n = cal.weekdays.length || 7;
  return { year, month, monthName: cal.months[month].name, day: d + 1, weekday: cal.weekdays[((dayIndex % n) + n) % n], hour, minute: Math.floor(inDay % 60), season, dayIndex, moon, daylight, night: daylight < 0.5 };
}
export function toTime(cal: CalendarData, year: number, month: number, day: number, hour = 0, minute = 0) {
  const yearDays = cal.months.reduce((s, m) => s + m.days, 0);
  return (year * yearDays + cal.months.slice(0, month).reduce((s, m) => s + m.days, 0) + day - 1) * DAY + hour * 60 + minute;
}
const two = (n: number) => String(n).padStart(2, '0');
export const formatTime = (time: number, cal?: CalendarData) => { const g = gameDate(time, cal); return `${two(g.hour)}:${two(g.minute)}`; };
export const formatDate = (time: number, cal?: CalendarData) => { const g = gameDate(time, cal); return `${g.day}. ${g.monthName} ${g.year}`; };
export const formatDuration = (min: number) => (min >= DAY ? `${Math.floor(min / DAY)} ${Math.floor(min / DAY) === 1 ? 'Tag' : 'Tage'}${min % DAY >= 60 ? ` ${Math.floor((min % DAY) / 60)} Std.` : ''}` : min >= 60 ? `${Math.floor(min / 60)} Std.${min % 60 ? ` ${min % 60} Min.` : ''}` : `${min} Min.`);

export async function campaignCalendar(c?: Entity<'campaign'>): Promise<CalendarData> {
  const cal = c?.data.calendarId ? await db.entities.get(c.data.calendarId) : undefined;
  return (cal?.data as CalendarData) ?? DEFAULT_CALENDAR;
}
/** The only way to move ingame time. Everybody else listens to time.advanced and time.day. */
export async function advanceTime(campaignId: Id, minutes: number) {
  const c = (await db.entities.get(campaignId)) as Entity<'campaign'> | undefined;
  if (!c) return;
  const oldTime = c.data.time, time = oldTime + minutes;
  await updateEntity<'campaign'>(campaignId, { data: { time } }, { version: false });
  emit('time.advanced', { minutes, time, oldTime }, campaignId);
  for (let d = Math.floor(oldTime / DAY) + 1; d <= Math.floor(time / DAY) && d - Math.floor(oldTime / DAY) <= 400; d++) emit('time.day', { day: d, time: d * DAY }, campaignId);
}
