import { describe, expect, it } from 'vitest';
import { camps, consume, daysLeft, encounterFrom, forageDc, groundFactor, hungerHints, kmPerCell, legAt, legsOf, marchDc, navDc, needOf, planDay, reach, type Stop, tell, totalKm, TERRAINS, EVENTS, watchTimes } from './travel';

const stop = (name: string, p: Partial<Stop> = {}): Stop => ({ id: name, name, terrain: 'strasse', ...p });
const walk = { transport: 'fuss', pace: 'normal', hours: 8, kmPerDay: null } as const;
const route = legsOf([stop('A'), stop('B', { km: 54 }), stop('C', { km: 18, terrain: 'wald' })], null);

describe('pace (SRD, metric)', () => {
  it('walks 27, 36 and 45 km per day', () => {
    expect([reach('fuss', 'langsam', 8), reach('fuss', 'normal', 8), reach('fuss', 'schnell', 8)]).toEqual([27, 36, 45]);
  });
  it('knows the other ways to travel', () => {
    expect(reach('pferd', 'normal', 8)).toBe(43.5);
    expect(reach('ruderboot', 'schnell', 8)).toBe(18);
    expect(reach('segelschiff', 'normal', 24)).toBe(72);
    expect(reach('luftschiff', 'normal', 24)).toBe(288);
    expect(reach('greif', 'normal', 8)).toBe(96);
    expect(reach('pferd', 'normal', 0)).toBe(0);
  });
  it('halves in difficult terrain, but not in the air', () => {
    expect(groundFactor('fuss', 'sumpf')).toBe(.5);
    expect(groundFactor('kutsche', 'gebirge')).toBe(.25);
    expect(groundFactor('greif', 'gebirge')).toBe(1);
    expect(groundFactor('fuss', 'huegel')).toBe(1);
  });
});

describe('route', () => {
  it('measures on the map, by hand, or takes one day', () => {
    const s = [stop('A', { x: 0, y: 0 }), stop('B', { x: 3, y: 4 }), stop('C', { x: 3, y: 4, km: 12 }), stop('D')];
    expect(legsOf(s, 10).map((l) => [l.km, l.start, l.measured])).toEqual([[50, 0, true], [12, 50, false], [36, 62, false]]);
    expect(totalKm(legsOf(s, 10))).toBe(98);
    expect(totalKm([])).toBe(0);
    expect(legAt(route, 54)!.to.name).toBe('C');
  });
  it('reads the scale of a map', () => {
    expect(kmPerCell({ grid: { unit: 10_000 } })).toBe(10);
    expect(kmPerCell({ kmPerCell: 3, grid: { unit: 1.5 } })).toBe(3);
    expect(kmPerCell({ grid: { unit: 1.5 } })).toBeNull();
  });
});

describe('planDay', () => {
  it('walks a day, crosses ground and arrives', () => {
    expect(planDay(route, 0, walk)).toMatchObject({ km: 36, hours: 8, arrived: false, passed: [] });
    // 18 km of road take 4 hours, 4 more hours in the wood make 9 km
    expect(planDay(route, 36, walk)).toMatchObject({ km: 27, arrived: false, terrains: ['strasse', 'wald'] });
    expect(planDay(route, 63, walk)).toMatchObject({ km: 9, hours: 4, arrived: true });
    expect(camps(route, 0, walk)).toEqual([36, 63, 72]);
  });
  it('respects weather, lost hours and values by hand', () => {
    expect(planDay(route, 0, walk, { factor: .5 }).km).toBe(18);
    expect(planDay(route, 0, walk, { lost: 4 })).toMatchObject({ km: 18, hours: 8 });
    expect(planDay(route, 0, walk, { lost: 20 }).km).toBe(0);
    expect(planDay(route, 0, walk, { km: 60 })).toMatchObject({ km: 60, arrived: false });
    expect(planDay(route, 0, { ...walk, kmPerDay: 100 }).arrived).toBe(true);
    expect(planDay([], 0, walk)).toMatchObject({ km: 0, arrived: false });
    expect(camps(route, 0, { ...walk, hours: 0 })).toEqual([]);
  });
});

describe('numbers of the day', () => {
  it('takes the hardest ground', () => {
    expect(navDc(['strasse'], 5)).toBe(0);
    expect(navDc(['strasse', 'wald'], 2)).toBe(17);
    expect(navDc(['sumpf'], 9)).toBe(25);
    expect(forageDc(['wald', 'gebirge'])).toBe(10);
    expect(encounterFrom(['strasse', 'sumpf'])).toBe(16);
    expect(marchDc(8)).toBe(0);
    expect(marchDc(10)).toBe(12);
  });
  it('has events for every ground', () => { for (const t of TERRAINS) expect(EVENTS[t.id].length).toBeGreaterThan(3); });
  it('splits the night', () => {
    expect(watchTimes(4).map((w) => w.from)).toEqual(['22:00', '00:00', '02:00', '04:00']);
    expect(watchTimes(3)[2]).toEqual({ from: '03:20', to: '06:00' });
    expect(watchTimes(0)).toEqual([]);
  });
});

describe('supplies', () => {
  it('counts rations and litres', () => {
    expect(needOf(5)).toEqual({ food: 5, water: 20 });
    expect(consume({ nahrung: 12, wasser: 30 }, needOf(5, 2), 3)).toEqual({ food: 10, water: 0, missingFood: 0, missingWater: 10 });
    expect(consume({}, needOf(2))).toEqual({ food: 0, water: 0, missingFood: 2, missingWater: 8 });
    expect(daysLeft({ nahrung: 12, wasser: 45 }, needOf(5))).toEqual({ food: 2, water: 2 });
  });
  it('knows both editions', () => {
    const need = needOf(4);
    expect(hungerHints(consume({ nahrung: 4, wasser: 16 }, need), need, '2024')).toEqual([]);
    expect(hungerHints(consume({ nahrung: 1, wasser: 16 }, need), need, '2024')[0]).toContain('SG 10');
    expect(hungerHints(consume({ nahrung: 0, wasser: 0 }, need), need, '2024').join()).toMatch(/1 Stufe Erschöpfung am Tagesende.*5 Tagen/);
    expect(hungerHints(consume({ nahrung: 4, wasser: 10 }, need), need, '2014')[0]).toContain('SG 15');
  });
});

describe('tell', () => {
  it('writes the day in sentences', () => {
    const plan = planDay(route, 36, walk);
    const text = tell({ weather: 'Leichter Regen klopft auf die Kapuzen', transport: 'fuss', plan, off: [], watchers: ['Thora', 'Falk'], supply: consume({ nahrung: 10, wasser: 40 }, needOf(5)), today: { nav: { who: 'Thora', hours: 0 }, forage: { who: 'Falk', found: 1 }, night: { hit: true, text: 'Es knackt im Holz', watch: 1 } } });
    expect(text).toBe('Leichter Regen klopft auf die Kapuzen. Die Gruppe marschiert 27 Kilometer auf der Straße und durch dichten Wald. Thora hält sicher die Richtung. Falk findet Essen für eine Tagesration. Der Weg führt über B. In der Nacht, Falk hat gerade Wache: Es knackt im Holz. Übrig sind 5 Rationen und 20 Liter Wasser.');
  });
  it('leaves out what is switched off and ends at the goal', () => {
    const text = tell({ transport: 'pferd', plan: planDay(route, 63, walk), off: ['nacht', 'weg', 'vorraete'], watchers: [], today: { nav: { hours: 3 }, night: { hit: true, text: 'x' } }, supply: consume({}, needOf(1)) });
    expect(text).toBe('Die Gruppe reitet 9 Kilometer durch dichten Wald. Am Ende des Tages ist C erreicht.');
  });
});
