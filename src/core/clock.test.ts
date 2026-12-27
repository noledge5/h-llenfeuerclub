import { describe, expect, it } from 'vitest';
import { on } from './bus';
import { advanceTime, DAY, DEFAULT_CALENDAR, formatDate, formatDuration, formatTime, formatYear, gameDate, minutesUntil, moonPhase, moonPhaseName, moonsAt, sunTimes, toTime, yearLength } from './clock';
import { createEntity, db } from './db';
import type { CalendarData } from './types';

const EARTH: CalendarData = {
  months: [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((days, i) => ({ name: `M${i + 1}`, days, season: 'sommer' as const })),
  weekdays: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], moons: [{ name: 'Mond', cycle: 29.5, shift: 0 }], holidays: [],
};

describe('gameDate', () => {
  it('starts on day 1 of year 0', () => {
    const g = gameDate(0);
    expect([g.year, g.month, g.day, g.hour, g.minute, g.dayIndex]).toEqual([0, 0, 1, 0, 0, 0]);
  });
  it('knows other calendars', () => {
    const g = gameDate((365 + 31 + 27) * DAY + 90, EARTH);
    expect([g.year, g.monthName, g.day, g.hour, g.minute]).toEqual([1, 'M2', 28, 1, 30]);
    expect(gameDate((365 + 31 + 28) * DAY, EARTH).monthName).toBe('M3');
  });
  it('knows years before 0', () => {
    const g = gameDate(-1);
    expect([g.year, g.monthName, g.day, g.hour, g.minute]).toEqual([-1, 'Winterruh', 30, 23, 59]);
    expect(gameDate(-360 * DAY).year).toBe(-1);
    expect(gameDate(-360 * DAY - 1).year).toBe(-2);
    expect(DEFAULT_CALENDAR.weekdays).toContain(g.weekday);
  });
  it('survives an empty calendar and months without days', () => {
    expect(gameDate(5 * DAY, { ...EARTH, months: [] }).day).toBe(6);
    expect(gameDate(5 * DAY, { ...EARTH, months: [{ name: 'Leer', days: 0 }, { name: 'Voll', days: 10 }] }).monthName).toBe('Voll');
  });
  it('is dark at midnight and light at noon', () => {
    expect(gameDate(0).night).toBe(true);
    expect(gameDate(12 * 60).daylight).toBe(1);
  });
});

describe('toTime', () => {
  it.each([DEFAULT_CALENDAR, EARTH])('round trip', (cal) => {
    for (const t of [0, 61, DAY * 59 + 7, DAY * 400 + 1439, -1, -DAY * 777 + 13]) {
      const g = gameDate(t, cal);
      expect(toTime(cal, g.year, g.month, g.day, g.hour, g.minute)).toBe(t);
    }
  });
});

describe('moons', () => {
  it('runs through the phases', () => {
    const m = { cycle: 28, shift: 0 };
    expect([0, 7, 14, 21, 28].map((d) => moonPhase(m, d))).toEqual([0, 0.25, 0.5, 0.75, 0]);
    expect(moonPhase(m, -14)).toBe(0.5);
    expect(moonPhase({ cycle: 0, shift: 0 }, 14)).toBe(0.5);
    expect(moonPhase({ cycle: 28, shift: 14 }, 0)).toBe(0.5);
  });
  it('names them', () => {
    expect([0, 0.25, 0.5, 0.75, 0.99].map(moonPhaseName)).toEqual(['Neumond', 'Zunehmender Halbmond', 'Vollmond', 'Abnehmender Halbmond', 'Neumond']);
    expect(moonsAt(14 * DAY)[0].label).toBe('Vollmond');
  });
});

describe('formats', () => {
  it('writes dates, years and spans', () => {
    expect(formatDate(DAY)).toBe('2. Frostklaue 0');
    expect(formatTime(75)).toBe('01:15');
    expect(formatYear(412)).toBe('412 n. d. Fall');
    expect(formatYear(-3)).toBe('3 v. d. Fall');
    expect(formatYear(-3, EARTH)).toBe('3 vor Jahr 0');
    expect(formatDuration(2 * DAY + 120)).toBe('2 Tage 2 Std.');
    expect(yearLength()).toBe(360);
    expect(sunTimes(0)).toEqual({ rise: 480, set: 960 });
  });
  it('counts the minutes to an hour of the day', () => {
    expect(minutesUntil(DAY * 3 + 60, 120)).toBe(60);
    expect(minutesUntil(DAY * 3 + 120, 120)).toBe(DAY);
    expect(minutesUntil(-30, 0)).toBe(30);
  });
});

describe('advanceTime', () => {
  it('tells every new day and never loses parallel steps', async () => {
    const c = await createEntity('campaign', { name: 'Zeit', data: { time: DAY - 10 } });
    const days: number[] = [];
    const off = on('time.day', (p) => { days.push(p.day); });
    await Promise.all([advanceTime(c.id, 20), advanceTime(c.id, DAY), advanceTime(c.id, 5)]);
    off();
    expect((await db.entities.get(c.id))!.data.time).toBe(DAY - 10 + 20 + DAY + 5);
    expect(days.sort()).toEqual([1, 2]);
  });
  it('goes back without new days', async () => {
    const c = await createEntity('campaign', { name: 'Zurück', data: { time: DAY * 5 } });
    let n = 0;
    const off = on('time.day', () => { n++; });
    await advanceTime(c.id, -DAY * 2);
    off();
    expect((await db.entities.get(c.id))!.data.time).toBe(DAY * 3);
    expect(n).toBe(0);
  });
});
