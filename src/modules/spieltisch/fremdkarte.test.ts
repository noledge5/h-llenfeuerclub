import { describe, expect, it } from 'vitest';
import { findGrid, wholeCells } from '@/core/gitter';
import { readForeign } from './fremdkarte';

/** A noisy floor with rooms, stains and a thin grid. */
function floor(w: number, h: number, cell: number, ox: number, oy: number, line: number) {
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), g = new Uint8Array(w * h);
  const rooms = Array.from({ length: 9 }, () => [rnd() * w, rnd() * h, rnd() * w * 0.3, rnd() * h * 0.3, rnd() * 90]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 110 + rnd() * 40; for (const [a, b, c, d, t] of rooms) if (x > a && x < a + c && y > b && y < b + d) v += t - 45;
    if (line) { const u = (((x - ox) % cell) + cell) % cell, q = (((y - oy) % cell) + cell) % cell; if (u < 1 || q < 1) v -= line; }
    g[y * w + x] = Math.max(0, Math.min(255, v));
  }
  return g;
}
describe('Raster im Bild finden', () => {
  it.each([[900, 600, 30, 0, 0], [1200, 840, 70, 0, 0], [1000, 700, 51.3, 17, 9], [800, 800, 24.5, 5, 20]])('%i × %i Pixel, Feld %f', (w, h, cell, ox, oy) => {
    const f = findGrid(floor(w, h, cell, ox, oy, 26), w, h)!; expect(f).toBeTruthy(); expect(Math.abs(f.cell - cell)).toBeLessThan(cell * 0.01);
    const near = (a: number, b: number) => { const d = Math.abs(a - b) % cell; return Math.min(d, cell - d); }; expect(near(f.x, ox)).toBeLessThan(2); expect(near(f.y, oy)).toBeLessThan(2);
  });
  it('ohne Raster behauptet es keins', () => { expect(findGrid(floor(900, 600, 30, 0, 0, 0), 900, 600)).toBeNull(); expect(findGrid(new Uint8Array(40000), 200, 200)).toBeNull(); });
  it('schneidet auf ganze Felder', () => {
    expect(wholeCells({ cell: 50, x: 20, y: 0 }, 1000, 700)).toMatchObject({ x: 20, cols: 19, rows: 14, w: 950, cut: true }); expect(wholeCells({ cell: 50, x: 49.5, y: 1 }, 1000, 700)).toMatchObject({ x: 0, y: 0, cols: 20, rows: 14, cut: false });
  });
});
describe('Karten aus Dungeondraft', () => {
  const file = (more = {}) => JSON.stringify({ format: 0.3, resolution: { map_origin: { x: 2, y: 1 }, map_size: { x: 20, y: 12 }, pixels_per_grid: 100 }, line_of_sight: [[{ x: 3, y: 2 }, { x: 7, y: 2 }, { x: 7, y: 6 }]], objects_line_of_sight: [[{ x: 10, y: 5 }, { x: 11, y: 5 }]],
    portals: [{ position: { x: 5, y: 6 }, bounds: [{ x: 4.5, y: 6 }, { x: 5.5, y: 6 }], closed: true }, { bounds: [{ x: 7, y: 3 }, { x: 7, y: 4 }], closed: false }], lights: [{ position: { x: 6, y: 4 }, range: 8, intensity: 1, color: 'ffffad58' }], environment: { baked_lighting: false, ambient_light: 'ff000000' }, image: btoa('\x89PNG\r\n'), ...more });
  it('übernimmt Wände, Türen und Lichter in Feldern', () => {
    const { data, image } = readForeign(file()); expect(image.type).toBe('image/png'); expect(data).toMatchObject({ w: 20, h: 12, cell: 100, vision: true, ambient: 0 });
    expect(data.walls!.map((w) => [w.kind, w.a, w.b, w.open])).toEqual([['tuer', [2.5, 5], [3.5, 5], false], ['tuer', [5, 2], [5, 3], true], ['wand', [1, 1], [5, 1], undefined], ['wand', [5, 1], [5, 5], undefined], ['wand', [8, 4], [9, 4], undefined]]);
    expect(data.lights![0]).toMatchObject({ x: 4, y: 3, bright: 4, dim: 8, color: '#ffad58', on: true });
  });
  it('gemaltes Licht wird nicht doppelt dunkel, Kaputtes wird erklärt', () => {
    expect(readForeign(file({ environment: { baked_lighting: true, ambient_light: 'ff202020' } })).data.ambient).toBe(1); expect(() => readForeign('{')).toThrow('beschädigt'); expect(() => readForeign('{}')).toThrow('keine Karte');
  });
});
