import type { Pt } from '@/core/types';
import { T } from '../model';
import { fbm, makeRng, type Rng } from '../rng';
import { INK, makeCanvas, type Ctx } from './ink';

/** Seamless hand-drawn ground tiles, 6 × 6 cells, drawn once per size. */
const TILE = 6, cache = new Map<string, HTMLCanvasElement>();
const mix = (hex: string, d: number) => { const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(v + d))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

export function texture(id: number, cell: number): HTMLCanvasElement {
  const key = `${id}|${cell}`, hit = cache.get(key); if (hit) return hit;
  const S = TILE * cell, [c, x] = makeCanvas(S, S), r = makeRng(id * 977 + 5);
  x.lineJoin = x.lineCap = 'round';
  // draws near the border on both sides so that the tile repeats without a seam
  const wrap = (px: number, py: number, rad: number, f: () => void) => { for (const dx of px < rad ? [0, S] : px > S - rad ? [0, -S] : [0]) for (const dy of py < rad ? [0, S] : py > S - rad ? [0, -S] : [0]) { x.save(); x.translate(px + dx, py + dy); f(); x.restore(); } };
  (DRAW[id] ?? DRAW[T.erde])({ x, S, u: cell, r, wrap });
  if (cache.size > 90) cache.delete(cache.keys().next().value!);
  cache.set(key, c); return c;
}
interface D { x: Ctx; S: number; u: number; r: Rng; wrap: (px: number, py: number, rad: number, f: () => void) => void }
const fill = (d: D, color: string, spots: [string, number, number][] = []) => {
  d.x.fillStyle = color; d.x.fillRect(0, 0, d.S, d.S);
  for (const [col, n, size] of spots) for (let i = 0; i < n; i++) { const R = d.u * size * d.r.range(0.6, 1.4), px = d.r() * d.S, py = d.r() * d.S; d.wrap(px, py, R, () => { const g = d.x.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); d.x.fillStyle = g; d.x.fillRect(-R, -R, R * 2, R * 2); }); }
};
const scatter = (d: D, n: number, rad: number, f: () => void) => { for (let i = 0; i < n; i++) { const a = d.r() * 6.283; d.wrap(d.r() * d.S, d.r() * d.S, rad * d.u, () => { d.x.rotate(a); f(); }); } };
const stroke = (d: D, p: Pt[], w: number, col: string) => { d.x.beginPath(); p.forEach(([a, b], i) => (i ? d.x.lineTo(a * d.u, b * d.u) : d.x.moveTo(a * d.u, b * d.u))); d.x.strokeStyle = col; d.x.lineWidth = Math.max(0.6, w * d.u); d.x.stroke(); };
const pebble = (d: D, s: number, col: string) => () => { const k = d.r.range(0.5, 1) * s * d.u; d.x.beginPath(); d.x.ellipse(0, 0, k, k * 0.7, 0, 0, 7); d.x.fillStyle = col; d.x.fill(); d.x.strokeStyle = 'rgba(36,23,16,.55)'; d.x.lineWidth = Math.max(0.6, 0.014 * d.u); d.x.stroke(); };
const crack = (d: D, len: number, col = 'rgba(36,23,16,.45)') => () => { const p: Pt[] = [[0, 0]]; let a = 0; for (let i = 0; i < 5; i++) { a += d.r.range(-0.7, 0.7); const l = p[p.length - 1]; p.push([l[0] + (Math.cos(a) * len) / 5, l[1] + (Math.sin(a) * len) / 5]); } stroke(d, p, 0.016, col); };
const tuft = (d: D, s: number, col: string) => () => { d.x.rotate(-d.x.getTransform().b ? 0 : 0); for (const k of [-0.5, 0, 0.5]) stroke(d, [[k * s * 0.5, 0], [k * s * 1.1, -s]], 0.018, col); };
function slabs(d: D, base: string, vary: number, joint: string, split: boolean, cracks: number) {
  d.x.fillStyle = joint; d.x.fillRect(0, 0, d.S, d.S);
  const { u, r, x } = d, used = new Set<number>(), g = 0.028 * u;
  for (let y = 0; y < TILE; y++) for (let X = 0; X < TILE; X++) {
    if (used.has(y * TILE + X)) continue;
    let w = 1, h = 1; if (split && r.chance(0.22) && X < TILE - 1 && !used.has(y * TILE + X + 1)) { w = 2; used.add(y * TILE + X + 1); } else if (split && r.chance(0.2) && y < TILE - 1) { h = 2; used.add((y + 1) * TILE + X); }
    const parts: [number, number, number, number][] = w === 1 && h === 1 && split && r.chance(0.3) ? (r.chance(0.5) ? [[0, 0, 1, 0.5], [0, 0.5, 1, 0.5]] : [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]]) : [[0, 0, w, h]];
    for (const [px, py, pw, ph] of parts) {
      const X0 = (X + px) * u + g, Y0 = (y + py) * u + g, W = pw * u - 2 * g, H = ph * u - 2 * g, c = 0.05 * u, jit = () => r() * c;
      x.beginPath(); x.moveTo(X0 + jit(), Y0 + jit() * 0.5); x.lineTo(X0 + W - jit(), Y0 + jit() * 0.5); x.lineTo(X0 + W - jit() * 0.5, Y0 + H - jit()); x.lineTo(X0 + jit(), Y0 + H - jit() * 0.5); x.closePath();
      x.fillStyle = mix(base, r.range(-vary, vary)); x.fill(); x.strokeStyle = 'rgba(36,23,16,.5)'; x.lineWidth = Math.max(0.7, 0.02 * u); x.stroke();
      x.save(); x.clip(); x.strokeStyle = 'rgba(255,248,225,.3)'; x.lineWidth = 0.05 * u; x.beginPath(); x.moveTo(X0, Y0 + H); x.lineTo(X0, Y0); x.lineTo(X0 + W, Y0); x.stroke();
      if (r.chance(cracks)) { x.translate(X0 + W * r.range(0.1, 0.6), Y0 + H * r.range(0, 0.4)); x.rotate(r.range(0.3, 1.4)); crack(d, r.range(0.5, 1))(); }
      x.restore();
    }
  }
  scatter(d, 60, 0.05, () => { x.fillStyle = 'rgba(36,23,16,.22)'; x.beginPath(); x.arc(0, 0, 0.014 * u, 0, 7); x.fill(); });
}
const DRAW: Record<number, (d: D) => void> = {
  [T.fels]: (d) => { fill(d, '#c0a87d', [['rgba(120,88,48,.12)', 30, 0.8], ['rgba(255,240,200,.14)', 30, 0.7]]); scatter(d, 260, 0.2, () => stroke(d, [[0, 0], [0.05, 0.012], [0.11, 0]], 0.009, 'rgba(70,45,20,.26)')); scatter(d, 420, 0.03, () => { d.x.fillStyle = 'rgba(70,45,20,.20)'; d.x.fillRect(0, 0, Math.max(1, 0.014 * d.u), Math.max(1, 0.014 * d.u)); }); },
  [T.platten]: (d) => slabs(d, '#bcb2a0', 13, '#6f6455', true, 0.3),
  [T.marmor]: (d) => { slabs(d, '#cfc7b8', 9, '#7d7262', false, 0.12); for (let y = 0; y < TILE; y++) for (let X = y % 2; X < TILE; X += 2) { d.x.fillStyle = 'rgba(86,66,60,.42)'; d.x.fillRect((X + 0.035) * d.u, (y + 0.035) * d.u, 0.93 * d.u, 0.93 * d.u); } scatter(d, 26, 0.6, crack(d, 0.7, 'rgba(255,250,240,.35)')); },
  [T.hoehle]: (d) => { fill(d, '#a8967c', [['rgba(82,62,42,.25)', 30, 0.9], ['rgba(235,220,190,.22)', 26, 0.8]]); scatter(d, 34, 0.7, crack(d, 0.8, 'rgba(50,34,22,.32)')); scatter(d, 60, 0.1, pebble(d, 0.05, '#b9a98f')); scatter(d, 130, 0.05, () => { d.x.fillStyle = 'rgba(50,34,22,.3)'; d.x.beginPath(); d.x.arc(0, 0, 0.016 * d.u, 0, 7); d.x.fill(); }); },
  [T.dielen]: (d) => {
    const { x, u, r, S } = d, n = 3, h = u / n;
    const plank = (X: number, y: number, w: number, tone: number, g: number[]) => { x.fillStyle = mix('#9b6e43', tone); x.fillRect(X, y, w, h); x.strokeStyle = 'rgba(40,22,10,.62)'; x.lineWidth = Math.max(0.7, 0.018 * u); x.strokeRect(X, y, w, h); for (let k = 0; k < 9; k += 3) { const gy = y + h * (0.2 + g[k] * 0.65), gx = X + w * (0.04 + g[k + 1] * 0.36); x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + w * 0.2, gy + h * (g[k + 2] - 0.5) * 0.24, gx + w * (0.25 + g[k + 2] * 0.25), gy); x.strokeStyle = 'rgba(50,28,12,.28)'; x.lineWidth = Math.max(0.5, 0.011 * u); x.stroke(); } x.fillStyle = 'rgba(30,16,8,.6)'; for (const nx of [X + 0.07 * u, X + w - 0.07 * u]) { x.beginPath(); x.arc(nx, y + h / 2, 0.014 * u, 0, 7); x.fill(); } };
    for (let i = 0; i < TILE * n; i++) { const first = -r.range(0.1, 2) * u; let X = first; while (X < S + first - 1) { let end = X + r.range(1.6, 3) * u; if (end > S + first - u) end = S + first; const tone = r.range(-17, 15), g = Array.from({ length: 9 }, () => r()); plank(X, i * h, end - X, tone, g); plank(X + S, i * h, end - X, tone, g); X = end; } }
  },
  [T.gras]: (d) => { fill(d, '#93a05a', [['rgba(70,92,38,.30)', 30, 1], ['rgba(190,190,105,.28)', 28, 0.9]]); for (let i = 0; i < 230; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.2 * d.u, tuft(d, d.r.range(0.06, 0.13), d.r.chance(0.6) ? 'rgba(54,68,26,.6)' : 'rgba(214,214,140,.5)')); scatter(d, 14, 0.05, () => { d.x.fillStyle = d.r.pick(['#e9dfae', '#d8a7a0', '#e6e2d0']); d.x.beginPath(); d.x.arc(0, 0, 0.03 * d.u, 0, 7); d.x.fill(); }); },
  [T.wald]: (d) => { fill(d, '#717a44', [['rgba(46,54,22,.34)', 34, 0.9], ['rgba(140,120,64,.32)', 28, 0.7]]); for (let i = 0; i < 130; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.2 * d.u, tuft(d, d.r.range(0.06, 0.12), 'rgba(36,44,16,.6)')); scatter(d, 90, 0.08, () => { d.x.fillStyle = d.r.pick(['rgba(150,104,48,.6)', 'rgba(110,70,34,.55)', 'rgba(170,140,70,.5)']); d.x.beginPath(); d.x.ellipse(0, 0, 0.045 * d.u, 0.022 * d.u, 0, 0, 7); d.x.fill(); }); scatter(d, 12, 0.6, () => stroke(d, [[0, 0], [0.2, 0.04], [0.42, -0.02]], 0.028, 'rgba(66,42,22,.6)')); },
  [T.erde]: (d) => { fill(d, '#a98a5f', [['rgba(92,62,32,.26)', 30, 0.9], ['rgba(230,205,155,.28)', 26, 0.8]]); scatter(d, 48, 0.1, pebble(d, 0.045, '#bda581')); scatter(d, 70, 0.3, () => stroke(d, [[0, 0], [0.12, 0.01]], 0.013, 'rgba(70,45,22,.32)')); },
  [T.sand]: (d) => { fill(d, '#dcc48e', [['rgba(170,130,70,.20)', 28, 1], ['rgba(255,244,210,.35)', 26, 0.9]]); for (let i = 0; i < 34; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.7 * d.u, () => { d.x.beginPath(); d.x.moveTo(-0.4 * d.u, 0); d.x.quadraticCurveTo(0, -0.14 * d.u, 0.45 * d.u, 0); d.x.strokeStyle = 'rgba(140,100,48,.35)'; d.x.lineWidth = Math.max(0.6, 0.016 * d.u); d.x.stroke(); }); scatter(d, 200, 0.05, () => { d.x.fillStyle = 'rgba(120,84,40,.35)'; d.x.beginPath(); d.x.arc(0, 0, 0.012 * d.u, 0, 7); d.x.fill(); }); },
  [T.schnee]: (d) => { fill(d, '#e9ebe8', [['rgba(150,170,185,.28)', 30, 1], ['rgba(255,255,255,.7)', 26, 0.9]]); for (let i = 0; i < 30; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.7 * d.u, () => { d.x.beginPath(); d.x.moveTo(-0.3 * d.u, 0); d.x.quadraticCurveTo(0, -0.1 * d.u, 0.35 * d.u, 0.02 * d.u); d.x.strokeStyle = 'rgba(110,130,150,.38)'; d.x.lineWidth = Math.max(0.6, 0.016 * d.u); d.x.stroke(); }); },
  [T.wasser]: (d) => water(d, '#659a9c', 'rgba(38,82,92,.32)', 'rgba(190,225,215,.30)'),
  [T.tief]: (d) => water(d, '#3a6a76', 'rgba(14,42,56,.40)', 'rgba(120,170,175,.22)'),
  [T.sumpf]: (d) => { fill(d, '#6c6f45', [['rgba(40,52,34,.45)', 34, 0.7], ['rgba(140,140,80,.30)', 24, 0.6]]); for (let i = 0; i < 40; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.5 * d.u, () => stroke(d, [[-0.2, 0], [0.2, 0]], 0.016, 'rgba(190,190,130,.35)')); for (let i = 0; i < 55; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.3 * d.u, tuft(d, d.r.range(0.14, 0.24), 'rgba(34,40,18,.75)')); },
  [T.lava]: (d) => { fill(d, '#c8431a', [['rgba(255,190,70,.75)', 34, 0.7], ['rgba(90,20,8,.55)', 26, 0.6]]); d.x.shadowColor = '#ffcf5a'; d.x.shadowBlur = 0.12 * d.u; scatter(d, 40, 1, crack(d, 1.3, 'rgba(255,226,120,.9)')); d.x.shadowBlur = 0; scatter(d, 34, 0.4, () => { const k = d.r.range(0.12, 0.3) * d.u; d.x.beginPath(); d.x.ellipse(0, 0, k, k * 0.62, 0, 0, 7); d.x.fillStyle = 'rgba(52,20,12,.82)'; d.x.fill(); d.x.strokeStyle = 'rgba(255,170,60,.7)'; d.x.lineWidth = 0.02 * d.u; d.x.stroke(); }); },
  [T.himmel]: (d) => { fill(d, '#86aeca', [['rgba(52,92,132,.30)', 26, 1.6], ['rgba(190,220,236,.35)', 22, 1.5]]); for (let i = 0; i < 15; i++) { const n = d.r.int(4, 7), pts: [number, number, number][] = []; for (let q = 0; q < n; q++) pts.push([(q - n / 2) * 0.2 + d.r.range(-0.05, 0.05), d.r.range(-0.09, 0.09), d.r.range(0.13, 0.27)]); d.wrap(d.r() * d.S, d.r() * d.S, 1.1 * d.u, () => { for (const [a, b, c] of pts) { const g = d.x.createRadialGradient(a * d.u, b * d.u, 0, a * d.u, b * d.u, c * d.u * 1.5); g.addColorStop(0, 'rgba(255,253,246,.62)'); g.addColorStop(0.6, 'rgba(250,250,248,.28)'); g.addColorStop(1, 'rgba(250,250,248,0)'); d.x.fillStyle = g; d.x.fillRect((a - 0.5) * d.u, (b - 0.5) * d.u, d.u, d.u); } }); } },
  [T.abgrund]: (d) => { fill(d, '#17110f', [['rgba(60,44,40,.35)', 20, 1.2], ['rgba(0,0,0,.6)', 26, 1]]); },
  [T.pflaster]: (d) => { const { x, u, r } = d; x.fillStyle = '#6e6150'; x.fillRect(0, 0, d.S, d.S); const n = 4; for (let y = 0; y < TILE * n; y++) for (let X = 0; X < TILE * n; X++) { const px = ((X + (y % 2) * 0.5 + r.range(-0.08, 0.08)) / n) * u, py = ((y + 0.5 + r.range(-0.08, 0.08)) / n) * u, a = r.range(0.4, 0.49) * (u / n), b = r.range(0.38, 0.47) * (u / n); d.wrap(px, py, u / n, () => { x.beginPath(); x.ellipse(0, 0, a, b, r() * 0.6, 0, 7); x.fillStyle = mix('#a99c86', r.range(-18, 16)); x.fill(); x.strokeStyle = 'rgba(36,23,16,.5)'; x.lineWidth = Math.max(0.6, 0.015 * u); x.stroke(); }); } },
  [T.acker]: (d) => { fill(d, '#a8854d', [['rgba(80,54,24,.24)', 26, 0.9]]); for (let y = 0; y < TILE * 4; y++) { const Y = (y + 0.5) / 4; const p: Pt[] = []; for (let X = 0; X <= TILE; X += 0.25) p.push([X, Y + Math.sin(X * Math.PI / 3 * 2 + y) * 0.02]); stroke(d, p, 0.045, 'rgba(82,54,26,.55)'); if (y % 2) for (let X = 0.1; X < TILE; X += 0.3) d.wrap(X * d.u, (Y - 0.02) * d.u, 0.2 * d.u, tuft(d, 0.1, 'rgba(94,110,40,.9)')); } },
  [T.meer]: (d) => { fill(d, '#b5bfa2', [['rgba(110,140,130,.22)', 24, 1.6], ['rgba(235,225,185,.24)', 20, 1.4]]); for (let i = 0; i < 20; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.4 * d.u, () => { d.x.beginPath(); for (const k of [-0.16, 0, 0.16]) { d.x.moveTo((k - 0.08) * d.u, 0); d.x.quadraticCurveTo(k * d.u, -0.07 * d.u, (k + 0.08) * d.u, 0); } d.x.strokeStyle = 'rgba(58,84,84,.32)'; d.x.lineWidth = Math.max(0.6, 0.018 * d.u); d.x.stroke(); }); },
  [T.land]: (d) => paper(d, '#e6d3a5'), [T.forst]: (d) => paper(d, '#c4c083'), [T.bergland]: (d) => paper(d, '#cfb78e'), [T.wueste]: (d) => { paper(d, '#efd79a'); scatter(d, 160, 0.05, () => { d.x.fillStyle = 'rgba(130,90,40,.4)'; d.x.beginPath(); d.x.arc(0, 0, 0.016 * d.u, 0, 7); d.x.fill(); }); }, [T.eis]: (d) => paper(d, '#efece0'), [T.moor]: (d) => { paper(d, '#bdb88a'); for (let i = 0; i < 44; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.4 * d.u, () => { stroke(d, [[-0.12, 0], [0.12, 0]], 0.018, 'rgba(54,60,34,.55)'); tuft(d, 0.12, 'rgba(54,60,34,.7)')(); }); },
};
const paper = (d: D, col: string) => { fill(d, col, [['rgba(150,110,60,.16)', 26, 1.2], ['rgba(255,248,220,.26)', 24, 1.1]]); scatter(d, 60, 0.2, () => stroke(d, [[0, 0], [0.06, 0.01]], 0.01, 'rgba(90,60,30,.18)')); };
function water(d: D, col: string, dark: string, light: string) { fill(d, col, [[dark, 28, 0.9], [light, 28, 0.8]]); for (let i = 0; i < 38; i++) d.wrap(d.r() * d.S, d.r() * d.S, 0.6 * d.u, () => { const k = d.r.range(0.7, 1.2); d.x.beginPath(); d.x.moveTo(-0.28 * k * d.u, 0); d.x.bezierCurveTo(-0.14 * k * d.u, -0.1 * d.u, -0.06 * d.u, 0.07 * d.u, 0.05 * d.u, 0); d.x.bezierCurveTo(0.14 * d.u, -0.07 * d.u, 0.2 * d.u, 0.05 * d.u, 0.3 * k * d.u, -0.02 * d.u); d.x.strokeStyle = d.r.chance(0.5) ? 'rgba(225,240,228,.42)' : 'rgba(20,50,58,.30)'; d.x.lineWidth = Math.max(0.6, 0.02 * d.u); d.x.stroke(); }); }
/** soft large stains so that the tile never shows, in map coordinates */
export function stains(w: number, h: number, seed: number, ox: number, oy: number, warm: boolean): HTMLCanvasElement {
  const k = 3, [c, x] = makeCanvas(w * k, h * k), im = x.createImageData(c.width, c.height);
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) { const v = fbm((ox + i / k) * 0.16, (oy + j / k) * 0.16, seed, 4), o = (j * c.width + i) * 4, a = Math.max(0, v - 0.42) * 1.15; im.data[o] = warm ? 88 : 40; im.data[o + 1] = warm ? 54 : 34; im.data[o + 2] = warm ? 24 : 26; im.data[o + 3] = Math.min(150, a * 255); }
  x.putImageData(im, 0, 0); return c;
}
void INK;
