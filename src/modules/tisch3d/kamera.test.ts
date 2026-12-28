import { describe, expect, it } from 'vitest';
import { across, distFor, fitRig, mixAngle, project, step } from './kamera';
import { designByName, saysWho } from './gestalten';

describe('camera', () => {
  it('shows the whole board from every side and stays close', () => {
    for (const [w, h] of [[34, 23], [10, 40], [60, 60]]) for (const aspect of [0.5, 1, 1.8]) for (const [turn, tilt, flat] of [[0, 48, 0], [45, 35.264, 1], [0, 89.9, 0], [200, 60, 0]]) {
      const r = fitRig(w, h, 1.2, aspect, { turn, tilt, flat }); let max = 0;
      for (const x of [0, w]) for (const z of [0, h]) for (const y of [0, 1.2]) { const p = project(r, aspect, [x, y, z])!; max = Math.max(max, Math.abs(p[0]), Math.abs(p[1])); }
      expect(max, `${w}x${h} ${aspect} ${turn}/${tilt}`).toBeLessThan(1.001); expect(max).toBeGreaterThan(0.85);
    }
  });
  it('middle, right and up', () => { const r = { x: 5, z: 5, turn: 0, tilt: 50, dist: 12, flat: 0 }; expect(project(r, 1, [5, 0, 5])).toEqual([0, 0]); expect(project(r, 1, [6, 0, 5])![0]).toBeGreaterThan(0); expect(project(r, 1, [5, 0, 4])![1]).toBeGreaterThan(0); expect(project(r, 1, [5, 1, 5])![1]).toBeGreaterThan(0); });
  it('cells across the window and back', () => expect(across({ x: 0, z: 0, turn: 0, tilt: 50, flat: 0, dist: distFor(14, 1.6) }, 1.6)).toBeCloseTo(14));
  it('turns the short way', () => { expect(mixAngle(350, 10, 0.5)).toBeCloseTo(360); expect(mixAngle(10, 350, 1)).toBeCloseTo(-10); });
  it('arrow up goes away from the eye', () => { expect(step(0, 0, -1)).toEqual([0, -1]); expect(step(180, 0, -1)).toEqual([0, 1]); expect(step(90, 0, -1)).toEqual([-1, 0]); expect(step(-90, 0, -1)).toEqual([1, 0]); });
});
describe('who stands there', () => {
  it('finds fitting figures in both languages', () => { expect(designByName('Skelett 3')?.spezies).toBe('skelett'); expect(designByName('young-green-dragon')?.haut).toBe('#2c5a45'); expect(designByName('Riesenspinne')?.spezies).toBe('spinne'); expect(designByName('Ork')?.spezies).toBe('ork'); expect(designByName('Werwolf')).toBeNull(); expect(designByName('Gallertwürfel')).toBeNull(); });
  it('a disguised name stays a disguise', () => { expect(saysWho('Skelett 2', 'Skelett')).toBe(true); expect(saysWho('Alte Frau', 'Nachtvettel')).toBe(false); });
});
