import type { Id, Light, MapData, MapObject, Pt, Wall } from '@/core/types';
import { nanoid } from 'nanoid';
import { contours, inPoly, simplify } from './geo';

/** Source format of the editor, kept in `MapData.editor`. Everything in cells. */
export type Theme = 'dungeon' | 'hoehle' | 'haus' | 'natur' | 'welt';
export interface Room { id: Id; pts: Pt[]; floor: number; name?: string; purpose?: string; /** stands higher than the rest, like the quarterdeck of a ship */ raised?: boolean }
export interface PathLine { id: Id; kind: 'weg' | 'strasse' | 'bach' | 'fluss' | 'grenze'; pts: Pt[]; width: number }
/** `s` scale, `r` degrees, `f` mirrored */
export interface Stamp { id: Id; t: string; x: number; y: number; r: number; s: number; f?: boolean }
export interface Label { id: Id; x: number; y: number; text: string; size: number; r?: number; tone?: 'tinte' | 'rot' | 'hell'; /** only in the editor, never baked */ dm?: boolean }
/** `hide`: blocks sight, is not drawn (houses seen from above) */
export type DocWall = Wall & { hide?: boolean };
export type LayerId = 'gelaende' | 'raeume' | 'waende' | 'objekte' | 'licht' | 'schrift' | 'marken';
export interface Spawn { x: number; y: number; role: 'wache' | 'boss' | 'schwarm'; room?: string }
export interface Doc {
  v: 1; theme: Theme; w: number; h: number;
  /** terrain that fills the whole map */
  base: number;
  /** terrain samples per cell and edge */
  res: number;
  terrain: Uint8Array;
  rooms: Room[]; walls: DocWall[]; paths: PathLine[]; stamps: Stamp[]; lights: Light[]; labels: Label[]; marks: MapObject[];
  layers: Partial<Record<LayerId, { hidden?: boolean; locked?: boolean }>>;
  backdrop?: { assetId: Id; opacity: number } | null;
  wallStyle: 'stein' | 'holz';
  gen?: { type: string; seed: number; opts: Record<string, any> };
}
export const LAYERS: { id: LayerId; label: string }[] = [
  { id: 'gelaende', label: 'Gelände' }, { id: 'raeume', label: 'Räume und Wege' }, { id: 'waende', label: 'Wände und Türen' }, { id: 'objekte', label: 'Objekte' }, { id: 'licht', label: 'Lichter' }, { id: 'schrift', label: 'Beschriftung' }, { id: 'marken', label: 'Marken (nur für Dich)' },
];

// ------------------------------------------------------------------ terrain
export interface Terrain { id: number; key: string; label: string; color: string; group: 'boden' | 'natur' | 'gefahr' | 'welt'; /** hard = ink outline */ hard?: boolean; zone?: 'schwierig' | 'gefahr' | 'wasser' }
export const T = { frei: 0, fels: 1, platten: 2, hoehle: 3, erde: 4, gras: 5, wald: 6, sand: 7, schnee: 8, wasser: 9, tief: 10, lava: 11, abgrund: 12, dielen: 13, pflaster: 14, sumpf: 15, marmor: 16, acker: 17, himmel: 18, meer: 20, land: 21, wueste: 22, eis: 23, moor: 24, forst: 25, bergland: 26 } as const;
export const TERRAINS: Terrain[] = [
  { id: T.platten, key: 'platten', label: 'Steinplatten', color: '#b9ae9a', group: 'boden' }, { id: T.dielen, key: 'dielen', label: 'Dielen', color: '#9a6b3f', group: 'boden' }, { id: T.marmor, key: 'marmor', label: 'Marmor', color: '#cfc8bd', group: 'boden' }, { id: T.pflaster, key: 'pflaster', label: 'Pflaster', color: '#a1957f', group: 'boden' }, { id: T.hoehle, key: 'hoehle', label: 'Höhlenboden', color: '#a08f76', group: 'boden' }, { id: T.fels, key: 'fels', label: 'Massiver Fels', color: '#c7ae81', group: 'boden' },
  { id: T.gras, key: 'gras', label: 'Gras', color: '#8c9a55', group: 'natur' }, { id: T.wald, key: 'wald', label: 'Waldboden', color: '#6d7440', group: 'natur' }, { id: T.erde, key: 'erde', label: 'Erde', color: '#9c7a51', group: 'natur' }, { id: T.sand, key: 'sand', label: 'Sand', color: '#d9bf86', group: 'natur' }, { id: T.schnee, key: 'schnee', label: 'Schnee', color: '#e6e8e6', group: 'natur' }, { id: T.acker, key: 'acker', label: 'Acker', color: '#a98a4f', group: 'natur' },
  { id: T.wasser, key: 'wasser', label: 'Wasser', color: '#5d8f94', group: 'gefahr', hard: true, zone: 'wasser' }, { id: T.tief, key: 'tief', label: 'Tiefes Wasser', color: '#355f6b', group: 'gefahr', hard: true, zone: 'wasser' }, { id: T.sumpf, key: 'sumpf', label: 'Sumpf', color: '#66693f', group: 'gefahr', hard: true, zone: 'schwierig' }, { id: T.lava, key: 'lava', label: 'Lava', color: '#e2571c', group: 'gefahr', hard: true, zone: 'gefahr' }, { id: T.abgrund, key: 'abgrund', label: 'Abgrund', color: '#1d1714', group: 'gefahr', hard: true, zone: 'gefahr' }, { id: T.himmel, key: 'himmel', label: 'Himmel', color: '#8fb4cf', group: 'gefahr', hard: true, zone: 'gefahr' },
  { id: T.meer, key: 'meer', label: 'Meer', color: '#a9b99f', group: 'welt' }, { id: T.land, key: 'land', label: 'Land', color: '#e0cb9b', group: 'welt' }, { id: T.forst, key: 'forst', label: 'Waldland', color: '#bdb878', group: 'welt' }, { id: T.bergland, key: 'bergland', label: 'Bergland', color: '#c9b08a', group: 'welt' }, { id: T.wueste, key: 'wueste', label: 'Wüste', color: '#ecd394', group: 'welt' }, { id: T.eis, key: 'eis', label: 'Eis', color: '#ece8da', group: 'welt' }, { id: T.moor, key: 'moor', label: 'Moor', color: '#b3ae80', group: 'welt' },
];
export const terrainById = (id: number) => TERRAINS.find((t) => t.id === id);

/** run-length text, letters for the value: 'A12B3…' */
export function packTerrain(t: Uint8Array): string { let out = '', i = 0; while (i < t.length) { let n = 1; while (i + n < t.length && t[i + n] === t[i]) n++; out += String.fromCharCode(65 + t[i]) + (n > 1 ? n : ''); i += n; } return out; }
export function unpackTerrain(s: string, size: number): Uint8Array { const t = new Uint8Array(size); let i = 0; for (const m of s.matchAll(/([A-\x7e])(\d*)/g)) { const n = m[2] ? +m[2] : 1; t.fill(m[1].charCodeAt(0) - 65, i, i + n); i += n; } return t; }

export const eid = () => nanoid(8);
export function emptyDoc(theme: Theme, w: number, h: number): Doc {
  const res = 2, base = { dungeon: T.fels, hoehle: T.fels, haus: T.gras, natur: T.gras, welt: T.meer }[theme];
  return { v: 1, theme, w, h, base, res, terrain: new Uint8Array(w * res * h * res), rooms: [], walls: [], paths: [], stamps: [], lights: [], labels: [], marks: [], layers: {}, wallStyle: theme === 'haus' ? 'holz' : 'stein' };
}
export const storeDoc = (d: Doc) => ({ ...d, terrain: packTerrain(d.terrain) });
export function readDoc(raw: any, map: MapData): Doc {
  if (!raw || raw.v !== 1) return { ...emptyDoc(map.type === 'welt' ? 'welt' : 'natur', map.w, map.h), walls: map.walls ?? [], lights: map.lights ?? [], marks: map.objects ?? [], backdrop: map.background?.assetId ? { assetId: map.background.assetId, opacity: 1 } : null };
  return { ...raw, terrain: unpackTerrain(raw.terrain, raw.w * raw.res * raw.h * raw.res) };
}
export function resizeDoc(d: Doc, w: number, h: number): Doc {
  const t = new Uint8Array(w * d.res * h * d.res);
  for (let y = 0; y < Math.min(h, d.h) * d.res; y++) t.set(d.terrain.subarray(y * d.w * d.res, y * d.w * d.res + Math.min(w, d.w) * d.res), y * w * d.res);
  return { ...d, w, h, terrain: t };
}
export const sampleAt = (d: Doc, x: number, y: number) => { const X = Math.floor(x * d.res), Y = Math.floor(y * d.res), W = d.w * d.res; return X < 0 || Y < 0 || X >= W || Y >= d.h * d.res ? 0 : d.terrain[Y * W + X]; };
export const terrainAt = (d: Doc, x: number, y: number) => sampleAt(d, x, y) || d.base;

// ------------------------------------------------------------------ what the table gets
/** outline polygons of all samples that pass the test */
export function outline(d: Doc, test: (id: number) => boolean, tolerance = 0.12): Pt[][] {
  const W = d.w * d.res, H = d.h * d.res, f = new Float32Array((W + 2) * (H + 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (test(d.terrain[y * W + x])) f[(y + 1) * (W + 2) + x + 1] = 1;
  const clampX = (v: number) => Math.min(d.w, Math.max(0, v)), clampY = (v: number) => Math.min(d.h, Math.max(0, v));
  return contours(f, W + 2, H + 2, 0.5).filter((c) => c.length > 6).map((c) => simplify(c.map(([x, y]) => [clampX((x - 0.5) / d.res), clampY((y - 0.5) / d.res)] as Pt), tolerance));
}
const round = (n: number) => Math.round(n * 100) / 100;
/** real walls, lights and objects from the layers. Rock around painted ground becomes a wall by itself. */
export function compile(d: Doc): Pick<MapData, 'walls' | 'lights' | 'objects' | 'zones'> {
  const walls: Wall[] = d.walls.map(({ hide: _, ...w }) => w);
  if (d.base === T.fels) for (const [i, ring] of outline(d, (t) => t !== 0 && t !== T.fels).entries()) for (let k = 0; k < ring.length; k++) {
    const a = ring[k], b = ring[(k + 1) % ring.length], m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05 || d.rooms.some((r) => inPoly(m, r.pts))) continue;
    walls.push({ id: `fels-${i}-${k}`, a: [round(a[0]), round(a[1])], b: [round(b[0]), round(b[1])], kind: 'wand' });
  }
  const zones: MapData['zones'] = [];
  for (const t of TERRAINS) if (t.zone) for (const [i, ring] of outline(d, (x) => x === t.id).entries()) zones.push({ id: `${t.key}-${i}`, points: ring.map(([x, y]) => [round(x), round(y)] as Pt), type: t.zone, text: t.label, hidden: false });
  for (const r of d.rooms) if (r.raised) zones.push({ id: `hoch-${r.id}`, points: r.pts.map(([x, y]) => [round(x), round(y)] as Pt), type: 'hoehe', text: r.name, hidden: false, quiet: true });
  return { walls, lights: d.lights, objects: d.marks, zones };
}
