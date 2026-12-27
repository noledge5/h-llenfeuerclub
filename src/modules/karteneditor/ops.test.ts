import { describe, expect, it } from 'vitest';
import { rectPts } from './geo';
import { compile, emptyDoc, T } from './model';
import { addCorridor, addRoom, brush, hitTest, placeDoor, removeRoom, takeOver } from './ops';
import { mineMap } from './mine';

const len = (w: { a: number[]; b: number[] }[]) => w.reduce((s, x) => s + Math.hypot(x.a[0] - x.b[0], x.a[1] - x.b[1]), 0);
describe('Werkzeuge', () => {
  const room = addRoom(emptyDoc('dungeon', 30, 20), rectPts(2, 2, 6, 5), T.platten);
  it('Raum bekommt vier Wände', () => { expect(room.walls.length).toBe(4); expect(len(room.walls)).toBe(22); });
  it('Nachbarraum teilt sich die Wand', () => { const d = addRoom(room, rectPts(8, 2, 4, 5), T.platten); expect(len(d.walls)).toBe(22 + 13); });
  it('überlappende Räume verschmelzen', () => { const d = addRoom(room, rectPts(6, 4, 6, 5), T.platten); expect(len(d.walls)).toBeCloseTo(22 + 22 - 2 * (2 + 3), 1); });
  it('Gang öffnet die Raumwand', () => { const d = addCorridor(room, [[7.5, 4.5], [14.5, 4.5]], 1, T.platten); expect(d.walls.some((w) => w.a[0] === 8 && w.b[0] === 8 && Math.min(w.a[1], w.b[1]) < 4.5 && Math.max(w.a[1], w.b[1]) > 4.5)).toBe(false); });
  it('Tür sitzt genau in einem Feld', () => { const d = placeDoor(room, [4.3, 2.1], 'tuer')!, t = d.walls.find((w) => w.kind === 'tuer')!; expect([t.a, t.b].map((p) => p[0]).sort()).toEqual([4, 5]); expect(len(d.walls)).toBeCloseTo(22); expect(d.walls.length).toBe(6); const back = placeDoor({ ...room }, [4.3, 6.9], 'tuer')!.walls.find((w) => w.kind === 'tuer')!; expect([back.a, back.b].map((p) => p[0]).sort()).toEqual([4, 5]); });
  it('Durchgang entfernt die Wand, weit weg geschieht nichts', () => { expect(len(placeDoor(room, [4.3, 2.1], 'offen')!.walls)).toBeCloseTo(21); expect(placeDoor(room, [5, 4.5], 'tuer')).toBeNull(); });
  it('Raum entfernen nimmt nur eigene Wände mit', () => { const two = addRoom(room, rectPts(8, 2, 4, 5), T.platten), left = removeRoom(two, two.rooms[1].id); expect(left.rooms.length).toBe(1); expect(len(left.walls)).toBe(22); });
  it('Pinsel gräbt eine Höhle mit Wänden', () => { const d = emptyDoc('dungeon', 20, 20), t = d.terrain.slice(); brush(d, t, [6, 10], [14, 10], 2, T.hoehle); const c = compile({ ...d, terrain: t }); expect(c.walls.length).toBeGreaterThan(8); expect(d.terrain.every((x) => x === 0)).toBe(true); });
  it('gesperrte Ebenen lassen sich nicht greifen', () => { expect(hitTest(room, [2, 4])?.layer).toBe('waende'); expect(hitTest({ ...room, layers: { waende: { locked: true } } }, [2, 4], 0.3, false)).toBeNull(); });
  it('Änderungen vom Spieltisch kommen zurück', () => { const c = compile(room), door = { id: 'neu', a: [1, 1] as [number, number], b: [2, 1] as [number, number], kind: 'wand' as const }, d = takeOver(room, { walls: [...c.walls.slice(1), door], lights: [], objects: [] }, c); expect(d.walls.length).toBe(4); expect(d.walls.find((w) => w.id === 'neu')?.hide).toBe(true); });
  it('Bergwerk für das Beispiel hat Platz im ersten Stollen', () => { const m = mineMap(312); expect(m.free('Erster Stollen').length).toBeGreaterThanOrEqual(9); expect(m.data.walls.length).toBeGreaterThan(30); });
});
