import { describe, expect, it } from 'vitest';
import { DAY } from '@/core/clock';
import { draftEntity } from '@/core/db';
import type { Entity, LogEntry } from '@/core/types';
import { lastSeen, openFile, sentences } from './akte';
import { ask, buildIndex, marked } from './fragen';
import { check, patienceOf, returning, RULES } from './pruefen';
import { weave } from './weben';

const NOW = 1000 * DAY, H = 3_600_000, T0 = 1_700_000_000_000;
const make = (kind: any, id: string, name: string, data: any = {}, rest: any = {}) => draftEntity(kind, { id, name, campaignId: 'c', data, createdAt: T0 - H, updatedAt: T0 - H, ...rest }) as Entity<any>;
const camp = (data: any = {}) => make('campaign', 'c', 'Test', { time: NOW, party: [], ...data }) as Entity<'campaign'>;
const evening = (n: number, recap = '', data: any = {}) => make('session', `s${n}`, `Abend ${n}`, { number: n, status: 'fertig', date: T0 + n * 24 * H, startedAt: T0 + n * 24 * H, endedAt: T0 + n * 24 * H + 4 * H, recap, sceneIds: [], ...data }, { visibility: 'players' });
const goal = (text: string, done = false, optional = false) => ({ id: text, text, done, optional });
const file = (rows: Entity<any>[], log: LogEntry[] = [], c = camp()) => openFile(c, [c, ...rows], log);
const rules = (rows: Entity<any>[], o = {}, log: LogEntry[] = [], c = camp()) => check(file(rows, log, c), o);
const only = (rows: Entity<any>[], rule: string, c?: any) => rules(rows, {}, [], c).filter((x) => x.rule === rule);

describe('names in free text', () => {
  const f = file([make('npc', 'h', 'Hedwig Krugbrecht'), make('npc', 'b', 'Bruder Anselm'), make('npc', 't1', 'Tom Alt'), make('npc', 't2', 'Tom Jung'), make('npc', 'g', 'Goldene Hand', { nickname: 'die Füchsin' }), make('place', 'r', 'Rabengrund')]);
  const ids = (s: string) => [...f.mentions(s)].sort();
  it('finds links, full names, first names, nicknames and the genitive', () => {
    expect(ids('Bei [[Hedwig Krugbrecht|der Wirtin]] in [[Rabengrund]].')).toEqual(['h', 'r']);
    expect(ids('Hedwigs Suppe, Anselms Brief und die Füchsin in Rabengrund')).toEqual(['b', 'g', 'h', 'r']);
  });
  it('never guesses: shared first names, titles, parts of words', () => { expect(ids('Tom kam. Ein Bruder sprach. Rabengrunder Käse. Alt und jung.')).toEqual([]); expect(ids('Tom Jung kam')).toEqual(['t2']); });
  it('cuts sentences without markdown', () => expect(sentences('**Offen:** Wer war das? [[A|Anna]] ging.\n- Punkt')).toEqual(['Offen: Wer war das?', 'Anna ging.', 'Punkt']));
});

describe('appearances', () => {
  it('reads recaps, played scenes and the log of the evening, but not what is only planned', () => {
    const rows = [make('npc', 'a', 'Anna'), make('npc', 'b', 'Bert'), make('npc', 'd', 'Dora'), make('npc', 'e', 'Emil'), make('scene', 'x', 'Markt', { npcIds: ['b'], done: true }), make('scene', 'y', 'Turm', { npcIds: ['e'], done: false }), evening(1, 'Anna lacht.', { sceneIds: ['x', 'y'] }), evening(2), make('session', 's3', 'Abend 3', { number: 3, status: 'geplant', sceneIds: ['y'] })];
    const f = file(rows, [{ at: T0 + 48 * H + 5, campaignId: 'c', type: 'note.logged', payload: { text: 'Dora lügt' } } as any]);
    expect(['a', 'b', 'd', 'e'].map((i) => lastSeen(f, i))).toEqual([0, 0, 1, -1]); expect(f.seen.get('e')).toMatchObject([{ col: 2, how: 'geplant' }]); expect(returning(f).map((r) => r.npc.id)).toEqual(['e']);
  });
});

describe('contradictions', () => {
  it('the dead give no orders, stand in no coming scene and lead nobody', () => {
    const rows = [make('npc', 'a', 'Anna', { status: 'tot' }), make('quest', 'q', 'Auftrag', { status: 'aktiv', giverId: 'a', goals: [] }), make('quest', 'q2', 'Alt', { status: 'erledigt', giverId: 'a', goals: [] }), make('scene', 'x', 'Markt', { npcIds: ['a'], done: false }), make('scene', 'z', 'Früher', { npcIds: ['a'], done: true }), make('faction', 'f', 'Gilde', { leaderId: 'a' }), make('shop', 'l', 'Laden', { ownerId: 'a' })];
    expect(only(rows, 'tot').map((x) => x.ids[1]).sort()).toEqual(['f', 'l', 'q', 'x']); rows[0].data.status = 'lebt'; expect(only(rows, 'tot')).toEqual([]);
  });
  it('two places at once counts only when neither lies in the other', () => {
    const place = [make('place', 'land', 'Land'), make('place', 'dorf', 'Dorf', { parentId: 'land' }), make('place', 'haus', 'Haus', { parentId: 'dorf' }), make('place', 'burg', 'Burg', { parentId: 'land' })], plan = make('session', 's1', 'Bald', { number: 1, status: 'geplant', sceneIds: ['x'] });
    const at = (scene: string, home: string, schedule: any[] = []) => only([...place, plan, make('npc', 'a', 'Anna', { placeId: home, schedule }), make('scene', 'x', 'Szene', { placeId: scene, npcIds: ['a'], done: false })], 'ort').length;
    expect([at('burg', 'haus'), at('dorf', 'haus'), at('haus', 'dorf'), at('burg', 'haus', [{ from: 8, to: 12, placeId: 'burg' }])]).toEqual([1, 0, 0, 0]);
  });
  it('deadlines: over, soon, far away', () => {
    const q = (id: string, d: number) => make('quest', id, id, { status: 'offen', goals: [], deadline: NOW + d }), r = rules([q('alt', -DAY), q('bald', DAY), q('fern', 30 * DAY)]);
    expect(r.filter((x) => x.rule === 'frist').map((x) => x.ids[0])).toEqual(['alt']); expect(r.filter((x) => x.rule === 'eilig').map((x) => x.ids[0])).toEqual(['bald']);
  });
  it('quest state against its goals', () => { expect(only([make('quest', 'q', 'Fertig', { status: 'aktiv', goals: [goal('a', true), goal('b', false, true)] })], 'fertig')).toHaveLength(1); expect(only([make('quest', 'q', 'Halb', { status: 'erledigt', goals: [goal('a')] })], 'fertig')[0].text).toContain('„a“'); expect(only([make('quest', 'q', 'Leer', { status: 'aktiv', goals: [] })], 'fertig')).toEqual([]); });
  it('events in the wrong order', () => { const e = (id: string, d: any) => make('event', id, id, { type: 'geplant', done: false, ...d }); const r = only([e('spaet', { time: NOW - DAY }), e('vor', { time: NOW + DAY, done: true }), e('dreht', { time: NOW + 5 * DAY, endTime: NOW + 2 * DAY }), e('gut', { time: NOW + DAY })], 'zeit'); expect(r.map((x) => x.ids[0]).sort()).toEqual(['dreht', 'spaet', 'vor']); expect(r.find((x) => x.ids[0] === 'spaet')!.remedy).toMatchObject({ do: 'geschehen' }); });
  it('points to the trash and to double names', () => { const lost = { ...make('npc', 'a', 'Anna'), deletedAt: 5 }; expect(only([lost, make('quest', 'q', 'Auftrag', { status: 'offen', giverId: 'a', goals: [] })], 'leer')[0]).toMatchObject({ ids: ['q', 'a'], remedy: { do: 'zurueckholen', id: 'a' } }); expect(only([make('npc', 'a', 'Anna'), make('npc', 'b', 'anna')], 'doppelt')).toHaveLength(1); });
  it('a unique item in two bags', () => { const it0 = (rarity: string) => [make('item', 'i', 'Krone', { rarity }), ...['x', 'y'].map((c) => make('character', c, c, { inventory: [{ id: c, itemId: 'i', name: 'Krone', qty: 1 }] }))]; expect(only(it0('artefakt'), 'doppelt')).toHaveLength(1); expect(only(it0('gewoehnlich'), 'doppelt')).toEqual([]); });
  it('secrets the group has met already', () => { const rows = (v: string) => [make('npc', 'a', 'Anna', {}, { visibility: v }), evening(1, 'Sie treffen [[Anna]].')]; expect(only(rows('dm'), 'bekannt')[0].remedy).toMatchObject({ do: 'bekannt', id: 'a' }); expect(only(rows('players'), 'bekannt')).toEqual([]); });
});

describe('loose threads', () => {
  const four = [1, 2, 3, 4].map((n) => evening(n));
  it('quests that lie around, but not fresh ones', () => { const q = (at: number) => make('quest', 'q', 'Auftrag', { status: 'offen', goals: [goal('Los')] }, { createdAt: at, updatedAt: at }); expect(only([...four, q(T0)], 'liegt')[0].title).toContain('vier Sitzungen'); expect(only([...four, q(T0 + 90 * H)], 'liegt')).toEqual([]); });
  it('open points, consequences and handouts of played scenes', () => {
    const r = rules([make('scene', 'x', 'Markt', { done: true, consequence: 'Tobin hilft.', next: [{ to: 'y' }], checklist: [{ id: '1', text: 'Oda fragen', done: false }, { id: '2', text: 'Weg', done: true }] }), make('scene', 'y', 'Turm', { done: false }), make('handout', 'h', 'Brief', {}, { links: [{ to: 'x', rel: 'Szene' }] })]);
    expect(r.map((x) => x.rule).sort()).toEqual(['folge', 'handout', 'punkt']); expect(r.find((x) => x.rule === 'punkt')!.remedy).toMatchObject({ do: 'abhaken', item: '1' });
  });
  it('promises and open questions keep their source', () => {
    const r = rules([make('npc', 'a', 'Anna', { memories: [{ id: 'm', time: 1, text: 'Sie haben mir versprochen, zurückzukommen.' }, { id: 'n', time: 2, text: 'Ein vielversprechender Abend.' }] }), evening(1, 'Alles gut.\n\n**Offen geblieben:** wer hat das Licht gelöscht?')]);
    expect(r.filter((x) => x.rule === 'versprechen').map((x) => x.quote!.from)).toEqual(['Anna erinnert sich']); expect(r.find((x) => x.rule === 'frage')).toMatchObject({ title: 'Wer hat das Licht gelöscht?', quote: { from: 'Bericht zu Sitzung 1' } });
  });
  it('debts and trackers', () => { const c = camp({ accounts: [{ id: 'k', name: 'Vorschuss', kind: 'schuld', amount: 50, due: 990 }] }); expect(only([], 'versprechen', c)[0]).toMatchObject({ kind: 'widerspruch', weight: 3 }); expect(only([make('tracker', 't', 'Ritual', { value: 5, max: 8, thresholds: [{ at: 4, text: 'Es bebt' }, { at: 6, text: 'Es brennt' }] })], 'stufe').map((x) => x.title)).toEqual(['Es bebt']); });
});

describe('lost from sight', () => {
  const rows = [make('npc', 'a', 'Anna'), make('npc', 'b', 'Bert', { status: 'tot' }), make('npc', 'n', 'Nie', {}, { visibility: 'players' }), make('npc', 'x', 'Geheim'), evening(1, 'Anna und Bert.'), evening(2), evening(3)];
  it('tells who is missing, never the dead and never the secret ones', () => expect(rules(rows).filter((x) => x.kind === 'vergessen').map((x) => [x.rule, x.ids[0]])).toEqual([['lange', 'a'], ['nie', 'n']]));
  it('the patience grows with the campaign and can be chosen', () => { expect(patienceOf(file(rows))).toBe(2); expect(patienceOf(file([1, 2, 3, 4, 5].map((n) => evening(n))))).toBe(3); expect(rules(rows, { patience: 5 }).filter((x) => x.rule === 'lange')).toEqual([]); });
});

describe('putting away and switching off', () => {
  const rows = () => [make('npc', 'a', 'Anna'), evening(1, 'Anna kommt.'), evening(2), evening(3)];
  it('the same reason keeps its id, a new reason gets a new one', () => { const id = (r: Entity<any>[]) => rules(r).find((x) => x.rule === 'lange')?.id; expect(id(rows())).toBe(id([...rows(), evening(4)])); expect(id([...rows().slice(0, 2), evening(2, 'Anna geht.'), evening(3), evening(4)])).not.toBe(id(rows())); });
  it('every rule can be switched off and has a name', () => { const all = rules(rows()); expect(all.length).toBeGreaterThan(0); expect(all.every((x) => RULES[x.rule])).toBe(true); expect(rules(rows(), { off: Object.keys(RULES) })).toEqual([]); });
  it('an empty campaign has nothing to say', () => { expect(rules([])).toEqual([]); expect(weave(file([]), 'npc')).toMatchObject({ threads: [], height: 0 }); });
});

describe('questions', () => {
  const f = file([make('place', 'r', 'Rabengrund', { type: 'dorf' }), make('place', 'g', 'Zum Grubenpony', { type: 'gebaeude', parentId: 'r' }), make('place', 'w', 'Weiler', { type: 'dorf' }), make('npc', 'h', 'Hedwig Krugbrecht', { job: 'Wirtin', placeId: 'g' }), make('npc', 'u', 'Ulf', { job: 'Wirt', placeId: 'w' }), make('npc', 't', 'Tobin', { job: 'Taschendieb', placeId: 'r' }, { secret: 'Er hat das Rabensiegel gestohlen.' }), make('quest', 'q', 'Das gestohlene Siegel', { status: 'aktiv', goals: [] }), evening(1, 'Tobin springt vom Dach der Färberei.')]), ix = buildIndex(f), first = (q: string) => ask(ix, q)[0]?.entity.id;
  it('knows places inside places and job words', () => { expect(first('Wer war der Wirt in Rabengrund?')).toBe('h'); expect(first('wer war nochmal der wirt in weiler')).toBe('u'); });
  it('answers who with a person and marks a secret source', () => { const [x] = ask(ix, 'Wer hat das Siegel gestohlen?'); expect(x).toMatchObject({ entity: { id: 't' }, secret: true, from: 'Nur für dich' }); });
  it('forgives a slip and small words alone say nothing', () => { expect(first('Rabengrnud')).toBe('r'); expect(ask(ix, 'wer war das?')).toEqual([]); expect(ask(ix, 'Zeppelin')).toEqual([]); });
  it('finds sentences of recaps and marks the words', () => { expect(ask(ix, 'Dach der Färberei')[0]).toMatchObject({ entity: { id: 's1' }, from: 'Bericht zu Sitzung 1' }); expect(marked('Tobin springt vom Dach.', 'Dach?').filter((x) => x.hit).map((x) => x.t)).toEqual(['Dach']); });
});

describe('the loom', () => {
  const f = file([make('npc', 'a', 'Anna'), make('npc', 'b', 'Bert', { status: 'tot' }), make('npc', 'd', 'Dora'), evening(1, 'Anna und Bert.'), evening(2, 'Dora und Anna.'), evening(3, 'Dora.')]), w = weave(f, 'npc'), of = (id: string) => w.threads.find((t) => t.entity.id === id)!;
  it('living threads hang on until today, the dead end where they fell', () => { expect(of('a').points.map((p) => p.in)).toEqual([true, true, false]); expect(of('b').points).toHaveLength(1); expect(of('d').last).toBe(2); });
  it('two threads never lie on each other', () => { for (let c = 0; c < 3; c++) { const y = w.threads.flatMap((t) => t.points.filter((p) => p.col === c).map((p) => p.y)); expect(new Set(y).size).toBe(y.length); expect(Math.min(...y)).toBeGreaterThanOrEqual(0); } });
});

it('stays quick with a big campaign', () => {
  const rows: Entity<any>[] = []; for (let i = 0; i < 700; i++) rows.push(make('npc', `n${i}`, `Person${i} Nachname${i}`, { job: 'Bäcker', status: 'lebt' })); for (let i = 0; i < 60; i++) rows.push(evening(i + 1, Array.from({ length: 14 }, (_, k) => `Die Gruppe trifft [[Person${(i * 13 + k * 7) % 700} Nachname${(i * 13 + k * 7) % 700}]] und redet lange über das Wetter und den Weg.`).join(' ')));
  for (let i = 0; i < 1200; i++) rows.push(make('note', `z${i}`, `Notiz ${i}`, {}, { body: 'Ein Absatz über Person5 und die Mühle am Fluss. '.repeat(6) }));
  const t = performance.now(), f = file(rows); check(f); weave(f, 'npc'); const a = performance.now() - t; const ix = buildIndex(f); const t2 = performance.now(); ask(ix, 'Wer war der Bäcker mit der Mühle?'); const b = performance.now() - t2;
  expect(a).toBeLessThan(1500); expect(b).toBeLessThan(800);
});
