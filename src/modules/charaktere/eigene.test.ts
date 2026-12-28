import { beforeEach, describe, expect, it } from 'vitest';
import type { CharacterData, Entity } from '@/core/types';
import { buildCharacter, quickChoice } from './bauen';
import { backgroundData, classData, emptyClass, offered, OWN, parseGear, registerOwn, speciesData } from './daten/eigene';
import { CLASSES, classRule } from './daten/klassen';
import { BACKGROUNDS, SPECIES } from './daten/spezies';
import { withOwnRules } from './eigen';
import { applyLevelUp, applyRules, classesFor, deriveCharacter, levelUpInfo, spellListOf } from './regeln';

const e = (id: string, kind: string, name: string, data: any, more = {}) => ({ id, kind, name, summary: 'x', data, campaignId: 'k1', tags: [], links: [], ...more }) as unknown as Entity<any>;
const f = (level: number, name: string, more = {}) => ({ id: name, level, name, text: name, ...more });
const taenzer = (more = {}) => e('Kl_aSSe-01', 'class', 'Schattentänzer', { ...emptyClass(), hitDie: 10, features: [f(1, 'Schleier', { bonus: { ac: 1, initiative: 2 } }), f(2, 'Sprung', { uses: { max: 'pb', per: 'kurz' } })], resources: [{ id: 'sp', name: 'Schattenpunkte', count: { kind: 'tabelle', steps: [[2, 3], [5, 4]] }, per: 'lang', dice: '1d6' }], ...more });
const level = (d: CharacterData, n: number, id = 'Kl_aSSe-01') => { let x = d; for (let i = 0; i < n; i++) x = applyLevelUp(x, { classId: id, hpRoll: 6 }); return x; };
const hero = (classId: string) => buildCharacter(quickChoice(classId, '2024')).data as CharacterData;

describe('Eigene Klassen, Völker und Talente', () => {
  beforeEach(() => registerOwn([]));
  it('eine eigene Klasse spielt sich von Stufe 1 bis 5 wie jede andere', () => {
    registerOwn([taenzer()]); const d = hero('Kl_aSSe-01'), x = deriveCharacter({ data: d }), plain = deriveCharacter({ data: { ...d, features: [] } });
    expect(d.classes[0]).toMatchObject({ id: 'Kl_aSSe-01', name: 'Schattentänzer', hitDie: 10 }); expect(x.ac).toBe(plain.ac + 1); expect(x.initiative).toBe(plain.initiative + 2); expect(d.resources).toEqual([]);
    const five = level(d, 4); expect(five.classes[0].level).toBe(5); expect(five.resources).toEqual([expect.objectContaining({ name: 'Schattenpunkte', max: 4, used: 0 })]); expect(five.features.find((q) => q.name === 'Sprung')!.uses!.max).toBe(3);
  });
  it('Unterklassen gelten für eigene und für SRD-Klassen, verlangt wird nur, was es gibt', () => {
    registerOwn([taenzer()]); let d = level(hero('Kl_aSSe-01'), 1); expect(levelUpInfo(d, 'Kl_aSSe-01')!.needsSubclass).toBe(false);
    registerOwn([taenzer(), e('u1', 'class', 'Weg der Dämmerung', { own: true, parent: 'Kl_aSSe-01', features: [f(3, 'Dämmerlicht')] }), e('u2', 'class', 'Pfad der Glut', { own: true, parent: 'barbar', features: [f(3, 'Glutherz', { bonus: { 'abilityPlus:con': 2 } })] })]);
    const i = levelUpInfo(d, 'Kl_aSSe-01')!; expect(i.needsSubclass).toBe(true); expect(i.subclasses.map((s) => s.name)).toEqual(['Weg der Dämmerung']);
    d = applyLevelUp(d, { classId: 'Kl_aSSe-01', hpRoll: 6, subclass: 'Weg der Dämmerung', subclassId: 'u1' }); expect(d.features.some((q) => q.name === 'Dämmerlicht')).toBe(true);
    const b = level(hero('barbar'), 1, 'barbar'); expect(levelUpInfo(b, 'barbar')!.subclasses.map((s) => s.name)).toEqual(['Pfad des Berserkers', 'Pfad der Glut']);
    const g = applyLevelUp(b, { classId: 'barbar', hpRoll: 7, subclass: 'Pfad der Glut', subclassId: 'u2' }); expect(deriveCharacter({ data: g }).scores.con).toBe(b.abilities.con + 2);
  });
  it('leiht sich die Rechnungen einer SRD-Klasse, ohne mit ihr verwechselt zu werden', () => {
    registerOwn([taenzer({ like: 'schurke' })]); const d = level(hero('Kl_aSSe-01'), 2); expect(deriveCharacter({ data: d }).sneak).toBe('2d6'); expect(levelUpInfo(d, 'schurke')!.next).toBe(1); expect(levelUpInfo(d, 'Kl_aSSe-01')!.next).toBe(4);
  });
  it('Zauber kommen aus der gewählten Liste', () => {
    registerOwn([taenzer({ caster: { kind: 'voll', ability: 'cha', list: 'barde' } })]); const x = deriveCharacter({ data: level(hero('Kl_aSSe-01'), 2) }); expect(spellListOf('Kl_aSSe-01')).toBe('barde'); expect(x.casting[0]).toMatchObject({ ability: 'cha', maxLevel: 2 }); expect(x.slots.slice(0, 2)).toEqual([4, 2]);
  });
  it('Umbenennen und Ändern kommt im Bogen an, Verbrauchtes und Eigenes bleibt', () => {
    const v = { own: true, speed: 9, features: [f(1, 'Moorgang')] }; registerOwn([taenzer(), e('s1', 'species', 'Moorvolk', v), e('t1', 'feat', 'Zäh', { own: true, group: 'allgemein' })]);
    let d = level(hero('Kl_aSSe-01'), 1); d = applyRules({ ...d, speciesId: 's1', species: 'Moorvolk', feats: [{ id: 't1', name: 'Zäh', text: 'x' }], features: [...d.features, { id: 'eigen:1', name: 'Narbe', text: '' }] }); d.resources[0].used = 2;
    registerOwn([{ ...taenzer(), name: 'Nachttänzer' }, e('s1', 'species', 'Sumpfvolk', { ...v, speed: 9, features: [f(1, 'Moorgang', { bonus: { speed: 1.5 } })] }), e('t1', 'feat', 'Zäh wie Leder', { own: true, group: 'allgemein', bonus: { ac: 1 } })]);
    const n = withOwnRules(d); expect([n.species, n.classes[0].name, n.feats[0].name]).toEqual(['Sumpfvolk', 'Nachttänzer', 'Zäh wie Leder']); expect(n.resources[0].used).toBe(2); expect(n.features.some((q) => q.name === 'Narbe')).toBe(true); expect(deriveCharacter({ data: n }).speed).toBe(deriveCharacter({ data: d }).speed + 1.5); expect(withOwnRules(n)).toEqual(n);
  });
  it('jede SRD-Klasse taugt als Vorlage und rechnet danach gleich', () => {
    for (const ed of ['2024', '2014'] as const) for (const c of CLASSES) {
      registerOwn([e('kopie-1', 'class', `${c.name} neu`, classData(c, ed))]); const q = { ...quickChoice(c.id, ed) }, a = buildCharacter(q).data as CharacterData, b = buildCharacter({ ...q, classId: 'kopie-1' }).data as CharacterData, ka = deriveCharacter({ data: a }), kb = deriveCharacter({ data: b });
      expect([kb.ac, kb.initiative, kb.speed, kb.sneak, kb.rage, b.maxHp, b.resources.map((r) => [r.name, r.max])], `${c.name} ${ed}`).toEqual([ka.ac, ka.initiative, ka.speed, ka.sneak, ka.rage, a.maxHp, a.resources.map((r) => [r.name, r.max])]);
    }
  });
  it('Spezies und Hintergründe lassen sich kopieren, SRD-Klassen gehen immer vor', () => {
    registerOwn([...SPECIES.map((s) => e(`x-${s.id}`, 'species', s.name, speciesData(s))), ...BACKGROUNDS.map((b) => e(`x-${b.id}`, 'background', b.name, backgroundData(b))), e('falsch', 'class', 'Barbar', emptyClass())]);
    expect(OWN.species.length).toBe(SPECIES.length); expect(OWN.backgrounds.every((b) => b.packs[0].gear.length > 0)).toBe(true); expect(classRule('Barbar')!.id).toBe('barbar');
  });
  it('angeboten wird nur, was zur Kampagne gehört und nicht im Papierkorb liegt', () => {
    registerOwn([taenzer(), { ...taenzer(), id: 'b', campaignId: 'k2' }, { ...taenzer(), id: 'c', campaignId: null }, { ...taenzer(), id: 'd', deletedAt: 1 }]);
    expect(offered(OWN.classes, 'k1').map((c) => c.id)).toEqual(['Kl_aSSe-01', 'c']); expect(classRule('d')).toBeTruthy(); expect(classesFor('k1').length).toBe(CLASSES.length + 2);
    expect(parseGear('*Lederrüstung, 20 Pfeile')).toEqual([{ name: 'Lederrüstung', qty: 1, equipped: true }, { name: 'Pfeile', qty: 20, equipped: false }]);
  });
});
