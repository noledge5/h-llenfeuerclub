/**
 * Particle engine for spell effects on canvas 2D. No React, no DOM needed for the logic:
 * step(ms) moves everything, draw() paints it. Positions and sizes are in map cells, times in milliseconds.
 */
import type { EffectData } from '@/core/types';

export interface Camera { x: number; y: number; zoom: number }
export type Quality = 'hoch' | 'mittel' | 'niedrig';
export type Vec = [number, number];
export type Step = EffectData['steps'][number];
export type Ctx = CanvasRenderingContext2D;

// ------------------------------------------------------------------ maths
export const TAU = Math.PI * 2;
export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - clamp01(t)) ** 3,
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * clamp01(t))),
  in: (t: number) => clamp01(t) ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * clamp01(t) ** 3 : 1 - (-2 * clamp01(t) + 2) ** 3 / 2),
  /** overshoots and settles */
  back: (t: number) => { const u = clamp01(t) - 1; return 1 + 2.7 * u ** 3 + 1.7 * u ** 2; },
  /** appears within `up`, stays, vanishes within `down` */
  hump: (t: number, up = 0.15, down = 0.3) => clamp01(Math.min(t / up, (1 - t) / down)),
};
/** Small seedable random generator (mulberry32), so effects can be repeated in tests. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ colour
export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.replace(/./g, '$&$&');
  const n = parseInt(h.slice(0, 6), 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [255, 255, 255];
}
const mixes = new Map<string, string>();
/** t in 0…1, rounded to eighths so that the sprite cache stays small. */
export function mix(a: string, b: string, t: number): string {
  const q = Math.round(clamp01(t) * 8);
  if (q === 0) return a;
  if (q === 8) return b;
  const key = `${a}${b}${q}`;
  let v = mixes.get(key);
  if (!v) { const x = hexToRgb(a), y = hexToRgb(b); v = `#${x.map((c, i) => Math.round(lerp(c, y[i], q / 8)).toString(16).padStart(2, '0')).join('')}`; mixes.set(key, v); }
  return v;
}
export const rgba = (hex: string, a: number) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a < 0 ? 0 : a > 1 ? 1 : Math.round(a * 1000) / 1000})`; };

// ------------------------------------------------------------------ sprites
type SpriteKind = 'glow' | 'hot' | 'puff' | 'flame';
const sprites = new Map<string, HTMLCanvasElement | null>();
/** Pre-painted soft picture in one colour. null without a DOM (tests). */
export function sprite(kind: SpriteKind, color: string): HTMLCanvasElement | null {
  const key = kind + color;
  const known = sprites.get(key);
  if (known !== undefined) return known;
  if (typeof document === 'undefined') return null;
  if (sprites.size > 600) sprites.clear();
  const S = kind === 'puff' ? 128 : 96, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, h = S / 2;
  const blob = (x: number, y: number, r: number, stops: [number, string][]) => { const q = g.createRadialGradient(x, y, 0, x, y, r); for (const [o, s] of stops) q.addColorStop(o, s); g.fillStyle = q; g.fillRect(0, 0, S, S); };
  if (kind === 'glow') blob(h, h, h, [[0, rgba(color, 1)], [0.22, rgba(color, 0.58)], [0.55, rgba(color, 0.15)], [1, rgba(color, 0)]]);
  else if (kind === 'hot') { const w = mix(color, '#ffffff', 0.75); blob(h, h, h, [[0, '#fff'], [0.14, rgba(w, 0.96)], [0.34, rgba(color, 0.62)], [0.68, rgba(color, 0.14)], [1, rgba(color, 0)]]); }
  else if (kind === 'flame') {
    // a lick of fire: big at the bottom, thin at the top
    for (let i = 0; i < 9; i++) { const t = i / 8, r = lerp(h * 0.62, h * 0.13, t); blob(h + Math.sin(t * 5) * 5, lerp(S * 0.68, S * 0.14, t), r, [[0, rgba(mix(color, '#ffffff', 0.5 - t * 0.5), 0.34)], [0.45, rgba(color, 0.2)], [1, rgba(color, 0)]]); }
  } else {
    const r = rng(7);
    for (let i = 0; i < 22; i++) { const a = r() * TAU, d = r() * h * 0.5, q = lerp(h * 0.2, h * 0.46, r()); blob(h + Math.cos(a) * d, h + Math.sin(a) * d, q, [[0, rgba(mix(color, i % 3 ? '#000000' : '#ffffff', 0.13), 0.2)], [1, rgba(color, 0)]]); }
  }
  sprites.set(key, c);
  return c;
}
/** Soft light at a point, radius in cells. */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number, kind: SpriteKind = 'glow') {
  const s = sprite(kind, color);
  if (!s || alpha <= 0.004 || r <= 0) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// ------------------------------------------------------------------ particles
export type Shape = 'glow' | 'hot' | 'puff' | 'flame' | 'spark' | 'shard' | 'rock' | 'drop' | 'leaf' | 'star' | 'plus' | 'heart' | 'skull' | 'feather' | 'rune' | 'note';
export interface Particle {
  x: number; y: number; /** fake height above the floor, drawn upwards */ z: number;
  vx: number; vy: number; vz: number;
  /** pulls z down, cells/s² */ g: number; drag: number;
  /** negative = waits */ age: number; life: number;
  s0: number; s1: number; c0: string; c1: string; a: number;
  rot: number; vr: number; shape: Shape; /** additive light */ add: boolean;
  /** whirl: angle, radius, angular speed, radial speed around cx, cy */ whirl: boolean; cx: number; cy: number; ang: number; rad: number; w: number; pull: number;
  turb: number; stretch: number; seed: number;
  land: ((p: Particle) => void) | null;
}
const BLANK: Particle = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, age: 0, life: 600, s0: 0.2, s1: 0, c0: '#ffffff', c1: '#ffffff', a: 1, rot: 0, vr: 0, shape: 'glow', add: true, whirl: false, cx: 0, cy: 0, ang: 0, rad: 0, w: 0, pull: 0, turb: 0, stretch: 0, seed: 0, land: null };

/** Reuses its objects: live ones are packed at the front, a dead one swaps places with the last. */
export class ParticlePool {
  items: Particle[] = [];
  live = 0;
  constructor(public max = 2600) {}
  spawn(p: Partial<Particle>): Particle | null {
    if (this.live >= this.max) return null;
    let q = this.items[this.live];
    if (!q) { q = { ...BLANK }; this.items.push(q); }
    Object.assign(q, BLANK, p);
    this.live++;
    return q;
  }
  step(ms: number) {
    const dt = ms / 1000;
    for (let i = this.live - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += ms;
      if (p.age < 0) continue;
      let dead = p.age >= p.life;
      if (!dead) {
        if (p.whirl) { p.ang += p.w * dt; p.rad = Math.max(0, p.rad + p.pull * dt); p.x = p.cx + Math.cos(p.ang) * p.rad; p.y = p.cy + Math.sin(p.ang) * p.rad; }
        else {
          const k = Math.exp(-p.drag * dt);
          p.vx *= k; p.vy *= k;
          if (p.turb) { const t = p.age / 1000; p.vx += Math.sin(t * 5.1 + p.seed * 40) * p.turb * dt * 4; p.vy += Math.cos(t * 4.3 + p.seed * 60) * p.turb * dt * 4; }
          p.x += p.vx * dt; p.y += p.vy * dt;
        }
        p.vz -= p.g * dt;
        p.z += p.vz * dt;
        if (p.z <= 0 && p.vz < 0 && p.g > 0) {
          p.z = 0;
          if (p.land) { const f = p.land; p.land = null; f(p); dead = true; }
          else { p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; p.vr *= 0.4; }
        }
        p.rot += p.vr * dt;
      }
      if (dead) { this.live--; if (i !== this.live) { this.items[i] = this.items[this.live]; this.items[this.live] = p; } p.land = null; }
    }
  }
  clear() { this.live = 0; }
}

const poly = (ctx: Ctx, pts: number[], s: number) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i] * s, pts[i + 1] * s); ctx.closePath(); };
/** One symbol around the origin, s = half size. The colour is set already. */
export function symbol(ctx: Ctx, shape: Shape, s: number, seed: number) {
  switch (shape) {
    case 'shard': poly(ctx, [0, -1, 0.42, 0.1, 0.12, 1, -0.38, 0.25], s); ctx.fill(); break;
    case 'rock': poly(ctx, [-0.8, -0.3, -0.1, -0.85, 0.75, -0.45, 0.85, 0.4, 0.1, 0.85, -0.7, 0.5], s); ctx.fill(); break;
    case 'drop': ctx.beginPath(); ctx.moveTo(0, -s * 1.3); ctx.quadraticCurveTo(s * 0.9, 0, s * 0.62, s * 0.5); ctx.arc(0, s * 0.42, s * 0.62, 0.1, Math.PI - 0.1); ctx.quadraticCurveTo(-s * 0.9, 0, 0, -s * 1.3); ctx.fill(); break;
    case 'leaf': ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.85, -s * 0.2, 0, s); ctx.quadraticCurveTo(-s * 0.85, -s * 0.2, 0, -s); ctx.fill(); ctx.globalAlpha *= 0.5; ctx.fillStyle = '#000'; ctx.fillRect(-s * 0.03, -s * 0.8, s * 0.06, s * 2); break;
    case 'star': { ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.26 : s, a = (i / 8) * TAU - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); break; }
    case 'plus': poly(ctx, [-0.32, -1, 0.32, -1, 0.32, -0.32, 1, -0.32, 1, 0.32, 0.32, 0.32, 0.32, 1, -0.32, 1, -0.32, 0.32, -1, 0.32, -1, -0.32, -0.32, -0.32], s); ctx.fill(); break;
    case 'heart': ctx.beginPath(); ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.5, 0, -s * 0.8, -s * 1.1, 0, -s * 0.35); ctx.bezierCurveTo(s * 0.8, -s * 1.1, s * 1.5, 0, 0, s); ctx.fill(); break;
    case 'feather': ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.7, -s * 0.1, s * 0.1, s * 0.75); ctx.lineTo(0, s * 1.2); ctx.lineTo(-s * 0.1, s * 0.75); ctx.quadraticCurveTo(-s * 0.4, 0, 0, -s); ctx.fill(); break;
    case 'note': ctx.beginPath(); ctx.ellipse(-s * 0.3, s * 0.65, s * 0.4, s * 0.3, -0.4, 0, TAU); ctx.fill(); ctx.fillRect(0, -s, s * 0.14, s * 1.7); poly(ctx, [0, -1, 0.7, -0.55, 0.62, -0.2, 0.1, -0.6], s); ctx.fill(); break;
    case 'skull': ctx.beginPath(); ctx.arc(0, -s * 0.18, s * 0.78, Math.PI * 0.86, Math.PI * 0.14); ctx.lineTo(s * 0.42, s * 0.42); ctx.lineTo(s * 0.4, s * 0.95); ctx.lineTo(-s * 0.4, s * 0.95); ctx.lineTo(-s * 0.42, s * 0.42); ctx.closePath(); ctx.arc(-s * 0.32, -s * 0.08, s * 0.22, 0, TAU, true); ctx.closePath(); ctx.arc(s * 0.32, -s * 0.08, s * 0.22, 0, TAU, true); ctx.closePath(); ctx.fill('evenodd'); break;
    case 'rune': { const r = rng(Math.floor(seed * 9973) + 3); ctx.lineWidth = s * 0.22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s); for (let i = 0; i < 3; i++) { const y = lerp(-0.9, 0.7, r()) * s, d = r() < 0.5 ? -1 : 1; ctx.moveTo(0, y); ctx.lineTo(d * s * 0.62, y + (r() - 0.4) * s * 0.9); } ctx.stroke(); break; }
    default: break;
  }
}

function paintParticle(ctx: Ctx, p: Particle) {
  const k = p.age / p.life, size = lerp(p.s0, p.s1, k);
  const a = p.a * Math.min(1, p.age / Math.min(120, p.life * 0.2) || 0) * Math.min(1, (1 - k) * 2.2);
  if (a <= 0.01 || size <= 0.004) return;
  const color = mix(p.c0, p.c1, k), x = p.x, y = p.y - p.z;
  if (p.shape === 'spark') {
    const s = sprite('hot', color);
    if (!s) return;
    const vy = p.vy - p.vz, v = Math.hypot(p.vx, vy), len = size * (1 + p.stretch * Math.min(1, v / 6));
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(vy, p.vx)); ctx.globalAlpha = Math.min(1, a); ctx.drawImage(s, -len, -size * 0.5, len * 2, size); ctx.restore();
    return;
  }
  if (p.shape === 'glow' || p.shape === 'hot' || p.shape === 'puff' || p.shape === 'flame') {
    const s = sprite(p.shape, color);
    if (!s) return;
    ctx.globalAlpha = Math.min(1, a);
    if (p.rot) { ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); ctx.drawImage(s, -size, -size, size * 2, size * 2); ctx.restore(); } else ctx.drawImage(s, x - size, y - size * (p.shape === 'flame' ? 1.5 : 1), size * 2, size * (p.shape === 'flame' ? 2.6 : 2));
    ctx.globalAlpha = 1;
    return;
  }
  ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot); if (p.shape === 'leaf') ctx.scale(Math.cos(p.age * 0.006 + p.seed * 9), 1);
  ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = color; ctx.strokeStyle = color; symbol(ctx, p.shape, size, p.seed); ctx.restore();
}

// ------------------------------------------------------------------ lightning
/** Jagged line by midpoint displacement. Returns main line first, then the branches. */
export function boltPath(a: Vec, b: Vec, rnd: () => number, jag = 0.18, branches = 3): Vec[][] {
  let pts: Vec[] = [a, b];
  let off = dist(a, b) * jag;
  while (pts.length < 40) {
    const next: Vec[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], d = dist(p, q) || 1, o = (rnd() - 0.5) * 2 * off;
      next.push([(p[0] + q[0]) / 2 - ((q[1] - p[1]) / d) * o, (p[1] + q[1]) / 2 + ((q[0] - p[0]) / d) * o], q);
    }
    pts = next; off *= 0.52;
  }
  const out = [pts], dir = Math.atan2(b[1] - a[1], b[0] - a[0]), len = dist(a, b);
  for (let i = 0; i < branches; i++) {
    const s = pts[Math.floor(lerp(0.15, 0.85, rnd()) * (pts.length - 1))], ang = dir + (rnd() < 0.5 ? -1 : 1) * lerp(0.35, 0.95, rnd()), l = len * lerp(0.12, 0.32, rnd());
    const line: Vec[] = [s];
    for (let j = 1; j <= 7; j++) line.push([s[0] + Math.cos(ang) * l * (j / 7) + (rnd() - 0.5) * l * 0.16, s[1] + Math.sin(ang) * l * (j / 7) + (rnd() - 0.5) * l * 0.16]);
    out.push(line);
  }
  return out;
}
export function strokeLine(ctx: Ctx, pts: Vec[], width: number, style: string) { ctx.beginPath(); for (const p of pts) ctx.lineTo(p[0], p[1]); ctx.lineWidth = width; ctx.strokeStyle = style; ctx.stroke(); }
/** Bolt with halo and white core. Call in additive mode. */
export function paintBolt(ctx: Ctx, paths: Vec[][], color: string, alpha: number, width = 1) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  paths.forEach((p, i) => { const w = width * (i ? 0.5 : 1), a = alpha * (i ? 0.7 : 1); strokeLine(ctx, p, 0.6 * w, rgba(color, 0.13 * a)); strokeLine(ctx, p, 0.26 * w, rgba(color, 0.42 * a)); strokeLine(ctx, p, 0.085 * w, rgba(mix(color, '#ffffff', 0.88), a)); });
}

// ------------------------------------------------------------------ engine
/** Something that lives for a while and paints itself. k runs from 0 to 1. */
export interface Actor { life: number; age: number; /** 0 floor, 1 body, 2 light (additive), 3 on top */ layer: 0 | 1 | 2 | 3; tick?: (k: number, ms: number) => void; draw?: (ctx: Ctx, k: number, age: number) => void; end?: () => void; run: number }
export interface StepEnv { engine: Engine; step: Step; from: Vec; to: Vec; /** where the step happens */ at: Vec; dir: number; r: number; dur: number; c: string; c2: string; n: number; speed: number; rnd: () => number }
export type StepRunner = (env: StepEnv) => void;
export interface PlayOptions { from?: Vec; to?: Vec; /** radius in cells the effect should fill */ size?: number }
export interface EngineOptions { quality?: Quality; seed?: number; /** short fades instead of particles */ reduced?: boolean; onShake?: (strength: number, ms: number) => void; onSound?: (id: string) => void }

export const QUALITY: Record<Quality, { amount: number; max: number; dpr: number; fps: number }> = {
  hoch: { amount: 1, max: 2600, dpr: 2, fps: 60 }, mittel: { amount: 0.55, max: 1200, dpr: 1.5, fps: 60 }, niedrig: { amount: 0.28, max: 500, dpr: 1, fps: 30 },
};
/** The step module fills this at import, so engine and steps stay separate files. */
export const RUNNERS: Record<string, StepRunner> = {};
export const DEFAULT_RADIUS = 1.5;
const TAIL = 900;
/** Length of an effect in ms, last glimmer included. */
export const effectLength = (d: Pick<EffectData, 'steps'>, tail = TAIL) => d.steps.reduce((m, s) => Math.max(m, (s.delay ?? 0) + (s.duration ?? 600)), 0) + tail;

export class Engine {
  pool: ParticlePool;
  actors: Actor[] = [];
  queue: { at: number; run: number; start: () => void }[] = [];
  time = 0;
  rnd: () => number;
  quality: Quality;
  reduced: boolean;
  private runs = 0;
  constructor(public opts: EngineOptions = {}) {
    this.quality = opts.quality ?? 'hoch';
    this.reduced = !!opts.reduced;
    this.pool = new ParticlePool(QUALITY[this.quality].max);
    this.rnd = rng(opts.seed ?? Math.floor(Math.random() * 1e9));
  }
  setQuality(q: Quality) { this.quality = q; this.pool.max = QUALITY[q].max; }
  get busy() { return this.pool.live > 0 || this.actors.length > 0 || this.queue.length > 0; }
  /** scaled number of particles, never below one */
  amount(n: number) { return Math.max(1, Math.round(n * QUALITY[this.quality].amount)); }
  between(a: number, b: number) { return a + (b - a) * this.rnd(); }
  actor(a: Omit<Actor, 'age' | 'run'>) { this.actors.push({ ...a, age: 0, run: this.runs }); }
  /** calls fn `rate` times per second for `life` ms */
  emitter(life: number, rate: number, fn: (k: number) => void) {
    let open = 0;
    this.actor({ life, layer: 0, tick: (k, ms) => { open += (this.amount(rate * 10) / 10) * (ms / 1000); while (open >= 1) { open--; fn(k); } } });
  }
  shake(strength: number, ms = 380) { if (!this.reduced && strength > 0) this.opts.onShake?.(strength, ms); }

  /** Starts an effect and returns its number for stop(). */
  play(effect: EffectData, o: PlayOptions = {}): number {
    const run = ++this.runs;
    const to: Vec = o.to ?? o.from ?? [0, 0];
    let from: Vec = o.from ?? to;
    if (this.reduced) { this.fade(effect, to, o); return run; }
    // without a start point projectiles come in from the upper left
    if (dist(from, to) < 0.05 && effect.steps.some((s) => RANGED.has(s.type))) from = [to[0] - 4.2, to[1] - 2.4];
    const scale = o.size ? o.size / (effect.radius || DEFAULT_RADIUS) : 1;
    if (effect.sound) this.queue.push({ at: this.time, run, start: () => this.opts.onSound?.(effect.sound!) });
    if (effect.shake) this.queue.push({ at: this.time, run, start: () => this.shake(effect.shake!) });
    for (const step of effect.steps) {
      const start = RUNNERS[step.type];
      if (!start) continue;
      const at: Vec = step.at === 'start' ? from : step.at === 'weg' ? [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] : to;
      this.queue.push({ at: this.time + (step.delay ?? 0), run, start: () => {
        const before = this.runs; this.runs = run;
        start({ engine: this, step, from, to, at, dir: Math.atan2(to[1] - from[1], to[0] - from[0]), r: (step.size ?? 1) * scale, dur: step.duration ?? 600, c: step.color ?? '#ff8a3c', c2: step.color2 ?? '#fff1c9', n: this.amount(step.count ?? 20), speed: step.speed ?? 1, rnd: this.rnd });
        this.runs = before;
        if (step.sound) this.opts.onSound?.(step.sound);
        if (step.shake) this.shake(step.shake);
      } });
    }
    this.queue.sort((a, b) => a.at - b.at);
    return run;
  }
  /** Reduced motion: a calm coloured disc that comes and goes. */
  private fade(effect: EffectData, to: Vec, o: PlayOptions) {
    const s = effect.steps.find((x) => x.type !== 'leuchten') ?? effect.steps[0], c = s?.color ?? '#ffc27a', r = Math.max(0.8, o.size ?? Math.min(effect.radius || DEFAULT_RADIUS, 4));
    if (effect.sound) this.opts.onSound?.(effect.sound);
    this.actor({ life: 1100, layer: 1, draw: (ctx, k) => { const a = ease.hump(k, 0.25, 0.5); ctx.beginPath(); ctx.arc(to[0], to[1], r, 0, TAU); ctx.fillStyle = rgba(c, 0.28 * a); ctx.fill(); ctx.lineWidth = 0.07; ctx.strokeStyle = rgba(c, 0.9 * a); ctx.stroke(); } });
  }
  /** Floating text, e.g. a damage number. */
  text(x: number, y: number, text: string, o: { color?: string; size?: number; life?: number; crit?: boolean; note?: string } = {}) {
    const size = o.size ?? 0.62, color = o.color ?? '#ffffff', tilt = this.reduced ? 0 : (this.rnd() - 0.5) * 0.22, side = this.reduced ? 0 : (this.rnd() - 0.5) * 0.9;
    this.actor({ life: o.life ?? 1500, layer: 3, draw: (ctx, k) => {
      const pop = this.reduced ? 1 : k < 0.16 ? ease.back(k / 0.16) * (o.crit ? 1.25 : 1.1) : lerp(o.crit ? 1.25 : 1.1, 1, clamp01((k - 0.16) / 0.12)), a = ease.hump(k, 0.05, 0.35);
      ctx.save(); ctx.translate(x + side * ease.out(k), y - (this.reduced ? 0.4 : ease.out(k) * (o.crit ? 1.5 : 1.15))); ctx.rotate(tilt); ctx.scale(pop, pop);
      // canvas text below 1 px is unreliable, so paint in a scaled space
      const f = size / 40; ctx.scale(f, f);
      ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = `700 40px 'Alegreya Sans', 'Segoe UI', sans-serif`;
      ctx.strokeStyle = 'rgba(12,6,18,.92)'; ctx.lineWidth = 9; ctx.strokeText(text, 0, 0); ctx.fillStyle = color; ctx.fillText(text, 0, 0);
      if (o.note) { ctx.font = `700 19px 'Alegreya Sans', 'Segoe UI', sans-serif`; ctx.lineWidth = 6; ctx.strokeText(o.note, 0, -31); ctx.fillStyle = '#ffe3a6'; ctx.fillText(o.note, 0, -31); }
      ctx.restore();
    } });
  }
  step(ms: number) {
    this.time += ms;
    while (this.queue.length && this.queue[0].at <= this.time) this.queue.shift()!.start();
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      a.age += ms;
      a.tick?.(clamp01(a.age / a.life), ms);
      if (a.age >= a.life) { this.actors.splice(i, 1); a.end?.(); }
    }
    this.pool.step(ms);
  }
  stop(run?: number) {
    if (run === undefined) { this.queue = []; this.actors = []; this.pool.clear(); return; }
    this.queue = this.queue.filter((q) => q.run !== run);
    this.actors = this.actors.filter((a) => a.run !== run);
  }
  /** Paints into a canvas of w x h CSS px. Does not clear it. */
  draw(ctx: Ctx, cam: Camera, dpr = 1) {
    const z = cam.zoom * dpr;
    ctx.save();
    ctx.setTransform(z, 0, 0, z, -cam.x * z, -cam.y * z);
    const layer = (n: number) => { for (const a of this.actors) if (a.layer === n && a.draw) { ctx.save(); a.draw(ctx, clamp01(a.age / a.life), a.age); ctx.restore(); } };
    const parts = (add: boolean) => { const it = this.pool.items; for (let i = 0; i < this.pool.live; i++) if (it[i].add === add && it[i].age >= 0) paintParticle(ctx, it[i]); };
    ctx.globalCompositeOperation = 'source-over'; layer(0); parts(false); layer(1);
    ctx.globalCompositeOperation = 'lighter'; layer(2); parts(true);
    ctx.globalCompositeOperation = 'source-over'; layer(3);
    ctx.restore();
  }
}
/** Steps that travel from the caster to the target. */
export const RANGED = new Set(['projektil', 'strahl', 'blitz', 'kette']);
