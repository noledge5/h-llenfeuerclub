/**
 * Paints the still parts of the front page panorama once, on 2D canvases. The shader lights them.
 * Channels: R = shade, G = emission (windows), B = rim light, A = coverage.
 */
export const LW = 2400, LH = 1200;
/** Top of the great brazier in layer space (0..1, y up). */
export const FIRE: [number, number] = [1590 / LW, 1 - 214 / LH];
export const MOON: [number, number] = [1775 / LW, 1 - 285 / LH];

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function noise1(seed: number) {
  const r = rng(seed), v = Array.from({ length: 512 }, r);
  const at = (x: number) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return v[i & 511] * (1 - k) + v[(i + 1) & 511] * k; };
  return (x: number, oct = 5) => { let a = 0.5, s = 0, q = x; for (let i = 0; i < oct; i++) { s += a * at(q + i * 37.3); q *= 2.03; a *= 0.5; } return s; };
}
function canvas(): [HTMLCanvasElement, CanvasRenderingContext2D] { const c = document.createElement('canvas'); c.width = LW; c.height = LH; return [c, c.getContext('2d')!]; }

/** Mountain range: sharp ridges, slopes shaded by their direction, streaks running down the face. */
function range(seed: number, base: number, amp: number, freq: number, sharp: number, snow: number, bump: (x: number) => number): HTMLCanvasElement {
  const [c, g] = canvas();
  const n = noise1(seed), n2 = noise1(seed + 9);
  const h = (x: number) => { const v = n(x * freq, 6); const ridge = 1 - Math.abs(2 * v - 1); return base - amp * Math.pow(ridge, sharp) - bump(x) - 14 * n2(x * freq * 9, 3); };
  // facets: light follows the slope near the crest, further down it widens and leans, so ridges fan out like real spurs
  const cw = 4, ch = 7, tone = noise1(seed + 5), lean = noise1(seed + 6);
  for (let x = 0; x < LW; x += cw) {
    const top = h(x);
    g.fillStyle = 'rgb(16,0,0)'; g.fillRect(x, top, cw + 1, LH - top);
    for (let d = 0; d < 430 && top + d < LH; d += ch) {
      const wide = 9 + d * 0.3, sx = x + (lean(d * 0.021 + x * 0.004, 3) - 0.5) * d * 1.5;
      const slope = (h(sx + wide) - h(sx - wide)) / (2 * wide);
      const rock = tone((x + d * 0.55) * 0.021, 3) * 0.55 + tone((x - d * 0.7) * 0.05 + 90, 2) * 0.45;
      const lit = Math.max(0, Math.min(1, 0.3 + slope * 0.85 + (rock - 0.42) * 0.85)), fade = 1 - 0.55 * (d / 430);
      const cap = snow * Math.max(0, 1 - d / (50 + 90 * rock)) * 75;
      g.fillStyle = `rgb(${Math.min(255, Math.round((26 + lit * 145) * fade + cap))},0,${Math.min(255, Math.round((Math.max(0, slope) * 150 + 8) * fade * Math.max(0, 1 - d / 260) + cap * 0.7))})`;
      g.fillRect(x, top + d, cw + 1, ch + 1);
    }
  }
  // streaks: gullies that follow the slope
  const r = rng(seed + 3);
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 620; i++) {
    let x = r() * LW, y = h(x) + r() * 190;
    const dir = Math.sign(h(x + 8) - h(x - 8)) || 1, len = 24 + r() * 120;
    g.strokeStyle = r() > 0.5 ? `rgba(0,0,0,${0.12 + r() * 0.25})` : `rgba(210,0,60,${0.05 + r() * 0.13})`;
    g.lineWidth = 1 + r() * 3.4;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += dir * (len / 5) * (0.3 + r() * 0.6); y += (len / 5) * (0.8 + r() * 0.5); g.lineTo(x, y); }
    g.stroke();
  }
  return c;
}

function pines(g: CanvasRenderingContext2D, seed: number, line: (x: number) => number, from: number, to: number, count: number, size: number) {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const x = from + r() * (to - from), y = line(x) + 8, s = size * (0.55 + r() * 0.9), w = s * 0.34;
    g.fillStyle = `rgb(${14 + Math.floor(r() * 18)},0,${Math.floor(r() * 26)})`;
    g.beginPath(); g.moveTo(x, y - s);
    for (let k = 1; k <= 4; k++) { const yy = y - s + (s * k) / 4, ww = (w * k) / 4; g.lineTo(x + ww, yy); g.lineTo(x + ww * 0.5, yy - s * 0.03); }
    g.lineTo(x, y + 4);
    for (let k = 4; k >= 1; k--) { const yy = y - s + (s * k) / 4, ww = (w * k) / 4; g.lineTo(x - ww * 0.5, yy - s * 0.03); g.lineTo(x - ww, yy); }
    g.closePath(); g.fill();
  }
}

function citadel(): HTMLCanvasElement {
  const [c, g] = canvas();
  const n = noise1(77), r = rng(5);
  // crag
  const crag = (x: number) => { const d = (x - 1600) / 470; const dome = Math.exp(-(d ** 2) * 1.5) * 470; const side = Math.exp(-(((x - 260) / 420) ** 2)) * 90; return 1010 - dome - side - 46 * n(x * 0.012, 5) - 16 * n(x * 0.06, 3); };
  for (let x = 0; x < LW; x += 2) {
    const top = crag(x), slope = (crag(x + 9) - crag(x - 9)) / 18, lit = Math.max(0, Math.min(1, 0.25 + slope * 0.5));
    const grad = g.createLinearGradient(0, top, 0, top + 380);
    grad.addColorStop(0, `rgb(${Math.round(26 + lit * 88)},0,${Math.round(24 + Math.max(0, slope) * 150)})`); grad.addColorStop(1, 'rgb(12,0,0)');
    g.fillStyle = grad; g.fillRect(x, top, 3, LH - top);
  }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 520; i++) { let x = 1050 + r() * 1100, y = crag(x) + r() * 260; g.strokeStyle = r() > 0.42 ? `rgba(0,0,0,${0.2 + r() * 0.3})` : `rgba(130,0,70,${0.08 + r() * 0.2})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (x > 1600 ? 1 : -1) * r() * 16; y += 12 + r() * 26; g.lineTo(x, y); } g.stroke(); }
  g.globalCompositeOperation = 'source-over';

  const body = (x: number, w: number, top: number, bottom: number) => { const s = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); s.addColorStop(0, 'rgb(20,0,0)'); s.addColorStop(0.55, 'rgb(46,0,20)'); s.addColorStop(0.9, 'rgb(104,0,120)'); s.addColorStop(1, 'rgb(120,0,235)'); g.fillStyle = s; g.fillRect(x - w / 2, top, w, bottom - top); };
  const crown = (x: number, w: number, top: number, teeth: number) => { body(x, w * 1.22, top, top + w * 0.2); const t = (w * 1.22) / (teeth * 2 - 1); for (let i = 0; i < teeth; i++) body(x - w * 0.61 + t * (i * 2 + 0.5), t, top - t * 1.25, top + 2); };
  const spire = (x: number, w: number, top: number, h: number) => {
    const s = g.createLinearGradient(x - w * 0.66, 0, x + w * 0.66, 0); s.addColorStop(0, 'rgb(14,0,0)'); s.addColorStop(0.6, 'rgb(38,0,30)'); s.addColorStop(1, 'rgb(130,0,240)');
    g.fillStyle = s; g.beginPath(); g.moveTo(x - w * 0.66, top + 4); g.quadraticCurveTo(x - w * 0.12, top - h * 0.42, x, top - h); g.quadraticCurveTo(x + w * 0.12, top - h * 0.42, x + w * 0.66, top + 4); g.closePath(); g.fill();
    g.strokeStyle = 'rgb(90,0,160)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, top - h); g.lineTo(x, top - h - 22); g.stroke();
    g.fillStyle = 'rgb(70,0,110)'; g.beginPath(); g.moveTo(x, top - h - 22); g.lineTo(x + 24, top - h - 16); g.lineTo(x, top - h - 9); g.fill();
  };
  const windows = (x: number, w: number, top: number, bottom: number, dens: number) => { for (let y = top + 22; y < bottom - 14; y += 25) for (let k = -1; k <= 1; k++) { if (w < 44 && k !== 0) continue; if (r() > dens) continue; const xx = x + k * w * 0.27 + r() * 3 - 1.5; g.fillStyle = `rgb(60,${150 + Math.floor(r() * 105)},0)`; const hh = 9 + r() * 5; g.beginPath(); g.moveTo(xx - 2.6, y + hh); g.lineTo(xx - 2.6, y + 3); g.quadraticCurveTo(xx, y - 3, xx + 2.6, y + 3); g.lineTo(xx + 2.6, y + hh); g.fill(); } };
  const tower = (x: number, w: number, top: number, bottom: number, roof: number, dens = 0.42) => { body(x, w, top, bottom); if (roof > 0) spire(x, w, top, roof); else crown(x, w, top, Math.max(3, Math.round(w / 14))); windows(x, w, top, bottom, dens); };
  const wall = (x1: number, x2: number, top: number, bottom: number) => { const s = g.createLinearGradient(0, top, 0, bottom); s.addColorStop(0, 'rgb(58,0,40)'); s.addColorStop(1, 'rgb(18,0,0)'); g.fillStyle = s; g.fillRect(x1, top, x2 - x1, bottom - top); for (let x = x1; x < x2 - 8; x += 20) g.fillRect(x, top - 11, 11, 12); for (let i = 0; i < (x2 - x1) / 34; i++) if (r() < 0.4) { g.fillStyle = `rgb(60,${140 + Math.floor(r() * 90)},0)`; g.fillRect(x1 + 14 + i * 34, top + 22 + r() * 24, 4, 10); } };

  // bridge to the right edge
  g.fillStyle = 'rgb(24,0,14)'; g.fillRect(1930, 716, 470, 26); for (let x = 1930; x < 2400; x += 22) g.fillRect(x, 706, 12, 12);
  for (let x = 1990; x < 2400; x += 104) { g.fillRect(x - 13, 740, 26, 420); g.beginPath(); g.moveTo(x + 13, 742); g.lineTo(x + 91, 742); g.lineTo(x + 91, 790); g.quadraticCurveTo(x + 52, 738, x + 13, 790); g.fill(); g.fillStyle = 'rgb(60,220,0)'; g.beginPath(); g.arc(x, 700, 3.4, 0, 7); g.fill(); g.fillStyle = 'rgb(24,0,14)'; }

  // back row, middle row, front row
  tower(1520, 40, 356, 640, 128); tower(1662, 42, 338, 640, 138); tower(1738, 38, 404, 660, 112); tower(1450, 40, 432, 660, 104);
  tower(1590, 104, 262, 660, 0, 0.5);
  g.fillStyle = 'rgb(60,0,60)'; g.beginPath(); g.moveTo(1558, 244); g.lineTo(1622, 244); g.lineTo(1610, 226); g.lineTo(1570, 226); g.fill(); // brazier bowl
  tower(1482, 58, 402, 700, 142); tower(1700, 62, 384, 700, 156);
  wall(1392, 1812, 548, 720);
  tower(1402, 54, 500, 740, 0); tower(1806, 58, 486, 740, 0); tower(1640, 46, 470, 700, 92); tower(1546, 44, 486, 700, 84);
  tower(1770, 44, 452, 700, 108);
  wall(1296, 1930, 640, 830);
  tower(1300, 60, 588, 860, 0); tower(1926, 62, 596, 880, 0); tower(1858, 46, 560, 780, 92); tower(1352, 44, 566, 780, 88);
  // gatehouse with a lit gate
  tower(1572, 44, 604, 820, 0, 0.3); tower(1660, 44, 604, 820, 0, 0.3); body(1616, 52, 640, 820); g.fillStyle = 'rgb(80,235,0)'; g.beginPath(); g.moveTo(1598, 800); g.lineTo(1598, 740); g.quadraticCurveTo(1616, 708, 1634, 740); g.lineTo(1634, 800); g.fill();
  // the stair down the crag
  g.strokeStyle = 'rgb(70,0,70)'; g.lineWidth = 7; g.beginPath(); g.moveTo(1616, 806); g.lineTo(1650, 850); g.lineTo(1570, 900); g.lineTo(1660, 960); g.lineTo(1560, 1030); g.lineTo(1690, 1120); g.stroke();
  for (const [x, y] of [[1650, 846], [1570, 896], [1660, 956], [1560, 1026]]) { g.fillStyle = 'rgb(80,255,0)'; g.beginPath(); g.arc(x, y - 7, 4, 0, 7); g.fill(); }
  pines(g, 8, crag, 0, 1230, 150, 74); pines(g, 9, crag, 1990, 2400, 60, 70);
  return c;
}

export function paintLayers(): HTMLCanvasElement[] {
  const far = range(21, 760, 330, 0.0031, 2.1, 1, (x) => 90 * Math.exp(-(((x - 620) / 300) ** 2)) + 70 * Math.exp(-(((x - 2150) / 260) ** 2)));
  const near = range(48, 905, 250, 0.0042, 1.7, 0.2, (x) => 70 * Math.exp(-(((x - 180) / 330) ** 2)));
  const g = near.getContext('2d')!;
  const n = noise1(66);
  const line = (x: number) => 930 - 70 * n(x * 0.004, 4);
  g.fillStyle = 'rgb(20,0,6)'; g.beginPath(); g.moveTo(0, LH); for (let x = 0; x <= LW; x += 8) g.lineTo(x, line(x)); g.lineTo(LW, LH); g.fill();
  pines(g, 4, line, 0, LW, 420, 44);
  return [far, near, citadel()];
}
