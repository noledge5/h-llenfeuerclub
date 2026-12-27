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
  moons: [{ name: 'Silberauge', cycle: 28, shift: 0, color: '#e8e4ff' }],
  holidays: [{ name: 'Fest der ersten Flamme', month: 0, day: 1 }, { name: 'Lange Nacht', month: 11, day: 21 }],
  yearName: 'n. d. Fall',
  sun: { fruehling: [6, 19], sommer: [5, 21], herbst: [7, 18], winter: [8, 16] },
};
export type Season = 'fruehling' | 'sommer' | 'herbst' | 'winter';
export interface GameDate { year: number; month: number; monthName: string; day: number; weekday: string; hour: number; minute: number; season: Season; dayIndex: number; /** 0 new moon … 0.5 full … 1 */ moon: number; daylight: number; night: boolean }

export function gameDate(time: number, cal: CalendarData = DEFAULT_CALENDAR): GameDate {
  if (yearLength(cal) < 1) cal = { ...cal, months: DEFAULT_CALENDAR.months };
  const yearDays = yearLength(cal);
  const dayIndex = Math.floor(time / DAY);
  const inDay = time - dayIndex * DAY;
  const year = Math.floor(dayIndex / yearDays);
  let d = dayIndex - year * yearDays, month = 0;
  while (d >= cal.months[month].days) { d -= Math.max(0, cal.months[month].days); month++; }
  const season = cal.months[month].season ?? 'sommer';
  const hour = Math.floor(inDay / 60);
  const [rise, set] = (cal.sun ?? DEFAULT_CALENDAR.sun!)[season];
  const h = inDay / 60;
  const ramp = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const daylight = ramp(rise - 1, rise + 1, h) * (1 - ramp(set - 1, set + 1, h));
  const moon = cal.moons[0] ? moonPhase(cal.moons[0], dayIndex) : 0.5;
  const n = cal.weekdays.length || 7;
  return { year, month, monthName: cal.months[month].name, day: d + 1, weekday: cal.weekdays[((dayIndex % n) + n) % n], hour, minute: Math.floor(inDay % 60), season, dayIndex, moon, daylight, night: daylight < 0.5 };
}
export const yearLength = (cal: CalendarData = DEFAULT_CALENDAR) => cal.months.reduce((s, m) => s + Math.max(0, m.days || 0), 0);
/** 0 new … 0.25 first quarter … 0.5 full … 0.75 last quarter. Works for days before year 0 and for broken cycles. */
export function moonPhase(moon: { cycle: number; shift: number }, dayIndex: number) {
  const c = moon.cycle > 0 ? moon.cycle : 28;
  return ((((dayIndex + (moon.shift || 0)) % c) + c) % c) / c;
}
export const MOON_PHASES = ['Neumond', 'Zunehmende Sichel', 'Zunehmender Halbmond', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Abnehmender Halbmond', 'Abnehmende Sichel'];
export const moonPhaseName = (phase: number) => MOON_PHASES[Math.round(phase * 8) % 8];
/** All moons of the calendar at a time. */
export const moonsAt = (time: number, cal: CalendarData = DEFAULT_CALENDAR) => cal.moons.map((m) => { const phase = moonPhase(m, Math.floor(time / DAY)); return { name: m.name, color: m.color ?? '#e8e4ff', phase, label: moonPhaseName(phase) }; });
/** Minutes after midnight of sunrise and sunset. */
export function sunTimes(time: number, cal: CalendarData = DEFAULT_CALENDAR): { rise: number; set: number } {
  const [rise, set] = (cal.sun ?? DEFAULT_CALENDAR.sun!)[gameDate(time, cal).season] ?? [6, 19];
  return { rise: rise * 60, set: set * 60 };
}
/** Minutes until the clock next shows this minute of the day (1 … 1440). */
export const minutesUntil = (time: number, minuteOfDay: number) => { const now = ((time % DAY) + DAY) % DAY; const d = (((minuteOfDay - now) % DAY) + DAY) % DAY; return d || DAY; };
/** '412 n. d. Fall', before year 0: '12 v. d. Fall' */
export function formatYear(year: number, cal: CalendarData = DEFAULT_CALENDAR) {
  const n = cal.yearName?.trim() ?? '';
  if (year >= 0) return `${year}${n ? ` ${n}` : ''}`;
  return n.startsWith('n.') ? `${-year} v.${n.slice(2)}` : `${-year} vor Jahr 0`;
}
export function toTime(cal: CalendarData, year: number, month: number, day: number, hour = 0, minute = 0) {
  const yearDays = yearLength(cal);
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
  let oldTime = 0, time = 0;
  // read and write in one transaction, so that two quick taps never lose time
  const c = await updateEntity<'campaign'>(campaignId, (e) => { oldTime = Math.round(e.data.time || 0); time = e.data.time = Math.round(oldTime + minutes); }, { version: false });
  if (!c || time === oldTime) return;
  emit('time.advanced', { minutes, time, oldTime }, campaignId);
  for (let d = Math.floor(oldTime / DAY) + 1; d <= Math.floor(time / DAY) && d - Math.floor(oldTime / DAY) <= 400; d++) emit('time.day', { day: d, time: d * DAY }, campaignId);
}
