import { describe, expect, it } from 'vitest';
import { HAS_AMBIENCE } from './ambience';
import { AMBIENCE, BOARD_DEFAULT, BOARD_KEYS, EFFECTS, MOODS, PLACE_PLATE, PLATES, WEATHER_LAYERS } from './catalog';
import { type Deck, gainAt, nextOrder, request } from './crossfade';
import { FX } from './effects';
import { effectFor, guessFile, normalizeLayer, normalizeMusic } from './names';
import { FightMusic } from './reactions';
import { SCORES, barsOf, parseChords } from './songs';

describe('Überblendung', () => {
  it('blendet mit gleicher Lautstärke und spielt nie doppelt', () => {
    let s = request([], 'dorf', 0, 3); expect(s.start).toBe('dorf');
    s = request(s.decks, 'dorf', 5, 3); expect(s.start).toBeUndefined(); expect(s.decks).toHaveLength(1);
    s = request(s.decks, 'kampf', 10, 3); expect(s.start).toBe('kampf'); expect(s.ends).toEqual([{ key: 'dorf', at: 13 }]);
    for (const t of [10, 11, 12, 13]) expect(s.decks.reduce((n: number, d: Deck) => n + gainAt(d, t) ** 2, 0)).toBeCloseTo(1, 5);
  });
  it('dreht mitten in der Blende ohne Sprung um', () => {
    let s = request([], 'a', 0, 3); s = request(s.decks, 'b', 10, 3);
    const before = s.decks.map((d) => gainAt(d, 11)); s = request(s.decks, 'a', 11, 3);
    expect(s.start).toBeUndefined(); expect(s.turned.sort()).toEqual(['a', 'b']); s.decks.forEach((d, i) => expect(gainAt(d, 11)).toBeCloseTo(before[i], 6));
    expect(request(s.decks, null, 20, 3).decks.map((d) => d.key)).toEqual(['a']);
  });
  it('mischt Playlists, ohne das letzte Stück zu wiederholen', () => { for (let i = 0; i < 50; i++) { const o = nextOrder(5, true, 2); expect([...o].sort()).toEqual([0, 1, 2, 3, 4]); expect(o[0]).not.toBe(2); } });
});
describe('Dateinamen', () => {
  it('ordnet nach Ordner, Name und Länge zu', () => {
    expect(guessFile('Musik/01 - Boss Theme.mp3', 200)).toEqual({ name: 'Boss Theme', channel: 'musik', slot: 'boss' });
    expect(guessFile('Höhle_loop.ogg', 60)).toMatchObject({ channel: 'umgebung', slot: 'hoehle' });
    expect(guessFile('Schwerthieb.wav', 1)).toMatchObject({ channel: 'effekt', slot: 'schwert' });
    expect(guessFile('Stimmen/Der König.mp3', 30)).toMatchObject({ channel: 'stimme', slot: undefined });
  });
  it('findet Klänge zu Zaubern und Effekten', () => { expect(effectFor('Feuerball')).toBe('feuerball'); expect(effectFor('Heilende Hände')).toBe('heilung'); expect(effectFor('kältestrahl')).toBe('eis'); expect(effectFor('xyz')).toBeNull(); });
  it('kennt alte und neue Schreibweisen', () => { expect(normalizeMusic('eingebaut:dorf')).toBe('dorf'); expect(normalizeMusic('Stille')).toBeNull(); expect(normalizeLayer('Höhle')).toBe('hoehle'); expect(normalizeMusic('aB3xY')).toBe('aB3xY'); });
});
describe('Katalog', () => {
  it('Szenen, Wetter und Tasten zeigen nur auf Vorhandenes', () => {
    const layers = new Set(AMBIENCE.map((a) => a.id)), moods = new Set(MOODS.map((m) => m.id));
    for (const l of [...PLATES.flatMap((p) => p.layers), ...Object.values(WEATHER_LAYERS).flat()]) { expect(layers.has(l.id)).toBe(true); expect(HAS_AMBIENCE(l.id)).toBe(true); }
    for (const p of PLATES) expect(moods.has(p.music!)).toBe(true);
    for (const p of Object.values(PLACE_PLATE)) expect(PLATES.some((x) => x.id === p)).toBe(true);
    for (const e of EFFECTS) expect(FX[e.id]).toBeTruthy(); expect(BOARD_DEFAULT).toHaveLength(16); expect(BOARD_KEYS).toHaveLength(16);
  });
  it('jede Stimmung hat eine vollständige Partitur', () => {
    for (const m of MOODS) { const s = SCORES[m.id]; for (const tune of [s.aTune, s.bTune]) expect(barsOf(tune), m.id).toEqual(Array(8).fill(s.pulses)); for (const c of [s.a, s.b]) expect(parseChords(c, s.scale)).toHaveLength(8); }
  });
});
describe('Kampfmusik', () => {
  it('kehrt zum alten Stück zurück, außer jemand hat selbst gewählt', () => {
    const f = new FightMusic(); f.start('dorf', 'kampf'); f.start('kampf', 'boss'); expect(f.end('boss')).toBe('dorf');
    f.start(null, 'kampf'); expect(f.end('kampf')).toBeNull(); f.start('dorf', 'kampf'); expect(f.end('ruhe')).toBeUndefined();
  });
});
