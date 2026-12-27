import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import type { CharacterData } from '@/core/types';
import { CLASSES } from './daten/klassen';
import { BACKGROUNDS, FEATS, SPECIES } from './daten/spezies';
import { BUILTIN, itemKey } from './daten/ausruestung';
import { SKILLS } from '@/core/rules';
import { applyLevelUp, applyRules, autoDisadvantage, deriveCharacter, fixedHp, levelForXp, levelUpInfo, longRest, pointsSpent, shortRest, spellSlots, takeDamage } from './regeln';
import { quickBuild } from './bauen';

const hero = (data: Partial<CharacterData>, items: any[] = []) => { const e = draftEntity('character', { name: 'Test', data }); return { d: e.data, x: deriveCharacter(e, items) }; };
const cls = (id: string, level = 1, subclass?: string) => { const c = CLASSES.find((k) => k.id === id)!; return { id, name: c.name, level, hitDie: c.hitDie, subclass }; };
const ab = (str = 10, dex = 10, con = 10, int = 10, wis = 10, cha = 10) => ({ str, dex, con, int, wis, cha });
const inv = (...names: string[]) => names.map((name, i) => ({ id: `i${i}`, name, qty: 1, equipped: true }));
const sum = (s: number[]) => s.filter(Boolean).join(',');

describe('Zahlen', () => {
  it('Stufe aus Erfahrung', () => { expect([0, 299, 300, 6500, 355000].map(levelForXp)).toEqual([1, 1, 2, 5, 20]); });
  it('Punktekauf', () => { expect(pointsSpent(ab(15, 15, 15, 8, 8, 8))).toBe(27); });
  it('Zauberplätze', () => {
    expect(sum(spellSlots([cls('magier', 5)], '2024').slots)).toBe('4,3,2');
    expect(sum(spellSlots([cls('paladin', 1)], '2024').slots)).toBe('2');
    expect(sum(spellSlots([cls('paladin', 1)], '2014').slots)).toBe('');
    expect(sum(spellSlots([cls('paladin', 5)], '2014').slots)).toBe('4,2');
    expect(sum(spellSlots([cls('magier', 3), cls('paladin', 3)], '2024').slots)).toBe('4,3,2');
    expect(sum(spellSlots([cls('magier', 3), cls('paladin', 3)], '2014').slots)).toBe('4,3');
    expect(spellSlots([cls('hexenmeister', 5)], '2024').pact).toEqual({ count: 2, level: 3 });
    expect(spellSlots([cls('hexenmeister', 20)], '2024').pact).toEqual({ count: 4, level: 5 });
    expect(sum(spellSlots([cls('magier', 20)], '2024').slots)).toBe('4,3,3,3,3,2,2,1,1');
  });
  it('Trefferpunkte', () => {
    expect(fixedHp(hero({ classes: [cls('kaempfer', 3)], abilities: ab(10, 10, 14) }).d)).toBe(12 + 8 + 8);
    expect(fixedHp(hero({ classes: [cls('magier', 2)], species: 'zwerg', abilities: ab(10, 10, 10) }).d)).toBe(6 + 4 + 2);
  });
});
describe('Rüstungsklasse', () => {
  it('Rüstungen, Schild und ungerüstet', () => {
    expect(hero({ classes: [cls('kaempfer')], abilities: ab(16, 16), inventory: inv('Kettenrüstung', 'Schild') }).x.ac).toBe(18);
    expect(hero({ classes: [cls('kaempfer')], abilities: ab(10, 18), inventory: inv('Schuppenpanzer') }).x.ac).toBe(16);
    expect(hero({ classes: [cls('schurke')], abilities: ab(10, 16), inventory: inv('Lederrüstung') }).x.ac).toBe(14);
    expect(hero({ classes: [cls('barbar')], abilities: ab(16, 14, 16), inventory: inv('Schild') }).x.ac).toBe(17);
    expect(hero({ classes: [cls('moench')], abilities: ab(10, 16, 10, 10, 14) }).x.ac).toBe(15);
    expect(hero({ classes: [cls('moench')], abilities: ab(10, 16, 10, 10, 14), inventory: inv('Schild') }).x.ac).toBe(15);
  });
  it('magische Gegenstände zählen nur angelegt und eingestimmt', () => {
    const ring = draftEntity('item', { id: 'ring', name: 'Schutzring', data: { category: 'schmuck', attunement: true, bonus: { ac: 1, saves: 1 } } });
    const e = { id: 'a', itemId: 'ring', name: 'Schutzring', qty: 1, equipped: true };
    expect(hero({ inventory: [e] }, [ring]).x.ac).toBe(10);
    const on = hero({ inventory: [{ ...e, attuned: true }] }, [ring]).x;
    expect([on.ac, on.saves.str.value]).toEqual([11, 1]);
  });
});
describe('Proben und Angriffe', () => {
  it('Übung, Expertise, Alleskönner', () => {
    const { x } = hero({ classes: [cls('barde', 5)], abilities: ab(10, 14, 10, 10, 12, 16), skills: { heimlichkeit: 2, wahrnehmung: 1 }, saves: ['dex', 'cha'] });
    expect([x.pb, x.skills.heimlichkeit.value, x.passive, x.skills.athletik.value, x.saves.cha.value]).toEqual([3, 8, 14, 1, 6]);
  });
  it('Finesse, Fernkampf, Vielseitig, Übung', () => {
    const { x } = hero({ classes: [cls('schurke')], abilities: ab(8, 16), inventory: inv('Kurzschwert', 'Kurzbogen', 'Zweihandaxt') });
    expect(x.attacks.map((a) => [a.bonus, a.damage])).toEqual([[5, '1d6+3'], [5, '1d6+3'], [-1, '1d12-1'], [1, '0']]);
    expect(x.sneak).toBe('1d6');
    expect(hero({ classes: [cls('kaempfer')], abilities: ab(16), inventory: inv('Langschwert') }).x.attacks[0].versatile).toBe('1d10+3');
    expect(hero({ classes: [cls('kaempfer')], abilities: ab(10, 16), feats: [{ name: 'Bogenschießen' }], inventory: inv('Langbogen') }).x.attacks[0].bonus).toBe(7);
  });
  it('magische Waffe', () => {
    const w = draftEntity('item', { id: 'w', name: 'Langschwert +1', data: { category: 'waffe', bonus: { attack: 1, damage: 1 }, weapon: BUILTIN.get('langschwert')!.weapon } });
    const a = hero({ classes: [cls('kaempfer')], abilities: ab(16), inventory: [{ id: 'x', itemId: 'w', name: w.name, qty: 1, equipped: true }] }, [w]).x.attacks[0];
    expect([a.bonus, a.damage]).toEqual([6, '1d8+4']);
  });
  it('Mönch schlägt mit Geschicklichkeit', () => { const a = hero({ classes: [cls('moench', 5)], abilities: ab(10, 16) }).x.attacks[0]; expect([a.bonus, a.damage]).toEqual([6, '1d8+3']); });
  it('Zauber-SG', () => { const c = hero({ classes: [cls('magier', 5)], abilities: ab(10, 10, 10, 18) }).x.casting[0]; expect([c.dc, c.attack, c.cantrips, c.prepared, c.maxLevel]).toEqual([15, 7, 4, 9, 3]); });
  it('Göttliche Ordnung', () => {
    const k = (order: string) => hero({ classes: [cls('kleriker')], abilities: ab(16, 10, 10, 10, 16), order, inventory: inv('Kettenrüstung') }).x;
    expect([k('schutz').warnings.length, k('magie').warnings.length, k('magie').skills.religion.value, k('magie').casting[0].cantrips]).toEqual([0, 1, 3, 4]);
  });
  it('Traglast und Erschöpfung', () => {
    const { x } = hero({ exhaustion: 2, abilities: ab(10), inventory: [{ id: 'a', name: 'Steine', qty: 4, weight: 20 }] });
    expect([x.capacity, x.overloaded, x.d20, x.speed]).toEqual([75, true, -4, 6]);
    expect(hero({ rules: '2014', exhaustion: 2 }).x.speed).toBe(4.5);
    expect(autoDisadvantage(hero({ rules: '2014', exhaustion: 1 }).d, 'probe', 'athletik', new Map())).toBe('erschöpft');
  });
});
describe('Verlauf', () => {
  it('Schaden, Konzentration, Tod', () => {
    const { d } = hero({ hp: 20, maxHp: 20, tempHp: 5, concentration: 'Segnen' });
    const a = takeDamage(d, 27 - 3); expect([a.data.hp, a.data.tempHp, a.concentrationDc]).toEqual([1, 0, 12]);
    expect(takeDamage(d, 25)).toMatchObject({ down: true, dead: false }); expect(takeDamage(d, 45).dead).toBe(true);
    expect(takeDamage({ ...d, hp: 0, tempHp: 0 }, 3, true).data.deathSaves.fail).toBe(2);
  });
  it('Rasten', () => {
    const d = applyRules(hero({ classes: [cls('kleriker', 6)], hp: 5, maxHp: 40, hitDiceUsed: 4, slotsUsed: { 1: 3 }, exhaustion: 1 }).d);
    d.resources[0].used = 3;
    expect(shortRest(d, 1, 8)).toMatchObject({ hp: 13, hitDiceUsed: 5, slotsUsed: { 1: 3 }, resources: [{ used: 2 }] });
    expect(longRest(d)).toMatchObject({ hp: 40, hitDiceUsed: 0, slotsUsed: {}, exhaustion: 0, resources: [{ used: 0 }] });
    expect(longRest({ ...d, rules: '2014' }).hitDiceUsed).toBe(1);
  });
  it('Aufstieg mit Attributsverbesserung und Unterklasse', () => {
    const d = applyRules(hero({ classes: [cls('kaempfer', 2)], abilities: ab(16, 10, 15), hp: 20, maxHp: 20 }).d);
    expect(levelUpInfo(d, 'kaempfer')!.needsSubclass).toBe(true);
    const l3 = applyLevelUp(d, { classId: 'kaempfer', hpRoll: 6, subclass: 'Champion' });
    expect(l3.maxHp).toBe(28); expect(l3.features.some((f) => f.name === 'Bemerkenswerter Athlet')).toBe(true);
    const l4 = applyLevelUp(l3, { classId: 'kaempfer', hpRoll: 6, asi: { con: 1, str: 1 } });
    expect(l4.maxHp).toBe(28 + 9 + 3); expect(l4.classes[0].level).toBe(4);
    const multi = applyLevelUp(l4, { classId: 'magier', hpRoll: 4 });
    expect(multi.classes.map((c) => [c.id, c.level])).toEqual([['kaempfer', 4], ['magier', 1]]);
  });
});
describe('Regeldaten', () => {
  const skill = new Set(SKILLS.map((s) => s.id));
  it('verweisen auf vorhandene Fertigkeiten und Talente', () => {
    for (const c of CLASSES) { for (const s of [...c.skills, ...c.quick.skills]) expect(skill.has(s), s).toBe(true); for (const s of c.quick.skills) expect(c.skills).toContain(s); expect([...c.array].sort()).toEqual([10, 12, 13, 14, 15, 8]); }
    for (const b of BACKGROUNDS) { b.skills.forEach((s) => expect(skill.has(s)).toBe(true)); if (b.feat) expect(FEATS.some((f) => f.id === b.feat)).toBe(true); }
    for (const c of CLASSES) { expect(SPECIES.find((s) => s.id === c.quick.species)?.edition).toBe('2024'); expect(SPECIES.find((s) => s.id === c.quick.species2014)?.edition).toBe('2014'); }
  });
  it('angelegte Startausrüstung ist bekannt', () => { for (const c of CLASSES) for (const p of [...c.packs[2024], ...c.packs[2014]]) for (const g of p.gear) if (g.equipped) expect(BUILTIN.has(itemKey(g.name)), g.name).toBe(true); });
  it('Schnellstart ergibt für jede Klasse eine vollständige Figur', () => {
    for (const ed of ['2024', '2014'] as const) for (const c of CLASSES) {
      const b = quickBuild(c.id, ed), x = deriveCharacter({ data: b.data as CharacterData });
      expect(b.data!.hp, c.id).toBeGreaterThan(5); expect(x.ac, c.id).toBeGreaterThan(10); expect(Math.max(...x.attacks.map((a) => a.bonus)), c.id).toBeGreaterThanOrEqual(1); expect(x.warnings, `${c.id} ${ed}`).toEqual([]);
      const picked = Object.values(b.data!.skills!).filter((v) => v >= 1).length; expect(picked, `${c.id} ${ed}`).toBeGreaterThanOrEqual(c.skillCount + 2);
      if (x.casting.length) expect(b.data!.spells!.filter((s) => s.level === 0).length, c.id).toBeGreaterThanOrEqual(x.casting[0].cantrips);
    }
  });
});
