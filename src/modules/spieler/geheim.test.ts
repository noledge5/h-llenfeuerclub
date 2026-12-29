import { DEFAULT_CALENDAR } from '@/core/clock';
import { pack, unpack } from '@/modules/welt/wandel/grenzen';
import { describe, expect, it } from 'vitest';
import { draftEntity } from '@/core/db';
import { openTable } from '@/modules/raetsel/kneipe/tisch';
import { STAGE_DEFAULT, stageForPlayers, type StageState } from '@/core/stage';
import type { Entity, Kind, MapData, Wall } from '@/core/types';
import { clearLine, combatForPlayers, crosses, forPlayers, groupSees, isUncovered, mapForDevice, mapForPlayers, rollForPlayers } from '@/core/visibility';
import { encode } from '@/modules/handouts/cipher';
import { erreichbar, pruefeZug, reichweite } from './bewegung';
import { bilderIn, bogenAenderung, type Quelle, reduceRunde, teileFuer } from './projektion';
import { blockVon, fernFuer, koppeln } from './fern';
import { ausschnitt, platz, ppcAusZoll, TISCHMASS } from './tischmass';
import { reduceSpieler, SPIELER_START, wsAddress } from './sync';
import { RECHTE, type Runde } from './typen';

/** Every secret of the test world carries this word. No projection may contain it. */
const X = 'GEHEIM';
const make = (kind: Kind, id: string, init: any): Entity<any> => draftEntity(kind, { id, campaignId: 'c', name: id, ...init });
const pub = { visibility: 'players', secret: `${X} secret`, links: [{ to: 'x', rel: `${X} link`, note: X }], tags: [`${X} tag`], dmNote: X } as any;

const map: MapData = {
  w: 20, h: 20, cell: 50, grid: { type: 'quadrat', visible: true, unit: 1.5 }, background: { assetId: 'voll-ohne-nebel' }, editor: { layer: `${X} editor` }, ambient: 1, music: `${X} boss`, notes: `${X} neues Feld`,
  walls: [{ id: `${X}-tuer`, a: [5, 0], b: [5, 5], kind: 'geheimtuer', open: false, locked: true }, { id: 'w', a: [0, 15], b: [20, 15], kind: 'wand' }],
  lights: [{ id: 'l1', x: 2, y: 2, bright: 2, dim: 4, color: '#fff', on: true, tokenId: 'versteckt' }, { id: `${X} aus`, x: 2, y: 2, bright: 2, dim: 4, color: '#fff', on: false }],
  tokens: [
    { id: 'mira', x: 2.5, y: 2.5, size: 1, name: 'Mira', side: 'held', entityId: 'mira', hp: 9, maxHp: 12, dmNote: X },
    { id: 'versteckt', x: 3.5, y: 2.5, size: 1, name: `${X} Attentäter`, side: 'gegner', hidden: true },
    { id: 'nebel', x: 18.5, y: 18.5, size: 1, name: `${X} Drache`, side: 'gegner' },
    { id: 'goblin', x: 4.5, y: 4.5, size: 1, name: 'Goblin', side: 'gegner', hp: 7331, maxHp: 9999, entityId: `${X}-vampir`, figureId: `${X}-figur`, notiz: X },
  ],
  objects: [{ id: 'f', x: 3, y: 3, type: 'falle', name: `${X} Fallgrube`, text: `${X} SG 15` }, { id: 'k', x: 3, y: 4, type: 'truhe', name: `${X} Mimic`, text: X, state: `${X} vergiftet`, entityId: X }, { id: 'v', x: 3, y: 4, type: 'hebel', name: X, hidden: true }],
  zones: [{ id: 'z', points: [[1, 1], [3, 1], [3, 3]], type: 'gefahr', text: `${X} bricht ein` }, { id: 'z2', points: [[1, 1], [3, 1], [3, 3]], type: 'gefahr', text: X, hidden: true }],
  drawings: [{ id: `${X} d`, points: [[1, 1]], color: '#fff', width: 1, dm: true }], templates: [], levels: [{ id: 'e', name: `${X} Keller`, mapId: 'm2' }],
  fog: { enabled: true, ops: [{ k: 'rechteck', v: true, a: [0, 0], b: [8, 8] }] },
};
const items = [make('item', 'ring', { name: `${X} Ring des Verrats`, body: X, data: { category: 'schmuck', cursed: true, unidentified: { name: 'Matter Ring' }, effect: X } })];
const mira = make('character', 'mira', { name: 'Mira', secret: X, tags: [X], data: { hp: 9, maxHp: 12, classes: [{ id: 'kaempfer', name: 'Kämpfer', level: 2, hitDie: 10 }], inventory: [{ id: 'i1', itemId: 'ring', name: `${X} Ring des Verrats`, qty: 1, unidentified: true, note: X }], journal: [{ id: 'j', at: 0, text: X }], dmNote: X } });
const tarek = make('character', 'tarek', { name: 'Tarek', body: `${X} Vorgeschichte`, secret: X, data: { hp: 5, maxHp: 8, traits: { backstory: `${X} ist ein Prinz` }, inventory: [{ id: 'i', name: `${X} gestohlenes Buch`, qty: 1 }] } });
const entities: Entity<any>[] = [
  mira, tarek, make('map', 'karte', { name: `${X} Versteck`, summary: X, body: X, data: map }),
  make('npc', 'wirt', { ...pub, name: 'Wirt', summary: `${X} ist Kultist`, body: 'Freundlich.', data: { job: 'Wirt', motivation: X, fears: X, attitude: -90, memories: [{ text: X }], voice: X } }),
  make('npc', 'verborgen', { name: `${X} Kultführerin` }), make('npc', 'nur-tarek', { name: `${X} Tareks Mutter`, knownBy: ['tarek'] }),
  make('quest', 'q', { ...pub, name: 'Die Mine', data: { goals: [{ id: '1', text: 'Finde die Mine', done: false }, { id: '2', text: `${X} Verrat`, done: false, hidden: true }], consequence: X, reward: { gold: 50, itemIds: [X], note: X }, nextQuestIds: [X] } }),
  make('monster', 'm', { ...pub, name: 'Goblin', summary: X, data: { hp: 7331, lore: [{ text: 'Mag kein Licht', dc: 10, known: true }, { text: `${X} Schwäche`, dc: 20 }], actions: [{ name: X }] } }),
  make('tracker', 't', { ...pub, name: 'Ritual', summary: X, data: { value: 2, max: 6, thresholds: [{ at: 6, text: `${X} Dämon` }] } }),
  make('item', 'trank', { ...pub, name: `${X} Gift`, body: X, data: { unidentified: { name: 'Blauer Trank' }, cursed: true, effect: X } }),
  make('handout', 'h', { ...pub, name: 'Brief', data: { text: 'Komm allein.', solution: X, steps: [{ text: X }] } }),
  make('handout', 'runen', { ...pub, name: 'Runen', body: X, data: { text: `${X} Klartext`, language: 'zwergisch' } }),
  make('puzzle', 'tor', { ...pub, name: 'Flammentor', body: X, data: { type: 'hebel', level: 2, seed: `${X}42`, state: { open: [1, 0, 0, 0, 1, 0, 0, 0, 1], moves: 0 }, solved: false, intro: 'Schalen im Halbkreis.', consequence: `${X} Drache`, notiz: X, hints: [{ text: 'Berührt die Mitte.', shown: true }, { text: `${X} Hinweis`, shown: false }] } }),
  make('shop', 'laden', { ...pub, name: 'Zum Krug', body: 'Eng und dunkel.', summary: X, data: { type: 'Schwarzmarkt', ownerId: 'wirt', markup: 1, discount: 4242, gold: 7331, notiz: X, greeting: 'Leise.', stock: [{ id: 'a', itemId: 'trank', name: `${X} Gift`, price: 5, qty: 2 }, { id: 'b', itemId: null, name: `${X} Siegel`, price: 9, qty: 1, hidden: true }, { id: 'c', itemId: null, name: 'Seil', price: 1, qty: 3, full: 9999 }], wishes: [{ id: 'w', ware: 'a', name: 'Blauer Trank', qty: 1, heroId: 'tarek', note: X }], auction: { ware: 'a', name: `${X} Gift`, start: 1, bid: 3, leader: 'x', call: 0, bidders: [{ id: 'x', name: 'Mönch', limit: 7331, mood: X }], log: [X] } } }),
  make('stronghold', 'burg', { ...pub, name: 'Rabenwacht', body: 'Zugig.', summary: X, data: { type: 'Burg', motto: 'Undicht', gold: 7331, mood: 42, buildings: [{ type: 'mauer', level: 2, damage: 10, notiz: X }], event: { id: X }, troops: [{ id: 't', name: X, count: 9999 }], realms: [{ name: X }], chronicle: [{ text: X }], battle: { theirs: { name: X } }, siege: true } }),
  make('ship', 'hilde', { ...pub, name: 'Trotzige Hilde', body: 'Nass.', summary: X, data: { type: 'segler', color: '#a83a3a', hull: 131, sail: 40, crew: 7331, mood: 42, motto: 'Rückwärts', cargo: [{ id: 'c', name: X, tons: 1, value: 9999 }], log: [{ text: X }], refits: ['geheimfach'], voyage: { to: X, km: 4242, done: 1, event: { id: X } } } }),
  make('warrant', 'zettel', { ...pub, name: 'Gustav', summary: 'Gesucht', secret: X, data: { crime: 'raub', reward: 300, alive: true, state: 'offen', side: 'fremd', fine: 7331, days: 9999, hunter: { name: X, bribe: 4242 } } }),
  ...(['scene', 'encounter', 'trap', 'automation', 'proposal', 'todo', 'table', 'adventure'] as Kind[]).map((k) => make(k, k, { ...pub, name: `${X} ${k}`, body: X })),
];
const combat = make('combat', 'kampf', { name: X, data: { status: 'laeuft', round: 2, turn: 0, reserve: [{ name: X }], hazards: [X], log: [{ id: '1', at: 0, round: 1, text: X }], combatants: [
  { id: 'a', name: `${X} Attentäter`, kind: 'monster', side: 'gegner', initiative: 20, hp: 5, maxHp: 5, tempHp: 0, ac: 1, conditions: [], hidden: true },
  { id: 'b', name: 'Mira', kind: 'character', side: 'held', entityId: 'mira', tokenId: 'mira', initiative: 15, hp: 9, maxHp: 12, tempHp: 0, ac: 16, conditions: [{ id: 'vergiftet', source: `${X} Giftmischer` }] },
  { id: 'c', name: 'Goblin', kind: 'monster', side: 'gegner', entityId: `${X}-vampir`, initiative: 9, hp: 7331, maxHp: 9999, tempHp: 0, ac: 4242, conditions: [], behaviour: 'aggressiv', morale: 3 },
] } });
const campaign = make('campaign', 'c', { name: 'Glutmark', secret: X, body: X, summary: X, data: { subtitle: 'Ein Winter', party: ['mira', 'tarek'], plan: X, locationId: X } });
const runde: Runde = { aktiv: true, start: 1, code: 'KRATEN', secret: `${X}-leitung`, server: '', campaignId: 'c', freieWahl: true, rechte: RECHTE, teilnehmer: {
  p1: { id: 'p1', name: 'Lea', characterId: 'mira', online: true, bereit: true, hand: null, seit: 1 }, p2: { id: 'p2', name: 'Tom', characterId: 'tarek', online: true, bereit: false, hand: null, seit: 2 }, p3: { id: 'p3', name: 'Kim', online: true, bereit: false, hand: null, seit: 3 } },
  umfrage: { id: 'u', frage: 'Mine?', optionen: ['Ja', 'Nein'], stimmen: { p2: 1 }, offen: true } };
const quelle = (stage: Partial<StageState>, more: Partial<Quelle> = {}): Quelle => ({
  runde, stage: { ...STAGE_DEFAULT, ...stage }, campaign, stageEntity: entities.find((e) => e.id === stage.entityId), map: entities.find((e) => e.kind === 'map') as any, combat: combat as any, roll: null, rolls: [], entities, characters: [mira, tarek] as any, items: new Map(items.map((i) => [i.id, i])),
  chat: [{ id: '1', at: 1, von: 'leitung', name: 'Spielleitung', text: 'Willkommen' }, { id: '2', at: 2, von: 'leitung', name: 'Spielleitung', an: 'p2', text: `${X} nur für Tom` }, { id: '3', at: 3, von: 'p2', name: 'Tom', an: 'leitung', text: `${X} Ich klaue den Ring` }], bilder: new Map(), kartenbild: 'k-1', zettel: {}, ...more });

describe('Kein Geheimnis verlässt das Gerät der Spielleitung', () => {
  const stages: Partial<StageState>[] = [{ mode: 'titel' }, { mode: 'laden', entityId: 'laden' }, { mode: 'festung', entityId: 'burg' }, { mode: 'schiff', entityId: 'hilde' }, { mode: 'handout', entityId: 'laden' }, { mode: 'karte', mapId: 'karte' }, { mode: 'dialog', entityId: 'wirt' }, { mode: 'handout', entityId: 'h' }, { mode: 'handout', entityId: 'runen' }, { mode: 'handout', entityId: 'scene' }, { mode: 'bild', entityId: 'scene' }, { mode: 'dialog', entityId: 'verborgen', title: 'Eine Fremde' }, { mode: 'raetsel', entityId: 'tor' }, { mode: 'raetsel', entityId: 'wirt' }, { mode: 'pause' }, { mode: 'schwarz' }];
  for (const id of ['p1', 'p3']) for (const s of stages) it(`${id === 'p1' ? 'mit Figur' : 'ohne Figur'}: ${s.mode} ${s.entityId ?? ''}`, () => {
    const text = JSON.stringify(teileFuer(id, quelle(s, { zettel: { [id]: { id: 'h', at: 5 } } })));
    expect(text).not.toContain(X);
    for (const n of ['7331', '9999', '4242', 'voll-ohne-nebel', 'geheimtuer', '"locked"', '"cursed":']) expect(text).not.toContain(n);
  });
  it('der eigene Zug verrät keinen Verborgenen, eine Tat keine Rüstung', () => {
    const tat = { id: 'a1', at: 9, von: 'p1', cid: 'mira', held: 'Mira', name: 'Dolch', quelle: 'aktion', art: 'angriff', wurf: 17, gruende: [`${X} im Dunkeln`], dc: 4242, ziele: [{ key: 'goblin', name: 'Goblin', trifft: true, info: `RK 4242 ${X}` }], wuerfel: [], teile: [{ dice: '1d4', wert: 3 }], stand: 'offen' } as any;
    const q = quelle({ mode: 'karte', mapId: 'karte' }, { antraege: [tat, { ...tat, id: 'a2', von: 'p2', name: X }] }), t = teileFuer('p1', q);
    expect(JSON.stringify(t)).not.toMatch(/GEHEIM|4242/); expect(t.taten).toHaveLength(1);
    expect(t.kampf).toMatchObject({ runde: 2, dran: false }); expect(t.kampf!.wer).toBeUndefined();
    const dran = (turn: number, id: string) => teileFuer(id, quelle({ mode: 'karte', mapId: 'karte' }, { combat: { ...combat, data: { ...combat.data, turn } } as any })).kampf;
    expect(dran(1, 'p1')).toMatchObject({ dran: true }); expect(dran(2, 'p1')).toMatchObject({ dran: false, gleich: true, wer: 'Goblin' }); expect(dran(1, 'p2')).toBeNull();
  });
  it('was erlaubt ist, kommt an', () => {
    const t = teileFuer('p1', quelle({ mode: 'karte', mapId: 'karte' }));
    expect(t.karte!.karte.data.tokens.map((x) => x.name)).toEqual(['Mira', 'Goblin']);
    expect(t.karte!.zug).toMatchObject({ tokenId: 'mira', max: 0 });
    expect(t.bogen!.data.inventory[0]).toMatchObject({ name: 'Matter Ring', unidentified: true });
    expect(t.wissen.map((e) => e.name).sort()).toEqual(['Blauer Trank', 'Brief', 'Die Mine', 'Goblin', 'Ritual', 'Runen', 'Wirt']);
    expect(teileFuer('p1', quelle({ mode: 'karte', mapId: 'karte' })).buehne.combat!.order.map((c) => [c.name, c.state, c.active])).toEqual([['Mira', 'verletzt', false], ['Goblin', 'verletzt', false]]);
    expect(t.runde.umfrage).toMatchObject({ meine: null, ergebnis: null });
    expect(bilderIn(t).has('k-1')).toBe(true); expect(bilderIn(t).has('voll-ohne-nebel')).toBe(false);
  });
  it('ein Rätsel kommt ohne Lösung an und nur, solange es auf der Bühne steht', () => {
    const p = teileFuer('p1', quelle({ mode: 'raetsel', entityId: 'tor' })).buehne.puzzle!;
    expect(p).toMatchObject({ id: 'tor', name: 'Flammentor', hints: ['Berührt die Mitte.'], solved: false }); expect(p.device.lit).toHaveLength(9); expect(JSON.stringify(p)).not.toContain('"open"');
    expect(teileFuer('p1', quelle({ mode: 'titel', entityId: 'tor' })).buehne.puzzle).toBeUndefined();
  });
  it('Laden und Festung zeigen, was man von der Tür und von der Straße aus sieht', () => {
    const s = teileFuer('p1', quelle({ mode: 'laden', entityId: 'laden' })).buehne.shop!; expect(s.owner).toBe('Wirt'); expect(s.wares.map((w) => w.name)).toEqual(['Blauer Trank', 'Seil']); expect(s.auction).toMatchObject({ name: 'Blauer Trank', bid: 3 });
    expect(teileFuer('p1', quelle({ mode: 'schiff', entityId: 'hilde' })).buehne.ship).toEqual({ id: 'hilde', name: 'Trotzige Hilde', motto: 'Rückwärts', type: 'segler', color: '#a83a3a', hull: 0.5, sail: 0.5, ram: undefined, figure: undefined, place: 'fahrt' });
    expect(teileFuer('p1', quelle({ mode: 'festung', entityId: 'burg' })).buehne.stronghold).toEqual({ id: 'burg', name: 'Rabenwacht', type: 'Burg', motto: 'Undicht', color: undefined, besieged: true, buildings: [{ type: 'mauer', level: 2, damage: 10 }] });
    expect(teileFuer('p1', quelle({ mode: 'titel', entityId: 'laden' })).buehne.shop).toBeUndefined();
  });
  it('beim Kneipenspiel sieht jede Person nur unter ihren eigenen Becher', () => {
    const platz = (id: string, entityId?: string) => ({ id, name: id, entityId, auto: !entityId, mut: '2' as const, bonus: 4242, guard: 9999 }), t = openTable({ campaignId: 'c', game: 'becher', seats: [platz('a', 'mira'), platz('b', 'tarek'), platz('w')], stake: { gold: 2, text: '' } }); t.s.dice = { a: [1, 1, 2], b: [7331], w: [9999] };
    const g = teileFuer('p1', quelle({ mode: 'spiel' }, { spiel: t })).buehne.game!; expect(g.me).toBe('a'); expect(g.board.mine).toEqual([1, 1, 2]); expect(g.board.counts).toEqual({ a: 3, b: 1, w: 1 }); expect(JSON.stringify(g)).not.toMatch(/7331|9999|4242/);
    expect(teileFuer('p3', quelle({ mode: 'spiel' }, { spiel: t })).buehne.game).toMatchObject({ me: null, board: { mine: null } }); expect(teileFuer('p1', quelle({ mode: 'titel' }, { spiel: t })).buehne.game).toBeUndefined();
  });
  it('die Weltkarte zeigt nur, was geschehen und bekannt ist', () => {
    const gw = 24, gh = 24, raster = (f: (x: number) => number) => pack(Uint8Array.from({ length: gw * gh }, (_, i) => f(i % gw))), pin = (x: number) => ({ mapId: 'land', x, y: 5 });
    const e = (kind: Kind, id: string, visibility: 'dm' | 'players', data: any) => ({ ...entities[0], id, kind, name: visibility === 'dm' ? `${X} ${id}` : id, visibility, knownBy: id === 'versteck' ? ['mira'] : undefined, summary: X, body: X, secret: X, deletedAt: null, data }) as any;
    const map = e('map', 'land', 'dm', { type: 'welt', w: 10, h: 10, background: { assetId: 'k-welt' }, macht: { gw, gh, wasser: [4242, 1], realms: [{ k: 1, name: 'Alt', color: '#112233', placeId: 'reich', factionId: 'krone' }, { k: 2, name: `${X} Kult`, color: '#223344', factionId: 'kult' }], staende: [
      { id: 'frueher', at: 100, name: 'Früher', text: 'Damals', cells: raster((x) => (x < 12 ? 1 : 2)) }, { id: 'stumm', at: 200, name: X, geheim: true, cells: raster(() => 1) }, { id: 'jetzt', at: 300, name: 'Jetzt', cells: raster(() => 1), eventId: X }, { id: 'plan', at: 350, name: X, geplant: true, cells: raster(() => 2) }, { id: 'morgen', at: 9000, name: X, cells: raster(() => 2) }] } });
    const welt = { map, campaign: { ...campaign, data: { ...campaign.data, time: 400, locationId: 'dorf' } } as any, cal: DEFAULT_CALENDAR, entities: [map, e('place', 'reich', 'players', { type: 'reich' }), e('faction', 'krone', 'dm', { type: 'Haus' }), e('faction', 'kult', 'dm', {}), e('place', 'dorf', 'players', { type: 'dorf', pin: pin(1), seit: 250, state: 'bedroht', trade: X }), e('place', 'versteck', 'dm', { type: 'geheim', pin: pin(3) }), e('place', 'gruft', 'dm', { type: 'dungeon', pin: pin(4) })] };
    const zeig = (id: string, stand: string) => { const t = teileFuer(id, quelle({ mode: 'welt', welt: { mapId: 'land', stand } }, { welt })); expect(JSON.stringify(t.buehne.world ?? '')).not.toMatch(/9999|4242|eventId|wasser/); return t; };
    const alt = zeig('p3', 'frueher').buehne.world!; expect(alt.realms).toEqual([{ k: 1, name: 'reich', color: '#112233', arms: expect.any(Object), image: undefined }]); expect(new Set(unpack(alt.cells, { gw, gh }))).toEqual(new Set([1, 0])); expect(alt.pins).toEqual([]); expect(alt.party).toBeNull(); expect(alt.stand).toMatchObject({ name: 'Früher', text: 'Damals' }); expect(JSON.stringify(alt)).not.toContain(X);
    const neu = zeig('p3', 'jetzt'); expect(neu.buehne.world!.pins).toEqual([{ id: 'dorf', x: 1, y: 5, name: 'dorf', type: 'dorf', state: 'bedroht' }]); expect(neu.buehne.world!.party).toEqual({ x: 1, y: 5 }); expect(neu.buehne.world!.stand.date).toBe('Heute'); expect(bilderIn(neu).has('k-welt')).toBe(true); expect(JSON.stringify(neu.buehne.world)).not.toContain(X);
    expect(zeig('p1', 'jetzt').buehne.world!.pins.map((p) => p.id)).toEqual(['dorf', 'versteck']);
    for (const s of ['stumm', 'plan', 'morgen', 'gibtsnicht']) expect(zeig('p1', s).buehne.world).toBeUndefined(); expect(teileFuer('p1', quelle({ mode: 'titel', welt: { mapId: 'land', stand: 'jetzt' } }, { welt })).buehne.world).toBeUndefined();
  });
  it('ein Kampf-Replay verrät seinen Namen nicht', () => {
    const v = teileFuer('p1', quelle({ mode: 'replay', replay: { id: 'k', steuer: { ms: 0, at: 0, an: true, tempo: 1 } } })).buehne; expect(v.title).toBe('Der Kampf, noch einmal'); expect(v.replay?.id).toBe('k');
    expect(teileFuer('p1', quelle({ mode: 'titel', replay: { id: 'k', steuer: { ms: 0, at: 0, an: true, tempo: 1 } } })).buehne.replay).toBeUndefined();
  });
  it('geheimes Wissen einer Figur sieht nur sie', () => { const t = teileFuer('p2', quelle({})); expect(t.wissen.some((e) => e.id === 'nur-tarek')).toBe(true); expect(t.chat).toHaveLength(3); });
  it('geheime Würfe', () => { const r = { id: '1', expr: '1d20', total: 3, dice: [] }; expect(rollForPlayers({ ...r, secret: true })).toBe(null); expect(rollForPlayers(r)).toMatchObject({ total: 3 }); });
  it('unbekannte Felder und gelöschte Einträge', () => {
    for (const e of entities) { const p = forPlayers({ ...e, neuesFeld: X, data: { ...e.data, neuesFeld: X } } as any, 'mira', (i) => items.find((x) => x.id === i)); if (p && e.id !== 'runen' && e.kind !== 'map') expect(JSON.stringify(p)).not.toContain(X); expect(forPlayers({ ...e, deletedAt: 1 })).toBe(null); }
  });
  it('die Bühne zeigt von einer Szene nur den Vorlesetext', () => { const s = make('scene', 's', { name: X, body: X, data: { readAloud: 'Es regnet.', consequence: X } }); const v = stageForPlayers({ ...STAGE_DEFAULT, mode: 'handout', entityId: 's' }, { entity: s }); expect(v.handout!.text).toBe('Es regnet.'); expect(JSON.stringify(v)).not.toContain(X); });
});

describe('Fernbedienung', () => {
  const key = 'a'.repeat(32), offen: Runde = { ...runde, fernKey: key };
  it('koppelt nur mit dem Schlüssel, und nur einmal', () => {
    for (const k of ['', 'a', 'b'.repeat(32), undefined, null, {}, [key]]) expect(koppeln(offen, 'p3', k)).toBe(offen);
    expect(koppeln(runde, 'p3', undefined)).toBe(runde); expect(koppeln(offen, 'fremd', key)).toBe(offen);
    const da = koppeln(offen, 'p3', key); expect(da.teilnehmer.p3).toMatchObject({ fern: true, characterId: null }); expect(da.fernKey).toBe(null); expect(koppeln(da, 'p1', key)).toBe(da);
    const neu = koppeln({ ...da, fernKey: key }, 'p2', key); expect(Object.values(neu.teilnehmer).filter((t) => t.fern).map((t) => t.id)).toEqual(['p2']); expect(neu.teilnehmer.p3).toBeUndefined();
  });
  it('Spielende erfahren weder von ihr noch von ihrem Schlüssel', () => {
    const da = { ...koppeln(offen, 'p3', key), fernKey: `${X} neu` }, t = teileFuer('p1', quelle({}, { runde: da, fern: { runde: da, stage: STAGE_DEFAULT, combat, maps: [], bloecke: {} } }));
    expect(t.fern).toBe(null); expect(t.fernwerte).toBe(null); expect(t.runde.gruppe.map((g) => g.id)).toEqual(['p1', 'p2']); expect(JSON.stringify(t)).not.toContain(X);
  });
  it('das eigene Handy sieht, was hinter dem Schirm steht', () => {
    const f = fernFuer({ runde: koppeln(offen, 'p3', key), stage: STAGE_DEFAULT, combat, maps: [], bloecke: { [`${X}-vampir`]: blockVon({ abilities: { str: 8 } as any, speed: { gehen: 9 }, actions: [{ name: 'Säbel', text: 'Trifft [[Mira|die Magierin]].', attack: { bonus: 4 }, damage: [{ dice: '1d6+2', type: 'hieb' }] }] }) } }, { musik: null, titel: null, umgebung: [], stumm: false, laut: 80 }, null);
    expect(f.kampf!.wesen).toHaveLength(3); expect(f.kampf!.wesen[2]).toMatchObject({ hp: 7331, ac: 4242, block: `${X}-vampir` }); expect(f.spielende).toBe(2);
    expect(blockVon({ actions: [{ name: 'Biss', text: '*Nah*: [[X|der Wolf]]' }] }).taten[0].text).toBe('Nah: der Wolf');
  });
});
describe('Karte in echter Größe', () => {
  const m = platz(make('map', 'k', { data: { w: 40, h: 30, tokens: [{ id: 'a', x: 5, y: 6, side: 'held' }, { id: 'b', x: 7, y: 6, side: 'held' }, { id: 'c', x: 30, y: 6, side: 'gegner' }] } }));
  it('ein Feld ist so groß wie eingestellt, der Ausschnitt bleibt auf der Karte', () => {
    const t = { ...TISCHMASS, an: true, ppc: 20 }, a = ausschnitt(t, 1000, 500, m); expect([a.cols, a.rows]).toEqual([20, 10]); expect([a.x, a.y]).toEqual([10, 6]);
    expect(ausschnitt({ ...t, mitte: { mapId: 'k', x: 99, y: 99 } }, 1000, 500, m)).toMatchObject({ x: 30, y: 25 }); expect(ausschnitt({ ...t, mitte: { mapId: 'andere', x: 99, y: 99 } }, 1000, 500, m).x).toBe(10);
    expect(ausschnitt({ ...t, drehung: 1 }, 1000, 500, m)).toMatchObject({ W: 500, H: 1000, cols: 10, rows: 20 });
  });
  it('Zoll zu Pixeln je Zentimeter', () => { expect(ppcAusZoll(43, 1920, 1080)).toBeCloseTo(20.17, 1); });
});
describe('Szenenkarte', () => {
  it('die Gruppe sieht Bild, Titel und Fahrt, sonst nichts', () => { const v = stageForPlayers({ ...STAGE_DEFAULT, mode: 'bild', assetId: 'x', title: 'Die Mine', film: { id: `${X}-karte`, fahrt: 'naeher' } }, {}); expect(v).toMatchObject({ image: 'x', title: 'Die Mine', film: { fahrt: 'naeher' } }); expect(JSON.stringify(v)).not.toContain(X); });
});
describe('Fremde Schrift', () => {
  const klar = 'Öffnet das [[Tor des Verräters|Südtor]]\num 12, Größe zählt!', blatt = (data: any, more: any = {}) => make('handout', 'schrift', { visibility: 'players', name: 'Tafel', summary: `${klar} kurz`, body: `Übersetzt: ${klar}`, data: { style: 'zeitung', language: 'zwergisch', text: klar, subline: 'Ein Fund', ads: 'Ziege entlaufen', solution: klar, ...data }, ...more });
  const drei = (e: Entity<any>, languages?: string[]) => {
    const q = quelle({ mode: 'handout', entityId: 'schrift' }, { entities: [e], stageEntity: e, zettel: { p1: { id: 'schrift', at: 1 } }, characters: [{ ...mira, data: { ...mira.data, languages } }] as any }), t = teileFuer('p1', q);
    return { t, text: JSON.stringify(t), sheets: [t.buehne.handout!, t.wissen[0].data, t.zettel!.blatt.data] as any[] };
  };
  for (const [name, data] of [['Zeitung', {}], ['Buch', { form: 'buch' }], ['Geheimtinte', { style: 'geheim', revealed: true }]] as const) it(`${name}: wer sie nicht kennt, bekommt Zeichen statt Buchstaben`, () => {
    const { text, sheets } = drei(blatt(data), ['Gemeinsprache', 'Elfisch']);
    for (const w of ['ffnet', 'dtor', 'Verräter', 'Größe', 'zählt', 'Übersetz', 'kurz']) expect(text.toLowerCase()).not.toContain(w.toLowerCase());
    for (const d of sheets) {
      expect(d.translated).toBeFalsy(); expect(d.language).toBe('zwergisch'); expect(d.subline).toBe('Ein Fund'); expect(d.ads).toBe('Ziege entlaufen');
      expect(d.text).not.toMatch(/\p{L}/u); expect(d.text).toContain('\n'); expect(d.text).toContain('12, ');
      // drawn exactly like the original
      expect(encode(d.text)).toEqual(encode('Öffnet das Südtor\num 12, Größe zählt!'));
    }
  });
  it('wer sie kennt, bekommt Text und Übersetzung', () => { const { sheets, text } = drei(blatt({}), ['Zwergisch']); for (const d of sheets) expect(d).toMatchObject({ translated: true, text: 'Öffnet das Südtor\num 12, Größe zählt!' }); expect(text).not.toContain('Verräter'); });
  it('von der Spielleitung übersetzt: alle lesen es', () => { for (const d of drei(blatt({ translated: true })).sheets) expect(d.text).toContain('Südtor'); });
  it('hinter einem Link bleibt der wahre Name zu Hause', () => { const n = make('npc', 'graf', { visibility: 'players', name: 'Der Graf', body: `Man nennt ihn [[${X} Vampir|den Grafen]], er mag [[Rotwein]].` }); const t = teileFuer('p1', quelle({}, { entities: [n] })); expect(t.wissen[0].body).toBe('Man nennt ihn den Grafen, er mag Rotwein.'); expect(JSON.stringify(t)).not.toContain(X); });
});

describe('Karte', () => {
  it('die Kulisse für 3D nennt nur Formen, und ein Handy bekommt sie nie', () => {
    const m = { ...map, editor: { v: 1, theme: 'dungeon', base: 0, res: 2, terrain: 'x', wallStyle: 'stein', rooms: [{ pts: [[1, 1], [2, 1], [2, 2]], name: `${X} Gruft` }], stamps: [{ t: 'saeule', x: 1, y: 1, note: X, id: X }], walls: [{ a: [0, 0], b: [1, 0], hide: true, note: X }], layers: { gelaende: {}, notizen: { hidden: true, text: X } }, notes: X, seed: `${X} 7` } } as any as MapData, p = mapForPlayers(m);
    expect(p.scenery?.pieces).toEqual([{ t: 'saeule', x: 1, y: 1, r: 0, s: 1 }]); expect(JSON.stringify(p.scenery)).not.toContain(X); expect(mapForPlayers(p)).toEqual(p); expect(mapForDevice(m).scenery).toBeUndefined();
    expect(mapForPlayers({ ...m, editor: { ...m.editor, layers: { objekte: { hidden: true } } } } as any).scenery?.pieces).toEqual([]);
  });
  it('zweimal filtern ändert nichts', () => { const a = mapForPlayers(map); expect(mapForPlayers(a)).toEqual(a); });
  it('eine Falle erscheint erst, wenn sie aufgedeckt ist', () => { const f = { ...map.objects![0], hidden: false }; expect(mapForPlayers({ ...map, objects: [f] }).objects).toMatchObject([{ type: 'falle', name: 'Falle' }]); });
  it('Sicht: hinter der Wand sieht niemand etwas, Wände dort bleiben zu Hause', () => {
    const m: MapData = { ...map, vision: true, fog: { enabled: false, ops: [] }, walls: [{ id: 'a', a: [10, 0], b: [10, 20], kind: 'wand' }, { id: 'b', a: [15, 1], b: [15, 19], kind: 'wand' }] };
    expect(groupSees(m, [4.5, 4.5])).toBe(true); expect(groupSees(m, [18.5, 18.5])).toBe(false);
    expect(mapForDevice(m).walls).toHaveLength(1); expect(mapForDevice(m, () => true).walls).toHaveLength(2);
  });
  it('Nebel: ohne Aufdecken ist alles zu, der letzte Strich zählt', () => { expect(isUncovered({ enabled: true, ops: [] }, [1, 1])).toBe(false); expect(isUncovered({ enabled: true, ops: [{ k: 'alles', v: true }, { k: 'pinsel', v: false, r: 1, points: [[1, 1]] }] }, [1, 1])).toBe(false); });
  it('versteckte Figur am Zug: die Reihe verrät nichts', () => { expect(combatForPlayers(combat)!.activeId).toBe(null); });
  it('Wände über Feldmitten lassen niemanden durch (Hex)', () => {
    const h = Math.sqrt(3) / 2;
    for (let i = 0; i < 40; i++) {
      const y = i * h + 0.1, on: [number, number] = [3 + (i % 2) / 2, y], wall: Wall = { id: 'w', a: [on[0], y - 5 * h], b: [on[0], y + 5 * h], kind: 'wand' };
      // ends exactly on the wall: blocked. Starts on it: free again. Straight through: blocked.
      expect(clearLine([wall], [on[0] - 1, y], on)).toBe(false);
      expect(clearLine([wall], on, [on[0] + 1, y])).toBe(true);
      expect(clearLine([wall], [on[0] - 0.5, y - h], [on[0] + 0.5, y + h])).toBe(false);
    }
    expect(crosses([0, 0], [1, 0], [0.5, 0], [0.5, 1])).toBe(true);
  });
});

describe('Wünsche', () => {
  const frei = { w: 10, h: 10, walls: [{ id: 'w', a: [3, 0], b: [3, 6], kind: 'wand' }] as Wall[], zones: [] };
  it('läuft um die Wand und nicht hindurch', () => {
    expect(pruefeZug(frei, [2.5, 2.5], [3.5, 2.5], 6)).toBe(null);
    expect(pruefeZug(frei, [2.5, 5.5], [3.5, 5.5], 6)?.d).toBe(3);
    expect(erreichbar(frei, [2.5, 2.5], 1).size).toBe(6);
    expect(pruefeZug(frei, [2.5, 2.5], [NaN, 2], 6)).toBe(null);
  });
  it('bewegt nur, wer dran ist', () => { const c = structuredClone(combat); expect(reichweite(map, map.tokens[0], mira.data, c).max).toBe(0); c.data.turn = 1; expect(reichweite(map, map.tokens[0], mira.data, c).max).toBe(6); c.data.combatants[1].used = { bewegung: 6 }; expect(reichweite(map, map.tokens[0], mira.data, c).max).toBe(2); });
  it('Bogen: nur erlaubte Felder, in Grenzen', () => {
    const c = { ...mira.data, tempHp: 3, resources: [{ id: 'r', name: 'Rage', max: 2, used: 0, per: 'lang' }] };
    expect(bogenAenderung(c, { schaden: 5 })).toEqual({ tempHp: 0, hp: 7 });
    expect(bogenAenderung(c, { heilung: 99 })).toEqual({ hp: 12 });
    expect(bogenAenderung(c, { ressource: { id: 'r', used: 9 } })!.resources![0].used).toBe(2);
    expect(bogenAenderung(c, { platz: { stufe: 1, used: 5 } }, () => 2)!.slotsUsed).toEqual({ 1: 2 });
    expect(bogenAenderung(c, { maxHp: 999, xp: 1e6, abilities: {} } as any)).toBe(null);
  });
  it('Figur: keine fremde, keine vergebene', () => {
    expect(reduceRunde(runde, 'p3', { a: 'figur', characterId: 'mira' }, ['mira', 'tarek'])).toBe(runde);
    expect(reduceRunde(runde, 'p3', { a: 'figur', characterId: 'andere' }, ['mira'])).toBe(runde);
    expect(reduceRunde(runde, 'p1', { a: 'figur', characterId: null }, []).teilnehmer.p1.characterId).toBe(null);
    expect(reduceRunde(runde, 'fremd', { a: 'bereit', an: true }, [])).toBe(runde);
    expect(reduceRunde(runde, 'p1', { a: 'stimme', umfrage: 'u', wahl: 7 }, [])).toBe(runde);
  });
  it('das Gerät behält seinen Stand, wenn die Verbindung abreißt', () => {
    let s = reduceSpieler(SPIELER_START, { t: 'drin', id: 'p1', leitung: true });
    s = reduceSpieler(s, { t: 'dm', d: { a: 'teil', key: 'wissen', v: [1] } });
    s = reduceSpieler(s, { t: 'zustand', s: 'getrennt' });
    expect(s).toMatchObject({ phase: 'getrennt', teile: { wissen: [1] } });
    expect(reduceSpieler(s, { t: 'drin', id: 'p1', leitung: false })).toMatchObject({ phase: 'drin', teile: { wissen: [1] } });
  });
  it('Adressen', () => { const h = { protocol: 'http:', host: '10.0.0.5:8787' }; expect(['', '192.168.0.9:8787', 'https://runde.example/'].map((x) => wsAddress(x, h))).toEqual(['ws://10.0.0.5:8787/ws', 'ws://192.168.0.9:8787/ws', 'wss://runde.example/ws']); });
});
