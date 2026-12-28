import { describe, expect, it } from 'vitest';
import { deriveCharacter } from '@/modules/charaktere/regeln';
import { EMPTY, eulenbachEntities } from './index';
import { findStand } from './helfer';
import { applyStand, asPlayed, readStand, summary } from './spielstand';

const file = (ls: Record<string, unknown>, blobs: unknown[] = []) => JSON.stringify({ app: 'eulenbach-dm-helfer', v: 2, saved: '2026-12-01T18:00:00.000Z', ls: Object.fromEntries(Object.entries(ls).map(([k, v]) => [`eulenbach3-${k}`, JSON.stringify(v)])), blobs });
const FULL = file({
  roster: { on: true, list: [{ cls: 'magierin', sp: 'gnomin', pack: 'A' }, { cls: 'magierin', sp: 'elfin', pack: 'B' }, { cls: 'paladinin', sp: 'mensch', pack: 'A' }] },
  players: { 'Magierin 1': { player: 'Kim', hero: 'Funkel' }, Paladinin: { player: 'Alex', hero: 'Ronja', g: 'f' } },
  inv: { Paladinin: { gold: 31, items: ['Kettenpanzer', 'Schild', 'Langschwert', 'Trank der Heilung', 'Silberspiegel (10 GM)'] } },
  scene: 5, clues: { spuren: true, pip: true, schuh: false, damm: true }, check: { 0: true, 2: true }, twin: true,
  notes: { 1: { sum: 'Das Fest wurde überfallen.', fb: 'Mehr Kämpfe!' } }, log: ['<b>alt</b>', { t: 1764612000000, s: '1', x: 'Kampf gewonnen' }],
  combat: { active: true, name: 'Halle', list: [{ name: 'Paladinin', hero: true, hp: 3 }], lantern: { max: 4, out: 2 } },
});

describe('save of the old helper', () => {
  it('refuses anything else with a clear sentence', () => { for (const t of ['', '{}', '[]', 'null', '{"app":"x"}']) expect(() => readStand(t)).toThrow(/keine Projektdatei/); });
  it('takes a broken save without falling over', () => {
    const s = readStand(JSON.stringify({ app: 'eulenbach-dm-helfer', ls: { 'eulenbach3-roster': '{kaputt', 'eulenbach3-scene': '"x"', 'eulenbach3-inv': '{"Bardin":{"gold":"viel","items":[1,null]}}' }, blobs: [{ data: 'https://böse' }, null] }));
    expect(s.heroes).toHaveLength(5); expect(s.scene).toBe(0); expect(s.media).toEqual([]); expect(s.heroes[3].gold).toBe(10);
  });
  it('knows group, names, gear, gold and points', () => {
    const s = readStand(FULL), rows = applyStand(eulenbachEntities(), s, EMPTY), heroes = rows.filter((e) => e.kind === 'character');
    expect(heroes.map((h) => [h.name, h.data.player])).toEqual([['Funkel', 'Kim'], ['Magierin 2', undefined], ['Ronja', 'Alex']]);
    const r = heroes[2]; expect(r.data.coins.gm).toBe(31); expect(r.data.hp).toBe(3); expect(r.data.inventory.map((i: any) => i.name)).toContain('Silberspiegel (10 GM)'); expect(deriveCharacter(r as any).ac).toBe(18);
    expect(rows.find((e) => e.kind === 'campaign')!.data.party).toEqual(heroes.map((h) => h.id));
  });
  it('knows where the group stands', () => {
    const rows = applyStand(eulenbachEntities(), readStand(FULL), EMPTY), by = new Map(rows.map((e) => [e.id, e]));
    expect(by.get('eul-kampagne')!.data.currentSceneId).toBe('eul-szene-5'); expect([0, 4, 5, 6].map((n) => by.get(`eul-szene-${n}`)!.data.done)).toEqual([true, true, false, false]);
    expect(by.get('eul-szene-2')!.data.checklist.filter((c: any) => c.done).map((c: any) => c.id)).toEqual(['spuren', 'pip']);
    expect(by.get('eul-kampf-fest')!.data.foes.map((f: any) => f.count)).toEqual([2, 2]); expect(by.get('eul-kampf-finale')!.data.foes.map((f: any) => f.count)).toEqual([1, 2]);
    expect(by.get('eul-tracker-laterne')!.data).toMatchObject({ value: 2, max: 4 }); expect(by.get('eul-aufgabe-2')!.data.done).toBe(true);
    expect(by.get('eul-sitzung-1')!.data).toMatchObject({ status: 'fertig', recap: 'Das Fest wurde überfallen.', participants: ['Kim', 'Alex'] });
    const note = by.get('eul-notiz-sitzung-1')!; expect(note.body).toContain('Mehr Kämpfe!'); expect(note.body).toContain('Kampf gewonnen'); expect(note.body).not.toContain('alt'); expect(note.visibility).not.toBe('players');
    expect(new Set(rows.map((e) => e.id)).size).toBe(rows.length);
  });
  it('says what comes along and what does not', () => { const t = summary(readStand(FULL), 'Snirk'); expect(t.yes.join(' ')).toMatch(/Snirk.*3 gefundene Hinweise.*3 Heldinnen/); expect(t.no[0]).toContain('Halle'); });
  it('an untouched save gives the untouched adventure', () => {
    const a = eulenbachEntities(EMPTY, 1), b = applyStand(eulenbachEntities(EMPTY, 1), readStand(file({})), EMPTY);
    expect(b.map((e) => e.id).sort()).toEqual(a.map((e) => e.id).sort()); expect(b.find((e) => e.id === 'eul-szene-1')!.data.done).toBe(false);
  });
  it('a hero comes as a hero, a heroine as a heroine', () => {
    const s = readStand(file({ players: { Bardin: { hero: 'Lio', g: 'm' }, Kämpferin: { g: 'm' }, Magierin: { hero: 'Mira', g: 'f' } } })), rows = applyStand(eulenbachEntities(), s, EMPTY), by = (n: string) => rows.find((e) => e.kind === 'character' && e.name === n)!;
    expect(s.heroes.map((h) => asPlayed(h).role)).toEqual(['Kämpfer', 'Schurkin', 'Magierin', 'Barde', 'Waldläuferin']);
    expect(by('Lio').data.classes[0].name).toBe('Barde'); expect(by('Lio').summary).toMatch(/^Mensch · Akolyth ·/); expect(by('Kämpfer').summary).toMatch(/^Zwerg · Soldat ·/); expect(by('Kämpfer').body).toContain('- Zwerg:');
    expect(by('Mira').data.classes[0].name).toBe('Magierin'); expect(by('Kämpfer').data.background).toBe('Soldat');
    const look = (n: string) => rows.find((e) => e.id === by(n).data.figureId)!.data.design; expect(['zopf', 'zoepfe', 'pferd', 'dutt', 'bob']).not.toContain(look('Lio').frisur); expect(look('Lio').koerper).toBe('sportlich'); expect(look('Mira').koerper).toBe('schmal');
  });
  it('finds the group of the helper in the same browser, but not an empty helper', () => {
    const ls = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`eulenbach3-${k}`, JSON.stringify(v)]));
    expect(findStand({})).toBeNull(); expect(findStand(ls({ view: 'spielen', scene: 0, pv: false, players: {} }))).toBeNull(); expect(findStand({ 'eulenbach3-roster': '{kaputt' })).toBeNull();
    expect(findStand(ls({ players: { Bardin: { hero: 'Lio' } } }))?.heroes.map((h) => h.given)).toContain('Lio'); expect(findStand(ls({ players: { Bardin: { hero: 'Bardin' } } }))).not.toBeNull();
    expect(findStand(ls({ roster: { on: true, list: [{ cls: 'magierin', sp: 'gnomin', pack: 'A' }] } }))?.heroes).toHaveLength(1); expect(findStand(ls({ scene: 3 }))).not.toBeNull();
  });
  it('names survive a change of the group', () => {
    const one = readStand(file({ roster: { on: true, list: [{ cls: 'magierin', sp: 'gnomin', pack: 'A' }, { cls: 'magierin', sp: 'elfin', pack: 'A' }, { cls: 'schurkin', sp: 'mensch', pack: 'A' }] }, players: { Magierin: { hero: 'Mira', player: 'Kim' }, 'Schurkin 2': { hero: 'Fips', g: 'm' }, Bardin: { hero: 'Lio', g: 'm' }, Kämpferin: { hero: ' ' } } }));
    expect(one.heroes.map((h) => [asPlayed(h).name, h.player])).toEqual([['Mira', 'Kim'], ['Magierin 2', undefined], ['Fips', undefined]]); expect(asPlayed(one.heroes[2]).role).toBe('Schurke');
    expect(one.lost).toEqual([{ role: 'Barde', given: 'Lio', player: undefined }]);
    const taken = readStand(file({ roster: { on: true, list: [{ cls: 'magierin', sp: 'gnomin', pack: 'A' }] }, players: { Magierin: { hero: 'Mira' }, 'Magierin 1': { hero: 'Alt' } } }));
    expect(taken.heroes[0].given).toBe('Mira'); expect(taken.lost.map((l) => l.given)).toEqual(['Alt']);
  });
});
