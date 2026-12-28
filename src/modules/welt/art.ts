/** Draws an old engraved map (coast, water lines, mountains, woods, rivers) from a seed. Same seed, same world. */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function noise2(seed: number) {
  const h = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const s = (t: number) => t * t * (3 - 2 * t);
  const base = (x: number, y: number) => { const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), v = s(y - yi); return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  return (x: number, y: number, oct = 5) => { let a = 0.5, sum = 0, f = 1; for (let i = 0; i < oct; i++) { sum += a * base(x * f + i * 17.3, y * f - i * 9.1); a *= 0.5; f *= 2.03; } return sum; };
}
export interface WorldArt { w: number; h: number; seed: number; /** 0.42 much sea … 0.58 much land */ land?: number; rose?: boolean; dense?: number }
/** Height of the ground: above 0 is land. In pixels of the picture. */
export function groundOf(o: WorldArt): (px: number, py: number) => number {
  const { w, h, seed } = o, fbm = noise2(seed);
  const gw = 260, gh = Math.max(2, Math.round((gw * h) / w)), g = new Float32Array((gw + 1) * (gh + 1)), aspect = h / w, sea = 1 - (o.land ?? 0.5);
  for (let y = 0; y <= gh; y++) for (let x = 0; x <= gw; x++) {
    const u = x / gw, v = y / gh, edge = Math.min(u, 1 - u, v, 1 - v), warp = fbm(u * 3 + 40, v * 3 * aspect + 7, 3) * 0.55;
    g[y * (gw + 1) + x] = fbm(u * 4.4 + warp, v * 4.4 * aspect + warp, 5) - Math.max(0, 0.09 - edge) * 2.4;
  }
  const sorted = Float32Array.from(g).sort(), level = sorted[Math.floor(sorted.length * sea)];
  return (px: number, py: number) => { const x = Math.max(0, Math.min(gw - 0.001, (px / w) * gw)), y = Math.max(0, Math.min(gh - 0.001, (py / h) * gh)), xi = x | 0, yi = y | 0, u = x - xi, v = y - yi, r = gw + 1; return (g[yi * r + xi] * (1 - u) + g[yi * r + xi + 1] * u) * (1 - v) + (g[(yi + 1) * r + xi] * (1 - u) + g[(yi + 1) * r + xi + 1] * u) * v - level; };
}
export function drawWorld(canvas: HTMLCanvasElement | OffscreenCanvas, o: WorldArt) {
  const { w, h, seed } = o; canvas.width = w; canvas.height = h;
  const c = (canvas as HTMLCanvasElement).getContext('2d')!, wet = noise2(seed + 99), rand = rng(seed), at = groundOf(o);
  const img = c.createImageData(w, h), d = img.data;
  let row = new Float32Array(w + 1), next = new Float32Array(w + 1); for (let x = 0; x <= w; x++) row[x] = at(x, 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x <= w; x++) next[x] = at(x, y + 1);
    for (let x = 0; x < w; x++) {
      const v = row[x], grad = Math.hypot(row[x + 1] - v, next[x] - v) + 1e-6, i = (y * w + x) * 4, grain = ((x * 7919 + y * 104729) % 13) - 6;
      let r: number, gg: number, b: number;
      if (v > 0) { const k = Math.min(1, v * 7); r = 236 - k * 10; gg = 219 - k * 17; b = 181 - k * 26; } else { const k = Math.min(1, -v * 5); r = 203 - k * 22; gg = 192 - k * 20; b = 158 - k * 14; }
      let ink = 0; const line = Math.abs(v) / grad; if (line < 1.5) ink = 0.92 * Math.min(1, 1.7 - line);
      else if (v < 0) for (let n = 1; n <= 3; n++) { const q = Math.abs(v + n * 0.0085) / grad; if (q < 0.8) ink = Math.max(ink, (0.5 - n * 0.11) * (1 - q * 0.6)); }
      d[i] = (r + grain * 0.5) * (1 - ink) + 62 * ink; d[i + 1] = (gg + grain * 0.5) * (1 - ink) + 40 * ink; d[i + 2] = (b + grain * 0.4) * (1 - ink) + 24 * ink; d[i + 3] = 255;
    }
    [row, next] = [next, row];
  }
  c.putImageData(img, 0, 0);
  const s = Math.sqrt(w * h) / 1000, ink = (a: number) => `rgba(58,36,20,${a})`;
  c.lineJoin = c.lineCap = 'round';
  // rivers run downhill to the coast
  for (let i = 0; i < 9; i++) { let x = rand() * w, y = rand() * h; if (at(x, y) < 0.09) continue; c.beginPath(); c.moveTo(x, y); let n = 0; for (; n < 260 && at(x, y) > 0; n++) { const e = 7 * s, dx = at(x + e, y) - at(x - e, y), dy = at(x, y + e) - at(x, y - e), l = Math.hypot(dx, dy) || 1; x -= (dx / l) * 5 * s + (rand() - 0.5) * 3 * s; y -= (dy / l) * 5 * s + (rand() - 0.5) * 3 * s; c.lineTo(x, y); } if (n > 12) { c.strokeStyle = ink(0.62); c.lineWidth = 1.5 * s; c.stroke(); } }
  const spots: [number, number, 'm' | 't'][] = [], gap = 30 * s, dense = o.dense ?? 1;
  for (let y = gap; y < h - gap; y += gap * 0.74) for (let x = gap; x < w - gap; x += gap) { const px = x + (rand() - 0.5) * gap * 0.9, py = y + (rand() - 0.5) * gap * 0.6, v = at(px, py), m = wet((px / w) * 7, (py / w) * 7, 3); if (v > 0.125 && rand() < 0.66 * dense) spots.push([px, py, 'm']); else if (v > 0.018 && m > 0.47 && rand() < 0.72 * dense) spots.push([px, py, 't']); }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [x, y, k] of spots) {
    if (k === 'm') { const a = (13 + rand() * 11) * s, b = a * (0.62 + rand() * 0.3); c.beginPath(); c.moveTo(x - a, y); c.lineTo(x - a * 0.12, y - b * 1.5); c.lineTo(x + a, y); c.fillStyle = 'rgb(229,209,168)'; c.fill(); c.strokeStyle = ink(0.86); c.lineWidth = 1.6 * s; c.stroke(); c.lineWidth = 0.95 * s; c.beginPath(); for (let q = 0; q < 4; q++) { const t = 0.15 + q * 0.2; c.moveTo(x - a * 0.12 + a * 1.12 * t, y - b * 1.5 * (1 - t)); c.lineTo(x + a * 0.04 + a * 0.72 * t, y - b * 0.12 * (1 - t)); } c.strokeStyle = ink(0.55); c.stroke(); }
    else { const a = (4.6 + rand() * 2.4) * s; c.beginPath(); c.arc(x, y - a, a, Math.PI * 0.85, Math.PI * 2.15); c.fillStyle = 'rgba(176,168,112,.75)'; c.fill(); c.strokeStyle = ink(0.7); c.lineWidth = 1.1 * s; c.stroke(); c.beginPath(); c.moveTo(x, y - a * 0.3); c.lineTo(x, y + a * 0.7); c.stroke(); }
  }
  if (o.rose) {
    let best: [number, number, number] = [w * 0.86, h * 0.8, 9]; for (const u of [0.1, 0.9, 0.5]) for (const v of [0.16, 0.84]) { const q = at(u * w, v * h) + at(u * w + 60 * s, v * h) + at(u * w - 60 * s, v * h); if (q < best[2]) best = [u * w, v * h, q]; }
    const [cx, cy] = best, R = 74 * s; c.strokeStyle = ink(0.13); c.lineWidth = s; for (let i = 0; i < 16; i++) { const t = (i * Math.PI) / 8; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(t) * w * 1.2, cy + Math.sin(t) * w * 1.2); c.stroke(); }
    c.strokeStyle = ink(0.8); c.lineWidth = 1.3 * s; for (const r of [R * 0.62, R * 0.68]) { c.beginPath(); c.arc(cx, cy, r, 0, 7); c.stroke(); }
    for (let i = 7; i >= 0; i--) { const t = (i * Math.PI) / 4 - Math.PI / 2, main = i % 2 === 0, r = main ? R : R * 0.64, side = R * (main ? 0.17 : 0.12); for (const q of [-1, 1]) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(t + q * 0.785) * side, cy + Math.sin(t + q * 0.785) * side); c.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); c.closePath(); c.fillStyle = q > 0 ? ink(0.88) : 'rgb(240,226,192)'; c.fill(); c.stroke(); } }
    c.fillStyle = ink(0.95); c.font = `600 ${22 * s}px 'Grenze Gotisch Variable', serif`; c.textAlign = 'center'; c.fillText('N', cx, cy - R - 7 * s);
  }
}
/** Land of such a world as a raster, without painting it. */
export function landOf(o: WorldArt, gw: number, gh: number): Uint8Array { const at = groundOf(o), out = new Uint8Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) out[y * gw + x] = at(((x + 0.5) / gw) * o.w, ((y + 0.5) / gh) * o.h) > 0 ? 1 : 0; return out; }
