import { describe, expect, it } from 'vitest';
import { isDice } from '@/core/dice';
import { readMonster } from './dialogs';
import { generateMonster, MONSTER_TYPES, THEMES } from './generator';
import { parseAction } from './parse';
import { estimateCr, stepOf } from './rules';

describe('random monster', () => {
  it('fits the wished challenge rating for every type and theme', () => {
    let off = 0, n = 0;
    for (const type of MONSTER_TYPES) for (const theme of Object.keys(THEMES)) for (const cr of [0.25, 1, 3, 6, 12, 20]) {
      const m = generateMonster({ type, theme, cr }); n++;
      expect(m.data.type).toBe(type); expect(m.data.cr).toBe(cr); expect(JSON.stringify(m)).not.toMatch(/\{\{|\[(er|ihn|ihm|sein)\]|undefined|NaN/i);
      for (const a of m.data.actions ?? []) for (const d of a.damage ?? []) expect(isDice(d.dice)).toBe(true);
      if (Math.abs(stepOf(estimateCr(m.data).cr) - stepOf(cr)) > 1) off++;
    }
    expect(off / n).toBeLessThan(0.1);
  });
  it('writes texts the parser can read back', () => {
    const m = generateMonster({ type: 'Drache', theme: 'feuer', cr: 6 });
    for (const a of m.data.actions!) { const p = parseAction(a.name, a.text); expect(p.attack?.bonus).toBe(a.attack?.bonus); expect(p.damage).toEqual(a.damage); expect(p.save).toEqual(a.save); expect(p.area).toEqual(a.area); }
  });
});

const EN = `Marsh Stalker
Large Monstrosity, Unaligned
AC 14 (natural armor)
HP 68 (8d10 + 24)
Speed 40 ft., climb 30 ft.
STR 18 (+4) DEX 12 (+1) CON 16 (+3) INT 3 (-4) WIS 12 (+1) CHA 6 (-2)
Skills Perception +3, Stealth +5
Damage Resistances cold
Senses darkvision 60 ft., passive Perception 13
Languages -
Challenge 4 (1,100 XP)
Keen Smell. The stalker has advantage on Wisdom (Perception) checks that rely on smell.
Actions
Multiattack. The stalker makes two attacks: one with its bite and one with its claws.
Bite. Melee Weapon Attack: +6 to hit, reach 5 ft., one target. Hit: 13 (2d8 + 4) piercing damage, and the target must make a DC 13 Constitution saving throw, taking 9 (2d8) poison damage on a failed save, or half as much damage on a successful one.
Claws. Melee Weapon Attack: +6 to hit, reach 10 ft., one target. Hit: 11 (2d6 + 4) slashing damage.
Mud Breath (Recharge 5-6). The stalker spits mud in a 30-foot cone. Each creature in that area must make a DC 13 Dexterity saving throw, taking 18 (4d8) bludgeoning damage on a failed save, or half as much damage on a successful one.`;
const DE = `Moorschleicher
Große Monstrosität, gesinnungslos
Rüstungsklasse 14 (natürliche Rüstung)
Trefferpunkte 68 (8W10+24)
Bewegungsrate 12 m, Klettern 9 m
STR GES KON INT WEI CHA
18 (+4) 12 (+1) 16 (+3) 3 (−4) 12 (+1) 6 (−2)
Fertigkeiten Heimlichkeit +5
Schadensimmunitäten Gift
Zustandsimmunitäten vergiftet
Sinne Dunkelsicht 18 m, passive Wahrnehmung 11
Herausforderungsgrad 1/2 (100 EP)
Aktionen
Biss. Nahkampfwaffenangriff: +6 auf Treffer, Reichweite 1,5 m, ein Ziel. Treffer: 13 (2W8+4) Stichschaden.
Reaktionen
Abtauchen. Wenn der Schleicher getroffen wird, taucht er 3 Meter weit weg.`;
describe('pasted statblock', () => {
  it('reads English', () => {
    const m = readMonster(EN)!;
    expect(m.missing).toEqual([]); expect(m.name).toBe('Marsh Stalker');
    expect(m.data).toMatchObject({ size: 'gross', type: 'Monstrosität', ac: 14, hp: 68, hitDice: '8d10+24', speed: { gehen: 12, klettern: 9 }, cr: 4, xp: 1100, resistances: ['kaelte'], skills: { wahrnehmung: 3, heimlichkeit: 5 } });
    expect(m.data.abilities).toEqual({ str: 18, dex: 12, con: 16, int: 3, wis: 12, cha: 6 });
    expect(m.data.traits?.map((t) => t.name)).toEqual(['Keen Smell']); expect(m.data.actions?.map((t) => t.name)).toEqual(['Multiattack', 'Bite', 'Claws', 'Mud Breath']);
    expect(m.data.actions![1]).toMatchObject({ attack: { bonus: 6, reach: 1.5 }, damage: [{ dice: '2d8+4', type: 'stich' }], save: { ability: 'con', dc: 13, half: true }, saveDamage: [{ dice: '2d8', type: 'gift' }] });
    expect(m.data.actions![3]).toMatchObject({ recharge: '5-6', area: { shape: 'kegel', size: 9 }, save: { ability: 'dex', dc: 13, half: true }, damage: [{ dice: '4d8', type: 'wucht' }] });
  });
  it('reads German', () => {
    const m = readMonster(DE)!;
    expect(m.data).toMatchObject({ size: 'gross', ac: 14, hp: 68, speed: { gehen: 12, klettern: 9 }, cr: 0.5, xp: 100, immunities: ['gift'], conditionImmunities: ['vergiftet'], senses: { dunkelsicht: 18, passiv: 11 } });
    expect(m.data.actions?.[0].damage).toEqual([{ dice: '2d8+4', type: 'stich' }]); expect(m.data.reactions?.[0].name).toBe('Abtauchen');
  });
  it('reads its own export and rejects junk', () => {
    const g = generateMonster({ cr: 2 });
    expect(readMonster(JSON.stringify({ format: 'hoellenfeuerclub-monster', name: g.name, data: g.data }))?.data).toEqual(g.data);
    expect(readMonster('{ kaputt')).toBeNull(); expect(readMonster('')).toBeNull();
  });
});
