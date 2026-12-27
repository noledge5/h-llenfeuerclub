import { CanvasTexture, SRGBColorSpace, NoColorSpace } from 'three';
import type { Skin } from './skins';
import { cross, dot, len, sub, SOLIDS, type SolidId, type V3 } from './solids';

/** Faces of a die lie as cells in one picture; the last cell is plain and dresses the bevelled edges. */
export interface Atlas { cols: number; rows: number; cell: number }
const CELL: Record<SolidId, number> = { d4: 512, d6: 400, d8: 400, d10: 360, d12: 320, d20: 288 };
export const atlasFor = (id: SolidId): Atlas => { const n = SOLIDS[id].faces.length + 1, cols = Math.ceil(Math.sqrt(n)); return { cols, rows: Math.ceil(n / cols), cell: CELL[id] }; };
const FILL = 0.94;
/** Picture coordinates (px) of a point on face k. */
export function facePoint(id: SolidId, k: number, p: V3, a = atlasFor(id)): [number, number] {
  const s = SOLIDS[id], n = s.normals[k], up = s.ups[k], right = cross(up, n), d = sub(p, s.centers[k]), r = len(sub(s.verts[s.faces[k][0]], s.centers[k])) * (id === 'd10' ? 1.25 : 1);
  return [((k % a.cols) + 0.5 + (dot(d, right) / r) * 0.5 * FILL) * a.cell, (Math.floor(k / a.cols) + 0.5 - (dot(d, up) / r) * 0.5 * FILL) * a.cell];
}

function random(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function crack(g: CanvasRenderingContext2D, r: () => number, x: number, y: number, length: number, width: number, bend = 0.7) {
  let a = r() * 7; g.beginPath(); g.moveTo(x, y);
  for (let d = 0; d < length; d += 14) { a += (r() - 0.5) * bend; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); if (r() < 0.05 && width > 1) { g.lineWidth = width; g.stroke(); crack(g, r, x, y, length * 0.4, width * 0.6, bend); g.beginPath(); g.moveTo(x, y); } }
  g.lineWidth = width; g.stroke();
}
/** Pattern of the material over the whole atlas. `glow` gets the parts that shine by themselves. */
function paint(g: CanvasRenderingContext2D, glow: CanvasRenderingContext2D | null, w: number, h: number, s: Skin) {
  const r = random(s.id.length * 7919 + s.id.charCodeAt(0) * 31 + w), area = (w * h) / 1e6;
  g.fillStyle = s.base; g.fillRect(0, 0, w, h);
  const blob = (color: string, count: number, min: number, max: number, alpha: number) => { for (let i = 0; i < count * area; i++) { const x = r() * w, y = r() * h, q = min + r() * (max - min), f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, color); f.addColorStop(1, 'transparent'); g.globalAlpha = alpha * (0.4 + r() * 0.6); g.fillStyle = f; g.fillRect(x - q, y - q, q * 2, q * 2); } g.globalAlpha = 1; };
  g.lineCap = g.lineJoin = 'round';
  if (s.paint === 'glut') {
    blob('#3b2c44', 14, 60, 200, 0.6); blob('#000', 14, 50, 170, 0.6);
    for (let i = 0; i < 13 * area; i++) { const seed = r() * 1e9, x = r() * w, y = r() * h; for (const [c, k, a] of [[g, 7, 0.28], [g, 2.2, 0.9], ...(glow ? [[glow, 5, 0.2], [glow, 2, 0.75]] : [])] as [CanvasRenderingContext2D, number, number][]) { c.strokeStyle = s.vein; c.lineCap = 'round'; c.globalAlpha = a; crack(c, random(seed), x, y, 210, k); c.globalAlpha = 1; } }
  } else if (s.paint === 'marmor' || s.paint === 'knochen') {
    const bone = s.paint === 'knochen';
    blob(s.vein, bone ? 26 : 12, 50, 190, bone ? 0.35 : 0.2); blob('#fff', 12, 60, 190, bone ? 0.12 : 0.4);
    g.strokeStyle = s.vein; for (let i = 0; i < (bone ? 26 : 12) * area; i++) { g.globalAlpha = 0.14 + r() * 0.2; crack(g, r, r() * w, r() * h, bone ? 90 : 420, 1 + r() * 1.6, bone ? 0.4 : 0.32); }
    if (bone) for (let i = 0; i < 900 * area; i++) { g.globalAlpha = 0.25 * r(); g.fillStyle = '#4a3718'; g.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 3); }
  } else if (s.paint === 'schlieren') {
    blob(s.vein, 22, 70, 230, 0.75); blob('#e2333a', 10, 50, 170, 0.5);
    for (let i = 0; i < 26 * area; i++) { const x = r() * w, y = r() * h, a = r() * 7; g.strokeStyle = i % 3 ? s.vein : '#ff5a4d'; g.globalAlpha = 0.16 + r() * 0.2; g.lineWidth = 5 + r() * 22; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + Math.cos(a) * 140, y + Math.sin(a) * 140, x + Math.cos(a + 1.7) * 200, y + Math.sin(a + 1.7) * 200, x + Math.cos(a + 0.8) * 320, y + Math.sin(a + 0.8) * 320); g.stroke(); }
  } else if (s.paint === 'kristall') {
    for (let i = 0; i < 90 * area; i++) { const x = r() * w, y = r() * h, q = 50 + r() * 150, a = r() * 7; g.beginPath(); for (let k = 0; k < 3; k++) g.lineTo(x + Math.cos(a + k * (1.6 + r())) * q, y + Math.sin(a + k * (1.6 + r())) * q); g.closePath(); g.globalAlpha = 0.07 + r() * 0.12; g.fillStyle = r() < 0.45 ? s.vein : '#000'; g.fill(); }
    g.strokeStyle = s.vein; for (let i = 0; i < 16 * area; i++) { g.globalAlpha = 0.18; crack(g, r, r() * w, r() * h, 160, 1.2, 0.15); }
  } else if (s.paint === 'metall') {
    for (let i = 0; i < 2600 * area; i++) { g.globalAlpha = 0.05 + r() * 0.08; g.fillStyle = r() < 0.5 ? '#fff' : s.vein; g.fillRect(r() * w - 60, r() * h, 60 + r() * 200, 1 + r() * 1.4); }
    blob(s.vein, 8, 60, 190, 0.35);
  } else if (s.paint === 'eis') {
    blob('#fff', 16, 50, 190, 0.6); blob('#3f8fbd', 14, 60, 200, 0.45);
    g.strokeStyle = '#fff'; for (let i = 0; i < 22 * area; i++) { g.globalAlpha = 0.3 + r() * 0.45; crack(g, r, r() * w, r() * h, 220, 0.8 + r() * 1.8, 1.1); }
  } else {
    blob(s.vein, 16, 80, 260, 0.6); blob('#1f7fb0', 7, 60, 200, 0.4); blob('#d0529a', 4, 50, 130, 0.35);
    for (let i = 0; i < 620 * area; i++) { const x = r() * w, y = r() * h, q = r() ** 3 * 2.6 + 0.6; for (const c of glow ? [g, glow] : [g]) { c.globalAlpha = 0.4 + r() * 0.6; c.fillStyle = r() < 0.25 ? '#ffe3b0' : '#fff'; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); c.globalAlpha = 1; } }
  }
  g.globalAlpha = 1;
}

const FONT = '"Alegreya Sans", "Segoe UI", sans-serif';
export const fontsReady = () => Promise.race([Promise.all([document.fonts.load(`800 80px ${FONT}`, '0123456789')]), new Promise((r) => setTimeout(r, 900))]);
/** Height of the digits compared to the cell. */
const DIGIT: Record<SolidId, number> = { d4: 0.15, d6: 0.42, d8: 0.27, d10: 0.24, d12: 0.33, d20: 0.21 };

export interface DieTextures { map: CanvasTexture; bump: CanvasTexture; glow?: CanvasTexture }
/** `label(value)` names what is printed for slot 1…n. */
export function dieTextures(id: SolidId, skin: Skin, label: (slot: number) => string): DieTextures {
  const s = SOLIDS[id], a = atlasFor(id), w = a.cols * a.cell, h = a.rows * a.cell;
  const c = canvas(w, h), b = canvas(w, h), e = skin.glow ? canvas(w, h) : null, g = c.getContext('2d')!, bg = b.getContext('2d')!, eg = e?.getContext('2d') ?? null;
  bg.fillStyle = '#fff'; bg.fillRect(0, 0, w, h);
  if (eg) { eg.fillStyle = '#000'; eg.fillRect(0, 0, w, h); }
  paint(g, eg, w, h, skin);
  const size = DIGIT[id] * a.cell;
  const write = (text: string, x: number, y: number, turn: number, px = size) => {
    for (const ctx of [g, bg, eg]) {
      if (!ctx) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.font = `800 ${px * 1.45}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      // every digit gets the same height, whatever numerals the font brings
      const parts = [...text].map((t) => ({ t, m: ctx.measureText(t) })), gap = px * 0.06;
      const boxes = parts.map(({ t, m }) => { const th = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = px / th, stretch = Math.min(1.12, k) / k; return { t, m, k, sx: k * Math.min(1, stretch * 1.15), tw: (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) * k * Math.min(1, stretch * 1.15) }; });
      const total = boxes.reduce((n, q) => n + q.tw, 0) + gap * (boxes.length - 1);
      let at = -total / 2;
      const each = (f: (t: string) => void) => { at = -total / 2; for (const q of boxes) { ctx.save(); ctx.translate(at + q.m.actualBoundingBoxLeft * q.sx, px / 2 - q.m.actualBoundingBoxDescent * q.k); ctx.scale(q.sx, q.k); f(q.t); ctx.restore(); at += q.tw + gap; } };
      if (ctx === bg) { ctx.filter = `blur(${px * 0.022}px)`; ctx.fillStyle = '#000'; each((t) => ctx.fillText(t, 0, 0)); ctx.filter = 'none'; }
      else if (ctx === eg) { ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; ctx.lineWidth = px * 0.28; ctx.lineJoin = 'round'; each((t) => ctx.strokeText(t, 0, 0)); ctx.shadowColor = skin.glow!; ctx.shadowBlur = px * 0.3; ctx.fillStyle = skin.ink; each((t) => ctx.fillText(t, 0, 0)); }
      else { ctx.lineJoin = 'round'; ctx.strokeStyle = skin.base; ctx.globalAlpha = 0.55; ctx.lineWidth = px * 0.26; each((t) => ctx.strokeText(t, 0, 0)); ctx.globalAlpha = 1; ctx.fillStyle = skin.ink; each((t) => ctx.fillText(t, 0, 0)); }
      // 6 and 9 need a foot
      if ((text === '6' || text === '9') && id !== 'd4' && id !== 'd6' && ctx !== bg) { ctx.fillStyle = skin.ink; ctx.fillRect(-px * 0.24, px * 0.6, px * 0.48, px * 0.09); }
      ctx.restore();
    }
  };
  s.faces.forEach((f, k) => {
    if (id === 'd4') { for (const i of f) { const v = s.verts[i], cc = s.centers[k], p: V3 = [0, 1, 2].map((j) => cc[j] + (v[j] - cc[j]) * 0.5) as V3, [x, y] = facePoint(id, k, p, a), [ox, oy] = facePoint(id, k, cc, a); write(label(i + 1), x, y, Math.atan2(x - ox, oy - y)); } return; }
    const [x, y] = facePoint(id, k, s.centers[k], a);
    write(label(s.values[k]), x, id === 'd10' ? y + a.cell * 0.03 : y, 0);
  });
  // plain cell for the edges
  const n = s.faces.length, ex = (n % a.cols) * a.cell, ey = Math.floor(n / a.cols) * a.cell;
  g.save(); g.globalAlpha = 0.8; g.fillStyle = skin.edge; g.fillRect(ex, ey, a.cell, a.cell); g.restore();
  bg.fillStyle = '#fff'; bg.fillRect(ex, ey, a.cell, a.cell); if (eg) { eg.fillStyle = '#000'; eg.fillRect(ex, ey, a.cell, a.cell); }
  const tex = (q: HTMLCanvasElement, color: boolean) => { const t = new CanvasTexture(q); t.colorSpace = color ? SRGBColorSpace : NoColorSpace; t.anisotropy = 8; return t; };
  return { map: tex(c, true), bump: tex(b, false), glow: e ? tex(e, true) : undefined };
}

/** Leather of the big table with a gold ornament. */
export function tableTexture(): CanvasTexture {
  const c = canvas(2048, 2048), g = c.getContext('2d')!, r = random(42);
  g.fillStyle = '#2a1838'; g.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 60000; i++) { g.globalAlpha = 0.05 + r() * 0.1; g.fillStyle = r() < 0.5 ? '#000' : '#7b5599'; g.beginPath(); g.arc(r() * 2048, r() * 2048, 1 + r() * 4, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.translate(1024, 1024); g.strokeStyle = '#c99a4a'; g.fillStyle = '#c99a4a'; g.lineJoin = 'round';
  const ring = (q: number, w: number, a = 0.6) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(0, 0, q, 0, 7); g.stroke(); };
  ring(560, 7); ring(536, 2); ring(446, 2); ring(430, 5);
  const poly = (n: number, q: number, t: number, w: number, a: number) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(Math.sin(t + (i / n) * Math.PI * 2) * q, -Math.cos(t + (i / n) * Math.PI * 2) * q); g.closePath(); g.stroke(); };
  // a d20 seen from above
  poly(6, 418, 0, 4, 0.5); poly(3, 240, 0, 4, 0.5); g.globalAlpha = 0.45; g.lineWidth = 3;
  const pt = (q: number, t: number): [number, number] => [Math.sin(t) * q, -Math.cos(t) * q];
  for (let i = 0; i < 3; i++) { const t = (i / 3) * Math.PI * 2, [x, y] = pt(240, t); for (const d of [-1, 0, 1]) { const [u, v] = pt(418, t + (d * Math.PI) / 3); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); } }
  // angular signs of my own between the rings
  for (let i = 0; i < 24; i++) { g.save(); g.rotate((i / 24) * Math.PI * 2); g.translate(0, -491); g.globalAlpha = 0.62; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, 28); g.lineTo(-10, -28); for (let k = 0; k < 2 + (i % 2); k++) { const y = -26 + r() * 44; g.moveTo(-10, y); g.lineTo(6 + r() * 12, y + (r() - 0.5) * 34); } if (i % 3 === 0) { g.moveTo(16, -28); g.lineTo(16, 28); } g.stroke(); g.restore(); }
  for (let i = 0; i < 12; i++) { const [x, y] = pt(590, (i / 12) * Math.PI * 2); g.globalAlpha = 0.6; g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-6, -6, 12, 12); g.restore(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
const softCache = new Map<string, CanvasTexture>();
/** Soft round spot for glow, embers and smoke. */
export function spot(kind: 'glow' | 'smoke' | 'crack'): CanvasTexture {
  const had = softCache.get(kind); if (had) return had;
  const n = kind === 'crack' ? 1024 : 128, c = canvas(n, n), g = c.getContext('2d')!, r = random(7);
  if (kind === 'crack') {
    g.translate(512, 512); g.lineCap = 'round';
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + r() * 0.4; let x = 0, y = 0; for (let d = 0, end = 280 + r() * 200; d < end; d += 26) { const b = a + (r() - 0.5) * 1.1, u = x + Math.cos(b) * 26, v = y + Math.sin(b) * 26, k = 1 - d / end; g.strokeStyle = `rgba(4,1,8,${0.95 * k + 0.05})`; g.lineWidth = 2 + 17 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); if (r() < 0.25) { g.lineWidth = 4 * k + 1; g.beginPath(); g.moveTo(u, v); g.lineTo(u + (r() - 0.5) * 110, v + (r() - 0.5) * 110); g.stroke(); } x = u; y = v; } }
  } else { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(kind === 'glow' ? 0.25 : 0.5, kind === 'glow' ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.35)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; softCache.set(kind, t); return t;
}
