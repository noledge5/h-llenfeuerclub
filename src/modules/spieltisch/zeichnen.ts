import { CONDITIONS } from '@/core/rules';
import type { ConditionId, MapData, MapObject, Token, Wall } from '@/core/types';
import chest from '~icons/game-icons/locked-chest?raw';
import chestOpen from '~icons/game-icons/open-treasure-chest?raw';
import trap from '~icons/game-icons/wolf-trap?raw';
import portal from '~icons/game-icons/magic-portal?raw';
import lever from '~icons/game-icons/lever?raw';
import sign from '~icons/game-icons/wooden-sign?raw';
import pin from '~icons/game-icons/position-marker?raw';
import stairs from '~icons/game-icons/stairs?raw';
import bag from '~icons/game-icons/swap-bag?raw';
import { HEX_R, HEX_ROW, hexCenter } from './raster';
import { blocksSight, isDoor } from './sicht';

type Ctx = CanvasRenderingContext2D;
export const SIDE: Record<Token['side'], string> = { held: '#63cdaa', gegner: '#f0585c', verbuendet: '#8fb6ff', neutral: '#e5bd68' };
export const SIDE_NAME: Record<Token['side'], string> = { held: 'Held', gegner: 'Gegner', verbuendet: 'Verbündet', neutral: 'Neutral' };
export const TITLE_FONT = '"Grenze Gotisch Variable", "Alegreya Variable", Georgia, serif';
export const TEXT_FONT = '"Alegreya Sans", "Segoe UI", sans-serif';

/** Small repeatable random numbers: the same map always looks the same. */
export function random(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

export function rgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})/i.exec(hex.trim());
  if (!m) return [255, 180, 110];
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
export const shade = (hex: string, k: number) => { const f = (n: number) => Math.round(Math.max(0, Math.min(255, k < 0 ? n * (1 + k) : n + (255 - n) * k))); const [r, g, b] = rgb(hex); return `rgb(${f(r)},${f(g)},${f(b)})`; };

// ------------------------------------------------------------------ ground without a picture
const GROUND: Record<string, string> = { innenraum: '#6b4a30', hoehle: '#4a443f', welt: '#d9c08c', region: '#d9c08c', stadt: '#6a6258', schiff: '#7a5534', dungeon: '#59525c' };
/** Speckled noise over an area, gives every surface some grain. */
export function grain(c: Ctx, w: number, h: number, amount: number, seed = 7) {
  const n = canvas(128, 128), x = n.getContext('2d')!, im = x.createImageData(128, 128), rnd = random(seed);
  for (let i = 0; i < im.data.length; i += 4) { const v = rnd() < 0.5 ? 0 : 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = rnd() * amount * 255; }
  x.putImageData(im, 0, 0);
  c.fillStyle = c.createPattern(n, 'repeat')!;
  c.fillRect(0, 0, w, h);
}
/** Large soft stains, light and dark. */
export function stains(c: Ctx, w: number, h: number, count: number, seed: number, dark = 'rgba(0,0,0,.16)', light = 'rgba(255,240,210,.07)') {
  const rnd = random(seed);
  for (let i = 0; i < count; i++) {
    const x = rnd() * w, y = rnd() * h, r = (0.05 + rnd() * 0.16) * Math.max(w, h), g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 2 ? dark : light); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
/** One flagstone with bevel. */
export function stone(c: Ctx, x: number, y: number, w: number, h: number, color: string, k: number, gap = 1.5) {
  c.fillStyle = shade(color, k); c.fillRect(x + gap, y + gap, w - gap * 2, h - gap * 2);
  c.fillStyle = 'rgba(255,244,220,.10)'; c.fillRect(x + gap, y + gap, w - gap * 2, 1.6); c.fillRect(x + gap, y + gap, 1.6, h - gap * 2);
  c.fillStyle = 'rgba(0,0,0,.26)'; c.fillRect(x + gap, y + h - gap - 2, w - gap * 2, 2); c.fillRect(x + w - gap - 2, y + gap, 2, h - gap * 2);
}
export function flagstones(c: Ctx, x0: number, y0: number, cols: number, rows: number, s: number, color: string, seed = 3, use: (c: number, r: number) => boolean = () => true) {
  const rnd = random(seed);
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const kind = rnd(), k = (rnd() - 0.5) * 0.26, k2 = (rnd() - 0.5) * 0.26, crack = rnd(), cx = rnd(), cy = rnd();
    if (!use(q, r)) continue;
    const x = x0 + q * s, y = y0 + r * s;
    c.fillStyle = shade(color, -0.62); c.fillRect(x, y, s, s);
    if (kind < 0.52) stone(c, x, y, s, s, color, k);
    else if (kind < 0.7) { const m = s * (0.4 + cx * 0.2); stone(c, x, y, m, s, color, k); stone(c, x + m, y, s - m, s, color, k2); }
    else if (kind < 0.88) { const m = s * (0.4 + cy * 0.2); stone(c, x, y, s, m, color, k); stone(c, x, y + m, s, s - m, color, k2); }
    else for (let i = 0; i < 4; i++) stone(c, x + (i % 2) * s / 2, y + (i >> 1) * s / 2, s / 2, s / 2, color, i % 3 ? k : k2);
    if (crack < 0.09) {
      c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = Math.max(1, s / 60); c.beginPath(); c.moveTo(x + cx * s, y + 3);
      for (let i = 1; i < 6; i++) c.lineTo(x + cx * s + (rnd() - 0.5) * s * 0.4, y + (i / 5) * (s - 5)); c.stroke();
    }
  }
}
export function planks(c: Ctx, x0: number, y0: number, w: number, h: number, s: number, color: string, seed = 5) {
  const rnd = random(seed), t = s / 3;
  for (let y = 0; y < h; y += t) for (let x = -rnd() * s * 3; x < w;) {
    const l = s * (2 + rnd() * 2.5), a = Math.max(0, x), b = Math.min(w, x + l), k = (rnd() - 0.5) * 0.28;
    c.fillStyle = shade(color, k); c.fillRect(x0 + a, y0 + y, b - a, t);
    c.strokeStyle = 'rgba(30,14,4,.24)'; c.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const yy = y0 + y + t * (0.2 + rnd() * 0.6); c.beginPath(); c.moveTo(x0 + a, yy); c.bezierCurveTo(x0 + a + (b - a) / 3, yy + (rnd() - 0.5) * 6, x0 + a + (b - a) * 0.66, yy + (rnd() - 0.5) * 6, x0 + b, yy); c.stroke(); }
    c.fillStyle = 'rgba(12,5,1,.62)'; c.fillRect(x0 + a, y0 + y + t - 1.6, b - a, 1.6); if (x + l < w) c.fillRect(x0 + b - 1.6, y0 + y, 1.6, t);
    x += l;
  }
}
/** Ground for maps that have no picture yet, by type and colour. */
export function ground(m: MapData): HTMLCanvasElement {
  const s = Math.max(8, Math.min(56, 3000 / Math.max(m.w, m.h))), W = m.w * s, H = m.h * s, k = canvas(W, H), c = k.getContext('2d')!;
  const type = m.type ?? 'dungeon', color = m.background?.color ?? GROUND[type] ?? '#59525c', seed = Math.round(m.w * 31 + m.h * 7);
  if (type === 'innenraum' || type === 'schiff') planks(c, 0, 0, W, H, s, color, seed);
  else if (['welt', 'region', 'hex', 'hoehle', 'battlemap'].includes(type)) { c.fillStyle = color; c.fillRect(0, 0, W, H); stains(c, W, H, 26, seed, 'rgba(20,10,30,.2)', 'rgba(255,236,190,.13)'); if (type === 'hoehle' || type === 'battlemap') { const rnd = random(seed); for (let i = 0; i < m.w * m.h * 1.4; i++) { const r = s * (0.03 + rnd() * 0.09), x = rnd() * W, y = rnd() * H; c.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.16})`; c.beginPath(); c.ellipse(x, y + r * 0.4, r * 1.2, r, 0, 0, 7); c.fill(); c.fillStyle = shade(color, 0.05 + rnd() * 0.16); c.beginPath(); c.ellipse(x, y, r * 1.1, r * 0.85, 0, 0, 7); c.fill(); } } }
  else { flagstones(c, 0, 0, Math.ceil(m.w), Math.ceil(m.h), s, color, seed); stains(c, W, H, 18, seed); }
  grain(c, W, H, 0.07, seed);
  if (m.walls.length) stoneWalls(c, m.walls, s);
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56);
  g.addColorStop(0, 'rgba(8,4,16,0)'); g.addColorStop(1, 'rgba(8,4,16,.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  return k;
}
/** Masonry along wall lines: shadow, core, lit top. Doors and windows leave a gap. */
export function stoneWalls(c: Ctx, walls: Wall[], s: number, color = '#8d8394', thick = 0.36) {
  const solid = walls.filter((w) => w.kind === 'wand' || w.kind === 'geheimtuer');
  const trace = () => { c.beginPath(); for (const w of solid) { c.moveTo(w.a[0] * s, w.a[1] * s); c.lineTo(w.b[0] * s, w.b[1] * s); } };
  c.save(); c.lineCap = 'square'; c.lineJoin = 'miter';
  c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = s * 0.42; c.shadowOffsetX = s * 0.07; c.shadowOffsetY = s * 0.13;
  c.strokeStyle = '#1a1420'; c.lineWidth = s * thick; trace(); c.stroke();
  c.shadowColor = 'transparent';
  c.strokeStyle = shade(color, -0.38); c.lineWidth = s * (thick - 0.07); trace(); c.stroke();
  c.strokeStyle = shade(color, -0.12); c.lineWidth = s * (thick - 0.15); trace(); c.stroke();
  c.lineCap = 'butt'; c.strokeStyle = 'rgba(12,6,16,.62)'; c.lineWidth = Math.max(1, s * 0.035);
  const rnd = random(solid.length + 11);
  c.beginPath();
  for (const w of solid) {
    const l = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, ux = (w.b[0] - w.a[0]) / l, uy = (w.b[1] - w.a[1]) / l, t = (thick - 0.08) / 2;
    for (let d = 0.2 + rnd() * 0.3; d < l; d += 0.36 + rnd() * 0.34) { const x = w.a[0] + ux * d, y = w.a[1] + uy * d; c.moveTo((x - uy * t) * s, (y + ux * t) * s); c.lineTo((x + uy * t) * s, (y - ux * t) * s); }
  }
  c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ grid, doors, objects (screen or world scale, k = px per cell)
export function gridPath(c: Ctx, m: MapData, x0: number, y0: number, x1: number, y1: number) {
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(m.w, x1); y1 = Math.min(m.h, y1);
  c.beginPath();
  if (m.grid.type === 'quadrat') {
    for (let x = Math.ceil(x0); x <= x1; x++) { c.moveTo(x, y0); c.lineTo(x, y1); }
    for (let y = Math.ceil(y0); y <= y1; y++) { c.moveTo(x0, y); c.lineTo(x1, y); }
  } else if (m.grid.type === 'hex') {
    for (let r = Math.max(0, Math.floor(y0 / HEX_ROW) - 1); hexCenter(0, r)[1] <= y1 + 1; r++) for (let q = Math.max(0, Math.floor(x0) - 1); q <= x1 + 1; q++) hexPath(c, ...hexCenter(q, r));
  }
}
export function hexPath(c: Ctx, x: number, y: number, r = HEX_R) { for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i + Math.PI / 6, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.closePath(); }

export function drawDoor(c: Ctx, w: Wall, secretMark: boolean) {
  const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], l = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  c.save(); c.translate(w.a[0], w.a[1]); c.rotate(a);
  const secret = w.kind === 'geheimtuer';
  if (w.open) { c.fillStyle = 'rgba(18,10,8,.6)'; c.fillRect(0, -0.19, l, 0.38); }
  c.save();
  if (w.open) c.rotate(-1.38);
  c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 6; c.shadowOffsetY = 2;
  const g = c.createLinearGradient(0, -0.1, 0, 0.1);
  if (secret) { g.addColorStop(0, '#8d8394'); g.addColorStop(1, '#4d4456'); } else { g.addColorStop(0, '#b87a3e'); g.addColorStop(0.5, '#8d5626'); g.addColorStop(1, '#54300f'); }
  c.fillStyle = g; c.fillRect(0.03, -0.1, l - 0.06, 0.2);
  c.shadowColor = 'transparent';
  if (!secret) { c.fillStyle = '#2b2026'; for (const p of [0.16, 0.74]) c.fillRect(l * p, -0.115, 0.07, 0.23); c.fillStyle = '#e5bd68'; c.beginPath(); c.arc(l * 0.88, 0, 0.045, 0, 7); c.fill(); }
  c.restore();
  c.fillStyle = '#57495e'; c.strokeStyle = '#1a1420'; c.lineWidth = 0.03;
  if (!secret || secretMark) for (const x of [0, l]) { c.beginPath(); c.rect(x - 0.12, -0.2, 0.24, 0.4); c.fill(); c.stroke(); }
  if (secretMark) {
    c.translate(l / 2, 0); c.rotate(-a);
    if (secret) badge(c, 0, 0, 0.24, '#b9a1ff', 'G');
    else if (w.locked) badge(c, 0, 0, 0.2, '#e5bd68', '✕');
  }
  c.restore();
}
function badge(c: Ctx, x: number, y: number, r: number, color: string, text: string) {
  c.fillStyle = '#130f1e'; c.strokeStyle = color; c.lineWidth = r * 0.18; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
  c.save(); c.translate(x, y); c.scale(r / 20, r / 20); c.fillStyle = color; c.font = `700 26px ${TEXT_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 2); c.restore();
}
export const WALL_COLOR: Record<Wall['kind'], string> = { wand: '#ffc27a', tuer: '#e5bd68', fenster: '#8fd8ff', geheimtuer: '#b9a1ff', gelaende: '#74d39a' };
export function drawWallLines(c: Ctx, walls: Wall[], k: number) {
  for (const w of walls) {
    c.lineCap = 'round'; c.setLineDash(w.kind === 'geheimtuer' ? [8 / k, 7 / k] : w.kind === 'gelaende' ? [2 / k, 7 / k] : []);
    c.strokeStyle = 'rgba(10,6,16,.8)'; c.lineWidth = 6 / k; c.beginPath(); c.moveTo(...w.a); c.lineTo(...w.b); c.stroke();
    c.strokeStyle = WALL_COLOR[w.kind]; c.globalAlpha = blocksSight(w) || !isDoor(w) ? 1 : 0.55; c.lineWidth = 3 / k; c.stroke(); c.globalAlpha = 1;
    c.setLineDash([]);
    c.fillStyle = '#130f1e'; for (const p of [w.a, w.b]) { c.beginPath(); c.arc(p[0], p[1], 4 / k, 0, 7); c.fill(); c.lineWidth = 1.6 / k; c.stroke(); }
  }
}

const shapes = new Map<string, Path2D>();
function icon(raw: unknown): Path2D {
  const text = String(raw);
  let p = shapes.get(text);
  if (!p) { p = new Path2D(); for (const m of text.matchAll(/\sd="([^"]+)"/g)) p.addPath(new Path2D(m[1])); shapes.set(text, p); }
  return p;
}
export const OBJECTS: Record<MapObject['type'], { name: string; icon: unknown; color: string; states: string[] }> = {
  truhe: { name: 'Truhe', icon: chest, color: '#e5bd68', states: ['zu', 'offen'] },
  falle: { name: 'Falle', icon: trap, color: '#f0585c', states: ['scharf', 'ausgelöst', 'entschärft'] },
  portal: { name: 'Portal', icon: portal, color: '#b9a1ff', states: ['aktiv', 'aus'] },
  hebel: { name: 'Hebel', icon: lever, color: '#ff8a3c', states: ['oben', 'unten'] },
  schild: { name: 'Schild', icon: sign, color: '#c89a5e', states: [] },
  pin: { name: 'Markierung', icon: pin, color: '#8fb6ff', states: [] },
  treppe: { name: 'Treppe', icon: stairs, color: '#cabfcd', states: [] },
  gegenstand: { name: 'Gegenstand', icon: bag, color: '#74d39a', states: ['da', 'genommen'] },
};
export function drawObject(c: Ctx, o: MapObject, faded: boolean) {
  const d = OBJECTS[o.type] ?? OBJECTS.pin, r = 0.36;
  c.save(); c.translate(o.x, o.y); c.globalAlpha = faded ? 0.62 : 1;
  c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 9; c.shadowOffsetY = 3;
  const g = c.createRadialGradient(-0.1, -0.14, 0.03, 0, 0, r); g.addColorStop(0, '#3b2f52'); g.addColorStop(1, '#171124');
  c.fillStyle = g; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (Math.PI / 4) * i + Math.PI / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
  c.shadowColor = 'transparent'; c.strokeStyle = d.color; c.lineWidth = 0.045; if (faded) c.setLineDash([0.09, 0.07]); c.stroke(); c.setLineDash([]);
  const s = (r * 1.3) / 512; c.scale(s, s); c.translate(-256, -256); c.fillStyle = d.color;
  c.fill(icon(o.type === 'truhe' && o.state === 'offen' ? chestOpen : d.icon));
  c.restore();
  if (o.state === 'entschärft' || o.state === 'genommen' || o.state === 'aus') { c.strokeStyle = '#74d39a'; c.lineWidth = 0.07; c.beginPath(); c.moveTo(o.x - 0.24, o.y + 0.24); c.lineTo(o.x + 0.24, o.y - 0.24); c.stroke(); }
}

// ------------------------------------------------------------------ tokens
export const initials = (name: string) => { const w = name.replace(/[^\p{L}\p{N} ]/gu, '').trim().split(/\s+/); const n = /^\d+$/.test(w[w.length - 1] ?? '') && w.length > 1 ? w.pop()! : ''; return ((w[0]?.[0] ?? '?') + (n || (w[1]?.[0] ?? ''))).toUpperCase(); };
const sprites = new Map<string, HTMLCanvasElement>();
export const clearSprites = () => sprites.clear();
/** What hit points and conditions do to the picture. Players get the same look: it follows from what their device knows anyway. */
export interface Look { wound: 0 | 1 | 2; down?: boolean; lying?: boolean; stone?: boolean; poison?: boolean; ghost?: boolean }
export function lookOf(t: Pick<Token, 'hp' | 'maxHp' | 'dead' | 'conditions'> & { hurt?: number }): Look {
  const f = t.maxHp ? (t.hp ?? t.maxHp) / t.maxHp : typeof t.hurt === 'number' ? t.hurt : 1, has = (c: ConditionId) => !!t.conditions?.includes(c), down = !t.dead && ((!!t.maxHp && f <= 0) || has('bewusstlos'));
  return { wound: f > 0.5 ? 0 : f > 0.25 ? 1 : 2, down, lying: down || (!t.dead && has('liegend')), stone: has('versteinert'), poison: has('vergiftet'), ghost: has('unsichtbar') };
}
export const NO_LOOK: Look = { wound: 0 };
/** Claw marks and blood at the rim. The strokes are fixed, so a wound does not jump about. */
const CUTS = [[-0.62, -0.5, 0.1, 0.32, 0.5], [-0.38, -0.66, 0.34, 0.16, 0.42], [-0.14, -0.78, 0.55, -0.02, 0.3], [0.62, 0.02, 0.1, 0.72, 0.36], [0.78, 0.22, 0.3, 0.86, 0.26]];
function paintLook(c: Ctx, m: number, r: number, l: Look) {
  const fill = (color: string, mode: GlobalCompositeOperation) => { c.globalCompositeOperation = mode; c.fillStyle = color; c.fillRect(m - r, m - r, r * 2, r * 2); c.globalCompositeOperation = 'source-over'; };
  if (l.poison) { fill('#5fae3a', 'color'); fill('rgba(120,210,70,.22)', 'screen'); }
  if (l.down) { fill('#7d7f95', 'color'); fill('rgba(20,16,40,.45)', 'multiply'); }
  if (l.stone) {
    fill('#8f8b84', 'color'); c.strokeStyle = 'rgba(25,22,20,.75)'; c.lineWidth = r * 0.035; c.beginPath();
    for (const [x, y, ...way] of [[-0.9, -0.3, -0.4, -0.12, -0.24, 0.24, 0.12, 0.3, 0.3, 0.86], [0.2, -0.95, 0.3, -0.42, 0.72, -0.2, 0.96, 0.1], [-0.4, -0.12, -0.1, -0.5, 0.3, -0.42]]) { c.moveTo(m + x * r, m + y * r); for (let i = 0; i < way.length; i += 2) c.lineTo(m + way[i] * r, m + way[i + 1] * r); }
    c.stroke();
  }
  if (l.wound && !l.stone) {
    const g = c.createRadialGradient(m, m, r * (l.wound > 1 ? 0.3 : 0.55), m, m, r); g.addColorStop(0, 'rgba(150,8,20,0)'); g.addColorStop(1, l.wound > 1 ? 'rgba(165,10,22,.82)' : 'rgba(150,12,24,.55)'); c.fillStyle = g; c.fillRect(m - r, m - r, r * 2, r * 2);
    for (const [x, y, x2, y2, w] of CUTS.slice(0, l.wound > 1 ? 5 : 3)) for (const [col, k] of [['rgba(60,2,8,.9)', 0.17], ['#d8222f', 0.09]] as const) {
      const a = Math.atan2(y2 - y, x2 - x) + Math.PI / 2, q = r * k * (0.6 + w), mx = m + ((x + x2) / 2) * r, my = m + ((y + y2) / 2) * r;
      c.fillStyle = col; c.beginPath(); c.moveTo(m + x * r, m + y * r); c.quadraticCurveTo(mx + Math.cos(a) * q, my + Math.sin(a) * q, m + x2 * r, m + y2 * r); c.quadraticCurveTo(mx - Math.cos(a) * q, my - Math.sin(a) * q, m + x * r, m + y * r); c.fill();
    }
  }
}
/** Medallion with bronze ring and side colour. Cached, so that 60 figures cost 60 image copies. */
export function sprite(t: Token, px: number, img?: HTMLImageElement, look: Look = NO_LOOK): HTMLCanvasElement {
  const D = px <= 48 ? 48 : px <= 96 ? 96 : px <= 192 ? 192 : 384, color = t.color || SIDE[t.side] || SIDE.neutral;
  const key = `${img ? img.src : initials(t.name)}|${color}|${D}|${t.dead ? 1 : 0}|${look.wound}${look.down ? 'k' : ''}${look.lying ? 'l' : ''}${look.stone ? 's' : ''}${look.poison ? 'g' : ''}`;
  const old = sprites.get(key);
  if (old) return old;
  if (sprites.size > 240) sprites.clear();
  const k = canvas(D * 1.4, D * 1.4), c = k.getContext('2d')!, m = k.width / 2, R = D / 2;
  const sh = c.createRadialGradient(m, m + D * 0.07, R * 0.6, m, m + D * 0.07, R * 1.3);
  sh.addColorStop(0, 'rgba(0,0,0,.85)'); sh.addColorStop(0.55, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = sh; c.fillRect(0, 0, k.width, k.height);
  const ring = c.createLinearGradient(m - R, m - R, m + R, m + R);
  for (const [p, q] of [[0, '#ffe7ae'], [0.28, '#c08a3e'], [0.5, '#7b4b1a'], [0.72, '#d9a65a'], [1, '#5b3512']] as const) ring.addColorStop(p, q);
  c.fillStyle = ring; c.beginPath(); c.arc(m, m, R * 0.97, 0, 7); c.fill();
  c.fillStyle = '#1a0f0a'; c.beginPath(); c.arc(m, m, R * 0.865, 0, 7); c.fill();
  c.fillStyle = color; c.beginPath(); c.arc(m, m, R * 0.845, 0, 7); c.fill();
  const r = R * 0.765;
  c.save(); c.beginPath(); c.arc(m, m, r, 0, 7); c.clip();
  if (t.dead) c.filter = 'grayscale(1) brightness(.6)';
  c.save();
  if (look.lying) { c.translate(m, m); c.rotate(-Math.PI * 0.46); c.translate(-m, -m); }
  if (img) { const f = Math.max((2 * r) / img.naturalWidth, (2 * r) / img.naturalHeight), w = img.naturalWidth * f, h = img.naturalHeight * f; c.fillStyle = '#241c33'; c.fillRect(0, 0, k.width, k.height); c.drawImage(img, m - w / 2, m - r - (h - 2 * r) * 0.22, w, h); }
  else {
    const g = c.createRadialGradient(m - r * 0.35, m - r * 0.45, r * 0.1, m, m, r * 1.1); g.addColorStop(0, shade(color, -0.35)); g.addColorStop(1, shade(color, -0.82));
    c.fillStyle = g; c.fillRect(0, 0, k.width, k.height);
    const text = initials(t.name); c.fillStyle = '#f9efdc'; c.font = `600 ${r * (text.length > 2 ? 0.8 : text.length > 1 ? 1.02 : 1.25)}px ${TITLE_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = r * 0.12; c.shadowOffsetY = r * 0.05; c.fillText(text, m, m + r * 0.06);
  }
  c.restore();
  if (!t.dead) paintLook(c, m, r, look);
  c.restore();
  const inner = c.createRadialGradient(m, m + r * 0.1, r * 0.72, m, m, r); inner.addColorStop(0, 'rgba(0,0,0,0)'); inner.addColorStop(1, 'rgba(0,0,0,.55)');
  c.fillStyle = inner; c.beginPath(); c.arc(m, m, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,250,235,.55)'; c.lineWidth = Math.max(1, D * 0.012); c.beginPath(); c.arc(m, m, R * 0.93, Math.PI * 1.08, Math.PI * 1.55); c.stroke();
  sprites.set(key, k);
  return k;
}
export const hpColor = (f: number) => (f > 0.5 ? '#74d39a' : f > 0.25 ? '#f0b24a' : '#f0585c');
/** HP arc, conditions, elevation, cross and name. Drawn above light and fog so that it stays readable. */
export function tokenInfo(c: Ctx, t: Token, x: number, y: number, r: number, o: { /** the ring of hit points also when unhurt */ ring?: boolean }) {
  const f = t.maxHp ? Math.max(0, Math.min(1, (t.hp ?? t.maxHp) / t.maxHp)) : typeof t.hurt === 'number' ? t.hurt : undefined;
  if (f !== undefined && !t.dead && r > 9 && (f < 1 || o.ring)) {
    const a0 = Math.PI * 0.72, span = Math.PI * 1.56, w = Math.max(2.5, r * 0.11);
    c.lineCap = 'round'; c.strokeStyle = 'rgba(10,6,16,.82)'; c.lineWidth = w + 2.5; c.beginPath(); c.arc(x, y, r * 1.08, a0, a0 + span); c.stroke();
    if (f > 0) { c.strokeStyle = hpColor(f); c.lineWidth = w; c.beginPath(); c.arc(x, y, r * 1.08, a0, a0 + span * f); c.stroke(); }
  }
  if (t.dead) { c.lineCap = 'round'; for (const [s, w] of [['rgba(15,4,8,.9)', 0.24], ['#f0585c', 0.13]] as const) { c.strokeStyle = s; c.lineWidth = r * w; c.beginPath(); c.moveTo(x - r * 0.52, y - r * 0.52); c.lineTo(x + r * 0.52, y + r * 0.52); c.moveTo(x + r * 0.52, y - r * 0.52); c.lineTo(x - r * 0.52, y + r * 0.52); c.stroke(); } }
  const cond = (t.conditions ?? []).slice(0, 6), d = Math.max(3.4, r * 0.17);
  cond.forEach((id, i) => { const a = -Math.PI / 2 + (i - (cond.length - 1) / 2) * 0.42, px = x + Math.cos(a) * r * 0.98, py = y + Math.sin(a) * r * 0.98; c.fillStyle = '#130f1e'; c.beginPath(); c.arc(px, py, d + 1.8, 0, 7); c.fill(); c.fillStyle = CONDITIONS.find((k) => k.id === id)?.color ?? '#cabfcd'; c.beginPath(); c.arc(px, py, d, 0, 7); c.fill(); });
  if (t.elevation) pill(c, x + r * 0.86, y - r * 0.62, `${t.elevation > 0 ? '+' : '−'}${Math.abs(t.elevation).toLocaleString('de-DE')} m`, '#8fd8ff', 12);
}
export const textWidth = (c: Ctx, text: string, size: number) => { c.font = `700 ${size}px ${TEXT_FONT}`; return c.measureText(text).width; };
export function pill(c: Ctx, x: number, y: number, text: string, color: string, size = 14, bold = true, wide?: number) {
  c.font = `${bold ? 700 : 500} ${size}px ${TEXT_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = wide ?? c.measureText(text).width + size, h = size * 1.5, b = 4;
  c.fillStyle = 'rgba(14,9,22,.86)'; c.beginPath(); c.moveTo(x - w / 2 + b, y - h / 2); c.lineTo(x + w / 2 - b, y - h / 2); c.lineTo(x + w / 2, y - h / 2 + b); c.lineTo(x + w / 2, y + h / 2 - b); c.lineTo(x + w / 2 - b, y + h / 2); c.lineTo(x - w / 2 + b, y + h / 2); c.lineTo(x - w / 2, y + h / 2 - b); c.lineTo(x - w / 2, y - h / 2 + b); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(229,189,104,.35)'; c.lineWidth = 1; c.stroke();
  c.fillStyle = color; c.fillText(text, x, y + 1);
}
