import { describe, expect, it } from 'vitest';
import type { Pt } from '@/core/types';
import { mapDataOf, tokensFor } from '../karte';
import { compile, packTerrain, readDoc, storeDoc, T, terrainAt, type Doc } from '../model';
import { cave } from './cave';
import { dungeon } from './dungeon';
import { GENERATORS, initialOptions } from './index';

const hits = (a: Pt, b: Pt, c: Pt, d: Pt) => { const s = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
/** cells reached from a start when only solid walls stop you */
function flood(d: Doc, start: Pt): Set<string> {
  const walls = d.walls.filter((w) => w.kind === 'wand'), seen = new Set<string>(), todo: Pt[] = [start];
  while (todo.length) { const p = todo.pop()!, k = p.join(); if (seen.has(k)) continue; seen.add(k); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q: Pt = [p[0] + x, p[1] + y]; if (q[0] < 0 || q[1] < 0 || q[0] > d.w || q[1] > d.h || walls.some((w) => hits(p, q, w.a, w.b))) continue; todo.push(q); } }
  return seen;
}
describe('Generatoren', () => {
  it('gleiche Zahl, gleiche Karte', () => { for (const g of GENERATORS) { const o = initialOptions(g); expect(JSON.stringify(mapDataOf(g.run(77, o)))).toBe(JSON.stringify(mapDataOf(g.run(77, o)))); } });
  it('jeder Raum im Dungeon ist erreichbar', () => {
    for (let s = 1; s <= 12; s++) { const { doc } = dungeon(s, { stil: 'verlies', groesse: s % 2 ? 'mittel' : 'klein' }), rooms = doc.rooms.filter((r) => r.purpose !== 'gang'), mid = (p: Pt[]): Pt => [Math.floor((p[0][0] + p[2][0]) / 2) + 0.5, Math.floor((p[0][1] + p[2][1]) / 2) + 0.5], seen = flood(doc, mid(rooms[0].pts)); expect(rooms.length).toBeGreaterThan(3); for (const r of rooms) expect(seen.has(mid(r.pts).join()), `Zahl ${s}, ${r.name}`).toBe(true); expect(seen.has('0.5,0.5')).toBe(false); }
  }, 30_000);
  it('jede Höhlenkammer ist erreichbar', () => {
    for (let s = 1; s <= 12; s++) for (const art of ['hoehle', 'mine', 'lava'] as const) {
      const { doc: d } = cave(s, { art, groesse: (['mittel', 'klein', 'gross'] as const)[s % 3] }), W = d.w * d.res, seen = new Uint8Array(d.terrain.length), pins = d.marks.filter((m) => m.type === 'pin'), at = (x: number, y: number) => Math.floor(y * d.res) * W + Math.floor(x * d.res), todo = [at(pins[0].x, pins[0].y)];
      while (todo.length) { const i = todo.pop()!; if (seen[i] || !d.terrain[i]) continue; seen[i] = 1; for (const k of [1, -1, W, -W]) if (i + k >= 0 && i + k < seen.length) todo.push(i + k); }
      for (const p of pins) expect(seen[at(p.x, p.y)], `Zahl ${s}, ${p.name}`).toBe(1);
    }
  });
  it('Gelände übersteht das Speichern', () => { const { doc } = cave(5), back = readDoc(JSON.parse(JSON.stringify(storeDoc(doc))), {} as any); expect(packTerrain(back.terrain)).toBe(packTerrain(doc.terrain)); expect(back.terrain.length).toBe(doc.w * doc.res * doc.h * doc.res); });
  it('Höhlenrand wird zu Wänden, Wasser zu Zonen', () => { const { doc } = cave(5), c = compile(doc); expect(c.walls.length).toBeGreaterThan(40); expect(c.walls.length).toBeLessThan(900); expect(c.zones!.some((z) => z.type === 'wasser')).toBe(true); expect(doc.base).toBe(T.fels); expect(terrainAt(doc, 0.1, 0.1)).toBe(T.fels); });
  it('Gegner stehen versteckt auf offenem Boden', () => { const res = dungeon(9), m = [{ id: 'a', name: 'Goblin', data: { cr: 0.25, hp: 7, size: 'klein' } }, { id: 'b', name: 'Oger', data: { cr: 2, hp: 59, size: 'gross' } }, { id: 'c', name: 'Drache', data: { cr: 17, hp: 200 } }] as any, t = tokensFor(res.spawns, m, [0, 3]); expect(t.length).toBe(res.spawns.length); expect(t.length).toBeGreaterThan(2); expect(t.every((x) => x.hidden && x.entityId !== 'c')).toBe(true); expect(t.some((x) => x.entityId === 'b')).toBe(true); });
  it('Türen und Geheimtüren sind einzelne Wandstücke', () => { const w = [1, 2, 3, 4].flatMap((s) => dungeon(s, { groesse: 'gross' }).doc.walls); expect(w.filter((x) => x.kind === 'tuer').length).toBeGreaterThan(10); expect(w.some((x) => x.kind === 'geheimtuer')).toBe(true); });
  it('Weltkarte hat Land, Meer, Orte und Flüsse', () => { for (const s of [1, 2, 3]) { const { doc } = GENERATORS.find((g) => g.id === 'welt')!.run(s, { art: 'insel' }), land = doc.terrain.filter((t) => t).length / doc.terrain.length; expect(land).toBeGreaterThan(0.15); expect(land).toBeLessThan(0.8); expect(doc.labels.length).toBeGreaterThan(5); expect(doc.paths.some((p) => p.kind === 'fluss')).toBe(true); } });
});
