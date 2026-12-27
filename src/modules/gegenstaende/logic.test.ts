import { describe, expect, it } from 'vitest';
import { isDice } from '@/core/dice';
import type { InventoryEntry } from '@/core/types';
import { add, childrenOf, contentWeight, type Items, move, priceText, refuse, remove, shareGold, shownName, totalWeight, unpack } from './logic';
import rows from './srd.json';
// @ts-expect-error plain JavaScript tool
import { armor, bonuses, weapon } from '../../../tools/srd/dinge.mjs';
// @ts-expect-error plain JavaScript tool
import { kg, slug } from '../../../tools/srd/lib.mjs';

const all = rows as any[], item = (name: string) => all.find((r) => r.name === name);
const items: Items = new Map(all.map((r) => [r.id, r]));
const e = (name: string, x: Partial<InventoryEntry> = {}): InventoryEntry => ({ id: name, itemId: item(name)?.id, name, qty: 1, ...x });
let n = 0; const id = () => `n${++n}`;

describe('Umrechner', () => {
  it('Waffe, Rüstung, Bonus', () => {
    expect(weapon({ category: 'martial', range: 'melee', damage: '1d8', damageType: 'slashing', versatileDamage: '1d10', mastery: 'sap' }, ['martial', 'versatile'])).toMatchObject({ damage: '1d8', type: 'hieb', versatile: '1d10', properties: ['vielseitig'], mastery: 'Auslaugen', group: 'krieg', ability: 'str' });
    expect(armor({ category: 'medium', baseAc: 14, maxDex: 2 })).toEqual({ base: 14, kind: 'mittel', maxDex: 2 });
    expect(bonuses({ type: 'magicItem', effects: [{ target: 'abilities.str.score', op: 'atLeast', value: 21, when: 'self.equipped' }] })).toEqual({ 'ability:str': 21 });
    expect(kg(3)).toBe(1.5); expect(slug('Übergroßer Köcher +1')).toBe('uebergrosser-koecher-plus-1');
  });
  it('Bibliothek ist vollständig und eindeutig', () => {
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length); expect(all.length).toBeGreaterThan(600);
    for (const r of all) { expect(r.tags, r.name).toEqual([]); if (r.data.weapon) expect(isDice(r.data.weapon.damage), r.name).toBe(true); if (r.data.category === 'waffe') expect(r.data.weapon, r.name).toBeTruthy(); if (r.data.heal) expect(isDice(r.data.heal)).toBe(true); for (const c of r.data.contents ?? []) expect(items.has(c.itemId), `${r.name}: ${c.name}`).toBe(true); }
    expect(item('Umhang des Schutzes').data.bonus).toEqual({ ac: 1, saves: 1 }); expect(item('Langschwert +2').data.bonus).toEqual({ attack: 2, damage: 2 });
  });
});
describe('Gewicht und Behälter', () => {
  const list = [e('Rucksack'), e('Rationen', { qty: 10, parentId: 'Rucksack', weight: 1 }), e('Sack', { parentId: 'Rucksack' }), e('Eisen', { qty: 4, parentId: 'Sack' }), e('Langschwert')];
  it('zählt verschachtelte Behälter einmal', () => { const w = (x: string) => item(x).data.weight; expect(totalWeight(list, items)).toBeCloseTo(w('Rucksack') + 10 + w('Sack') + 2 + w('Langschwert')); expect(contentWeight(list, 'Rucksack', items)).toBeCloseTo(12 + w('Sack')); });
  it('ein nimmervoller Beutel verbirgt sein Gewicht', () => { const l = [e('Nimmervoller Beutel'), e('Eisen', { qty: 200, parentId: 'Nimmervoller Beutel' })]; expect(totalWeight(l, items)).toBe(item('Nimmervoller Beutel').data.weight); });
  it('nicht in sich selbst, nicht über die Grenze', () => {
    expect(refuse(list, list, 'Rucksack', 'Sack', items)).toMatch(/sich selbst/); expect(refuse(list, list, 'Langschwert', 'Rationen', items)).toMatch(/nichts hinein/);
    expect(refuse([e('Eisen', { qty: 100 })], list, 'Eisen', 'Sack', items)).toMatch(/Zu schwer/); expect(refuse(list, list, 'Langschwert', 'Sack', items)).toBeNull();
  });
  it('verwaiste Einträge bleiben sichtbar', () => { expect(childrenOf([e('Seil', { parentId: 'weg' })], null).length).toBe(1); });
});
describe('Bewegen', () => {
  it('nimmt den Inhalt mit', () => { const a = [e('Rucksack', { equipped: true }), e('Fackel', { parentId: 'Rucksack', qty: 5 })], r = move(a, [], 'Rucksack', null, items, id); expect(r.from).toEqual([]); expect(r.to.map((x) => [x.name, x.parentId ?? null])).toEqual([['Rucksack', null], ['Fackel', 'Rucksack']]); expect(r.to[0].equipped).toBe(false); });
  it('teilt Stapel und legt sie zusammen', () => {
    const a = [e('Fackel', { qty: 5 })], r = move(a, [e('Fackel', { id: 'x', qty: 1 })], 'Fackel', null, items, id, 2); expect([r.from[0].qty, r.to.length, r.to[0].qty]).toEqual([3, 1, 3]);
    const s = move(a, a, 'Fackel', null, items, id, 2); expect(s.to.map((x) => x.qty)).toEqual([3, 2]);
  });
  it('unbekannte und bekannte Tränke mischen sich nicht', () => { expect(add([e('Heiltrank', { unidentified: true })], e('Heiltrank', { id: 'b' }), items).length).toBe(2); expect(shownName(e('Heiltrank', { unidentified: true }), items)).toBe('Unbekannter Trank'); });
  it('Behälter weg, Inhalt bleibt', () => { expect(remove([e('Sack'), e('Fackel', { parentId: 'Sack' })], 'Sack')).toEqual([e('Fackel', { parentId: null })]); });
  it('Paket auspacken', () => { const p = all.find((r) => r.data.contents); expect(unpack({ id: 'p', name: p.name, qty: 2 }, p.data, id)[0].qty).toBe(p.data.contents[0].qty * 2); });
});
it('Preise und Teilen', () => { expect([priceText(1500), priceText(0.5), priceText(0.02)]).toEqual(['1.500 GM', '5 SM', '2 KM']); expect(shareGold(101.5, 4)).toEqual({ each: 25, rest: 1.5 }); });
