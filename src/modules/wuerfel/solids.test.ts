import { describe, expect, it } from 'vitest';
import { apply, dot, relabel, solidFor, SOLIDS, sub, cross, len, type SolidId } from './solids';

const near = (a: number[], b: number[]) => Math.hypot(...a.map((x, i) => x - b[i])) < 1e-6;
const SIDES: Record<SolidId, [faces: number, corners: number, edges: number]> = { d4: [4, 4, 3], d6: [6, 8, 4], d8: [8, 6, 3], d10: [10, 12, 4], d12: [12, 20, 5], d20: [20, 12, 3] };

describe.each(Object.keys(SIDES) as SolidId[])('%s', (id) => {
  const s = SOLIDS[id], [faces, corners, edges] = SIDES[id];
  it('has the right shape and flat faces that look outwards', () => {
    expect(s.faces).toHaveLength(faces); expect(s.verts).toHaveLength(corners);
    s.faces.forEach((f, k) => {
      expect(f).toHaveLength(edges);
      const n = s.normals[k];
      for (const i of f) expect(Math.abs(dot(sub(s.verts[i], s.centers[k]), n))).toBeLessThan(1e-6);
      const turn = cross(sub(s.verts[f[1]], s.verts[f[0]]), sub(s.verts[f[2]], s.verts[f[1]]));
      expect(dot(turn, n)).toBeGreaterThan(0);
      expect(dot(s.centers[k], n)).toBeGreaterThan(0);
      expect(Math.abs(dot(s.ups[k], n))).toBeLessThan(1e-6);
    });
  });
  it('carries every number once, opposite faces add up', () => {
    expect([...s.values].sort((a, b) => a - b)).toEqual(Array.from({ length: faces }, (_, i) => i + 1));
    if (id !== 'd4') s.normals.forEach((n, i) => { const j = s.normals.findIndex((m) => dot(m, n) < -0.999); expect(s.values[i] + s.values[j]).toBe(faces + 1); });
  });
  it('can show every number on every face without changing its shape', () => {
    for (let value = 1; value <= faces; value++) for (let target = 0; target < faces; target++) for (const m of relabel(s, value, target)) {
      for (const v of s.verts) { const w = apply(m, v); expect(s.verts.some((x) => near(x, w))).toBe(true); }
      if (id === 'd4') expect(near(apply(m, s.verts[value - 1]), s.verts[target])).toBe(true);
      else expect(near(apply(m, s.normals[s.values.indexOf(value)]), s.normals[target])).toBe(true);
      // a turn, not a mirror image
      expect(dot(cross(apply(m, [1, 0, 0]), apply(m, [0, 1, 0])), apply(m, [0, 0, 1]))).toBeCloseTo(1, 6);
    }
  });
  it('has one edge length per kind', () => { if (id !== 'd10') { const e = s.faces.flatMap((f) => f.map((a, i) => len(sub(s.verts[a], s.verts[f[(i + 1) % f.length]])))); expect(Math.max(...e) - Math.min(...e)).toBeLessThan(1e-6); } });
});
it('odd dice find a solid and valid labels', () => {
  for (const sides of [2, 3, 5, 7, 14, 24, 30, 1000]) {
    const { solid, labels } = solidFor(sides), n = SOLIDS[solid].faces.length;
    for (const top of [1, Math.ceil(sides / 2), sides]) for (let slot = 1; slot <= n; slot++) { const v = Number(labels!(top, slot)); expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(sides); }
    if (sides > 5) expect(labels!(sides, 1)).toBe(String(sides));
  }
});
