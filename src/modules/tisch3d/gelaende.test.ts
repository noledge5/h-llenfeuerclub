import { describe, expect, it } from 'vitest';
import type { MapData, Scenery, Wall } from '@/core/types';
import { mapForDevice, sceneryOf } from '@/core/visibility';
import { GENERATORS, initialOptions } from '@/modules/karteneditor/gen';
import { emptyDoc, storeDoc, T } from '@/modules/karteneditor/model';
import { blockShapes, buildWalls, heightOf, hills, hitCylinder, hitGround, RAISE, samples, terrain } from './gelaende';

const flat = (p: number[]) => { let s = 0; for (let i = 0; i < p.length; i += 9) s += Math.abs((p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]) - (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i])) / 2; return s; };
const map = (o: Partial<MapData> = {}): MapData => ({ w: 10, h: 8, cell: 70, grid: { type: 'quadrat', visible: true, unit: 1.5 }, walls: [], lights: [], tokens: [], fog: { enabled: false, ops: [] }, ambient: 1, ...o });
const wall = (id: string, a: [number, number], b: [number, number], kind: Wall['kind'] = 'wand', o: Partial<Wall> = {}): Wall => ({ id, a, b, kind, ...o });

describe('terrain', () => {
  const dungeon: Scenery = { theme: 'dungeon', base: T.fels, res: 2, rooms: [[[2, 2], [6, 2], [6, 5], [2, 5]]], pieces: [] };
  it('rock fills everything around a room', () => { const t = terrain(map(), samples(map(), dungeon), 1); const tops = t.rock.pos.filter((_, i) => i % 9 < 9 && t.rock.nor[Math.floor(i / 9) * 9 + 1] === 1); expect(flat(tops)).toBeCloseTo(80 - 12, 0); expect(t.water.pos).toHaveLength(0); });
  it('without scenery there is one flat floor', () => { const t = terrain(map(), samples(map()), 1); expect(flat(t.floor.pos)).toBeCloseTo(80); expect(t.rock.pos).toHaveLength(0); });
  it('faces of rock look away from the rock', () => {
    const { pos, nor } = terrain(map(), samples(map(), dungeon), 1).rock;
    for (let i = 0; i < pos.length; i += 9) { if (nor[i + 1] === 1) continue; const x = (pos[i] + pos[i + 3]) / 2, z = (pos[i + 2] + pos[i + 5]) / 2, nx = nor[i] + nor[i + 3], nz = nor[i + 2] + nor[i + 5]; expect((4 - x) * nx + (3.5 - z) * nz).toBeGreaterThan(0); }
  });
  it('water lies lower and figures stand in it', () => {
    const d = emptyDoc('natur', 10, 8); d.terrain.fill(T.wasser, 0, 20 * 8); const m = map({ editor: storeDoc(d) }), s = samples(m, sceneryOf(m)), h = heightOf({ ...m, zones: [{ id: 'z', type: 'hoehe', points: [[6, 5], [9, 5], [9, 7], [6, 7]] }] }, s);
    expect(h(3, 2)).toBeLessThan(0); expect(h(3, 6)).toBe(0); expect(h(7, 6)).toBe(RAISE);
  });
  it('every generated map can be built', () => {
    for (const g of GENERATORS) { const id = g.id, { doc } = g.run(7, initialOptions(g)), m = map({ w: doc.w, h: doc.h, editor: storeDoc(doc), walls: doc.walls }), sc = sceneryOf(m)!, s = samples(m, sc), t = terrain(m, s, 1); expect(t.floor.pos.length, id).toBeGreaterThan(0); for (const p of Object.values(t)) expect(p.pos.every(Number.isFinite), id).toBe(true); if (sc.theme === 'welt') expect(Math.max(...hills(m, s, sc).h)).toBeGreaterThan(0.1); }
  });
});
describe('walls', () => {
  it('a door leaves a gap, a secret door looks like a wall', () => {
    const { blocks, doors } = buildWalls([wall('a', [0, 0], [4, 0]), wall('t', [4, 0], [5, 0], 'tuer'), wall('b', [5, 0], [9, 0]), wall('g', [0, 0], [0, 3], 'geheimtuer')], { height: 1 });
    expect(doors.map((d) => [d.id, d.open, d.secret])).toEqual([['t', false, false], ['g', false, true]]);
    expect(blocks.filter((b) => b.tone === 'stein' && b.z === 0 && Math.abs(b.x - 4.5) < b.len / 2)).toHaveLength(0); expect(blocks.some((b) => b.tone === 'geheim')).toBe(true);
  });
  it('walls hidden behind a house are not built', () => expect(buildWalls([wall('a', [0, 0], [4, 0])], { height: 1, veiled: [[[4, 0], [0, 0]]] }).blocks).toHaveLength(0));
  it('boxes become whole faces', () => { const s = blockShapes(buildWalls([wall('a', [0, 0], [4, 3])], { height: 1 }).blocks).get('stein')!; expect(s.pos.length / 9).toBe(10); expect(s.uv.length / 2).toBe(s.pos.length / 3); });
});
describe('secrecy', () => {
  it('scenery carries no marks, labels or recipes, and never leaves the device', () => {
    const d = emptyDoc('dungeon', 10, 8); d.rooms.push({ id: 'r', pts: [[1, 1], [4, 1], [4, 4], [1, 4]], floor: 2, name: 'Schatzkammer', purpose: 'geheim' }); d.labels.push({ id: 'l', x: 1, y: 1, text: 'Falle!', size: 1, dm: true }); d.marks.push({ id: 'm', x: 2, y: 2, type: 'falle', name: 'Fallgrube' }); d.stamps.push({ id: 'st', t: 'truhe', x: 2, y: 2, r: 0, s: 1 }); d.gen = { type: 'dungeon', seed: 99, opts: {} };
    const m = map({ editor: storeDoc(d) }), text = JSON.stringify(sceneryOf(m)); expect(text).toContain('truhe'); for (const w of ['Schatz', 'geheim', 'Falle', 'grube', '99', '"st"']) expect(text).not.toContain(w);
    expect(mapForDevice(m, () => true).scenery).toBeUndefined(); expect(sceneryOf(map({ editor: { ...storeDoc(d), layers: { objekte: { hidden: true } } } }))!.pieces).toEqual([]);
  });
});
describe('picking', () => {
  it('meets a figure before the ground behind it', () => { const t = hitCylinder([0, 5, 0], [0, -0.7071, 0.7071], 0, 4.5, 0.4, 0, 1.2)!; expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(6.5); expect(hitCylinder([0, 5, 0], [0, -0.7071, 0.7071], 3, 4.5, 0.4, 0, 1.2)).toBeNull(); });
  it('finds raised ground', () => { const p = hitGround([0, 5, 0], [0, -0.7071, 0.7071], (_, y) => (y > 3 ? 0.6 : 0))!; expect(p[1]).toBeCloseTo(4.4); expect(hitGround([0, 5, 0], [0, 1, 0], () => 0)).toBeNull(); });
});
