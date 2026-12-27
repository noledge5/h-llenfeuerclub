/** Pointy-top hexes in axial coordinates. `w` = width across the flats in map cells. */
export type Hex = [q: number, r: number];
const R = (w: number) => w / Math.sqrt(3);
export const hexId = (h: Hex) => `${h[0]},${h[1]}`;
export const parseHex = ([q, r]: Hex, w: number): [number, number] => [w * (q + r / 2), R(w) * 1.5 * r];
export function hexAt(x: number, y: number, w: number): Hex {
  const r = y / (R(w) * 1.5), q = x / w - r / 2, s = -q - r;
  let a = Math.round(q), b = Math.round(r); const c = Math.round(s), da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s);
  if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c;
  return [a + 0, b + 0];
}
export const hexCorners = (h: Hex, w: number) => { const [x, y] = parseHex(h, w), s = R(w); return Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 3 * i + Math.PI / 6; return `${(x + s * Math.cos(a)).toFixed(2)},${(y + s * Math.sin(a)).toFixed(2)}`; }).join(' '); };
/** All hexes that touch the map; empty when there would be too many to draw. */
export function hexList(W: number, H: number, w: number, max = 2500): Hex[] {
  if (!(w > 0) || (W / w) * (H / (R(w) * 1.5)) > max) return [];
  const out: Hex[] = [];
  for (let r = 0; parseHex([0, r], w)[1] - R(w) < H; r++) for (let q = -Math.ceil(r / 2) - 1; ; q++) { const x = parseHex([q, r], w)[0]; if (x - w / 2 > W) break; if (x + w / 2 >= 0) out.push([q, r]); }
  return out;
}
