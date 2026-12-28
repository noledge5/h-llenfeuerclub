import { tokenImageOf } from '@/core/portrait';
import { figurMit } from '@/core/gestalt';
import { saveAsset } from '@/core/assets';
import { createEntity, db, newId } from '@/core/db';
import type { Entity, Id, Light, MapData, MapObject, Pt, Scenery, Token, Wall } from '@/core/types';
import { T } from '@/modules/karteneditor/model';
import { canvas, flagstones, grain, random, shade, stains, stone, stoneWalls } from './zeichnen';

/** "Die Krypta unter der Kapelle": a handmade map, painted in code. */
const W = 34, H = 23, S = 72;
const ROOMS: [number, number, number, number][] = [
  [12, 7, 10, 12], [13, 3, 8, 4], [15, 19, 4, 3], // nave, altar, entrance
  [3, 5, 7, 6], [10, 7, 2, 1], [3, 13, 7, 6], [10, 15, 2, 1], // west: tombs, bone chamber
  [24, 5, 7, 6], [22, 7, 2, 1], [24, 13, 7, 6], [22, 15, 2, 1], // east: guard room, cistern
  [25, 1, 5, 3], [27, 4, 1, 1], // hidden treasury
];
export const isFloor = (x: number, y: number) => ROOMS.some(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);
/** Border of the floor as long wall pieces. */
export function outlineWalls(floor: (x: number, y: number) => boolean, w: number, h: number): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (let y = 0; y <= h; y++) for (let x = 0, from = -1, kind = 0; x <= w; x++) { const a = floor(x, y - 1), b = floor(x, y), k = x < w && a !== b ? (a ? 1 : 2) : 0; if (k !== kind) { if (kind) out.push([[from, y], [x, y]]); from = x; kind = k; } }
  for (let x = 0; x <= w; x++) for (let y = 0, from = -1, kind = 0; y <= h; y++) { const a = floor(x - 1, y), b = floor(x, y), k = y < h && a !== b ? (a ? 1 : 2) : 0; if (k !== kind) { if (kind) out.push([[x, from], [x, y]]); from = y; kind = k; } }
  return out;
}
const PILLARS: Pt[] = [[14, 9.5], [20, 9.5], [14, 13], [20, 13], [14, 16.5], [20, 16.5]];
const TOMBS: [number, number][] = [[4, 6], [4, 8.4], [8, 6], [8, 9]];
const TORCHES: Pt[] = [[12.35, 11.3], [21.65, 11.3], [12.35, 14.8], [21.65, 14.8], [15.35, 20.6], [18.65, 20.6], [6.5, 5.35], [27.5, 10.65]];

function paint(walls: Wall[]) {
  const k = canvas(W * S, H * S), c = k.getContext('2d')!, rnd = random(42), p = (n: number) => n * S;
  c.fillStyle = '#1b1624'; c.fillRect(0, 0, k.width, k.height);
  for (let i = 0; i < 900; i++) { const x = rnd() * k.width, y = rnd() * k.height, r = S * (0.1 + rnd() * 0.34); c.fillStyle = shade('#2a2336', (rnd() - 0.6) * 0.5); c.beginPath(); for (let j = 0; j < 7; j++) { const a = (j / 7) * 6.283; c.lineTo(x + Math.cos(a) * r * (0.7 + rnd() * 0.5), y + Math.sin(a) * r * (0.6 + rnd() * 0.4)); } c.fill(); }
  flagstones(c, 0, 0, W, H, S, '#7d7280', 17, isFloor);
  flagstones(c, p(13), p(3), 8, 4, S, '#8c7a92', 29); flagstones(c, p(24), p(5), 7, 6, S, '#84735f', 31); flagstones(c, p(25), p(1), 5, 3, S, '#94815a', 37);
  const floor = new Path2D(); for (const [x, y, w, h] of ROOMS) floor.rect(p(x), p(y), p(w), p(h));
  c.save(); c.clip(floor);
  stains(c, k.width, k.height, 46, 8, 'rgba(10,4,22,.2)', 'rgba(255,226,180,.07)');
  // moss in the joints near the water
  for (let i = 0; i < 260; i++) { const x = p(23.6 + rnd() * 7.4), y = p(12.8 + rnd() * 6.4); c.fillStyle = `rgba(${60 + rnd() * 40},${110 + rnd() * 40},70,${0.08 + rnd() * 0.16})`; c.beginPath(); c.ellipse(x, y, S * rnd() * 0.24, S * rnd() * 0.15, rnd() * 3, 0, 7); c.fill(); }
  // stairs down into the nave
  for (let i = 0; i < 6; i++) { const y = 22 - i * 0.5; stone(c, p(15), p(y - 0.5), p(4), p(0.5), '#8b8090', -0.45 + i * 0.09, 1); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(p(15), p(y) - 7, p(4), 7); }
  // runner
  const x0 = p(16), x1 = p(18), cloth = c.createLinearGradient(x0, 0, x1, 0); for (const [a, b] of [[0, '#4b1023'], [0.2, '#7c1d33'], [0.5, '#96263c'], [0.8, '#7c1d33'], [1, '#4b1023']] as const) cloth.addColorStop(a, b);
  c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 16; c.shadowOffsetY = 4; c.fillStyle = cloth; c.fillRect(x0, p(6), x1 - x0, p(13)); c.restore();
  c.strokeStyle = '#c89a4a'; c.lineWidth = 4; c.strokeRect(x0 + 9, p(6) + 9, x1 - x0 - 18, p(13) - 18); c.lineWidth = 1.5; c.strokeRect(x0 + 17, p(6) + 17, x1 - x0 - 34, p(13) - 34);
  c.fillStyle = '#c89a4a'; for (let y = 7; y < 19; y += 1.5) { c.save(); c.translate(p(17), p(y)); c.rotate(Math.PI / 4); c.fillRect(-9, -9, 18, 18); c.fillStyle = '#7c1d33'; c.fillRect(-4, -4, 8, 8); c.restore(); }
  for (let i = 0; i < 1500; i++) { c.fillStyle = `rgba(0,0,0,${rnd() * 0.1})`; c.fillRect(x0 + rnd() * (x1 - x0), p(6) + rnd() * p(13), 14, 1.4); }
  // altar on two steps
  for (const [m, q] of [[2.6, -0.1], [2.05, 0.08]] as const) { c.save(); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 20; c.shadowOffsetY = 8; c.fillStyle = shade('#8d7f98', q); c.fillRect(p(17 - m), p(3.4), p(m * 2), p(m * 0.95)); c.restore(); c.strokeStyle = 'rgba(255,240,220,.28)'; c.lineWidth = 2; c.strokeRect(p(17 - m), p(3.4), p(m * 2), p(m * 0.95)); }
  block(c, p(15.7), p(3.75), p(2.6), p(1), '#b7a9c4'); ringOf(c, p(17), p(4.25), S * 0.34, '#b48cff'); ringOf(c, p(17), p(4.25), S * 0.2, '#e2ccff');
  // tombs
  for (const [x, y] of TOMBS) tomb(c, p(x), p(y));
  // bones and rubble
  for (let i = 0; i < 56; i++) bone(c, p(3.4 + rnd() * 6.2), p(13.4 + rnd() * 5.2), S * (0.13 + rnd() * 0.13), rnd() * 6.28, i % 7 === 0);
  for (const [x, y, n] of [[21.2, 18.2, 16], [12.7, 7.8, 9], [9.2, 18.3, 12], [30.3, 5.8, 8], [3.6, 10.4, 8]]) for (let i = 0; i < n; i++) rock(c, p(x + (rnd() - 0.5) * 1.4), p(y + (rnd() - 0.5) * 1.1), S * (0.06 + rnd() * 0.17), rnd);
  // cistern
  const pool = new Path2D(); pool.roundRect(p(25), p(14), p(5), p(4), S * 0.6);
  c.save(); c.shadowColor = 'rgba(0,0,0,.9)'; c.shadowBlur = 14; c.strokeStyle = '#a99cad'; c.lineWidth = S * 0.42; c.stroke(pool); c.restore(); c.strokeStyle = 'rgba(20,12,28,.6)'; c.lineWidth = 2; c.setLineDash([S * 0.4, 3]); c.stroke(pool); c.setLineDash([]);
  c.save(); c.clip(pool); const w = c.createRadialGradient(p(27.5), p(16), S * 0.4, p(27.5), p(16), S * 3); w.addColorStop(0, '#0d3a48'); w.addColorStop(0.7, '#175f69'); w.addColorStop(1, '#2f8a86'); c.fillStyle = w; c.fillRect(p(25), p(14), p(5), p(4));
  for (let i = 0; i < 60; i++) { const x = p(25 + rnd() * 5), y = p(14 + rnd() * 4), r = S * (0.12 + rnd() * 0.45); c.strokeStyle = `rgba(178,244,232,${0.06 + rnd() * 0.17})`; c.lineWidth = 1 + rnd() * 2; c.beginPath(); c.ellipse(x, y, r, r * 0.34, 0, rnd() * 3, rnd() * 3 + 2.4); c.stroke(); }
  c.strokeStyle = 'rgba(0,10,16,.6)'; c.lineWidth = S * 0.5; c.shadowColor = '#000'; c.shadowBlur = 24; c.stroke(pool); c.restore();
  // guard room
  table(c, p(27.5), p(7.8), S * 1.15, S * 0.62); for (const [x, y] of [[26, 7.8], [29, 7.8], [27.1, 6.8], [28, 8.8]]) stool(c, p(x), p(y));
  for (const [x, y] of [[24.55, 5.6], [25.35, 5.55], [24.6, 6.4]]) barrel(c, p(x), p(y)); crate(c, p(30), p(9.7), S * 0.84, 0.1); crate(c, p(29.1), p(10.2), S * 0.66, -0.2);
  // treasure
  for (let i = 0; i < 230; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * S * 0.95, x = p(27) + Math.cos(a) * r * 1.5, y = p(2.3) + Math.sin(a) * r * 0.75; c.fillStyle = 'rgba(40,20,0,.6)'; c.beginPath(); c.ellipse(x + 1, y + 2, 6, 5, 0, 0, 7); c.fill(); c.fillStyle = ['#ffd97a', '#e3ad45', '#fff0b8', '#c98d2e'][i % 4]; c.beginPath(); c.ellipse(x, y, 5.6, 4.6, 0, 0, 7); c.fill(); }
  // webs in corners
  for (const [x, y, a] of [[3, 5, 0], [10, 13, 1], [12, 7, 0], [31, 13, 1], [3, 19, 3]]) web(c, p(x), p(y), (a * Math.PI) / 2, S * 1.05);
  // shadow at the foot of all walls
  c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = S * 0.75; c.strokeStyle = 'rgba(8,3,14,.9)'; c.lineWidth = S * 0.36; c.beginPath(); for (const q of walls) { c.moveTo(p(q.a[0]), p(q.a[1])); c.lineTo(p(q.b[0]), p(q.b[1])); } c.stroke();
  c.restore();
  stoneWalls(c, walls, S, '#a497a9', 0.46);
  for (const [x, y] of PILLARS) pillar(c, p(x), p(y));
  for (const [x, y] of TORCHES) { c.fillStyle = '#2a1a14'; c.strokeStyle = '#c08a3e'; c.lineWidth = 3; c.beginPath(); c.arc(p(x), p(y), S * 0.13, 0, 7); c.fill(); c.stroke(); }
  grain(c, k.width, k.height, 0.075, 3);
  return k;
}
type C = CanvasRenderingContext2D;
function lift(c: C, blur: number, y: number) { c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = blur; c.shadowOffsetX = blur * 0.2; c.shadowOffsetY = y; }
function block(c: C, x: number, y: number, w: number, h: number, color: string) { c.save(); lift(c, 18, 9); const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, shade(color, 0.2)); g.addColorStop(1, shade(color, -0.25)); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore(); c.strokeStyle = 'rgba(255,248,235,.45)'; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, w - 10, h - 10); c.strokeStyle = 'rgba(16,8,24,.7)'; c.strokeRect(x, y, w, h); }
function ringOf(c: C, x: number, y: number, r: number, color: string) { c.save(); c.strokeStyle = color; c.shadowColor = color; c.shadowBlur = 16; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i * 2 * Math.PI * 2) / 5 - Math.PI / 2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.stroke(); c.restore(); }
function tomb(c: C, x: number, y: number) {
  const w = S * 1.05, h = S * 1.95; block(c, x - w * 0.02, y, w, h, '#988c9c'); block(c, x + w * 0.1, y + h * 0.06, w * 0.76, h * 0.86, '#b5a9b6');
  // knight on the lid
  c.fillStyle = 'rgba(50,38,60,.55)'; c.beginPath(); c.arc(x + w * 0.48, y + h * 0.22, w * 0.13, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + w * 0.27, y + h * 0.33); c.lineTo(x + w * 0.69, y + h * 0.33); c.lineTo(x + w * 0.6, y + h * 0.85); c.lineTo(x + w * 0.36, y + h * 0.85); c.fill();
  c.strokeStyle = 'rgba(245,235,245,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + w * 0.48, y + h * 0.38); c.lineTo(x + w * 0.48, y + h * 0.8); c.moveTo(x + w * 0.36, y + h * 0.46); c.lineTo(x + w * 0.6, y + h * 0.46); c.stroke();
}
function pillar(c: C, x: number, y: number) { const r = S * 0.42; c.save(); lift(c, 26, 12); c.fillStyle = '#5a4f63'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8; c.lineTo(x + Math.cos(a) * r * 1.24, y + Math.sin(a) * r * 1.24); } c.closePath(); c.fill(); c.restore(); c.strokeStyle = '#1c1424'; c.lineWidth = 2; c.stroke(); const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 2, x, y, r); g.addColorStop(0, '#d8cddb'); g.addColorStop(0.6, '#93879a'); g.addColorStop(1, '#4c4155'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 0.95, 0, 7); c.fill(); c.strokeStyle = 'rgba(20,10,28,.35)'; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); c.lineTo(x + Math.cos(a) * r * 0.93, y + Math.sin(a) * r * 0.93); c.stroke(); } }
function bone(c: C, x: number, y: number, l: number, a: number, skull: boolean) { c.save(); c.translate(x, y); c.rotate(a); lift(c, 5, 2); c.fillStyle = c.strokeStyle = '#ddd0b4'; if (skull) { c.beginPath(); c.arc(0, 0, S * 0.12, 0, 7); c.rect(-S * 0.065, S * 0.06, S * 0.13, S * 0.1); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = '#33233a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * S * 0.045, S * 0.02, S * 0.03, 0, 7); c.fill(); } } else { c.lineWidth = S * 0.045; c.lineCap = 'round'; c.beginPath(); c.moveTo(-l, 0); c.lineTo(l, 0); c.stroke(); for (const s of [-1, 1]) for (const t of [-1, 1]) { c.beginPath(); c.arc(s * l, t * S * 0.025, S * 0.034, 0, 7); c.fill(); } } c.restore(); }
function rock(c: C, x: number, y: number, r: number, rnd: () => number) { c.save(); lift(c, 7, 3); c.fillStyle = shade('#8b7f91', (rnd() - 0.5) * 0.4); c.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; c.lineTo(x + Math.cos(a) * r * (0.75 + rnd() * 0.4), y + Math.sin(a) * r * (0.7 + rnd() * 0.35)); } c.fill(); c.restore(); }
function wood(c: C, x: number, y: number, r: number) { const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r); g.addColorStop(0, '#c08a52'); g.addColorStop(1, '#5d3514'); return g; }
function table(c: C, x: number, y: number, w: number, h: number) { c.save(); lift(c, 18, 10); c.fillStyle = '#8a5a2e'; c.fillRect(x - w, y - h, w * 2, h * 2); c.restore(); for (let i = 0; i < 5; i++) { c.fillStyle = shade('#96632f', ((i * 7) % 5) * 0.05 - 0.1); c.fillRect(x - w, y - h + (i * h * 2) / 5, w * 2, (h * 2) / 5 - 2); } c.strokeStyle = '#3d210c'; c.lineWidth = 3; c.strokeRect(x - w, y - h, w * 2, h * 2); c.fillStyle = '#e9dcb8'; c.save(); c.translate(x - w * 0.35, y); c.rotate(-0.2); c.fillRect(-26, -18, 52, 36); c.fillStyle = '#7d4a22'; for (let i = 0; i < 4; i++) c.fillRect(-20, -12 + i * 7, 26 + (i % 2) * 10, 1.6); c.restore(); for (const [a, b] of [[0.3, -0.3], [0.62, 0.35]]) { c.fillStyle = '#d3a95b'; c.beginPath(); c.arc(x + w * a, y + h * b, 9, 0, 7); c.fill(); c.fillStyle = '#5b2430'; c.beginPath(); c.arc(x + w * a, y + h * b, 6, 0, 7); c.fill(); } }
function stool(c: C, x: number, y: number) { c.save(); lift(c, 10, 5); c.fillStyle = wood(c, x, y, S * 0.24); c.beginPath(); c.arc(x, y, S * 0.23, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#3d210c'; c.lineWidth = 2; c.stroke(); }
function barrel(c: C, x: number, y: number) { const r = S * 0.36; c.save(); lift(c, 14, 7); c.fillStyle = wood(c, x, y, r); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); c.strokeStyle = '#4b4650'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r * 0.9, 0, 7); c.stroke(); c.strokeStyle = 'rgba(40,18,4,.6)'; c.lineWidth = 1.5; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * r * 0.3, y - r * 0.75); c.lineTo(x + i * r * 0.3, y + r * 0.75); c.stroke(); } }
function crate(c: C, x: number, y: number, s: number, a: number) { c.save(); c.translate(x, y); c.rotate(a); c.save(); lift(c, 14, 7); c.fillStyle = '#93622f'; c.fillRect(-s / 2, -s / 2, s, s); c.restore(); c.strokeStyle = '#4d2a0e'; c.lineWidth = s * 0.1; c.strokeRect(-s * 0.45, -s * 0.45, s * 0.9, s * 0.9); c.beginPath(); c.moveTo(-s * 0.4, -s * 0.4); c.lineTo(s * 0.4, s * 0.4); c.stroke(); c.restore(); }
function web(c: C, x: number, y: number, a: number, r: number) { c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = 'rgba(236,230,245,.42)'; c.lineWidth = 1.3; for (let i = 0; i < 5; i++) { const b = (i / 4) * (Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * r, Math.sin(b) * r); c.stroke(); } for (let q = 1; q < 5; q++) { c.beginPath(); for (let i = 0; i < 5; i++) { const b = (i / 4) * (Math.PI / 2), d = (r * q) / 5; i ? c.quadraticCurveTo(Math.cos(b - 0.2) * d * 0.86, Math.sin(b - 0.2) * d * 0.86, Math.cos(b) * d, Math.sin(b) * d) : c.moveTo(d, 0); } c.stroke(); } c.restore(); }

/** What the painting shows, once more as things for the 3D table. */
const SCENERY: Scenery = {
  theme: 'dungeon', base: T.fels, res: 1, rooms: ROOMS.map(([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Pt[]),
  pieces: [...PILLARS.map(([x, y]) => ({ t: 'saeule', x, y, r: 0, s: 1 })), ...TOMBS.map(([x, y]) => ({ t: 'sarkophag', x: x + 0.52, y: y + 0.97, r: 0, s: 1 })), ...TORCHES.map(([x, y]) => ({ t: 'fackel', x, y, r: 0, s: 1 })), { t: 'altar', x: 17, y: 4.25, r: 0, s: 1.35 },
    { t: 'tisch', x: 27.5, y: 7.8, r: 0, s: 1.2 }, ...[[26, 7.8], [29, 7.8], [27.1, 6.8], [28, 8.8]].map(([x, y]) => ({ t: 'hocker', x, y, r: 0, s: 1 })), ...[[24.55, 5.6], [25.35, 5.55], [24.6, 6.4]].map(([x, y]) => ({ t: 'fass', x, y, r: 0, s: 1 })), { t: 'kiste', x: 30, y: 9.7, r: 6, s: 1 }, { t: 'kiste', x: 29.1, y: 10.2, r: -11, s: 0.8 },
    { t: 'goldhaufen', x: 26.6, y: 2.3, r: 0, s: 1.35 }, { t: 'goldhaufen', x: 27.5, y: 2.5, r: 40, s: 1 }, { t: 'schaedel', x: 4.4, y: 14.2, r: 0, s: 1 }, { t: 'knochen', x: 7.8, y: 17.6, r: 30, s: 1.1 }, { t: 'knochen', x: 5.2, y: 17.2, r: 80, s: 1 }, { t: 'geroell', x: 21.2, y: 18.2, r: 0, s: 1 }, { t: 'geroell', x: 9.2, y: 18.3, r: 90, s: 0.8 }],
};

export async function createExampleMap(campaignId: Id | null): Promise<Entity<'map'>> {
  const wall = (a: Pt, b: Pt, kind: Wall['kind'] = 'wand', more: Partial<Wall> = {}): Wall => ({ id: newId(), a, b, kind, ...more });
  // the secret door sits in the wall line between guard room and passage
  const lines = outlineWalls((x, y) => isFloor(x, y), W, H).map(([a, b]) => wall(a, b));
  const secret = wall([27, 5], [28, 5], 'geheimtuer');
  const picture = paint([...lines, secret]);
  const blob = await new Promise<Blob>((ok, no) => picture.toBlob((b) => (b ? ok(b) : no(new Error('Bild konnte nicht gemalt werden'))), 'image/webp', 0.9));
  const asset = await saveAsset(blob, { name: 'Krypta unter der Kapelle.webp', tags: ['karte', 'beispiel'], license: 'Eigenes Werk' });
  const walls = [...lines, secret, wall([11, 7], [11, 8], 'tuer'), wall([11, 15], [11, 16], 'tuer', { open: true }), wall([23, 7], [23, 8], 'tuer', { locked: true }), wall([23, 15], [23, 16], 'tuer')];
  for (const [x, y] of PILLARS) { const r = 0.36; walls.push(wall([x - r, y], [x, y - r]), wall([x, y - r], [x + r, y]), wall([x + r, y], [x, y + r]), wall([x, y + r], [x - r, y])); }
  const light = (p: Pt, more: Partial<Light> = {}): Light => ({ id: newId(), x: p[0], y: p[1], bright: 3, dim: 6.5, color: '#ffab5c', flicker: 'fackel', on: true, ...more });
  const lights = [...TORCHES.map((p) => light(p)), light([17, 4.25], { bright: 3, dim: 6, color: '#b48cff', flicker: 'magie' }), light([27.5, 16], { bright: 2.2, dim: 5, color: '#4fd6c8', flicker: 'magie' }), light([27, 2.4], { bright: 1.5, dim: 4, color: '#ffd98a', flicker: 'keins' })];
  // figures: the party of this campaign and skeletons of the bestiary, else plain examples
  const campaign = campaignId ? await db.entities.get(campaignId) : undefined;
  const party = ((await db.entities.bulkGet((campaign?.data.party ?? []) as Id[])).filter(Boolean) as Entity<any>[]).slice(0, 6);
  const skeleton = (await db.entities.where('kind').equals('monster').filter((e) => e.name === 'Skelett' && !e.deletedAt).first()) as Entity<'monster'> | undefined;
  const spots: Pt[] = [[16.5, 17.5], [17.5, 17.5], [15.5, 18.5], [18.5, 18.5], [16.5, 18.5], [17.5, 18.5]];
  const heroes: Token[] = party.length ? party.map((e, i) => heroToken(e, spots[i])) : ['Kriegerin', 'Magier', 'Schurkin', 'Kleriker'].map((name, i) => ({ id: newId(), name, x: spots[i][0], y: spots[i][1], size: 1, side: 'held' as const, hp: [12, 7, 9, 10][i], maxHp: [12, 8, 9, 10][i], color: ['#63cdaa', '#8fb6ff', '#b9a1ff', '#e5bd68'][i], vision: { range: 60, dark: i === 3 ? 12 : 0 } }));
  const foe = (n: number, x: number, y: number, hidden = false): Token => ({ id: newId(), name: `Skelett ${n}`, x, y, size: 1, side: 'gegner', entityId: skeleton?.id, image: skeleton?.image, hp: skeleton?.data.hp ?? 13, maxHp: skeleton?.data.hp ?? 13, hidden });
  const tokens = [...heroes, foe(1, 15.5, 8.5), foe(2, 18.5, 8.5), foe(3, 6.5, 8.5), foe(4, 6.5, 16.5, true)];
  const object = (type: MapObject['type'], x: number, y: number, name: string, more: Partial<MapObject> = {}): MapObject => ({ id: newId(), type, x, y, name, ...more });
  const data: Partial<MapData> = {
    type: 'dungeon', w: W, h: H, cell: S, scenery: SCENERY, grid: { type: 'quadrat', visible: true, unit: 1.5 }, background: { assetId: asset.id }, walls, lights, tokens, ambient: 0.05, vision: true, fog: { enabled: false, ops: [] },
    objects: [object('truhe', 28.5, 2.5, 'Schatztruhe', { state: 'zu', text: 'Hinter der Geheimtür. Bestimme selbst, was darin liegt.' }), object('falle', 17.5, 11.5, 'Druckplatte', { state: 'scharf', hidden: true, text: 'Unter dem Läufer. Pfeile aus den Säulen: GES-Rettungswurf SG 12, sonst 1W6 Stich.' }), object('hebel', 24.5, 9.5, 'Rostiger Hebel', { state: 'oben', text: 'Öffnet die Geheimtür in der Nordwand.' })],
    zones: [{ id: newId(), points: [[25, 14], [30, 14], [30, 18], [25, 18]], type: 'wasser', text: 'Hüfttiefes Wasser' }],
  };
  return createEntity('map', { name: 'Krypta unter der Kapelle', summary: 'Beispielkarte mit Fackeln, Türen, einer Falle und einer geheimen Kammer', campaignId, image: asset.id, tags: ['beispiel', 'dungeon'], data, source: 'beispiel' });
}
export function heroToken(e: Entity<any>, [x, y]: Pt): Token {
  const t: Token = { id: newId(), name: e.name, x, y, size: 1, side: 'held', entityId: e.id, image: tokenImageOf(e), figureId: e.data.figureId, hp: e.data.hp, maxHp: e.data.maxHp, conditions: (e.data.conditions ?? []).map((c: any) => c.id), vision: { range: 60, dark: darkvision(e) } };
  figurMit(t, e.data.gestalt);
  return t;
}
/** Darkvision in cells: from the sheet if a feature names it ("Dunkelsicht 18 m"). */
export function darkvision(e: Entity<any>): number {
  if (e.data.senses?.dunkelsicht) return e.data.senses.dunkelsicht / 1.5;
  for (const f of [...(e.data.features ?? []), ...(e.data.feats ?? [])]) { if (!/dunkelsicht/i.test(`${f.name} ${f.text ?? ''}`)) continue; const m = /(\d+)\s*m\b/.exec(f.text ?? ''); return (m ? Number(m[1]) : 18) / 1.5; }
  return 0;
}
