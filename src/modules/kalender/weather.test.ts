import { describe, expect, it } from 'vitest';
import { DEFAULT_CALENDAR } from '@/core/clock';
import { climateFrom, CLIMATES, DISASTERS, forecast, seedOf, weatherEffects, weatherFor, weatherName } from './weather';

const SEASONS = ['fruehling', 'sommer', 'herbst', 'winter'] as const;
const count = (climate: any, season: any, seed = 7, days = 2000) => { const n: Record<string, number> = {}; for (let d = 0; d < days; d++) { const k = weatherFor(d, season, climate, seed).kind; n[k] = (n[k] ?? 0) + 1; } return n; };

describe('weatherFor', () => {
  it('is the same for the same day, place and seed', () => {
    for (const c of CLIMATES) for (let d = -20; d < 60; d++) expect(weatherFor(d, 'herbst', c.id, 42)).toEqual(weatherFor(d, 'herbst', c.id, 42));
    const a = Array.from({ length: 60 }, (_, d) => weatherFor(d, 'herbst', 'gemaessigt', 1).kind).join(), b = Array.from({ length: 60 }, (_, d) => weatherFor(d, 'herbst', 'gemaessigt', 2).kind).join();
    expect(a).not.toBe(b);
  });
  it('fits season and climate', () => {
    expect(count('gemaessigt', 'sommer').schnee ?? 0).toBe(0);
    expect(count('arktisch', 'winter').regen ?? 0).toBe(0);
    expect(count('arktisch', 'winter').schnee).toBeGreaterThan(100);
    expect(count('wueste', 'sommer').klar).toBeGreaterThan(1200);
    expect(count('tropisch', 'sommer').regen + count('tropisch', 'sommer').gewitter).toBeGreaterThan(900);
    expect(count('vulkan', 'sommer').asche).toBeGreaterThan(300);
    expect(Object.keys(count('unterirdisch', 'winter'))).toEqual(['klar']);
  });
  it('has variety in a temperate autumn', () => {
    const n = count('gemaessigt', 'herbst');
    for (const k of ['klar', 'wolkig', 'regen', 'nebel']) expect(n[k], k).toBeGreaterThan(80);
  });
  it('keeps disasters rare and fitting', () => {
    let n = 0;
    for (const s of SEASONS) for (let d = 0; d < 2000; d++) { const w = weatherFor(d, s, 'gemaessigt', 5); if (w.disaster) { n++; expect(DISASTERS.some((x) => x.id === w.disaster && (!x.climates || x.climates.includes('gemaessigt')))).toBe(true); } }
    expect(n).toBeGreaterThan(10);
    expect(n).toBeLessThan(8000 * .02 * 1.4);
  });
  it('always has a German sentence', () => {
    for (const c of CLIMATES) for (const s of SEASONS) for (let d = 0; d < 50; d++) expect(weatherFor(d, s, c.id, 3).text).toMatch(/^[A-ZÄÖÜ].+\.$/);
  });
});

describe('climateFrom', () => {
  it('reads free text', () => {
    expect(climateFrom('Wüste')).toBe('wueste');
    expect(climateFrom('raues Hochgebirge')).toBe('gebirge');
    expect(climateFrom('tropisch-feucht')).toBe('tropisch');
    expect(climateFrom('kueste')).toBe('kueste');
    expect(climateFrom('')).toBeNull();
    expect(climateFrom('irgendwas')).toBeNull();
  });
});

describe('forecast and effects', () => {
  it('starts today', () => {
    const f = forecast(1440 * 12 + 700, DEFAULT_CALENDAR, 'kueste', seedOf('abc'));
    expect(f.map((x) => x.day)).toEqual([12, 13, 14, 15, 16]);
    expect(f[1]).toEqual(forecast(1440 * 13, DEFAULT_CALENDAR, 'kueste', seedOf('abc'))[0]);
  });
  it('turns weather into rules', () => {
    expect(weatherEffects({ kind: 'klar', temperature: 15, wind: 8 })).toMatchObject({ speed: 1, water: 1, navigation: 0 });
    expect(weatherEffects({ kind: 'schnee', temperature: -4, strength: .9 }).speed).toBe(.5);
    expect(weatherEffects({ kind: 'klar', temperature: 39 })).toMatchObject({ speed: .75, water: 2 });
    expect(weatherEffects({ kind: 'klar', temperature: -20 }).travel.join()).toContain('Extreme Kälte');
    expect(weatherEffects({ kind: 'regen', temperature: 9, strength: .8, disaster: 'hochwasser' }).travel[0]).toContain('Hochwasser');
    expect(weatherName({ kind: 'regen', strength: .9 })).toBe('Starkregen');
  });
});
