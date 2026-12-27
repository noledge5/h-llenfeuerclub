import { describe, expect, it } from 'vitest';
import { isDice } from '@/core/dice';
import type { SpellData } from '@/core/types';
import { addDice, casterOf, casting, critical, EFFECTS, forEdition, SOUNDS, spellIdea } from './logic';
import rows from './srd.json';
// @ts-expect-error plain JavaScript tool
import { area, duration, range, values } from '../../../tools/srd/zauber.mjs';

const spell = (name: string) => (rows as any[]).find((r) => r.name === name) as { name: string; body: string; data: SpellData };
const who = { level: 5, mod: 4 };

describe('Umrechner', () => {
  it('Reichweite in Metern', () => {
    expect(range({ rangeKind: 'ranged', range: 150 })).toEqual({ range: '45 m', rangeM: 45 });
    expect(range({ rangeKind: 'ranged', range: 5280 }).range).toBe('1,5 km');
    expect(range({ rangeKind: 'self', areaShape: 'cone', areaSize: 15 }).range).toBe('Selbst (Kegel 4,5 m)');
  });
  it('Dauer und Fläche', () => {
    expect(duration({ durationUnit: 'minute', durationAmount: 1, concentration: true })).toBe('Konzentration, bis zu 1 Minute');
    expect(duration({ durationUnit: 'hour', durationAmount: 8 })).toBe('8 Stunden');
    expect(area({ areaShape: 'cylinder', areaSize: 20 })).toEqual({ shape: 'kreis', size: 6 });
  });
  it('Steigerung aus dem Würfel des Schadens', () => { expect(values({ level: 3, castingTime: 'action', rangeKind: 'touch', durationUnit: 'instantaneous', damage: '8d6', damageType: 'fire', upcastDice: 1 }).up).toEqual({ damage: '1d6' }); });
});
describe('Bibliothek', () => {
  it('339 Zauber, deutsch, eindeutig, mit gültigen Formeln', () => {
    expect(rows.length).toBe(339); expect(new Set(rows.map((r) => r.id)).size).toBe(339);
    const effects = new Set(EFFECTS.map((e) => e[0])), sounds = new Set(SOUNDS.map((e) => e[0]));
    for (const r of rows as any[]) {
      expect(r.body.length, r.name).toBeGreaterThan(20); expect(r.tags, r.name).toEqual([]);
      expect(effects.has(r.data.effect), r.name).toBe(true); expect(sounds.has(r.data.sound), r.name).toBe(true);
      for (const x of r.data.damage ?? []) { expect(isDice(x.dice), r.name).toBe(true); expect(x.type, r.name).toBeTruthy(); }
      if (r.data.heal) expect(isDice(r.data.heal), r.name).toBe(true);
    }
  });
  it('kein Fuß und keine englischen Reste', () => { for (const r of rows as any[]) expect(`${r.data.range} ${r.data.castingTime} ${r.data.duration} ${r.data.components.m ?? ''}`, r.name).not.toMatch(/\bfeet\b|\bfoot\b|worth|minute\b|\bGP\b/); });
});
describe('Wirken', () => {
  it('höhere Grade', () => {
    expect(casting(spell('Feuerball').data, 5, who).damage).toEqual([{ expr: '10d6', type: 'feuer' }]);
    expect(casting(spell('Wunden heilen').data, 3, who).heal).toBe('6d8+4');
    expect(casting(spell('Magisches Geschoss').data, 2, who)).toMatchObject({ count: 4, damage: [{ expr: '1d4+1' }] });
    expect(casting(spell('Person festhalten').data, 4, who).targets).toBe(2);
  });
  it('Zaubertricks wachsen mit der Stufe', () => {
    expect(casting(spell('Feuerpfeil').data, 0, { level: 4, mod: 3 }).damage[0].expr).toBe('1d10');
    expect(casting(spell('Feuerpfeil').data, 0, { level: 11, mod: 3 }).damage[0].expr).toBe('3d10');
    expect(casting(spell('Schauriger Strahl')?.data ?? spell('Unheimlicher Strahl').data, 0, { level: 17, mod: 3 })).toMatchObject({ count: 4, damage: [{ expr: '1d10' }] });
  });
  it('Fassung 2014', () => {
    const e = spell('Wunden heilen');
    expect(forEdition(e, '2024').data.heal).toBe('2d8'); expect(forEdition(e, '2014').data.heal).toBe('1d8'); expect(forEdition(e, '2014').body).toContain('1W8');
    expect(casting(forEdition(e, '2014').data, 2, who).heal).toBe('2d8+4');
    expect(forEdition(spell('Gegenzauber'), '2014').data.save).toBeUndefined();
  });
  it('Würfel addieren und verdoppeln', () => {
    expect(addDice('4d6+3', '1d6', 2)).toBe('6d6+3'); expect(addDice('1d10', '2d6')).toBe('1d10+2d6'); expect(addDice('2d4', '-1')).toBe('2d4-1'); expect(addDice('20', '5', 2)).toBe('30'); expect(critical('2d6+3')).toBe('4d6+3');
  });
  it('Werte ohne Bogen', () => { expect(casterOf()).toEqual({ level: 1, mod: 3, attack: 5, dc: 13 }); });
  it('Ideen sind spielbar', () => { for (let i = 0; i < 40; i++) { const x = spellIdea(); expect(isDice(x.data.damage![0].dice)).toBe(true); expect(x.name.length).toBeGreaterThan(5); } });
});
