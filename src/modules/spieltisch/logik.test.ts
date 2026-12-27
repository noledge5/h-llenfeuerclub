import { describe, expect, it } from 'vitest';
import type { MapData, Pt, Wall } from '@/core/types';
import { cellsIn, hits, outline } from './flaechen';
import { covered, explore, readExplored, trimOps } from './nebel';
import { cellAt, cellCenter, distance, hexAt, hexCenter, line, metres, pathLength, reachable, snap } from './raster';
import { apply } from './verlauf';
import { blocked, inside, sees, visibility, visibleFor } from './sicht';

const wall = (a: Pt, b: Pt, p: Partial<Wall> = {}): Wall => ({ id: `${a}${b}`, a, b, kind: 'wand', ...p });

describe('Raster', () => {
  it('zählt Diagonalen einfach oder 5-10-5', () => {
    expect(distance('quadrat', [0.5, 0.5], [4.5, 3.5])).toBe(4);
    expect(distance('quadrat', [0.5, 0.5], [4.5, 3.5], 'wechselnd')).toBe(5);
    // the alternation goes on over a waypoint
    expect(pathLength('quadrat', [[0.5, 0.5], [1.5, 1.5], [2.5, 2.5]], 'wechselnd')).toBe(3);
    expect(distance('keins', [0, 0], [3, 4])).toBe(5);
  });
  it('rastet nach Größe ein', () => {
    expect(snap('quadrat', 3.2, 4.9, 1)).toEqual([3.5, 4.5]);
    expect(snap('quadrat', 3.2, 4.9, 2)).toEqual([3, 5]);
    expect(snap('quadrat', 3.2, 4.9, 0.5)).toEqual([3.25, 4.75]);
  });
  it('rechnet Sechsecke hin und zurück', () => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) expect(hexAt(...hexCenter(c, r))).toEqual([c, r]);
    expect(distance('hex', hexCenter(0, 0), hexCenter(3, 0))).toBe(3);
    expect(distance('hex', hexCenter(0, 0), hexCenter(0, 2))).toBe(2);
    expect(cellCenter('hex', 0, 1)[0]).toBe(1);
  });
  it('findet Felder auf einer Linie', () => {
    expect(line('quadrat', [0.5, 0.5], [3.5, 0.5])).toEqual([[0, 0], [1, 0], [2, 0], [3, 0]]);
    expect(cellAt('quadrat', 2.9, 1.1)).toEqual([2, 1]);
  });
  it('rechnet die Reichweite mit Wänden und schwierigem Gelände', () => {
    const free = reachable('quadrat', [5.5, 5.5], 2, 20, 20, () => false);
    expect(free).toHaveLength(25);
    const walls = [wall([6, 0], [6, 20])];
    const shut = reachable('quadrat', [5.5, 5.5], 2, 20, 20, (a, b) => blocked(walls, a, b));
    expect(shut.every((c) => c.x < 6)).toBe(true);
    const mud = reachable('quadrat', [5.5, 5.5], 2, 20, 20, () => false, () => 2);
    expect(mud).toHaveLength(9);
    // 6 cells of movement with 5-10-5: four diagonals cost 6
    const alt = reachable('quadrat', [10.5, 10.5], 6, 30, 30, () => false, () => 1, 'wechselnd');
    expect(alt.find((c) => c.x === 14.5 && c.y === 14.5)?.cost).toBe(6);
    expect(alt.find((c) => c.x === 15.5 && c.y === 15.5)).toBeUndefined();
  });
  it('Sechsecke auf der Wandlinie sind kein Schlupfloch', () => {
    const walls = [wall([12, 0], [12, 20])];
    const r = reachable('hex', hexCenter(9, 7), 6, 30, 20, (a, b) => blocked(walls, a, b));
    expect(r.length).toBeGreaterThan(30);
    expect(Math.max(...r.map((c) => c.x))).toBeLessThan(12);
  });
  it('schreibt Meter mit Komma', () => { expect(metres(3)).toBe('4,5 m'); expect(metres(6)).toBe('9 m'); });
});

describe('Sicht', () => {
  it('Wände werfen Schatten, offene Türen und Fenster nicht', () => {
    const poly = visibility(5, 5, 10, [wall([7, 4], [7, 6])]);
    expect(inside(poly, 6, 5)).toBe(true);
    expect(inside(poly, 9, 5)).toBe(false);
    expect(inside(poly, 9, 1)).toBe(true);
    const door = wall([7, 4], [7, 6], { kind: 'tuer', open: true });
    expect(inside(visibility(5, 5, 10, [door]), 9, 5)).toBe(true);
    expect(inside(visibility(5, 5, 10, [{ ...door, open: false }]), 9, 5)).toBe(false);
    expect(inside(visibility(5, 5, 10, [{ ...door, kind: 'fenster', open: false }]), 9, 5)).toBe(true);
  });
  it('ein geschlossener Raum lässt nichts durch', () => {
    const room = [wall([2, 2], [8, 2]), wall([8, 2], [8, 8]), wall([8, 8], [2, 8]), wall([2, 8], [2, 2])];
    const poly = visibility(5, 5, 30, room);
    for (const [x, y] of [[1, 1], [9, 5], [5, 1], [5, 9.5], [20, 20]]) expect(inside(poly, x, y)).toBe(false);
    for (const [x, y] of [[2.1, 2.1], [7.9, 7.9], [5, 5.1]]) expect(inside(poly, x, y)).toBe(true);
  });
  it('Wände, die über den Sichtkreis hinausragen, blocken trotzdem', () => {
    const poly = visibility(5, 5, 4, [wall([6, -50], [6, 50])]);
    expect(inside(poly, 8, 5)).toBe(false);
    expect(inside(poly, 8, 8.5)).toBe(false);
    expect(inside(poly, 5.5, 8.5)).toBe(true);
  });
  it('blockt Bewegung', () => {
    const w = [wall([2, 0], [2, 4]), wall([2, 4], [2, 5], { kind: 'geheimtuer' })];
    expect(blocked(w, [1.5, 1.5], [2.5, 1.5])).toBe(true);
    expect(blocked(w, [1.5, 4.5], [2.5, 4.5])).toBe(true);
    expect(blocked([{ ...w[1], open: true }], [1.5, 4.5], [2.5, 4.5])).toBe(false);
    expect(sees(w, [1.5, 5.5], [2.5, 5.5])).toBe(true);
  });
  it('im Dunkeln zählt nur Licht und Dunkelsicht', () => {
    const v = { x: 5, y: 5, range: 40, dark: 0, poly: visibility(5, 5, 40, []) };
    expect(visibleFor([v], [], 1, 20, 5)).toBe(true);
    expect(visibleFor([v], [], 0.1, 20, 5)).toBe(false);
    expect(visibleFor([{ ...v, dark: 16 }], [], 0.1, 20, 5)).toBe(true);
    const lamp = { light: { id: 'l', x: 20, y: 5, bright: 2, dim: 4, color: '#fff', on: true }, x: 20, y: 5, poly: visibility(20, 5, 4, []) };
    expect(visibleFor([v], [lamp], 0.1, 21, 5)).toBe(true);
    expect(visibleFor([v], [lamp], 0.1, 27, 5)).toBe(false);
  });
  it('200 Wände bleiben schnell', () => {
    const walls = Array.from({ length: 200 }, (_, i) => wall([(i * 7) % 40, (i * 13) % 40], [((i * 7) % 40) + 1, ((i * 13) % 40) + (i % 2)]));
    const t = performance.now();
    for (let i = 0; i < 20; i++) visibility(10 + i, 12, 30, walls);
    expect((performance.now() - t) / 20).toBeLessThan(25);
  });
});

describe('Nebel', () => {
  const fog = (ops: MapData['fog']['ops']): MapData['fog'] => ({ enabled: true, ops });
  it('die letzte Aktion gewinnt', () => {
    expect(covered(fog([]), 1, 1)).toBe(true);
    expect(covered({ enabled: false, ops: [] }, 1, 1)).toBe(false);
    const f = fog([{ k: 'alles', v: false }, { k: 'rechteck', v: true, a: [4, 4], b: [0, 0] }, { k: 'pinsel', v: false, r: 1, points: [[2, 2]] }]);
    expect(covered(f, 0.5, 0.5)).toBe(false);
    expect(covered(f, 2.5, 2.5)).toBe(true);
    expect(covered(f, 9, 9)).toBe(true);
    expect(covered(fog([{ k: 'flaeche', v: true, points: [[0, 0], [4, 0], [0, 4]] }]), 1, 1)).toBe(false);
    expect(covered(fog([{ k: 'flaeche', v: true, points: [[0, 0], [4, 0], [0, 4]] }]), 3, 3)).toBe(true);
  });
  it('kürzt, was ein "alles" überdeckt', () => {
    expect(trimOps([{ k: 'alles', v: false }, { k: 'pinsel', v: true, r: 1, points: [[1, 1]] }, { k: 'alles', v: true }])).toEqual([{ k: 'alles', v: true }]);
  });
  it('merkt sich erkundetes Gelände', () => {
    const a = explore(undefined, 5, 3, (x) => x < 1)!;
    const bits = readExplored(a, 5, 3);
    expect(bits.filter(Boolean)).toHaveLength(12);
    expect(explore(a, 5, 3, (x) => x < 1)).toBeUndefined();
    expect(readExplored(explore(a, 5, 3, (x) => x > 4)!, 5, 3).filter(Boolean)).toHaveLength(24);
    expect(readExplored(a, 9, 9).some(Boolean)).toBe(false);
  });
});

describe('Flächen', () => {
  const t = (p: any) => ({ id: 't', x: 5, y: 5, angle: 0, size: 4, color: '#f80', ...p });
  const tok = (x: number, y: number, size = 1) => ({ id: `${x}/${y}`, x, y, size });
  it('Kegel, Kreis, Linie, Würfel treffen die richtigen Figuren', () => {
    const all = [tok(7.5, 5.5), tok(4.5, 5.5), tok(6.5, 8.5), tok(8.5, 6.5), tok(12.5, 5.5)];
    expect(hits(t({ shape: 'kegel' }), all).map((k) => k.id)).toEqual(['7.5/5.5', '8.5/6.5'].filter((id) => id !== '8.5/6.5' || Math.hypot(3.5, 1.5) <= 4));
    expect(hits(t({ shape: 'kreis' }), all).map((k) => k.id)).toEqual(['7.5/5.5', '4.5/5.5', '6.5/8.5', '8.5/6.5']);
    expect(hits(t({ shape: 'linie', y: 5.5, size: 8, width: 1 }), all).map((k) => k.id)).toEqual(['7.5/5.5', '12.5/5.5']);
    expect(hits(t({ shape: 'wuerfel', angle: 90, size: 4 }), all).map((k) => k.id)).toEqual(['4.5/5.5', '6.5/8.5']);
  });
  it('große Figuren zählen mit jedem ihrer Felder', () => {
    expect(hits(t({ shape: 'kreis', size: 2 }), [tok(8, 5, 2)])).toHaveLength(0);
    expect(hits(t({ shape: 'kreis', size: 2 }), [tok(7, 5, 2)])).toHaveLength(1);
  });
  it('markiert Felder', () => {
    expect(cellsIn(t({ shape: 'kreis', x: 5, y: 5, size: 1 }), 'quadrat', 20, 20)).toHaveLength(4);
    expect(outline(t({ shape: 'wuerfel' }))).toHaveLength(4);
  });
});

describe('Verlauf', () => {
  it('Rückgängig lässt Trefferpunkte und neue Figuren in Ruhe', () => {
    const a = { id: 'a', x: 1, y: 1, hp: 10 }, moved = { ...a, x: 5 };
    const now = { tokens: [{ ...moved, hp: 3 }, { id: 'b', x: 0, y: 0 }] } as any;
    expect(apply(now, { tokens: [moved] } as any, { tokens: [a] } as any).tokens).toEqual([{ ...a, hp: 3 }, { id: 'b', x: 0, y: 0 }]);
    expect(apply(now, { tokens: [] } as any, { tokens: [{ id: 'c' }] } as any).tokens).toHaveLength(3);
    expect(apply(now, { tokens: [moved] } as any, { tokens: [] } as any).tokens).toEqual([{ id: 'b', x: 0, y: 0 }]);
  });
});
