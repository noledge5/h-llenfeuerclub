import { describe, expect, it } from 'vitest';
import * as L from '@/modules/kampf/logik';
import { deriveCharacter, longRest, takeDamage } from '@/modules/charaktere/regeln';
import { gestaltAus, verwandle, WILD, wildGrenzen, wildNein, zauberNein } from '@/modules/charaktere/gestaltRegeln';
import srd from '@/modules/bestiarium/srd.json';
import { figurMit, gespann, inGestalt, treffe, zieheMit, zurueck } from './gestalt';
import type { CharacterData, Combatant, CombatState, Entity, Token } from './types';

const tier = (name: string) => (srd as any[]).find((m) => m.name === name) as Entity<'monster'>;
const druide = (level: number, rules: '2014' | '2024', more: Partial<CharacterData> = {}): CharacterData => ({
  rules, species: 'Mensch', background: '', classes: [{ id: 'druide', name: 'Druide', level, hitDie: 8 }], xp: 0, abilities: { str: 8, dex: 14, con: 14, int: 12, wis: 18, cha: 10 },
  skills: { wahrnehmung: 1, naturkunde: 1 }, saves: ['int', 'wis'], languages: [], proficiencies: [], feats: [], features: [], hp: 27, maxHp: 33, tempHp: 0, hitDiceUsed: 0, deathSaves: { success: 0, fail: 0 }, exhaustion: 0, inspiration: false,
  conditions: [], concentration: 'Mondstrahl', slotsUsed: {}, resources: [{ id: WILD, name: 'Wilde Gestalt', max: 2, used: 0, per: 'kurz' }], spells: [], inventory: [], coins: { gm: 0, sm: 0, km: 0 }, speed: 9, ...more });
const wild = (d: CharacterData, name: string, auto = true) => verwandle(d, gestaltAus(tier(name), { art: 'wild', edition: d.rules as any, auto, temp: wildGrenzen(d)?.temp }));

describe('Tiergestalt nach 5.1', () => {
  const d = wild(druide(4, '2014'), 'Schwarzbär'), bär = tier('Schwarzbär').data;
  it('das Tier bringt seine TP mit, die eigenen warten', () => {
    expect([d.hp, d.maxHp]).toEqual([bär.hp, bär.hp]); expect(d.gestalt!.eigen).toMatchObject({ hp: 27, maxHp: 33 }); expect(d.resources[0].used).toBe(1);
  });
  it('überzähliger Schaden trifft den Menschen, Konzentration bleibt eine Probe', () => {
    const r = takeDamage(d, bär.hp + 5);
    expect(r.data).toMatchObject({ hp: 22, maxHp: 33, gestalt: null, concentration: 'Mondstrahl' }); expect(r.shape!.name).toBe('Schwarzbär'); expect(r.down).toBeFalsy(); expect(r.concentrationDc).toBe(Math.max(10, Math.floor((bär.hp + 5) / 2)));
  });
  it('so viel, dass auch der Mensch fällt oder stirbt', () => {
    expect(takeDamage(d, bär.hp + 27)).toMatchObject({ down: true, dead: false, data: { hp: 0, maxHp: 33, concentration: null } });
    expect(takeDamage(d, bär.hp + 27 + 33)).toMatchObject({ dead: true });
  });
  it('ohne Automatik wartet die Gestalt auf die Spielleitung und merkt sich den Rest', () => {
    const r = takeDamage(wild(druide(4, '2014'), 'Schwarzbär', false), bär.hp + 5);
    expect(r.down).toBeUndefined(); expect(r.data).toMatchObject({ hp: 0, gestalt: { ueber: 5 } }); expect(zurueck(r.data)).toMatchObject({ hp: 22, maxHp: 33 });
  });
  it('eine neue Gestalt über der alten verliert keine eigenen TP', () => { expect(wild(d, 'Wolf').gestalt!.eigen).toMatchObject({ hp: 27, maxHp: 33 }); });
  it('Körper vom Tier, Geist und Übung vom Druiden, der bessere Wert zählt', () => {
    const x = deriveCharacter({ data: d });
    expect(x.scores).toMatchObject({ str: bär.abilities.str, wis: 18 }); expect(x.ac).toBe(bär.ac); expect(x.saves.wis.value).toBe(6); expect(x.skills.wahrnehmung.value).toBe(Math.max(6, bär.skills?.wahrnehmung ?? 0));
    expect(x.attacks.map((a) => a.name)).toEqual((bär.actions ?? []).filter((a) => a.attack).map((a) => a.name)); expect(x.speeds!.klettern).toBeGreaterThan(0); expect(x.warnings[0]).toMatch(/nicht zaubern/);
  });
  it('lange Rast beendet sie, ein Fluch bleibt', () => {
    expect(longRest(d)).toMatchObject({ gestalt: null, hp: 33, maxHp: 33 });
    const f = verwandle(druide(4, '2014'), gestaltAus(tier('Schwarzbär'), { art: 'verwandlung', edition: '2014' })); expect(longRest({ ...f, hp: 3 })).toMatchObject({ hp: bär.hp, gestalt: { eigen: { hp: 33 } } });
  });
});
describe('Tiergestalt und Verwandlung nach 5.2', () => {
  it('eigene TP bleiben, dazu temporäre in Höhe der Druidenstufe', () => { const d = wild(druide(4, '2024'), 'Wolf'); expect(d).toMatchObject({ hp: 27, maxHp: 33, tempHp: 4 }); expect(takeDamage(d, 10).data).toMatchObject({ hp: 21, tempHp: 0, gestalt: { name: 'Wolf' } }); expect(takeDamage(d, 31)).toMatchObject({ down: true, data: { hp: 0, gestalt: null } }); });
  it('Verwandlung endet mit dem letzten temporären TP', () => {
    const d = verwandle(druide(4, '2024'), gestaltAus(tier('Wolf'), { art: 'verwandlung', edition: '2024' })), w = tier('Wolf').data;
    expect(d).toMatchObject({ hp: 27, tempHp: w.hp }); expect(d.resources[0].used).toBe(0); expect(takeDamage(d, w.hp - 1).data.gestalt).toBeTruthy(); expect(takeDamage(d, w.hp + 2).data).toMatchObject({ gestalt: null, hp: 25, tempHp: 0 });
    expect(deriveCharacter({ data: d }).scores.wis).toBe(w.abilities.wis);
  });
});
describe('Grenzen', () => {
  it('nach Stufe und Ausgabe', () => {
    expect(wildGrenzen(druide(1, '2024'))).toBeNull(); expect(wildGrenzen(druide(2, '2014'))).toMatchObject({ cr: 0.25, schwimmen: false, stunden: 1 }); expect(wildGrenzen(druide(8, '2024'))).toMatchObject({ cr: 1, fliegen: true, bekannt: 8 });
    const g = wildGrenzen(druide(4, '2014'))!; expect(wildNein(tier('Wolf'), g)).toBeNull(); expect(wildNein(tier('Adler'), g)).toMatch(/fliegt/); expect(wildNein(tier('Braunbär'), g)).toMatch(/HG/); expect(wildNein(tier('Goblin'), g)).toBe('kein Tier'); expect(wildNein(tier('Rattenschwarm'), g)).toBe('kein Tier'); expect(zauberNein(tier('Mammut'), 7)).toBeNull();
  });
});

const wer = (o: Partial<Combatant>): Combatant => ({ id: 'a', name: 'Anna', kind: 'character', entityId: 'held', side: 'held', initiative: 15, hp: 27, maxHp: 33, tempHp: 0, ac: 14, conditions: [], ...o });
const kampf = (...c: Combatant[]): CombatState => ({ status: 'laeuft', round: 1, turn: 0, combatants: c, log: [] });
const bär = (o = {}) => gestaltAus(tier('Schwarzbär'), { art: 'wild', edition: '2014', ...o });
describe('im Kampf', () => {
  it('RK, Tempo und TP wechseln und kommen zurück', () => {
    const s = L.verwandle(kampf(wer({ speed: 9 })), 'a', bär()).state, c = s.combatants[0]; expect(c).toMatchObject({ ac: tier('Schwarzbär').data.ac, hp: tier('Schwarzbär').data.hp });
    const r = L.schaden(s, 'a', c.hp + 3); expect(r.state.combatants[0]).toMatchObject({ hp: 24, maxHp: 33, ac: 14, speed: 9, gestalt: null }); expect(r.state.log.at(-1)!.text).toMatch(/verliert die Gestalt \(Schwarzbär\)/); expect(r.state.combatants[0].conditions).toEqual([]);
  });
  it('auch Gegner: der verwandelte Oger ist erst mit den eigenen TP besiegt', () => {
    const s = L.verwandle(kampf(wer({ id: 'o', name: 'Oger', kind: 'monster', side: 'gegner', hp: 59, maxHp: 59, ac: 11, resist: ['feuer'] })), 'o', gestaltAus(tier('Krabbe'), { art: 'verwandlung', edition: '2014' })).state;
    expect(s.combatants[0].resist).toBeUndefined(); const r = L.schaden(s, 'o', 10).state.combatants[0]; expect(r).toMatchObject({ maxHp: 59, ac: 11, resist: ['feuer'], gestalt: null }); expect(r.dead).toBeFalsy(); expect(r.hp).toBe(59 - 10 + tier('Krabbe').data.hp);
  });
  it('reißt die Konzentration ab, wird das Ende vorgeschlagen', () => {
    let s = L.verwandle(kampf(wer({}), wer({ id: 'z', name: 'Zara', entityId: 'z', initiative: 9 })), 'a', gestaltAus(tier('Wolf'), { art: 'verwandlung', edition: '2024', vonId: 'z' }), { id: 'z', zauber: 'Verwandlung' }).state;
    expect(s.combatants[1].concentration).toBe('Verwandlung'); expect(L.ohneHalt(s)).toHaveLength(0); s = L.setzeKonzentration(s, 'z', null).state; expect(L.ohneHalt(s).map((c) => c.id)).toEqual(['a']); expect(L.ohneHalt(L.loeseHalt(s, 'a'))).toHaveLength(0);
  });
  it('Bewusstlosigkeit beendet die Tiergestalt als Vorschlag', () => { const s = L.verwandle(kampf(wer({})), 'a', bär()).state; expect(L.setzeZustand(s, 'a', 'bewusstlos').hints.some((h) => h.art === 'gestalt')).toBe(true); expect(L.setzeZustand(s, 'a', 'vergiftet').hints.some((h) => h.art === 'gestalt')).toBe(false); });
  it('Begleiter bleiben hinter ihrem Menschen, auch wenn sich die Initiative ändert', () => {
    const hund = wer({ id: 'h', name: 'Hund', kind: 'npc', entityId: 'hund', side: 'verbuendet', begleiterVon: 'held', nach: true, dex: 9 }), s = kampf(...L.sortiert([hund, wer({ id: 'g', name: 'Goblin', entityId: 'g', side: 'gegner', dex: 20 }), wer({})]));
    expect(s.combatants.map((c) => c.id)).toEqual(['g', 'a', 'h']); expect(L.setzeInitiative(s, 'a', 3).combatants.map((c) => [c.id, c.initiative])).toEqual([['g', 15], ['a', 3], ['h', 3]]);
  });
});
describe('Figuren', () => {
  const t = (o: Partial<Token>): Token => ({ id: 't', x: 3.5, y: 3.5, size: 1, name: 'Anna', side: 'held', image: 'bild', vision: { range: 60, dark: 12 }, ...o });
  it('Größe und Bild wechseln, danach ist alles wie vorher', () => {
    const k = t({}), vor = structuredClone(k), g = inGestalt({ hp: 1, maxHp: 1, tempHp: 0 }, gestaltAus(tier('Braunbär'), { art: 'wild', edition: '2014', bild: 'pelz' })).gestalt;
    expect(figurMit(k, g)).toBe(true); expect(k).toMatchObject({ size: 2, image: 'pelz', x: 4, y: 4 }); expect(figurMit(k, g)).toBe(false); expect(figurMit(k, null)).toBe(true); expect(k).toMatchObject({ ...vor, figureId: null });
  });
  it('Reiterin und Pferd ziehen zusammen', () => {
    const l = [t({ id: 'r', reitet: 'p' }), t({ id: 'p', size: 2 }), t({ id: 'x', x: 9 })]; expect(gespann(l, 'r').map((k) => k.id)).toEqual(['p']); expect(gespann(l, 'x')).toEqual([]);
    l[1].x = 7; zieheMit(l, ['p']); expect(l[0].x).toBe(7); l[0].y = 1; zieheMit(l, ['r']); expect(l[1].y).toBe(1);
  });
  it('ohne Gestalt rechnet ein Treffer wie immer', () => { expect(treffe({ hp: 5, maxHp: 9, tempHp: 2 }, 4)).toEqual({ leib: { hp: 3, maxHp: 9, tempHp: 0 }, beendet: null, uebrig: 0, wartet: false }); });
});
