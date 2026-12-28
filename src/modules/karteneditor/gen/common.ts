import type { Light, MapObject, Pt } from '@/core/types';
import { emptyDoc, type Doc, type DocWall, type Spawn, type Stamp, type Theme } from '../model';
import type { Rng } from '../rng';

export interface GenResult { /** creature types that belong here, taken before all others */ folk?: string[];
  doc: Doc; spawns: Spawn[]; name: string;
  /** light of this map, where it differs from the generator */
  view?: { ambient: number; vision: boolean };
  /** further maps that belong to this one, itself included, from top to bottom */
  decks?: { title: string; res: GenResult }[];
  /** marks that lead to another deck: index in `decks` and where one arrives */
  stairs?: { mark: string; to: number; at: Pt }[];
}
/** Builder with ids that depend on the order only, so that the same seed gives the same map. */
export class Build {
  doc: Doc; spawns: Spawn[] = []; private n = 0;
  constructor(theme: Theme, w: number, h: number, public r: Rng) { this.doc = emptyDoc(theme, w, h); }
  id = (p = 'g') => `${p}${(this.n++).toString(36)}`;
  stamp(t: string, x: number, y: number, o: Partial<Stamp> = {}) { const s: Stamp = { id: this.id('s'), t, x: +x.toFixed(2), y: +y.toFixed(2), r: 0, s: 1, ...o }; s.r = Math.round(s.r); s.s = +s.s.toFixed(2); this.doc.stamps.push(s); return s; }
  light(x: number, y: number, o: Partial<Light> = {}) { this.doc.lights.push({ id: this.id('l'), x: +x.toFixed(2), y: +y.toFixed(2), bright: 4, dim: 8, color: '#ffb066', flicker: 'fackel', on: true, ...o }); }
  wall(a: Pt, b: Pt, kind: DocWall['kind'] = 'wand', o: Partial<DocWall> = {}) { this.doc.walls.push({ id: this.id('w'), a, b, kind, ...(kind === 'tuer' || kind === 'geheimtuer' ? { open: false } : {}), ...o }); }
  mark(type: MapObject['type'], x: number, y: number, name: string, o: Partial<MapObject> = {}) { this.doc.marks.push({ id: this.id('m'), type, x: +x.toFixed(2), y: +y.toFixed(2), name, ...o }); }
  label(text: string, x: number, y: number, size: number, o: Partial<Doc['labels'][0]> = {}) { this.doc.labels.push({ id: this.id('t'), text, x: +x.toFixed(2), y: +y.toFixed(2), size, ...o }); }
  spawn(x: number, y: number, role: Spawn['role'], room?: string) { this.spawns.push({ x: +x.toFixed(2), y: +y.toFixed(2), role, room }); }
  paint(id: number, test: (x: number, y: number) => boolean) { const { doc } = this, W = doc.w * doc.res; for (let i = 0; i < doc.terrain.length; i++) if (test(((i % W) + 0.5) / doc.res, (Math.floor(i / W) + 0.5) / doc.res)) doc.terrain[i] = id; }
}
export const TRAPS: [string, string][] = [
  ['Fallgrube', '3 m tief, 1W6 Wuchtschaden. Entdecken SG 12, Geschicklichkeit SG 12 zum Ausweichen.'], ['Giftpfeile', 'Druckplatte, 1W10 Stichschaden und Konstitution SG 11 oder vergiftet für 1 Stunde.'], ['Pendelklinge', '2W10 Hiebschaden, Geschicklichkeit SG 13 halbiert.'], ['Fallnetz', 'Geschicklichkeit SG 11 oder festgesetzt. Befreien mit Stärke SG 11.'], ['Flammenrune', '2W6 Feuerschaden im Umkreis von 3 m, Geschicklichkeit SG 13 halbiert.'], ['Klingelschnur', 'Kein Schaden, aber alle Wachen im Umkreis sind gewarnt. Entdecken SG 13.'], ['Rollender Fels', '3W10 Wuchtschaden im Gang, Geschicklichkeit SG 14 rettet in eine Nische.'],
];
const PRE = ['Eichen', 'Raben', 'Silber', 'Nebel', 'Dorn', 'Grau', 'Falken', 'Winter', 'Mond', 'Wolfs', 'Birken', 'Sturm', 'Salz', 'Aschen', 'Fuchs', 'Glut', 'Weiden', 'Bären', 'Kupfer', 'Tannen', 'Krähen', 'Sonnen', 'Eisen', 'Hirsch'];
const SUF = ['furt', 'heim', 'wacht', 'hafen', 'brück', 'feld', 'tal', 'burg', 'grund', 'au', 'born', 'walde', 'stein', 'ried', 'fels', 'moor'];
export const townName = (r: Rng, coast = false) => r.pick(PRE) + r.pick(coast ? ['hafen', 'bucht', 'strand', 'kliff', 'sund', 'anker'] : SUF.filter((s) => s !== 'hafen'));
const LAND_A = ['Val', 'Mor', 'Kael', 'Ist', 'Dra', 'Oru', 'Syl', 'Ner', 'Tha', 'Bel', 'Ark', 'Fen'], LAND_B = ['dor', 'mark', 'garth', 'eria', 'wyn', 'ath', 'ion', 'land', 'ora', 'heim'];
export const landName = (r: Rng) => r.pick(LAND_A) + r.pick(LAND_B);
export const placeAdj = (r: Rng) => r.pick(['Graue', 'Stille', 'Alte', 'Zerrissene', 'Goldene', 'Singende', 'Schwarze', 'Verlorene', 'Weiße', 'Brennende']);
/** smooth line through points */
export function spline(p: Pt[], step = 6): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < step; k++) { const t = k / step, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((n) => +(0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t2 + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t3)).toFixed(2)) as Pt); } }
  out.push(p[p.length - 1]); return out;
}
/** edges between different regions become walls, straight pieces are merged; doors stay single edges */
export function gridWalls(b: Build, region: (x: number, y: number) => number, w: number, h: number, doors: Map<string, DocWall['kind'] | 'offen'>) {
  for (let y = 0; y <= h; y++) { let from = -1; for (let x = 0; x <= w; x++) { const wall = x < w && region(x, y - 1) !== region(x, y), d = doors.get(`h${x},${y}`); if (wall && !d) { if (from < 0) from = x; } else { if (from >= 0) b.wall([from, y], [x, y]); from = -1; if (wall && d && d !== 'offen') b.wall([x, y], [x + 1, y], d); } } }
  for (let x = 0; x <= w; x++) { let from = -1; for (let y = 0; y <= h; y++) { const wall = y < h && region(x - 1, y) !== region(x, y), d = doors.get(`v${x},${y}`); if (wall && !d) { if (from < 0) from = y; } else { if (from >= 0) b.wall([x, from], [x, y]); from = -1; if (wall && d && d !== 'offen') b.wall([x, y], [x, y + 1], d); } } }
}
