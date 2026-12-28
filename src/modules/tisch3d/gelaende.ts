import type { MapData, Pt, Scenery, Wall } from '@/core/types';
import { inPoly } from '@/modules/karteneditor/geo';
import { T, unpackTerrain } from '@/modules/karteneditor/model';
import { type Area, march } from './marsch';

/** From map data to shapes. Pure: cells in, triangles out. x and z are the cells of the map, y points up, 1 = one cell. */
export type Stuff = 'offen' | 'fels' | 'wasser' | 'tief' | 'lava' | 'abgrund' | 'himmel';
export interface Shape3 { pos: number[]; nor: number[] }
export const DEPTH: Record<Stuff, number> = { offen: 0, fels: 0, wasser: -0.1, tief: -0.2, lava: -0.12, abgrund: -0.52, himmel: -0.52 };
/** thickness of the board the map stands on */
export const BOARD = 0.55;
const STUFF: Record<number, Stuff> = { [T.wasser]: 'wasser', [T.tief]: 'tief', [T.lava]: 'lava', [T.abgrund]: 'abgrund', [T.himmel]: 'himmel', [T.fels]: 'fels' };

export interface Samples { nx: number; ny: number; res: number; at: (i: number, j: number) => Stuff; id: (i: number, j: number) => number }
/** What lies where, in samples of `res` per cell. Outside the map the border repeats. */
export function samples(m: Pick<MapData, 'w' | 'h'>, s?: Scenery): Samples {
  const res = s?.res ?? 1, nx = Math.max(1, Math.round(m.w * res)), ny = Math.max(1, Math.round(m.h * res)), ids = new Uint8Array(nx * ny), rock = s?.base === T.fels;
  const raw = s?.terrain ? unpackTerrain(s.terrain, nx * ny) : null;
  if (s) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let id = raw?.[j * nx + i] || s.base;
    if (rock && id === T.fels) { const p: Pt = [(i + 0.5) / res, (j + 0.5) / res]; if (s.rooms.some((r) => inPoly(p, r))) id = T.platten; }
    ids[j * nx + i] = id;
  }
  const id = (i: number, j: number) => ids[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  return { nx, ny, res, id, at: (i, j) => STUFF[id(i, j)] ?? 'offen' };
}

const out = (): Shape3 => ({ pos: [], nor: [] });
/** Flat area at one height, seen from above. */
function lay(to: Shape3, a: Area, y: number) { for (let k = 0; k < a.tris.length; k += 3) for (const p of [a.tris[k], a.tris[k + 1], a.tris[k + 2]]) { to.pos.push(p[0], y, p[1]); to.nor.push(0, 1, 0); } }
/** Upright faces along a border. Normals are soft, so that a cave looks washed out and not like stairs. */
function fence(to: Shape3, rim: [Pt, Pt][], y0: number, y1: number, outward: boolean) {
  const key = (p: Pt) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, sum = new Map<string, Pt>();
  const n = ([a, b]: [Pt, Pt]): Pt => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, q = outward ? 1 : -1; return [(-dz / l) * q, (dx / l) * q]; };
  for (const e of rim) { const v = n(e); for (const p of e) { const k = key(p), o = sum.get(k) ?? [0, 0]; sum.set(k, [o[0] + v[0], o[1] + v[1]]); } }
  const soft = (p: Pt, own: Pt): Pt => { const v = sum.get(key(p))!, l = Math.hypot(...v); return l > 1.1 ? [v[0] / l, v[1] / l] : own; };
  for (const e of rim) {
    const v = n(e), [a, b] = outward ? e : [e[1], e[0]], na = soft(a, v), nb = soft(b, v);
    for (const [p, y, q] of [[a, y0, na], [b, y0, nb], [b, y1, nb], [a, y0, na], [b, y1, nb], [a, y1, na]] as [Pt, number, Pt][]) { to.pos.push(p[0], y, p[1]); to.nor.push(q[0], 0, q[1]); }
  }
}
export interface Terrain3 { floor: Shape3; rock: Shape3; /** faces between heights */ banks: Shape3; water: Shape3; lava: Shape3; pit: Shape3; board: Shape3 }
/** Ground with sunken water, lava and chasms, and the rock between the rooms as a raised block. */
export function terrain(m: Pick<MapData, 'w' | 'h'>, s: Samples, rockHeight: number): Terrain3 {
  const t: Terrain3 = { floor: out(), rock: out(), banks: out(), water: out(), lava: out(), pit: out(), board: out() };
  const at = (i: number, j: number): Pt => [Math.max(0, Math.min(m.w, (i + 0.5) / s.res)), Math.max(0, Math.min(m.h, (j + 0.5) / s.res))], area = (...k: Stuff[]) => march(s.nx, s.ny, (i, j) => k.includes(s.at(i, j)), at);
  lay(t.floor, area('offen'), 0);
  const rock = area('fels'); lay(t.rock, rock, rockHeight); fence(t.rock, rock.rim, 0, rockHeight, true); lay(t.floor, rock, -0.01);
  for (const [kinds, to, depth] of [[['wasser', 'tief'], 'water', DEPTH.wasser], [['lava'], 'lava', DEPTH.lava], [['abgrund'], 'pit', DEPTH.abgrund]] as [Stuff[], 'water' | 'lava' | 'pit', number][]) {
    const a = area(...kinds); lay(t[to], a, depth); fence(t.banks, a.rim, depth, 0, false);
  }
  const sky = area('himmel'); lay(t.floor, sky, DEPTH.himmel); fence(t.banks, sky.rim, DEPTH.himmel, 0, false);
  // the edge of the board, as high as what lies there
  const edge = (a: Pt, b: Pt, nx: number, nz: number, y: number) => { for (const [p, h] of [[a, -BOARD], [b, -BOARD], [b, y], [a, -BOARD], [b, y], [a, y]] as [Pt, number][]) { t.board.pos.push(p[0], h, p[1]); t.board.nor.push(nx, 0, nz); } };
  const top = (i: number, j: number) => (s.at(i, j) === 'fels' ? rockHeight : DEPTH[s.at(i, j)]), run = (n: number, h: (k: number) => number, put: (a: number, b: number, y: number) => void) => { for (let k = 0, from = 0; k <= n; k++) if (k === n || h(k) !== h(from)) { put(from / s.res, k === n ? Infinity : k / s.res, h(from)); from = k; } };
  run(s.nx, (i) => top(i, s.ny - 1), (a, b, y) => edge([a, m.h], [Math.min(b, m.w), m.h], 0, 1, y)); run(s.nx, (i) => top(i, 0), (a, b, y) => edge([Math.min(b, m.w), 0], [a, 0], 0, -1, y));
  run(s.ny, (j) => top(0, j), (a, b, y) => edge([0, a], [0, Math.min(b, m.h)], -1, 0, y)); run(s.ny, (j) => top(s.nx - 1, j), (a, b, y) => edge([m.w, Math.min(b, m.h)], [m.w, a], 1, 0, y));
  return t;
}

// ------------------------------------------------------------------ whole worlds: hills instead of steps
const fract = (n: number) => n - Math.floor(n), hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
export function noise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t; }
export interface Field { nx: number; ny: number; dx: number; dy: number; h: Float32Array; at: (x: number, y: number) => number }
/** Heights of a world map: flat sea, land that rises from the shore, mountains where the map has them. */
export function hills(m: Pick<MapData, 'w' | 'h'>, s: Samples, sc: Scenery): Field {
  const k = Math.min(3, 190 / Math.max(m.w, m.h)), nx = Math.max(2, Math.round(m.w * k)), ny = Math.max(2, Math.round(m.h * k)), dx = m.w / nx, dy = m.h / ny, W = nx + 1;
  const soft = (test: (id: number) => boolean, r: number) => {
    let f = new Float32Array(W * (ny + 1)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) f[j * W + i] = test(s.id(Math.floor(i * dx * s.res), Math.floor(j * dy * s.res))) ? 1 : 0;
    for (let n = 0; n < r; n++) { const g = new Float32Array(f.length); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { let a = 0, c = 0; for (const [p, q] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + p, y = j + q; if (x < 0 || y < 0 || x > nx || y > ny) continue; a += f[y * W + x]; c++; } g[j * W + i] = a / c; } f = g; }
    return f;
  };
  const wet = (id: number) => id === T.meer || id === 0 || id === T.wasser || id === T.tief, land = soft((id) => !wet(id), 2), high = soft((id) => id === T.bergland, 3), h = new Float32Array(W * (ny + 1));
  const peaks = sc.pieces.filter((p) => PEAK[p.t]);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = i * dx, y = j * dy, l = Math.max(0, land[j * W + i] * 2 - 1); let v = l * (0.1 + 0.1 * noise(x * 0.5, y * 0.5)) + high[j * W + i] * (0.25 + 0.55 * noise(x * 0.9 + 7, y * 0.9));
    for (const p of peaks) { const [r, up] = PEAK[p.t], d = Math.hypot(x - p.x, y - p.y) / (r * p.s); if (d < 1) v = Math.max(v, l * 0.12 + up * p.s * (1 - d) ** 1.3 * (0.8 + 0.4 * noise(x * 3 + p.x, y * 3 + p.y)) * (p.t === 'vulkan' && d < 0.22 ? 0.72 + d : 1)); }
    h[j * W + i] = v;
  }
  return { nx, ny, dx, dy, h, at: (x, y) => { const u = Math.max(0, Math.min(nx - 1e-6, x / dx)), v = Math.max(0, Math.min(ny - 1e-6, y / dy)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * W + i; return (h[o] * (1 - a) + h[o + 1] * a) * (1 - b) + (h[o + W] * (1 - a) + h[o + W + 1] * a) * b; } };
}
/** mountains of the world map grow out of the ground: radius and height in cells */
export const PEAK: Record<string, [number, number]> = { berg: [1.15, 1.25], gebirge: [0.85, 0.8], vulkan: [1.3, 1.35], huegel: [0.9, 0.3] };

// ------------------------------------------------------------------ walls
export type Tone = 'stein' | 'kappe' | 'holz' | 'balken' | 'glas' | 'geheim' | 'eisen';
/** A box that stands upright: centre, length along its angle, thickness, from y0 to y1. */
export interface Block { x: number; z: number; len: number; thick: number; y0: number; y1: number; angle: number; tone: Tone }
export interface Door { id: string; /** hinge */ x: number; z: number; angle: number; width: number; height: number; open: boolean; secret: boolean; locked: boolean; mid: Pt }
const same = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;
export function buildWalls(walls: Wall[], o: { height: number; wood?: boolean; veiled?: [Pt, Pt][]; /** is there rock at this point? */ rock?: (p: Pt) => boolean; /** in a cave every wall next to rock is rock itself */ cave?: boolean }): { blocks: Block[]; doors: Door[] } {
  const blocks: Block[] = [], doors: Door[] = [], H = o.height, TH = o.wood ? 0.16 : 0.26, body: Tone = o.wood ? 'holz' : 'stein', cap: Tone = o.wood ? 'balken' : 'kappe';
  const hides = (w: Wall) => !!o.veiled?.some(([a, b]) => (same(a, w.a) && same(b, w.b)) || (same(a, w.b) && same(b, w.a)));
  const solid = walls.filter((w) => w.kind !== 'gelaende' && !hides(w)), opening = (p: Pt) => solid.some((w) => (w.kind === 'tuer') && (same(w.a, p) || same(w.b, p)));
  for (const w of solid) {
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], len = Math.hypot(dx, dz); if (len < 0.03) continue;
    const angle = Math.atan2(dz, dx), ux = dx / len, uz = dz / len, mid: Pt = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2];
    const block = (from: number, to: number, y0: number, y1: number, thick: number, tone: Tone) => { if (to - from > 0.01 && y1 > y0) blocks.push({ x: w.a[0] + ux * (from + to) / 2, z: w.a[1] + uz * (from + to) / 2, len: to - from, thick, y0, y1, angle, tone }); };
    if (w.kind === 'tuer') {
      const post = Math.min(0.14, len * 0.12), top = Math.min(H * 0.94, 1.5);
      block(-0.02, post, 0, H, TH + 0.08, 'balken'); block(len - post, len + 0.02, 0, H, TH + 0.08, 'balken'); if (H - top > 0.04) block(0, len, top, H, TH + 0.02, 'balken');
      doors.push({ id: w.id, x: w.a[0] + ux * post, z: w.a[1] + uz * post, angle, width: len - 2 * post, height: top - 0.03, open: !!w.open, secret: false, locked: !!w.locked, mid }); continue;
    }
    if (w.kind === 'geheimtuer') { if (w.open) doors.push({ id: w.id, x: w.a[0], z: w.a[1], angle, width: len, height: H, open: true, secret: true, locked: false, mid }); else { block(0, len, 0, H, TH + 0.01, 'geheim'); block(0, len, H, H + 0.07, TH + 0.09, cap); doors.push({ id: w.id, x: w.a[0], z: w.a[1], angle, width: len, height: H, open: false, secret: true, locked: !!w.locked, mid }); } continue; }
    // painted rock stands already as a block
    const nx = -uz * 0.3, nz = ux * 0.3; if (w.kind === 'wand' && o.rock && (o.cave || slanted(w) || w.id.startsWith('fels-')) && o.rock([mid[0] + nx, mid[1] + nz]) !== o.rock([mid[0] - nx, mid[1] - nz])) continue;
    // corners are filled by letting walls run half their thickness further, but never into a doorway
    const a = opening(w.a) ? 0 : -TH / 2, b = len + (opening(w.b) ? 0 : TH / 2);
    if (w.kind === 'fenster') { const low = H * 0.42, up = H * 0.86; block(a, b, 0, low, TH, body); block(a, b, up, H, TH, body); for (let k = 0; k <= Math.ceil(len); k++) { const p = (k / Math.ceil(len)) * len; block(Math.max(a, p - 0.06), Math.min(b, p + 0.06), low, up, TH * 0.9, 'balken'); } block(0, len, low, up, 0.03, 'glas'); }
    else block(a, b, 0, H, TH, body);
    block(a - 0.03, b + 0.03, H, H + 0.07, TH + 0.08, cap);
  }
  return { blocks, doors };
}
/** Slanting walls come from painted rock (`compile()` in the map editor); rooms are built straight. */
const slanted = (w: Wall) => { const dx = Math.abs(w.b[0] - w.a[0]), dz = Math.abs(w.b[1] - w.a[1]); return dx > 0.04 && dz > 0.04; };

const TILE = 0.62;
/** Boxes as triangles, one shape per tone. uv in metres-like tiles, so that stones have the same size everywhere. */
export function blockShapes(blocks: Block[]): Map<Tone, Shape3 & { uv: number[] }> {
  const res = new Map<Tone, Shape3 & { uv: number[] }>();
  for (const b of blocks) {
    let t = res.get(b.tone); if (!t) res.set(b.tone, (t = { pos: [], nor: [], uv: [] }));
    const c = Math.cos(b.angle), s = Math.sin(b.angle), l = b.len / 2, d = b.thick / 2, off = fract(b.x * 0.37 + b.z * 0.71);
    const P = (u: number, y: number, v: number): [number, number, number] => [b.x + u * c - v * s, y, b.z + u * s + v * c], N = (u: number, y: number, v: number): [number, number, number] => [u * c - v * s, y, u * s + v * c];
    const quad = (p: [number, number, number][], n: [number, number, number], uv: [number, number][]) => { for (const k of [0, 1, 2, 0, 2, 3]) { t.pos.push(...p[k]); t.nor.push(...n); t.uv.push(...uv[k]); } };
    const U = b.len / TILE, V0 = b.y0 / TILE, V1 = b.y1 / TILE, D = b.thick / TILE;
    quad([P(-l, b.y0, d), P(l, b.y0, d), P(l, b.y1, d), P(-l, b.y1, d)], N(0, 0, 1), [[off, V0], [off + U, V0], [off + U, V1], [off, V1]]);
    quad([P(l, b.y0, -d), P(-l, b.y0, -d), P(-l, b.y1, -d), P(l, b.y1, -d)], N(0, 0, -1), [[off, V0], [off + U, V0], [off + U, V1], [off, V1]]);
    quad([P(l, b.y0, d), P(l, b.y0, -d), P(l, b.y1, -d), P(l, b.y1, d)], N(1, 0, 0), [[0, V0], [D, V0], [D, V1], [0, V1]]);
    quad([P(-l, b.y0, -d), P(-l, b.y0, d), P(-l, b.y1, d), P(-l, b.y1, -d)], N(-1, 0, 0), [[0, V0], [D, V0], [D, V1], [0, V1]]);
    quad([P(-l, b.y1, d), P(l, b.y1, d), P(l, b.y1, -d), P(-l, b.y1, -d)], N(0, 1, 0), [[off, 0], [off + U, 0], [off + U, D], [off, D]]);
    if (b.y0 > 0) quad([P(-l, b.y0, -d), P(l, b.y0, -d), P(l, b.y0, d), P(-l, b.y0, d)], N(0, -1, 0), [[off, 0], [off + U, 0], [off + U, D], [off, D]]);
  }
  return res;
}

/** Raised ground drawn on the table ("Höhe"). Figures stand on top of it. */
export const RAISE = 0.6;
export const raised = (m: Pick<MapData, 'zones'>) => (m.zones ?? []).filter((z) => z.type === 'hoehe' && z.points.length > 2);
/** Height under a point: raised ground, water, hills of a world. */
export function heightOf(m: MapData, s: Samples, hill?: Field, rockHeight = 0): (x: number, y: number) => number {
  const up = raised(m);
  return (x, y) => { if (hill) return hill.at(x, y); if (up.some((z) => inPoly([x, y], z.points))) return RAISE; const k = s.at(Math.floor(x * s.res), Math.floor(y * s.res)); return k === 'fels' ? rockHeight : k === 'abgrund' || k === 'himmel' ? 0 : DEPTH[k]; };
}

// ------------------------------------------------------------------ picking
export type V3 = [number, number, number];
/** First hit of a ray with an upright cylinder, as distance along the ray. */
export function hitCylinder(o: V3, d: V3, x: number, z: number, r: number, y0: number, y1: number): number | null {
  const ox = o[0] - x, oz = o[2] - z, a = d[0] * d[0] + d[2] * d[2], b = 2 * (ox * d[0] + oz * d[2]), c = ox * ox + oz * oz - r * r, D = b * b - 4 * a * c;
  let best: number | null = null; const take = (t: number) => { if (t > 0 && (best === null || t < best)) best = t; };
  if (a > 1e-12 && D >= 0) for (const q of [-1, 1]) { const t = (-b + q * Math.sqrt(D)) / (2 * a), y = o[1] + d[1] * t; if (y >= y0 && y <= y1) take(t); }
  if (Math.abs(d[1]) > 1e-9) for (const y of [y0, y1]) { const t = (y - o[1]) / d[1], px = ox + d[0] * t, pz = oz + d[2] * t; if (px * px + pz * pz <= r * r) take(t); }
  return best;
}
/** Where a ray meets the ground. Two steps are enough for low steps in the terrain. */
export function hitGround(o: V3, d: V3, height: (x: number, y: number) => number): Pt | null {
  if (d[1] > -1e-4) return null;
  let y = 0, p: Pt = [0, 0];
  for (let k = 0; k < 6; k++) { const t = (y - o[1]) / d[1]; p = [o[0] + d[0] * t, o[2] + d[2] * t]; const h = height(...p); if (Math.abs(h - y) < 0.004) break; y = h; }
  return p;
}
