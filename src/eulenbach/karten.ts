import type { Entity, MapData, Pt, Token } from '@/core/types';
import { rectPts } from '@/modules/karteneditor/geo';
import { cellFor, monsterToken } from '@/modules/karteneditor/karte';
import { compile, type Doc, storeDoc, T } from '@/modules/karteneditor/model';
import { Build, spline } from '@/modules/karteneditor/gen/common';
import { fbm, makeRng } from '@/modules/karteneditor/rng';
import { make } from './basis';
import { figureId } from './figuren';

export const MAP = { gegend: 'eul-karte-gegend', dorf: 'eul-karte-dorf', halle: 'eul-karte-halle', keller: 'eul-karte-keller', stube: 'eul-karte-stube' } as const;
/** The plans of the old helper, cell for cell. Around them lies a rim, so that walls and woods have room. */
export const RIM = { gegend: 0, dorf: 2, halle: 2, keller: 1, stube: 1 } as const;
/** centre of a cell of the old plan */
export const at = (map: keyof typeof RIM, col: number, row: number): Pt => [col + 0.5 + RIM[map], row + 0.5 + RIM[map]];

const secret = { hidden: true };
function village(): Doc {
  const r = makeRng(1012), b = new Build('natur', 20, 16, r), d = b.doc, o = 2;
  b.paint(T.pflaster, (x, y) => Math.hypot((x - 10.6) / 6.4, (y - 8) / 4.6) < 1 + (fbm(x, y, 5) - 0.5) * 0.35 && !(x > 5.9 && x < 10.1 && y > 10.9 && y < 13.1));
  d.paths.push({ id: b.id('p'), kind: 'weg', width: 2.6, pts: spline([[8.4, -1], [8.7, 1.4], [8.5, 3], [8.9, 4.3]], 6) }, { id: b.id('p'), kind: 'weg', width: 2.4, pts: spline([[21, 7.4], [19, 7.3], [17.4, 7.7], [16.3, 7.9]], 6) }, { id: b.id('p'), kind: 'weg', width: 1.9, pts: spline([[11.6, 12], [11.4, 13.2], [11, 14.6], [11.2, 17]], 6) });
  const house = (t: string, x: number, y: number, w: number, h: number, s: number, rot = 0) => {
    b.stamp(t, o + x + w / 2, o + y + h / 2, { s, r: rot });
    const p = rectPts(o + x + 0.25, o + y + 0.25, w - 0.5, h - 0.5); p.forEach((q, i) => b.wall(q, p[(i + 1) % 4], 'wand', { hide: true }));
  };
  house('haus', 0, 0, 4, 3, 1); house('halle', 10, -1, 6, 3, 0.8); house('haus3', 0, 4, 2, 2, 0.72, 90); house('haus3', 0, 6, 2, 2, 0.72, 90); house('haus3', 0, 9, 3, 3, 1, 90); house('haus2', 12, 8, 4, 4, 1.05);
  b.stamp('rundturm', o + 8, o + 6, { s: 0.85 });
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, z = a + Math.PI / 4; b.wall([+(o + 8 + Math.cos(a) * 0.9).toFixed(2), +(o + 6 + Math.sin(a) * 0.9).toFixed(2)], [+(o + 8 + Math.cos(z) * 0.9).toFixed(2), +(o + 6 + Math.sin(z) * 0.9).toFixed(2)], 'wand', { hide: true }); }
  d.rooms.push({ id: b.id('r'), pts: rectPts(o + 4, o + 9, 4, 2), floor: T.dielen, name: 'Bühne', raised: true });
  b.stamp('bank', o + 5, o + 8.4); b.stamp('bank', o + 7, o + 8.4); b.stamp('fass', o + 4.5, o + 9.5, { s: 0.8 });
  b.stamp('karren', o + 4, o + 3.5, { s: 0.85 }); b.stamp('stand', o + 10, o + 3.5, { s: 0.85 }); b.stamp('brunnen', o + 4.5, o + 6.5, { s: 1.05 });
  b.stamp('lagerfeuer', o + 10.5, o + 7.5, { s: 1.45 }); b.light(o + 10.5, o + 7.5, { bright: 6, dim: 11 }); b.light(o + 13.9, o + 7.7, { bright: 2, dim: 5 });
  b.stamp('amboss', o + 11.4, o + 9.6); b.stamp('faesser', o + 11.3, o + 11.1, { s: 0.6 }); b.stamp('tafel', o + 6.4, o + 7.5, { s: 0.5 });
  for (const [x, y, t, s] of [[0.7, 0.9, 'nadelbaum', 0.8], [6.2, 0.7, 'nadelbaum', 0.85], [11, 0.5, 'nadelbaum', 0.7], [19.3, 1.2, 'nadelbaum', 0.8], [0.8, 7.6, 'busch', 0.9], [0.9, 10.2, 'baum', 0.55], [19.3, 4.4, 'nadelbaum', 0.8], [19.2, 10.9, 'busch', 1], [0.8, 14.9, 'baum', 0.65], [6.2, 15, 'herbstbaum', 0.75], [13.4, 15.2, 'herbstbaum', 0.7], [19.2, 15, 'baum', 0.7], [8, 14.6, 'busch', 0.7]] as [number, number, string, number][]) b.stamp(t, x, y, { s, r: r.int(0, 359) });
  for (const [t, x, y] of [['Rathaus', 2, 1.6], ['Gasthaus Zur Eule', 13, 0.6], ['Häuser', 1, 6.05], ['Bäckerei', 1.5, 10.6], ['Schmiede', 14, 10.1], ['Bühne', 6, 10.3], ['Turm', 8, 7.45], ['Brunnen', 4.5, 7.6], ['Festfeuer', 10.5, 8.75]] as [string, number, number][]) b.label(t, o + x, o + y, 0.42);
  b.mark('pin', o + 6.5, o + 1.6, 'Welle 1 → Feuer', secret); b.mark('pin', o + 14.6, o + 4.4, 'Welle 2 (Runde 3)', secret);
  return d;
}
/** Ring of the tower, drawn with 28 pieces. `skip` leaves the gate open. */
function ring(b: Build, c: Pt, R: number, skip: (angle: number) => 'offen' | 'fenster' | null) {
  const n = 28, p = (i: number): Pt => { const a = (i / n) * 2 * Math.PI + Math.PI / 2 - Math.PI / n; return [+(c[0] + Math.cos(a) * R).toFixed(2), +(c[1] + Math.sin(a) * R).toFixed(2)]; };
  for (let i = 0; i < n; i++) { const k = skip(i); if (k !== 'offen') b.wall(p(i), p(i + 1), k ?? 'wand'); }
  return Array.from({ length: n }, (_, i) => p(i));
}
function hall(): Doc {
  const r = makeRng(1013), b = new Build('natur', 14, 14, r), d = b.doc, c: Pt = [7, 7], o = 2;
  b.paint(T.wald, (x, y) => fbm(x * 0.35, y * 0.35, 7) > 0.5 && Math.hypot(x - 7, y - 7) > 4.8); b.paint(T.sumpf, (x, y) => y < 1.1 + fbm(x * 0.5, 0, 3) * 1.2);
  d.paths.push({ id: b.id('p'), kind: 'weg', width: 1.9, pts: spline([[7, 11.4], [7.1, 12.6], [6.6, 15]], 6) });
  // piece 0 is the gate in the south; the windows look west, north-west, north-east and east
  const pts = ring(b, c, 4.75, (i) => (i === 0 ? 'offen' : [7, 11, 17, 21].includes(i) ? 'fenster' : null));
  d.rooms.push({ id: b.id('r'), pts, floor: T.platten, name: 'Halle' });
  b.stamp('feuerschale', 7, 7, { s: 1.1 }); b.light(7, 7, { bright: 6, dim: 9, color: '#ffd27a', flicker: 'magie' });
  for (const [x, y, a] of [[2, 4, 85], [2.9, 4.4, 70], [2.1, 5.5, 95], [3.1, 5.9, 80]] as [number, number, number][]) b.stamp('teppich', o + x, o + y, { s: 0.36, r: a });
  b.stamp('fass', o + 1.7, o + 6.4, { s: 0.7 }); b.stamp('sack', o + 2.9, o + 3.4, { s: 0.7 }); b.stamp('kiste', o + 7.7, o + 7.2, { s: 0.7 }); b.stamp('fass', o + 8.3, o + 6.5, { s: 0.8 });
  b.stamp('wendeltreppe', o + 7.1, o + 2.75, { s: 0.85 }); b.stamp('gitter', o + 3.5, o + 7.5, { s: 1 });
  for (const [x, y, t, s] of [[0.9, 3.4, 'nadelbaum', 0.8], [1, 9.5, 'nadelbaum', 0.9], [2.4, 12.8, 'nadelbaum', 0.8], [13.1, 4, 'nadelbaum', 0.85], [13, 9.8, 'busch', 1], [11.2, 12.9, 'nadelbaum', 0.9], [4.6, 13.2, 'busch', 0.8]] as [number, number, string, number][]) b.stamp(t, x, y, { s, r: r.int(0, 359) });
  b.label('Laterne', 7, 5.95, 0.42); b.label('Lager', o + 2.5, o + 7.15, 0.42); b.label('Eulentür', o + 7.1, o + 4, 0.38); b.label('Tor', 7, 12.3, 0.46);
  b.doc.marks.push({ id: 'treppe-hoch', type: 'treppe', x: o + 7.1, y: o + 2.75, name: 'Treppe zur Eulentür', targetMapId: MAP.stube, targetXY: at('stube', 2.5, 5) });
  b.doc.marks.push({ id: 'falltuer', type: 'treppe', x: o + 3.5, y: o + 7.5, name: 'Falltür', targetMapId: MAP.keller, targetXY: at('keller', 2.5, 3), ...secret, text: 'Von oben mit einem Balken verriegelt („Astdinger“ unten).' });
  b.mark('pin', o + 9, o + 9.2, 'Nebelhülle 3 m', { ...secret, text: 'Der Rankenhirte trägt seinen eigenen Nebel mit sich.' });
  return d;
}
function chamber(seed: number, floor: number, gap: 'west' | 'sued'): Build {
  const b = new Build('dungeon', 8, 8, makeRng(seed)); b.doc.rooms.push({ id: b.id('r'), pts: rectPts(1, 1, 6, 6), floor });
  b.paint(floor, (x, y) => x > 1 && x < 7 && y > 1 && y < 7); return b;
}
function cellar(): Doc {
  const b = chamber(1014, T.hoehle, 'west'), d = b.doc;
  b.paint(T.hoehle, (x, y) => x < 1 && y > 3.5 && y < 4.5); // the drain
  b.wall([1, 1], [7, 1]); b.wall([7, 1], [7, 7]); b.wall([7, 7], [1, 7]); b.wall([1, 7], [1, 4.5]); b.wall([1, 3.5], [1, 1]);
  b.paint(T.sumpf, (x, y) => x > 1 && x < 7 && y > 1 && y < 1.7 + fbm(x * 0.8, 1, 9) * 0.9);
  for (const [x, y, a, s] of [[1.7, 1.6, 20, 0.6], [3.2, 1.5, 160, 0.7], [4.9, 1.6, 80, 0.62], [6.3, 1.7, 230, 0.7]] as [number, number, number, number][]) b.stamp('kahlbaum', x, y, { r: a, s });
  b.stamp('gitter', 4, 4.5); b.stamp('truhe', 5.75, 5.5, { s: 1.25 }); b.stamp('fass', 1.6, 6.3, { s: 0.8 }); b.stamp('geroell', 2.4, 2.8, { s: 0.7 }); b.stamp('netz', 6.4, 6.4, { s: 0.7 });
  b.label('Wurzeln · Nebel', 4, 2.75, 0.34);
  b.mark('truhe', 5.75, 5.5, 'Heddas Truhe', { ...secret, state: 'zu', text: '2 Tränke der Heilung, Kreide, Silberspiegel (10 GM). Diebeswerkzeug SG 12. Aufbrechen ist laut (Athletik SG 14).' });
  d.marks.push({ id: 'falltuer', type: 'treppe', x: 4, y: 4.5, name: 'Falltür zur Halle', targetMapId: MAP.halle, targetXY: at('halle', 3, 7), ...secret, text: 'Von oben mit Balken verriegelt. Fingerfertigkeit SG 12, aufdrücken: Athletik SG 13, laut.' });
  b.mark('pin', 0.6, 4, 'Rinne (C)', secret);
  return d;
}
function study(): Doc {
  const b = chamber(1015, T.dielen, 'sued'), d = b.doc;
  b.wall([1, 1], [3.3, 1]); b.wall([3.3, 1], [4.7, 1], 'fenster'); b.wall([4.7, 1], [7, 1]); b.wall([7, 1], [7, 2.5]); b.wall([7, 2.5], [7, 3.5], 'fenster'); b.wall([7, 3.5], [7, 7]); b.wall([7, 7], [4.5, 7]); b.wall([4.5, 7], [3.5, 7], 'tuer', { locked: true }); b.wall([3.5, 7], [1, 7]); b.wall([1, 7], [1, 1]);
  b.stamp('rundteppich', 4, 5.2, { s: 0.8 }); b.stamp('schreibtisch', 3.2, 3.5, { s: 1.35 }); b.stamp('schriftrollen', 3.4, 3.2, { s: 0.7 }); b.stamp('labortisch', 5.6, 3.6, { s: 0.65 }); b.stamp('buecherregal', 1.5, 3, { r: 270, s: 0.9 }); b.stamp('buecherregal', 1.5, 5, { r: 270, s: 0.9 }); b.stamp('truhe', 2.2, 5.9, { s: 0.7 }); b.stamp('schriftrollen', 6.3, 5.9);
  b.light(4, 1.4, { bright: 3, dim: 6, color: '#cfe0ff', flicker: 'keins' });
  b.label('Fenster Nord (Aussicht)', 4, 1.65, 0.3); b.label('Tisch', 3.2, 4.65, 0.34); b.label('Eulentür', 4, 6.65, 0.34);
  b.mark('gegenstand', 5.6, 3.6, 'Zwillingslaterne', { ...secret, entityId: 'eul-ding-zwilling' }); b.mark('truhe', 2.2, 5.9, 'Kästchen', { ...secret, state: 'zu', text: 'Eulenbrosche und 25 GM' }); b.mark('pin', 6.6, 3, 'Ostfenster (B)', { ...secret, text: 'Hier kommt an, wer die Efeumauer hinaufklettert.' });
  d.marks.push({ id: 'treppe-runter', type: 'treppe', x: 4, y: 7.4, name: 'Treppe zur Halle', targetMapId: MAP.halle, targetXY: at('halle', 7, 4) });
  return d;
}
function region(): Doc {
  const r = makeRng(1016), b = new Build('welt', 24, 30, r), d = b.doc;
  b.paint(T.land, () => true); b.paint(T.forst, (x, y) => y > 11 && y < 26 && Math.abs(x - 12.5) > 1.6 && fbm(x * 0.16, y * 0.16, 4) > 0.36); b.paint(T.moor, (x, y) => y < 7.6 + fbm(x * 0.3, 2, 6) * 1.6);
  b.paint(T.wasser, (x, y) => Math.hypot((x - 18) / 2.7, (y - 7.2) / 1.3) < 0.8 + fbm(x, y, 2) * 0.4);
  d.paths.push({ id: b.id('p'), kind: 'fluss', width: 0.3, pts: spline([[18, 0], [17.8, 3], [17.9, 6], [17.2, 8.4], [16.2, 9.6]], 5) }, { id: b.id('p'), kind: 'bach', width: 0.14, pts: spline([[16.2, 9.8], [15.4, 13], [14.6, 17], [13, 20.5], [13.2, 24], [13.6, 27], [13.9, 30.5]], 5) }, { id: b.id('p'), kind: 'weg', width: 0.2, pts: spline([[12.1, 26.4], [12.1, 23.6], [13, 19.5], [12.4, 15.6], [12.8, 12.2]], 5) });
  b.stamp('huegel', 12.9, 12.1, { s: 1.5 }); b.stamp('weltturm', 12.9, 11.2, { s: 1.1 }); b.stamp('weltdorf', 12.2, 27.3, { s: 1.5 }); b.stamp('stamm', 16.2, 9.7, { s: 0.7, r: 20 }); b.stamp('stamm', 16.5, 9.9, { s: 0.6, r: 160 });
  for (let k = 0, used: Pt[] = []; k < 900 && used.length < 58; k++) { const x = r.range(1, 23), y = r.range(12.5, 26); if (Math.abs(x - 12.8) < 1.9 || used.some((u) => Math.hypot(u[0] - x, (u[1] - y) * 1.5) < 1.7) || (x < 9 && Math.abs(y - 18.2) < 1.2) || (x > 13 && x < 20 && Math.abs(y - 22.2) < 1) || fbm(x * 0.16, y * 0.16, 4) <= 0.36) continue; used.push([x, y]); b.stamp(r.chance(0.6) ? 'tannen' : 'wald', x, y, { s: r.range(0.85, 1.1) }); }
  for (const [x, y] of [[4, 3], [8, 5.2], [11.4, 2.6], [21, 4.4], [14.2, 6]] as Pt[]) b.stamp('schilf', x, y, { s: 0.8 });
  b.label('Eulenbach', 12.2, 28.7, 0.8); b.label('Heddas Wachturm', 7.6, 11.4, 0.72); b.label('Nebelwald', 5, 18.2, 1.05, { r: -4 }); b.label('Moor', 3.4, 1.7, 1.05); b.label('Waldpfad · ca. 2 Std.', 16.4, 22.4, 0.5); b.stamp('kompass', 21.5, 27.6, { s: 0.75 });
  b.mark('pin', 5.5, 6.6, 'Wurzelmutter (Kap. 2)', { ...secret, entityId: 'eul-fraktion-wurzelmutter' }); b.mark('pin', 18, 7.2, 'Goblinhöhle (überflutet)', { ...secret, entityId: 'eul-ort-damm' }); b.mark('pin', 16.3, 9.8, 'Wurzeldamm', { ...secret, entityId: 'eul-ort-damm' }); b.mark('pin', 13.6, 20.5, 'Bach (fast trocken)', secret);
  return d;
}

const person = (key: string, name: string, map: 'dorf' | 'halle', col: number, row: number, more: Partial<Token> = {}): Token => { const [x, y] = at(map, col, row); return { id: `eul-${key}`, name, x, y, size: 1, side: 'neutral', entityId: `eul-npc-${key}`, figureId: figureId(key), vision: null, ...more }; };
const LEVELS = [{ id: 'stube', name: 'Turmstube', mapId: MAP.stube }, { id: 'halle', name: 'Halle', mapId: MAP.halle }, { id: 'keller', name: 'Keller', mapId: MAP.keller }];

export function maps(foes: Entity<any>[]): Entity<'map'>[] {
  const foe = (key: string, id: string, name: string, col: number, row: number, figure = key): Token => ({ ...monsterToken(foes.find((m) => m.id === `eul-monster-${key}`)!, id, name, ...at('halle', col, row)), figureId: figureId(figure) });
  const map = (key: keyof typeof MAP, name: string, d: Doc, more: Partial<MapData>, e: { summary: string; secret?: string; tags: string[]; placeId: string }) => make('map', MAP[key], {
    name, summary: e.summary, secret: e.secret, tags: e.tags, links: [{ to: e.placeId, rel: 'Ort' }],
    data: { type: 'battlemap', w: d.w, h: d.h, cell: cellFor(d.w, d.h), grid: { type: 'quadrat', visible: true, unit: 1.5 }, background: {}, editor: storeDoc(d), ...compile(d), tokens: [], fog: { enabled: false, ops: [] }, ambient: 1, vision: false, ...more },
  });
  return [
    map('dorf', 'Dorfplatz', village(), { type: 'stadt', ambient: 0.8, music: 'dorf', tokens: [person('pip', 'Pip', 'dorf', 5, 10, { hidden: true }), person('bror', 'Bror Eisenfaust', 'dorf', 10, 9), person('mirelle', 'Mirelle Tannhain', 'dorf', 6, 8)] }, { summary: 'Eulenbach beim Herbstfest, Turm, Bühne und Festfeuer', secret: 'Pip steht versteckt hinter der Bühne.', tags: ['Dorf', 'Kampf'], placeId: 'eul-ort-dorf' }),
    map('halle', 'Halle', hall(), { type: 'innenraum', ambient: 0.7, music: 'geheimnis', levels: LEVELS, tokens: [
      foe('snirk', 'eul-snirk', 'Snirk', 5, 3), foe('goblin', 'eul-grizzel', 'Grizzel', 3, 10, 'grizzel'), foe('goblin', 'eul-mok', 'Mok', 6, 10, 'mok'), person('oma', 'Oma Wurzelzahn', 'halle', 3, 4, { hidden: true }),
      person('kind-1', 'Fackelkind', 'halle', 7, 5, { hidden: true, entityId: null, figureId: figureId('kind'), size: 0.8 }), person('kind-2', 'Fackelkind', 'halle', 2, 6, { hidden: true, entityId: null, figureId: figureId('kind'), size: 0.8 }),
    ] }, { summary: 'Rund und warm, in der Mitte hängt die Eulenlaterne', secret: 'Alle Goblins sind noch verdeckt. Decke sie auf, wenn die Gruppe sie sieht. Beginnt ein Kampf, übernimmt er Snirk, Grizzel und Mok genau dort, wo sie stehen.', tags: ['Wachturm', 'Kampf'], placeId: 'eul-ort-halle' }),
    map('keller', 'Keller', cellar(), { type: 'innenraum', ambient: 0.45, music: 'geheimnis', levels: LEVELS, fog: { enabled: true, ops: [] } }, { summary: 'Wurzeln brechen durch die Nordwand', secret: 'Die Karte beginnt ganz im Nebel. Decke auf, was die Gruppe erforscht.', tags: ['Wachturm', 'Kampf'], placeId: 'eul-ort-keller' }),
    map('stube', 'Turmstube', study(), { type: 'innenraum', ambient: 0.75, music: 'staunen', levels: LEVELS, fog: { enabled: true, ops: [] } }, { summary: 'Werkzeuge, Glaslinsen, ein aufgeschlagenes Buch', secret: 'Die Karte beginnt ganz im Nebel. Decke auf, wenn die Eulentür offen ist.', tags: ['Wachturm'], placeId: 'eul-ort-stube' }),
    map('gegend', 'Die Gegend', region(), { type: 'region', grid: { type: 'keins', visible: false, unit: 300 }, music: 'dorf' }, { summary: 'Eulenbach, Nebelwald, Heddas Wachturm und das Moor', tags: ['Übersicht'], placeId: 'eul-ort-wald' }),
  ];
}
