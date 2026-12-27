/** Small QR code generator: bytes, error correction M, versions 1 to 10 (up to 213 characters). Enough for an address. */
const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
export const totalCodewords = (v: number) => { let n = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v >= 7) n -= 36; } return n >> 3; };
export const dataCodewords = (v: number) => totalCodewords(v) - EC[v] * BLOCKS[v];
export const blockInfo = (v: number) => ({ ec: EC[v], blocks: BLOCKS[v] });
export function alignment(v: number): number[] {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2, size = v * 4 + 17, step = Math.ceil((size - 13) / (n * 2 - 2)) * 2;
  return [6, ...Array.from({ length: n - 1 }, (_, i) => size - 7 - (n - 2 - i) * step)];
}
/** Multiplication in GF(256) with the polynomial of the standard. */
export const mul = (a: number, b: number) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >>> 7) * 0x11d); r ^= ((b >>> i) & 1) * a; } return r; };
function generator(n: number) {
  const g = Array(n).fill(0); g[n - 1] = 1;
  let root = 1;
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { g[j] = mul(g[j], root); if (j + 1 < n) g[j] ^= g[j + 1]; } root = mul(root, 2); }
  return g;
}
function remainder(data: number[], g: number[]) {
  const r = g.map(() => 0);
  for (const b of data) { const f = b ^ r.shift()!; r.push(0); g.forEach((c, i) => { r[i] ^= mul(c, f); }); }
  return r;
}
export const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Rows of dark (true) and light modules, without the quiet zone. */
export function qrMatrix(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  while (v <= 10 && dataCodewords(v) * 8 < 4 + (v < 10 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 10) throw new Error('Text zu lang für den QR-Code');
  // bit stream: mode, length, data, terminator, padding
  const bits: number[] = [];
  const put = (val: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = dataCodewords(v) * 8;
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = Array.from({ length: cap / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((s, b) => s * 2 + b, 0));
  // blocks with error correction, interleaved
  const n = BLOCKS[v], ec = EC[v], total = totalCodewords(v), short = n - (total % n), len = Math.floor(total / n) - ec, g = generator(ec);
  const parts: { d: number[]; e: number[] }[] = [];
  for (let i = 0, k = 0; i < n; i++) { const d = data.slice(k, k += len + (i < short ? 0 : 1)); parts.push({ d, e: remainder(d, g) }); }
  const stream: number[] = [];
  for (let i = 0; i <= len; i++) for (const p of parts) if (i < p.d.length) stream.push(p.d[i]);
  for (let i = 0; i < ec; i++) for (const p of parts) stream.push(p.e[i]);

  const size = v * 4 + 17, m = Array.from({ length: size }, () => Array(size).fill(false) as boolean[]), fixed = Array.from({ length: size }, () => Array(size).fill(false) as boolean[]);
  const set = (x: number, y: number, on: boolean) => { m[y][x] = on; fixed[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && y >= 0 && x < size && y < size) set(x, y, d !== 2 && d !== 4); }
  const al = alignment(v), last = al.length - 1;
  al.forEach((cx, i) => al.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = (mask: number) => {
    let r = mask; // correction level M is 0
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412, bit = (i: number) => ((f >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const f = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3), on = ((f >>> i) & 1) !== 0; set(a, b, on); set(b, a, on); }
  }
  // zigzag from the lower right corner
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - vert : vert;
      if (!fixed[y][x] && k < stream.length * 8) { m[y][x] = ((stream[k >>> 3] >>> (7 - (k & 7))) & 1) !== 0; k++; }
    }
  }
  const flip = (mask: number) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[mask](x, y)) m[y][x] = !m[y][x]; };
  let best = 0, low = Infinity;
  for (let i = 0; i < 8; i++) { flip(i); format(i); const p = penalty(m); if (p < low) { low = p; best = i; } flip(i); }
  flip(best); format(best);
  return m;
}
function penalty(m: boolean[][]) {
  const n = m.length;
  let p = 0, dark = 0;
  const line = (at: (i: number) => boolean) => {
    let run = 1;
    for (let i = 1; i <= n; i++) { if (i < n && at(i) === at(i - 1)) run++; else { if (run >= 5) p += run - 2; run = 1; } }
    let s = ''; for (let i = 0; i < n; i++) s += at(i) ? '1' : '0';
    for (const pat of ['10111010000', '00001011101']) for (let i = s.indexOf(pat); i >= 0; i = s.indexOf(pat, i + 1)) p += 40;
  };
  for (let i = 0; i < n; i++) { line((x) => m[i][x]); line((y) => m[y][i]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
  return p + Math.floor(Math.abs((dark / (n * n)) * 20 - 10)) * 10;
}
/** One path for an SVG with viewBox `0 0 size size`, quiet zone of 4 included. */
export function qrPath(text: string): { size: number; d: string } {
  const m = qrMatrix(text);
  let d = '';
  m.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x]) { let w = 1; while (row[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
  return { size: m.length + 8, d };
}
