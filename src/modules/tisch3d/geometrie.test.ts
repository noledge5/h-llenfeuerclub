import { describe, expect, it } from 'vitest';
import { distances, march } from './marsch';
import { inflate, pack } from './relief';
import { toStl } from './stl';

const areaOf = (t: [number, number][]) => { let s = 0; for (let i = 0; i < t.length; i += 3) s += ((t[i + 1][0] - t[i][0]) * (t[i + 2][1] - t[i][1]) - (t[i + 1][1] - t[i][1]) * (t[i + 2][0] - t[i][0])) / 2; return s; };
const disc = (n: number, r: number, hole = 0) => { const a = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2); a[y * n + x] = d < r && d >= hole ? 255 : 0; } return { w: n, h: n, a }; };
/** every edge belongs to exactly two faces that run through it in opposite directions */
const closed = (index: number[]) => { const e = new Map<string, number>(); for (let i = 0; i < index.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = index[i + a], q = index[i + b]; e.set(`${p}>${q}`, (e.get(`${p}>${q}`) ?? 0) + 1); } return [...e].every(([k, n]) => n === 1 && e.get(k.split('>').reverse().join('>')) === 1); };
const volume = (pos: number[], index: number[]) => { let v = 0; for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => pos.slice(index[i + k] * 3, index[i + k] * 3 + 3)); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; };

describe('march', () => {
  const at = (i: number, j: number): [number, number] => [Math.max(0, Math.min(4, i + 0.5)), Math.max(0, Math.min(4, j + 0.5))], clamp = (n: number) => Math.max(0, Math.min(3, n));
  it('covers the whole map without a border when everything is in', () => { const a = march(4, 4, () => true, at); expect(Math.abs(areaOf(a.tris))).toBeCloseTo(16); expect(a.rim).toHaveLength(0); });
  it('area and rest fill the map together', () => {
    const on = (i: number, j: number) => clamp(i) < 2 !== (clamp(j) === 3), a = march(4, 4, on, at), b = march(4, 4, (i, j) => !on(i, j), at);
    expect(Math.abs(areaOf(a.tris)) + Math.abs(areaOf(b.tris))).toBeCloseTo(16); expect(a.rim.length).toBe(b.rim.length);
  });
  it('all triangles turn the same way', () => { const a = march(4, 4, (i, j) => (clamp(i) + clamp(j)) % 2 === 0, at); for (let i = 0; i < a.tris.length; i += 3) expect(areaOf(a.tris.slice(i, i + 3))).toBeLessThanOrEqual(1e-9); });
});
describe('distances', () => { it('counts to the nearest empty pixel', () => { const d = distances((i) => i % 7 !== 0, 7, 1); expect([...d].map((x) => +x.toFixed(2))).toEqual([0, 1, 2, 3, 4, 5, 6]); }); });

describe('relief', () => {
  it('is closed, also with a hole and with loose parts', () => {
    for (const m of [disc(60, 24), disc(60, 26, 12), { w: 40, h: 40, a: new Uint8Array(1600).map((_, i) => ((i % 40 < 12 || i % 40 > 26) && i > 200 ? 255 : 0)) }]) { const r = inflate(m, { step: 4, round: 10, rim: 1 }); expect(r.index.length).toBeGreaterThan(100); expect(closed(r.index)).toBe(true); expect(volume(r.pos, r.index)).toBeGreaterThan(0); }
  });
  it('is thick in the middle and thin at the rim', () => {
    const r = inflate(disc(80, 34), { step: 4, round: 20, rim: 1 }); let mid = 0, rim = 0;
    for (let i = 0; i < r.pos.length; i += 6) { const d = Math.hypot(r.pos[i] - 40, r.pos[i + 1] + 40); if (d < 6) mid = Math.max(mid, r.pos[i + 2]); if (d > 32) rim = Math.max(rim, r.pos[i + 2]); }
    expect(mid).toBeGreaterThan(18); expect(rim).toBeLessThan(10.5);
  });
  it('an empty picture gives nothing', () => expect(inflate({ w: 8, h: 8, a: new Uint8Array(64) }, { step: 2, round: 3, rim: 1 }).index).toEqual([]));
});
describe('pack', () => { it('no two boxes overlap', () => {
  const b = [[30, 80], [70, 20], [40, 40], [10, 10], [55, 60]].map(([w, h]) => ({ w, h })), { size, at } = pack(b, 2);
  b.forEach((p, i) => { expect(at[i][0] + p.w).toBeLessThanOrEqual(size); expect(at[i][1] + p.h).toBeLessThanOrEqual(size); b.forEach((q, j) => { if (j > i) expect(at[i][0] + p.w <= at[j][0] || at[j][0] + q.w <= at[i][0] || at[i][1] + p.h <= at[j][1] || at[j][1] + q.h <= at[i][1]).toBe(true); }); });
}); });
describe('stl', () => { it('has the right length and size', () => { const r = inflate(disc(40, 16), { step: 4, round: 8, rim: 1 }), s = toStl([r], 0.5), v = new DataView(s); expect(v.getUint32(80, true)).toBe(r.index.length / 3); expect(s.byteLength).toBe(84 + (r.index.length / 3) * 50); }); });
