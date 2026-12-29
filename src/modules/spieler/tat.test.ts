import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import type { Entity, Kind } from '@/core/types';
import { ausBogen } from '@/modules/kampf/aktionswerte';
import { werte } from './projektion';
import { type Antrag, dingeFuer, reichtBis, schritte, tatFuer, zauberFuer, zieleFuer } from './tat';

const make = (kind: Kind, id: string, init: any): Entity<any> => draftEntity(kind, { id, campaignId: null, name: id, ...init });
const dolch = make('item', 'dolch', { name: 'Dolch', body: 'Klein und spitz.', data: { category: 'waffe', weapon: { damage: '1d4', type: 'stich', group: 'einfach', ability: 'str', properties: ['finesse', 'leicht', 'wurfwaffe'], range: [6, 18] } } });
const feuer = make('spell', 'haende', { name: 'Brennende Hände', body: 'Flammen schießen aus deinen Fingern.', data: { level: 1, school: 'hervorrufung', castingTime: '1 Aktion', range: 'Selbst (Kegel 4,5 m)', duration: 'Sofort', components: { v: true }, damage: [{ dice: '3d6', type: 'feuer' }], perLevel: '1d6', save: 'dex', halfOnSave: true } });
const geheim = make('spell', 'geheim', { name: 'Zauber', campaignId: 'c', visibility: 'dm', body: 'GEHEIM Text', data: { level: 0, castingTime: '1 Aktion', range: '9 m', duration: 'Sofort', damage: [] } });
const mira = make('character', 'mira', { name: 'Mira', campaignId: 'c', data: { classes: [{ id: 'magier', name: 'Magierin', level: 3, hitDie: 6 }], abilities: { str: 8, dex: 14, con: 12, int: 16, wis: 10, cha: 10 }, hp: 14, maxHp: 18, inventory: [{ id: 'i1', itemId: 'dolch', name: 'Dolch', qty: 1, equipped: true }],
  spells: [{ spellId: 'haende', name: 'Brennende Hände', level: 1, prepared: true }, { spellId: 'geheim', name: 'Zauber', level: 0 }] } }) as Entity<'character'>;
const welt = new Map([dolch, feuer, geheim].map((e) => [e.id, e])), find = (id: string) => welt.get(id);

describe('Taten vom Handy', () => {
  it('rechnet am Handy, auf dem Bogen und im Kampf mit denselben Zahlen', () => {
    const w = werte(mira, welt as any)!, blatt = w.attacks.find((a) => a.name === 'Dolch')!, kampf = ausBogen(mira, [dolch], []).find((z) => z.a.name === 'Dolch')!;
    expect([blatt.bonus, blatt.damage]).toEqual([4, '1d4+2']); // finesse: the better of both, whatever the entry says
    expect([kampf.a.attack!.bonus, kampf.a.damage![0].dice]).toEqual([4, '1d4+2']);
  });
  it('kennt die Wirkung je Zauberplatz und verrät keinen verborgenen Text', () => {
    const l = zauberFuer(mira, werte(mira, welt as any), find), h = l.find((z) => z.id === 'haende')!;
    expect(h.save).toMatchObject({ ability: 'dex', dc: 13, half: true }); expect(h.stufen.map((s) => s.stufe)).toEqual([1, 2]); expect(h.text).toContain('Flammen');
    expect(h.kurz.match(/4,5/g)).toHaveLength(1); expect(JSON.stringify(l)).not.toContain('GEHEIM');
  });
  it('beschreibt Gepäck nur, wenn die Gruppe es kennt', () => {
    const d = dingeFuer([{ id: 'a', itemId: 'dolch' }, { id: 'b' }, { id: 'c', note: 'Von Oma' }], 'mira', find);
    expect(d.a).toMatchObject({ art: 'Waffe' }); expect(d.a.text).toContain('Klein und spitz'); expect(d.b).toBeUndefined(); expect(d.c.text).toBe('Von Oma');
  });
  it('misst Entfernung und Reichweite', () => {
    const t = (x: number, y: number, size = 1) => ({ x, y, size });
    expect([schritte(t(1.5, 1.5), t(2.5, 2.5)), schritte(t(1.5, 1.5), t(5.5, 1.5)), schritte(t(1.5, 1.5), t(4, 2, 2))]).toEqual([1, 4, 2]);
    expect([reichtBis('6/18 m'), reichtBis('36 m'), reichtBis('Berührung'), reichtBis(undefined), reichtBis('Selbst (Kegel 4,5 m)')]).toEqual([18, 36, 1.5, 1.5, 4.5]);
  });
  it('zeigt Gegner zuerst, die nahen vorn, Gefallene gar nicht', () => {
    const k = { karte: { data: { grid: { unit: 1.5 }, tokens: [{ id: 'ich', x: 1.5, y: 1.5, size: 1, name: 'Mira', side: 'held', entityId: 'mira' }, { id: 'fern', x: 9.5, y: 1.5, size: 1, name: 'Fern', side: 'gegner' }, { id: 'nah', x: 2.5, y: 1.5, size: 1, name: 'Nah', side: 'gegner' }, { id: 'tot', x: 3.5, y: 1.5, size: 1, name: 'Tot', side: 'gegner', dead: true }] } } } as any;
    expect(zieleFuer(k, null, 'mira').map((z) => [z.id, z.m])).toEqual([['nah', 1.5], ['fern', 12], ['ich', undefined]]);
  });
  it('sagt den Spielenden Wurf und Ergebnis, aber keine Rüstung', () => {
    const a: Antrag = { id: 'a', at: 1, von: 'p', cid: 'mira', held: 'Mira', name: 'Dolch', quelle: 'aktion', art: 'angriff', wurf: 17, gruende: ['GEHEIM'], ziele: [{ key: 'g', name: 'Goblin', trifft: true, info: 'RK 4242' }], wuerfel: [], teile: [{ dice: '1d4', wert: 3 }], stand: 'offen' };
    const p = tatFuer(a); expect(p).toMatchObject({ wurf: 17, summe: 3, an: ['Goblin'] }); expect(p.trifft).toBeUndefined(); expect(tatFuer({ ...a, stand: 'ja' }).trifft).toBe(true); expect(JSON.stringify(p)).not.toMatch(/4242|GEHEIM/);
  });
});
