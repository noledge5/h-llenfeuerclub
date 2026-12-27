import type { Pt } from '@/core/types';
import { hash2, makeRng, type Rng } from '../rng';

export type Ctx = CanvasRenderingContext2D;
export const INK = '#241710';
export function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d')!]; }
/** closed ring as a soft curve through the middle points */
export function ringPath(ctx: Ctx | Path2D, p: Pt[], k: number) { const n = p.length, m = (i: number): Pt => [(p[i % n][0] + p[(i + 1) % n][0]) / 2 * k, (p[i % n][1] + p[(i + 1) % n][1]) / 2 * k]; const s = m(n - 1); ctx.moveTo(s[0], s[1]); for (let i = 0; i < n; i++) { const e = m(i); ctx.quadraticCurveTo(p[i][0] * k, p[i][1] * k, e[0], e[1]); } ctx.closePath(); }
export function linePath(ctx: Ctx | Path2D, p: Pt[], k: number) { if (!p.length) return; ctx.moveTo(p[0][0] * k, p[0][1] * k); for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0] * k, p[i][1] * k, (p[i][0] + p[i + 1][0]) / 2 * k, (p[i][1] + p[i + 1][1]) / 2 * k); const l = p[p.length - 1]; ctx.lineTo(l[0] * k, l[1] * k); }
export function polyPath(ctx: Ctx | Path2D, p: Pt[], k: number) { p.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k))); ctx.closePath(); }
/** straight line with a slightly unsteady hand; depends only on the place */
export function wobble(ctx: Ctx | Path2D, a: Pt, b: Pt, k: number, amp = 0.025, s = 0) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.6)), ux = l ? (b[1] - a[1]) / l : 0, uy = l ? -(b[0] - a[0]) / l : 0;
  ctx.moveTo(a[0] * k, a[1] * k);
  for (let i = 1; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, o = i === n ? 0 : (hash2(Math.round(x * 8), Math.round(y * 8), s) - 0.5) * 2 * amp; ctx.lineTo((x + ux * o) * k, (y + uy * o) * k); }
}

/** Draws one stamp in its own space: 100 units = 1 cell, origin in the middle. Ink outlines are a bit unsteady. */
export class Pen {
  constructor(public c: Ctx, public r: Rng, public ink = INK, public lw = 3.2) { c.lineJoin = 'round'; c.lineCap = 'round'; }
  private j(a = 1.3) { return (this.r() - 0.5) * 2 * a; }
  private go(fill?: string | CanvasGradient | null, lw = this.lw, ink = this.ink) { if (fill) { this.c.fillStyle = fill; this.c.fill(); } if (lw > 0) { this.c.strokeStyle = ink; this.c.lineWidth = lw; this.c.stroke(); } }
  poly(p: Pt[], fill?: string | CanvasGradient | null, lw?: number, ink?: string, amp = 1.2) { const c = this.c; c.beginPath(); p.forEach(([x, y], i) => { const X = x + this.j(amp), Y = y + this.j(amp); i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.closePath(); this.go(fill, lw, ink); return this; }
  rect(x: number, y: number, w: number, h: number, fill?: string | CanvasGradient | null, lw?: number, ink?: string) { return this.poly([[x, y], [x + w / 2, y], [x + w, y], [x + w, y + h / 2], [x + w, y + h], [x + w / 2, y + h], [x, y + h], [x, y + h / 2]], fill, lw, ink, 1); }
  blob(x: number, y: number, rx: number, ry: number, fill?: string | CanvasGradient | null, lw?: number, rough = 0.03, n = 14, ink?: string) { const p: Pt[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + (this.r() - 0.5) * 2 * rough; p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); } this.c.beginPath(); ringPath(this.c, p, 1); this.go(fill, lw, ink); return this; }
  circle(x: number, y: number, r: number, fill?: string | CanvasGradient | null, lw?: number, ink?: string) { return this.blob(x, y, r, r, fill, lw, 0.018, 16, ink); }
  line(p: Pt[], lw = 2, ink = this.ink, amp = 0.8) { const c = this.c; c.beginPath(); linePath(c, p.map(([x, y]) => [x + this.j(amp), y + this.j(amp)] as Pt), 1); c.strokeStyle = ink; c.lineWidth = lw; c.stroke(); return this; }
  /** straight boards side by side */
  boards(x: number, y: number, w: number, h: number, n: number, fill: string, across = false) { this.rect(x, y, w, h, fill); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (i) this.line(across ? [[x + (w * i) / n, y], [x + (w * i) / n, y + h]] : [[x, y + (h * i) / n], [x + w, y + (h * i) / n]], 1.8, 'rgba(36,23,16,.7)', 0.6); const a = 0.15 + this.r() * 0.2, b = 0.6 + this.r() * 0.25; this.line(across ? [[x + w * t, y + h * a], [x + w * t + 1, y + h * b]] : [[x + w * a, y + h * t], [x + w * b, y + h * t + 1]], 1, 'rgba(36,23,16,.3)'); } return this; }
  dots(x: number, y: number, rx: number, ry: number, n: number, size: number, fill: string, lw = 0) { for (let i = 0; i < n; i++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()); this.blob(x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, size * (0.7 + this.r() * 0.6), size * (0.7 + this.r() * 0.6), fill, lw, 0.1, 7); } return this; }
  glow(x: number, y: number, r: number, color: string, a = 0.55) { const g = this.c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color + Math.round(a * 255).toString(16).padStart(2, '0')); g.addColorStop(1, color + '00'); this.c.fillStyle = g; this.c.beginPath(); this.c.arc(x, y, r, 0, 7); this.c.fill(); return this; }
  flame(x: number, y: number, r: number) { this.glow(x, y, r * 2.4, '#ffb347', 0.75); this.poly([[x, y - r], [x + r * 0.45, y - r * 0.2], [x + r * 0.62, y + r * 0.35], [x, y + r * 0.85], [x - r * 0.62, y + r * 0.35], [x - r * 0.42, y - r * 0.1]], '#f08a2c', 1.6); this.blob(x, y + r * 0.22, r * 0.3, r * 0.42, '#ffe28a', 0); return this; }
  shade(x: number, y: number, w: number, h: number, a = 0.16) { this.c.fillStyle = `rgba(30,15,5,${a})`; this.c.fillRect(x, y, w, h); return this; }
}
export const penFor = (c: Ctx, seed: number, ink?: string, lw?: number) => new Pen(c, makeRng(seed), ink, lw);
