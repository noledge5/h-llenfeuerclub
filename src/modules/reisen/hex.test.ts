import { expect, it } from 'vitest';
import { hexAt, hexId, hexList, parseHex } from './hex';

it('finds the hex under a point', () => {
  for (const h of hexList(20, 12, 2.5)) { const [x, y] = parseHex(h, 2.5); expect(hexId(hexAt(x, y, 2.5))).toBe(hexId(h)); expect(hexId(hexAt(x + .9, y - .5, 2.5))).toBe(hexId(h)); }
});
it('covers the map and refuses too many', () => {
  const ids = new Set(hexList(20, 12, 2).map(hexId));
  for (let x = 0; x <= 20; x += .7) for (let y = 0; y <= 12; y += .7) expect(ids.has(hexId(hexAt(x, y, 2)))).toBe(true);
  expect(hexList(1000, 1000, 1)).toEqual([]);
  expect(hexList(10, 10, 0)).toEqual([]);
});
