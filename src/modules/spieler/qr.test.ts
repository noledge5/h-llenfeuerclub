import { describe, expect, it } from 'vitest';
import { alignment, blockInfo, dataCodewords, MASKS, mul, qrMatrix, totalCodewords } from './qr';

/** An independent reader: format bits, unmask, de-interleave, check the Reed-Solomon syndromes, read the text. */
function read(m: boolean[][]) {
  const size = m.length, v = (size - 17) / 4;
  let f = 0;
  const spots: [number, number][] = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  spots.forEach(([x, y], i) => { if (m[y][x]) f |= 1 << i; });
  let second = 0;
  for (let i = 0; i < 8; i++) if (m[8][size - 1 - i]) second |= 1 << i;
  for (let i = 8; i < 15; i++) if (m[size - 15 + i][8]) second |= 1 << i;
  expect(second).toBe(f);
  const plain = f ^ 0x5412, mask = (plain >>> 10) & 7, level = plain >>> 13;
  expect(level).toBe(0);
  const al = alignment(v);
  const fixed = (x: number, y: number) => x === 6 || y === 6 || (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8)
    || (v >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6)))
    || al.some((cx, i) => al.some((cy, j) => !((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) && Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2));
  const bits: number[] = [];
  let up = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < size; i++) for (const x of [col, col - 1]) { const y = up ? size - 1 - i : i; if (!fixed(x, y)) bits.push(m[y][x] !== MASKS[mask](x, y) ? 1 : 0); }
    up = !up;
  }
  const words = Array.from({ length: totalCodewords(v) }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const { ec, blocks } = blockInfo(v), total = totalCodewords(v), long = total % blocks, len = Math.floor(total / blocks) - ec;
  const parts = Array.from({ length: blocks }, () => [] as number[]);
  let k = 0;
  for (let i = 0; i <= len; i++) for (let b = 0; b < blocks; b++) if (i < len || b >= blocks - long) parts[b].push(words[k++]);
  const text: number[] = parts.flatMap((p) => p.slice());
  for (let i = 0; i < ec; i++) for (let b = 0; b < blocks; b++) parts[b].push(words[k++]);
  for (const p of parts) { let root = 1; for (let i = 0; i < ec; i++) { expect(p.reduce((s, w) => mul(s, root) ^ w, 0)).toBe(0); root = mul(root, 2); } }
  const stream = text.map((w) => w.toString(2).padStart(8, '0')).join('');
  expect(stream.slice(0, 4)).toBe('0100');
  const head = v < 10 ? 8 : 16, n = parseInt(stream.slice(4, 4 + head), 2);
  return new TextDecoder().decode(new Uint8Array(Array.from({ length: n }, (_, i) => parseInt(stream.slice(4 + head + i * 8, 12 + head + i * 8), 2))));
}

describe('QR-Code', () => {
  it('kennt die Größen der Norm', () => {
    expect([1, 2, 7, 10].map(totalCodewords)).toEqual([26, 44, 196, 346]);
    expect([1, 2, 3, 4, 7, 10].map(dataCodewords)).toEqual([16, 28, 44, 64, 124, 216]);
    expect([alignment(1), alignment(2), alignment(7), alignment(10)]).toEqual([[], [6, 18], [6, 22, 38], [6, 28, 50]]);
  });
  it('lässt sich wieder lesen, von Version 1 bis 10', () => {
    for (const n of [5, 14, 20, 40, 60, 80, 105, 120, 150, 178, 210]) {
      const text = 'http://192.168.178.23:8787/#/spieler/KRATEN?'.repeat(6).slice(0, n);
      expect(read(qrMatrix(text))).toBe(text);
    }
  });
  it('liest auch Umlaute', () => { expect(read(qrMatrix('Höllenfeuerclub'))).toBe('Höllenfeuerclub'); });
  it('hat drei Suchmuster und das dunkle Modul', () => {
    const m = qrMatrix('http://10.0.0.5:8787/#/spieler/ABCDEF'), n = m.length;
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) expect([0, 1, 2, 3, 4, 5, 6].map((i) => m[y + 3][x + i])).toEqual([true, false, true, true, true, false, true]);
    expect(m[n - 8][8]).toBe(true);
  });
  it('sagt Bescheid, wenn der Text zu lang ist', () => { expect(() => qrMatrix('x'.repeat(300))).toThrow(); });
});
