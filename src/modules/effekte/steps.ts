/** The building blocks of an effect. Each one is a step of the timeline; `form` picks a variant. */
import { boltPath, clamp01, dist, ease, glow, lerp, mix, paintBolt, type Particle, rgba, rng, RUNNERS, type Shape, type Step, type StepEnv, type StepRunner, strokeLine, symbol, TAU, type Vec, type Ctx } from './engine';

export type FieldId = 'color' | 'color2' | 'size' | 'count' | 'speed' | 'path' | 'at' | 'form' | 'shake' | 'sound';
export interface StepDef { type: string; label: string; hint: string; group: 'Flug' | 'Einschlag' | 'Licht' | 'Boden' | 'Magie'; fields: FieldId[]; forms?: [string, string][]; defaults: Partial<Step>; run: StepRunner }

// ------------------------------------------------------------------ shared pieces
interface Look { shape: Shape; s0: number; s1: number; life: [number, number]; drag: number; g?: number; up?: number; turb?: number; add: boolean; stretch?: number; vr?: number; dark?: boolean }
const BURST: Record<string, Look> = {
  glut: { shape: 'hot', s0: 0.34, s1: 0.04, life: [420, 950], drag: 3.4, turb: 0.8, add: true },
  funken: { shape: 'spark', s0: 0.13, s1: 0.03, life: [320, 800], drag: 2.2, g: 11, up: 5, add: true, stretch: 5 },
  tropfen: { shape: 'drop', s0: 0.15, s1: 0.06, life: [500, 900], drag: 1.6, g: 16, up: 6, add: false },
  splitter: { shape: 'shard', s0: 0.24, s1: 0.1, life: [500, 1000], drag: 2.2, g: 14, up: 5, add: false, vr: 9 },
  steine: { shape: 'rock', s0: 0.2, s1: 0.12, life: [700, 1200], drag: 1.7, g: 19, up: 8, add: false, vr: 8 },
  sterne: { shape: 'star', s0: 0.2, s1: 0.03, life: [600, 1200], drag: 2.6, turb: 0.6, add: true, vr: 4 },
  blaetter: { shape: 'leaf', s0: 0.2, s1: 0.13, life: [900, 1600], drag: 2.2, turb: 1.6, up: 2, g: 2, add: false, vr: 5 },
  rauch: { shape: 'puff', s0: 0.4, s1: 1.25, life: [900, 1900], drag: 2.4, up: 0.5, add: false, vr: 0.5 },
};
/** Particles that fly apart and end about `r` cells away. */
function burst(e: StepEnv, at: Vec, form: string, n: number, r: number, o: { c?: string; c2?: string; dir?: number; spread?: number; scale?: number; wait?: number } = {}) {
  const L = BURST[form] ?? BURST.glut, { engine, rnd } = e, big = (o.scale ?? 1) * Math.sqrt(Math.max(0.3, r)) * 0.9;
  for (let i = 0; i < n; i++) {
    const a = o.dir === undefined ? rnd() * TAU : o.dir + (rnd() - 0.5) * (o.spread ?? 1), v = r * L.drag * lerp(0.25, 1.05, Math.sqrt(rnd())) * e.speed;
    engine.pool.spawn({ x: at[0], y: at[1], z: L.g ? 0.1 : 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (L.up ?? 0) * rnd(), g: L.g ?? 0, drag: L.drag, age: -(o.wait ?? 0) * rnd(), life: engine.between(L.life[0], L.life[1]), s0: L.s0 * big * lerp(0.6, 1.3, rnd()), s1: L.s1 * big, c0: o.c2 ?? e.c2, c1: o.c ?? e.c, shape: L.shape, add: L.add, turb: L.turb ?? 0, stretch: L.stretch ?? 0, rot: L.vr ? rnd() * TAU : 0, vr: L.vr ? (rnd() - 0.5) * 2 * L.vr : 0, seed: rnd(), a: form === 'rauch' ? 0.5 : 1 });
  }
}
function ring(ctx: Ctx, x: number, y: number, R: number, band: number, c: string, c2: string, a: number) {
  if (R <= 0.01 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, Math.max(0, R - band), x, y, R + band * 0.35);
  g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.55, rgba(c, a * 0.45)); g.addColorStop(0.76, rgba(c2, a)); g.addColorStop(0.86, rgba(c, a * 0.5)); g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R + band * 0.35, 0, TAU); ctx.fill();
}
const inside = (e: StepEnv, at: Vec, r: number): Vec => { const a = e.rnd() * TAU, d = Math.sqrt(e.rnd()) * r; return [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d]; };
const wave = (e: StepEnv, at: Vec, r: number, life: number, c = e.c, c2 = e.c2, a = 0.9) => e.engine.actor({ life, layer: 2, draw: (ctx, k) => ring(ctx, at[0], at[1], r * ease.out(k), r * 0.42 * (1 - k) + 0.04, c, c2, a * (1 - k) ** 1.3) });

// ------------------------------------------------------------------ flight
const HEADS: Record<string, (ctx: Ctx, r: number, c: string, c2: string, t: number) => void> = {
  kugel: (ctx, r, c, c2, t) => { glow(ctx, 0, 0, r * 3.1, c, 0.75); glow(ctx, 0, 0, r * 1.5 * (1 + Math.sin(t * 0.05) * 0.12), c2, 1, 'hot'); },
  stern: (ctx, r, c, c2, t) => { glow(ctx, 0, 0, r * 2.4, c, 0.8); ctx.rotate(t * 0.012); ctx.fillStyle = c2; symbol(ctx, 'star', r * 1.15, 0); glow(ctx, 0, 0, r * 0.8, c2, 1, 'hot'); },
  splitter: (ctx, r, c, c2) => { glow(ctx, 0, 0, r * 2.2, c, 0.6); ctx.rotate(Math.PI / 2); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = c; symbol(ctx, 'shard', r * 1.7, 0); ctx.fillStyle = c2; symbol(ctx, 'shard', r * 0.95, 0); },
  tropfen: (ctx, r, c, c2, t) => { glow(ctx, 0, 0, r * 2, c, 0.5); ctx.globalCompositeOperation = 'source-over'; ctx.rotate(-Math.PI / 2); ctx.scale(1 + Math.sin(t * 0.03) * 0.13, 1 - Math.sin(t * 0.03) * 0.13); ctx.fillStyle = c; symbol(ctx, 'drop', r * 1.25, 0); ctx.fillStyle = c2; ctx.beginPath(); ctx.arc(-r * 0.25, r * 0.25, r * 0.25, 0, TAU); ctx.fill(); },
  schaedel: (ctx, r, c, c2) => { glow(ctx, 0, 0, r * 3, c, 0.8); ctx.rotate(-ctxAngle(ctx)); ctx.fillStyle = c2; symbol(ctx, 'skull', r * 1.35, 0); },
  pfeil: (ctx, r, c, c2) => { const l = r * 4.4; ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.24; ctx.strokeStyle = '#6b4526'; ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(0, 0); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(r * 1.1, 0); ctx.lineTo(-r * 0.35, r * 0.5); ctx.lineTo(0, 0); ctx.lineTo(-r * 0.35, -r * 0.5); ctx.fill(); ctx.fillStyle = c2; for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(-l - r * 0.55, s * r * 0.55); ctx.lineTo(-l + r * 0.65, s * r * 0.55); ctx.lineTo(-l + r * 1.05, 0); ctx.fill(); } },
};
const ctxAngle = (ctx: Ctx) => { const m = ctx.getTransform?.(); return m ? Math.atan2(m.b, m.a) : 0; };
const TRAIL: Record<string, Partial<Particle>> = {
  kugel: { shape: 'hot', s1: 0.02, life: 520, turb: 1.2 }, stern: { shape: 'star', s0: 0.15, s1: 0.01, life: 380, turb: 0.7, a: 0.7 }, splitter: { shape: 'shard', s1: 0.01, life: 460, add: false, vr: 6 }, tropfen: { shape: 'drop', s1: 0.02, life: 420, add: false }, schaedel: { shape: 'puff', s1: 0.5, life: 650, a: 0.55 }, pfeil: { shape: 'glow', s1: 0.01, life: 200, a: 0.25 },
};
/** Point on the way, t = 0…1. */
export function flightPoint(from: Vec, to: Vec, path: Step['path'], t: number, spread = 0, phase = 0): Vec {
  const x = lerp(from[0], to[0], t), y = lerp(from[1], to[1], t), d = dist(from, to) || 1, nx = -(to[1] - from[1]) / d, ny = (to[0] - from[0]) / d;
  if (path === 'punkt') return to;
  const side = path === 'bogen' ? Math.sin(t * Math.PI) * d * (0.24 + 0.1 * Math.abs(spread)) * (spread || -1) : path === 'spirale' ? Math.sin(t * TAU * 2.2 + phase) * 0.55 * Math.sin(t * Math.PI) : spread * Math.sin(t * Math.PI) * 0.35;
  return [x + nx * side, y + ny * side];
}
const projektil: StepRunner = (e) => {
  const { engine, step, from, to, r, dur, c, c2, rnd } = e, form = step.form ?? 'kugel', many = Math.max(1, Math.min(12, Math.round(step.count ?? 1))), size = 0.34 * r;
  for (let i = 0; i < many; i++) {
    const spread = many === 1 ? 0 : lerp(-1.5, 1.5, i / (many - 1)), phase = (i / many) * TAU, wait = (i * dur * 0.22) / Math.max(1, many - 1) * (many > 1 ? 1 : 0), life = dur * (1 - (many > 1 ? 0.22 : 0));
    const tail: Vec[] = [], end: Vec = many > 1 && form === 'pfeil' ? [to[0] + (rnd() - 0.5) * 1.2, to[1] + (rnd() - 0.5) * 1.2] : to;
    const at = (t: number) => flightPoint(from, end, step.path ?? 'gerade', t, spread, phase);
    const start = () => engine.actor({ life, layer: 2,
      tick: (k) => {
        const t = lerp(k, k * k, 0.45), p = at(t); tail.push(p); if (tail.length > 16) tail.shift();
        const L = TRAIL[form] ?? TRAIL.kugel;
        for (let j = 0; j < engine.amount(form === 'pfeil' ? 1 : 2.4); j++) engine.pool.spawn({ x: p[0] + (rnd() - 0.5) * size, y: p[1] + (rnd() - 0.5) * size, vx: (rnd() - 0.5) * 1.4, vy: (rnd() - 0.5) * 1.4, vz: form === 'kugel' ? rnd() : 0, drag: 2, s0: size * lerp(0.5, 1.2, rnd()), c0: c2, c1: c, seed: rnd(), rot: rnd() * TAU, ...L, life: (L.life ?? 400) * lerp(0.6, 1.3, rnd()) });
      },
      draw: (ctx, k, age) => {
        const t = lerp(k, k * k, 0.45), p = at(t), q = at(Math.min(1, t + 0.02)), b = at(Math.max(0, t - 0.02));
        ctx.lineCap = 'round';
        for (let j = 1; j < tail.length; j++) { const f = j / tail.length; strokeLine(ctx, [tail[j - 1], tail[j]], size * (form === 'pfeil' ? 0.28 : 1.25) * f, rgba(c, 0.42 * f)); if (form !== 'pfeil') strokeLine(ctx, [tail[j - 1], tail[j]], size * 0.5 * f, rgba(c2, 0.6 * f)); }
        ctx.translate(p[0], p[1]); ctx.rotate(Math.atan2(q[1] - b[1], q[0] - b[0])); (HEADS[form] ?? HEADS.kugel)(ctx, size, c, c2, age);
      },
    });
    if (wait > 1) engine.actor({ life: wait, layer: 0, end: start }); else start();
  }
};
const strahl: StepRunner = (e) => {
  const { engine, step, from, to, r, dur, c, c2, rnd } = e, w = 0.3 * r, form = step.form ?? 'energie', d = dist(from, to) || 1, nx = -(to[1] - from[1]) / d, ny = (to[0] - from[0]) / d;
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
    const L = ease.out(k / 0.16), a = ease.hump(k, 0.05, 0.28), puls = 1 + Math.sin(age * 0.045) * 0.14, tip: Vec = [lerp(from[0], to[0], L), lerp(from[1], to[1], L)];
    ctx.lineCap = 'round';
    strokeLine(ctx, [from, tip], w * 3.2 * puls * a, rgba(c, 0.13)); strokeLine(ctx, [from, tip], w * 1.7 * puls * a, rgba(c, 0.34)); strokeLine(ctx, [from, tip], w * 0.8 * a, rgba(c2, 0.75)); strokeLine(ctx, [from, tip], w * 0.32 * a, rgba('#ffffff', 0.95 * a));
    for (let s = 0; s < 3; s++) { const pts: Vec[] = []; for (let i = 0; i <= 34; i++) { const t = (i / 34) * L, o = Math.sin(t * d * 2.1 - age * 0.014 + s * 2.1) * w * (1.25 + s * 0.35) * Math.sin(Math.PI * Math.min(1, t * 1.02)); pts.push([lerp(from[0], to[0], t) + nx * o, lerp(from[1], to[1], t) + ny * o]); } strokeLine(ctx, pts, w * 0.2 * a, rgba(s === 1 ? c2 : c, 0.62 * a)); }
    glow(ctx, from[0], from[1], w * 4 * a, c, 0.8 * a, 'hot'); glow(ctx, tip[0], tip[1], w * 6.4 * puls * a, c, 0.95 * a, 'hot');
  } });
  engine.emitter(dur * 0.8, 95 * Math.min(2, d / 5), (k) => {
    const t = rnd() * ease.out(k / 0.16), o = (rnd() - 0.5) * w * 2, v = (rnd() - 0.5) * 3;
    engine.pool.spawn({ x: lerp(from[0], to[0], t) + nx * o, y: lerp(from[1], to[1], t) + ny * o, vx: nx * v, vy: ny * v, vz: form === 'frost' ? 0 : 0.6, drag: 2.4, life: engine.between(400, 900), s0: form === 'frost' ? 0.09 : 0.13, s1: 0.01, c0: c2, c1: c, shape: form === 'frost' ? 'star' : 'hot', turb: 1, vr: 3, seed: rnd() });
  });
  engine.emitter(dur * 0.75, 60, () => burst(e, to, form === 'frost' ? 'splitter' : 'funken', 1, 0.9 * r, { scale: 0.7 }));
};
const blitz: StepRunner = (e) => {
  const { engine, step, to, r, dur, c, c2, rnd } = e, from: Vec = step.form === 'himmel' ? [to[0] + (rnd() - 0.5) * 2.4, to[1] - 9] : e.from, many = Math.max(1, Math.min(6, Math.round(step.count ?? 1)));
  let beat = -1, paths: Vec[][][] = [], light = 1;
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
    const b = Math.floor(age / 58);
    if (b !== beat) { beat = b; light = lerp(0.45, 1, rnd()); paths = Array.from({ length: many }, () => boltPath(from, to, rnd, 0.13, 4)); }
    const a = light * ease.hump(k, 0.02, 0.35);
    for (const p of paths) paintBolt(ctx, p, c, a, r);
    glow(ctx, from[0], from[1], 0.9 * r, c, 0.7 * a, 'hot'); glow(ctx, to[0], to[1], 2.2 * r, c, 0.95 * a, 'hot'); glow(ctx, to[0], to[1], 4.6 * r, c, 0.4 * a);
  } });
  engine.emitter(dur * 0.7, 120, () => burst(e, to, 'funken', 1, 1.5 * r, { c, c2 }));
};
const kette: StepRunner = (e) => {
  const { engine, step, from, to, r, dur, c, rnd } = e, jumps = Math.max(1, Math.min(8, Math.round(step.count ?? 4))), pts: Vec[] = [from, to];
  let a = e.dir;
  for (let i = 0; i < jumps; i++) { a += (rnd() < 0.5 ? -1 : 1) * lerp(0.7, 1.9, rnd()); const p = pts[pts.length - 1], d = lerp(0.55, 1, rnd()) * r; let q: Vec = [p[0] + Math.cos(a) * d, p[1] + Math.sin(a) * d]; if (dist(q, to) > r * 1.4) q = inside(e, to, r); pts.push(q); }
  const gap = Math.min(110, (dur * 0.5) / pts.length);
  for (let i = 1; i < pts.length; i++) {
    let beat = -1, path: Vec[][] = [];
    engine.actor({ life: (i - 1) * gap + 1, layer: 0, end: () => {
      burst(e, pts[i], 'funken', engine.amount(16), 1.1); wave(e, pts[i], 1, 380);
      engine.actor({ life: dur - (i - 1) * gap, layer: 2, draw: (ctx, k, age) => { const b = Math.floor(age / 62); if (b !== beat) { beat = b; path = boltPath(pts[i - 1], pts[i], rnd, 0.17, 2); } const f = ease.hump(k, 0.02, 0.45) * lerp(0.6, 1, rnd()); paintBolt(ctx, path, c, f, 0.8); glow(ctx, pts[i][0], pts[i][1], 1.5, c, 0.9 * f, 'hot'); } });
    } });
  }
};

// ------------------------------------------------------------------ impact
const explosion: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2, n, speed, rnd } = e, dark = mix(c, '#1a0b08', 0.8), fill = engine.quality === 'hoch' ? 1 : 1.3;
  engine.actor({ life: 240, layer: 2, draw: (ctx, k) => { glow(ctx, at[0], at[1], r * lerp(0.9, 1.9, ease.out(k)), mix(c, c2, 0.5), 0.7 * (1 - k) ** 1.5, 'hot'); } });
  engine.actor({ life: dur * 1.25, layer: 2, draw: (ctx, k) => glow(ctx, at[0], at[1], r * 2.2, c, 0.5 * (1 - k) ** 2) });
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, q = rnd() ** 0.66, drag = 4.6, v = r * drag * q * speed * 0.98, hot = rnd();
    engine.pool.spawn({ x: at[0] + Math.cos(a) * q * r * 0.4, y: at[1] + Math.sin(a) * q * r * 0.4, vx: Math.cos(a) * v * 0.62, vy: Math.sin(a) * v * 0.62, vz: 0.35 * r * rnd(), drag, life: dur * lerp(0.5, 1.15, rnd()), s0: r * lerp(0.24, 0.5, rnd()) * fill, s1: r * 0.1, c0: hot > 0.45 ? c2 : mix(c, c2, 0.5), c1: hot > 0.2 ? c : mix(c, '#5a1206', 0.6), shape: 'hot', a: 0.4, turb: 0.5 * r, seed: rnd() });
  }
  for (let i = 0; i < n * 0.4; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.85;
    engine.pool.spawn({ x: at[0] + Math.cos(a) * d, y: at[1] + Math.sin(a) * d, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5 - 0.2, vz: 0.6 * rnd(), drag: 0.7, age: -dur * lerp(0.12, 0.45, rnd()), life: dur * lerp(1.2, 2.2, rnd()), s0: r * 0.22, s1: r * 0.58, c0: dark, c1: '#17121c', shape: 'puff', add: false, a: 0.5, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.8 });
  }
};
const ausbruch: StepRunner = (e) => { burst(e, e.at, e.step.form ?? 'glut', e.n, e.r); };
const schockwelle: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2 } = e, rings = Math.max(1, Math.min(6, Math.round(e.step.count ?? 1)));
  for (let i = 0; i < rings; i++) { const go = () => wave(e, at, r * (1 - i * 0.07), dur, c, c2, 0.95 - i * 0.12); if (i) engine.actor({ life: i * dur * 0.24, layer: 0, end: go }); else go(); }
};
const hagel: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, form = step.form ?? 'eis', total = engine.amount(step.count ?? 40);
  const look: Partial<Particle> = form === 'feuer' ? { shape: 'spark', s0: 0.3, s1: 0.3, stretch: 4, add: true } : form === 'stein' ? { shape: 'rock', s0: 0.24, s1: 0.24, vr: 6, add: false } : { shape: 'shard', s0: 0.3, s1: 0.3, vr: 1.5, add: false };
  for (let i = 0; i < total; i++) {
    const p = inside(e, at, r), slant = form === 'feuer' ? 0.35 : 0.12, h = 7;
    engine.pool.spawn({ x: p[0] - slant * h, y: p[1], z: h, vx: slant * h * 2.6, vz: -h * 2.2, g: 9, age: -(i / total) * dur, life: 5000, c0: c2, c1: c, seed: rnd(), rot: 0.2, ...look, land: (q) => {
      const s: Vec = [q.x, q.y];
      burst(e, s, form === 'feuer' ? 'glut' : form === 'stein' ? 'steine' : 'splitter', engine.amount(5), 0.55, { scale: 0.75 });
      if (rnd() < 0.55) wave(e, s, form === 'feuer' ? 1.1 : 0.7, 320, c, c2, 0.6);
    } });
  }
};
const hieb: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, dir } = e, many = Math.max(1, Math.min(5, Math.round(step.count ?? 1))), life = dur / (1 + (many - 1) * 0.45);
  for (let i = 0; i < many; i++) {
    const s = i % 2 ? -1 : 1, base = dir + s * 0.25 * (i ? 1 : 0.6), cx = at[0] - Math.cos(dir) * r * 0.72, cy = at[1] - Math.sin(dir) * r * 0.72;
    const go = () => {
      engine.actor({ life, layer: 2, draw: (ctx, k) => {
        const head = ease.outExpo(k * 1.5), tail = ease.inOut(clamp01(k * 1.35 - 0.28)), a = ease.hump(k, 0.04, 0.4), at2 = (t: number) => base + s * lerp(-1.35, 1.35, t);
        for (const [f, col, al] of [[1.3, c, 0.35], [1, c, 0.7], [0.55, c2, 0.95], [0.22, '#ffffff', 1]] as [number, string, number][]) {
          const N = 26; ctx.beginPath();
          for (let j = 0; j <= N; j++) { const t = lerp(tail, head, j / N), w = Math.sin(Math.PI * (j / N) ** 0.72) * 0.17 * r * f; ctx.lineTo(cx + Math.cos(at2(t)) * (r + w), cy + Math.sin(at2(t)) * (r + w)); }
          for (let j = N; j >= 0; j--) { const t = lerp(tail, head, j / N), w = Math.sin(Math.PI * (j / N) ** 0.72) * 0.21 * r * f; ctx.lineTo(cx + Math.cos(at2(t)) * (r - w), cy + Math.sin(at2(t)) * (r - w)); }
          ctx.fillStyle = rgba(col, al * a); ctx.fill();
        }
      } });
      engine.actor({ life: life * 0.22, layer: 0, end: () => { burst(e, at, 'funken', engine.amount(18), 1.25 * r, { dir: dir + s * 1.1, spread: 1.7 }); engine.actor({ life: 170, layer: 2, draw: (ctx, k) => glow(ctx, at[0], at[1], r * 1.2, c2, 0.9 * (1 - k), 'hot') }); } });
    };
    if (i) engine.actor({ life: i * life * 0.45, layer: 0, end: go }); else go();
  }
};
const gebiss: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2 } = e, teeth = 7;
  engine.actor({ life: dur, layer: 3, draw: (ctx, k) => {
    const open = k < 0.34 ? 1 - ease.in(k / 0.34) : k < 0.5 ? 0 : ease.in((k - 0.5) / 0.5) * 0.35, a = ease.hump(k, 0.1, 0.32);
    ctx.globalAlpha = a;
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(at[0], at[1] + s * r * (0.06 + open * 1.05)); ctx.scale(1, s);
      const g = ctx.createLinearGradient(0, r * 0.72, 0, -r * 0.1); g.addColorStop(0, rgba(c2, 0)); g.addColorStop(0.45, rgba(c2, 0.85)); g.addColorStop(1, rgba(c2, 0.95));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-r, r * 0.12); ctx.quadraticCurveTo(0, r * 0.62, r, r * 0.12); ctx.quadraticCurveTo(r * 0.8, r * 0.95, 0, r * 1.05); ctx.quadraticCurveTo(-r * 0.8, r * 0.95, -r, r * 0.12); ctx.fill();
      for (let i = 0; i < teeth; i++) { const t = (i + 0.5) / teeth, x = lerp(-0.92, 0.92, t) * r, y = (0.14 + 0.24 * Math.sin(Math.PI * t)) * r, w = r * 0.145, long = i === 1 || i === teeth - 2 ? 0.72 : 0.42; ctx.fillStyle = c; ctx.strokeStyle = 'rgba(20,8,14,.8)'; ctx.lineWidth = 0.035 * r; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 0.4, y - long * r * 0.6, x, y - long * r); ctx.quadraticCurveTo(x + w * 0.5, y - long * r * 0.5, x + w, y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
  } });
  engine.actor({ life: dur * 0.34, layer: 0, end: () => { burst(e, at, 'funken', engine.amount(26), 1.4 * r, { c: c2, c2: '#ffffff' }); wave(e, at, r * 1.25, 320, c2, '#ffffff', 0.7); } });
};

// ------------------------------------------------------------------ light
const leuchten: StepRunner = ({ engine, at, r, dur, c, c2 }) => engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
  const f = ease.hump(k, 0.12, 0.6) * (0.88 + 0.12 * Math.sin(age * 0.031) * Math.sin(age * 0.017)), g = lerp(0.55, 1, ease.out(k * 4));
  glow(ctx, at[0], at[1], r * 1.6 * g, c, 0.55 * f); glow(ctx, at[0], at[1], r * 0.62 * g, c2, 0.95 * f, 'hot');
} });
const saeule: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2, rnd } = e, H = 9;
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
    const w = r * 0.62 * (k < 0.18 ? ease.back(k / 0.18) : 1) * (k > 0.72 ? 1 - ease.in((k - 0.72) / 0.28) : 1), a = ease.hump(k, 0.08, 0.3);
    for (const [f, col, al] of [[1.7, c, 0.22], [1, c, 0.5], [0.45, c2, 0.75], [0.16, '#ffffff', 0.9]] as [number, string, number][]) {
      const x = w * f, g = ctx.createLinearGradient(at[0], at[1] - H, at[0], at[1]); g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.35, rgba(col, al * a * 0.7)); g.addColorStop(1, rgba(col, al * a)); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(at[0] - x * 0.8, at[1] - H); ctx.lineTo(at[0] + x * 0.8, at[1] - H); ctx.lineTo(at[0] + x, at[1]); ctx.ellipse(at[0], at[1], x, x * 0.42, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 7; i++) { const t = (age * 0.0006 + i / 7) % 1, x = Math.sin(i * 2.4 + age * 0.002) * w; strokeLine(ctx, [[at[0] + x, at[1] - H * t], [at[0] + x, at[1] - H * t - 1.3]], 0.05 * r, rgba(c2, 0.55 * a * Math.sin(Math.PI * t))); }
    glow(ctx, at[0], at[1], r * 2, c, 0.7 * a);
    ctx.save(); ctx.translate(at[0], at[1]); ctx.scale(1, 0.55); ring(ctx, 0, 0, r * (0.9 + 0.12 * Math.sin(age * 0.008)), r * 0.3, c, c2, 0.8 * a); ctx.restore();
  } });
  engine.emitter(dur * 0.8, 46, () => { const p = inside(e, at, r * 0.9); engine.pool.spawn({ x: p[0], y: p[1], vz: engine.between(1, 3.4), life: engine.between(700, 1300), s0: 0.13, s1: 0.02, c0: c2, c1: c, shape: 'hot', turb: 0.4, seed: rnd() }); });
};
const strahlen: StepRunner = ({ engine, at, r, dur, c, c2, step }) => {
  const rays = Math.max(6, Math.round(step.count ?? 14));
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
    const a = ease.hump(k, 0.14, 0.45), R = r * 1.5 * ease.out(k * 2.4);
    ctx.translate(at[0], at[1]);
    for (let i = 0; i < rays; i++) { const ang = (i / rays) * TAU + age * (i % 2 ? 0.00035 : -0.00022), L = R * (0.62 + 0.38 * Math.sin(age * 0.004 + i * 1.9)), w = 0.075 + 0.035 * (i % 3); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(0.01, L)); g.addColorStop(0, rgba(c2, 0.85 * a)); g.addColorStop(0.35, rgba(c, 0.42 * a)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang - w) * L, Math.sin(ang - w) * L); ctx.lineTo(Math.cos(ang + w) * L, Math.sin(ang + w) * L); ctx.fill(); }
    glow(ctx, 0, 0, r * 1.05, c2, a, 'hot');
  } });
};

// ------------------------------------------------------------------ floor
const boden: StepRunner = ({ engine, step, at, r, dur, c, c2, rnd }) => {
  const form = step.form ?? 'brand', seed = Math.floor(rnd() * 1e6), r0 = rng(seed);
  const spots = Array.from({ length: form === 'brand' ? 16 : 13 }, () => { const a = r0() * TAU, d = Math.sqrt(r0()) * r * 0.72; return [Math.cos(a) * d, Math.sin(a) * d, lerp(0.2, 0.5, r0()) * r] as const; });
  const arms = form === 'frost' ? Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU + r0() * 0.4, l = r * lerp(0.6, 1.05, r0()); return { a, l, side: Array.from({ length: 5 }, (_, j) => [(j + 1.4) / 6.6, lerp(0.14, 0.3, r0()) * l * (1 - j / 7)]) }; }) : [];
  engine.actor({ life: dur, layer: 0, draw: (ctx, k, age) => {
    const a = ease.hump(k, 0.08, 0.4), grow = ease.out(k * 5);
    ctx.translate(at[0], at[1]); ctx.scale(grow, grow);
    if (form === 'brand') for (const [x, y, q] of spots) glow(ctx, x, y, q * 1.5, '#0a0508', 0.42 * a);
    else for (const [x, y, q] of spots) { glow(ctx, x, y, q * 1.35, form === 'frost' ? mix(c, '#ffffff', 0.4) : c, (form === 'frost' ? 0.24 : 0.5) * a); if (form === 'pfuetze') glow(ctx, x + Math.sin(age * 0.004 + x * 5) * 0.08, y, q * 0.5, c2, 0.35 * a); }
    if (form === 'brand') { ctx.globalCompositeOperation = 'lighter'; for (const [x, y, q] of spots.slice(0, 9)) glow(ctx, x, y, q * 0.55, c, 0.55 * a * (1 - k) * (0.6 + 0.4 * Math.sin(age * 0.009 + x * 7))); }
    if (arms.length) { ctx.lineCap = 'round'; for (const m of arms) { const X = Math.cos(m.a), Y = Math.sin(m.a); strokeLine(ctx, [[0, 0], [X * m.l, Y * m.l]], 0.045, rgba(c2, 0.85 * a)); for (const [t, l] of m.side) for (const s of [-1, 1]) strokeLine(ctx, [[X * m.l * t, Y * m.l * t], [X * m.l * t + Math.cos(m.a + s * 0.95) * l, Y * m.l * t + Math.sin(m.a + s * 0.95) * l]], 0.03, rgba(c2, 0.7 * a)); } }
  } });
};
const flammen: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e;
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => glow(ctx, at[0], at[1], r * 1.7, c, 0.34 * ease.hump(k, 0.15, 0.3) * (0.85 + 0.15 * Math.sin(age * 0.023) * Math.sin(age * 0.041))) });
  engine.emitter(dur, (step.count ?? 30) * 2.6, (k) => { const p = inside(e, at, r * 0.95), edge = 1 - dist(p, at) / (r * 1.4), big = lerp(0.35, 1, rnd()) * (0.45 + edge) * Math.min(1.5, 0.55 + r * 0.22) * ease.hump(k, 0.1, 0.25); engine.pool.spawn({ x: p[0], y: p[1], vz: engine.between(0.7, 1.9) * e.speed, vx: (rnd() - 0.5) * 0.4, life: engine.between(420, 900), s0: 0.85 * big, s1: 0.2 * big, c0: c2, c1: c, shape: 'flame', turb: 0.35, a: 0.6, seed: rnd() }); });
};
const kristalle: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, n = Math.max(3, Math.min(40, Math.round(step.count ?? 14)));
  const rows = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + rnd() * 0.5, d = lerp(0.12, 0.72, rnd()) * r; return { x: Math.cos(a) * d, y: Math.sin(a) * d, tilt: Math.cos(a) * lerp(0.35, 0.8, rnd()), l: lerp(0.55, 1.15, rnd()) * (1.25 - d / r) * Math.min(1.7, r) , w: lerp(0.09, 0.17, rnd()) * Math.min(1.7, r), wait: (d / r) * 0.16 }; }).sort((p, q) => p.y - q.y);
  engine.actor({ life: dur, layer: 1, draw: (ctx, k) => {
    ctx.translate(at[0], at[1]);
    for (const s of rows) {
      const g = ease.back((k - s.wait) / 0.13), a = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
      if (g <= 0.02) continue;
      const L = s.l * g, tx = s.x + s.tilt * L * 0.6, ty = s.y - L, grad = ctx.createLinearGradient(s.x, s.y, tx, ty); grad.addColorStop(0, rgba(c, 0.55 * a)); grad.addColorStop(1, rgba(c2, 0.96 * a));
      ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(s.x - s.w, s.y); ctx.lineTo(lerp(s.x, tx, 0.72) - s.w * 0.75, lerp(s.y, ty, 0.72)); ctx.lineTo(tx, ty); ctx.lineTo(lerp(s.x, tx, 0.66) + s.w * 0.8, lerp(s.y, ty, 0.66)); ctx.lineTo(s.x + s.w, s.y); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 0.025; ctx.strokeStyle = rgba('#ffffff', 0.75 * a); ctx.stroke(); ctx.beginPath(); ctx.moveTo(s.x + s.w * 0.1, s.y); ctx.lineTo(tx, ty); ctx.stroke();
    }
  } });
  engine.actor({ life: dur * 0.8, layer: 2, draw: (ctx, k) => glow(ctx, at[0], at[1], r * 1.5, c, 0.4 * ease.hump(k, 0.1, 0.4)), end: () => burst(e, at, 'splitter', engine.amount(n), r * 1.1, { scale: 0.8 }) });
};
const risse: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, rnd } = e, n = Math.max(3, Math.min(16, Math.round(step.count ?? 8)));
  const lines: { pts: Vec[]; w: number; from: number }[] = [];
  for (let i = 0; i < n; i++) {
    let a = (i / n) * TAU + (rnd() - 0.5) * 0.6; const pts: Vec[] = [[0, 0]], L = r * lerp(0.65, 1.1, rnd()), seg = 11;
    for (let j = 1; j <= seg; j++) { a += (rnd() - 0.5) * 0.75; const p = pts[j - 1]; pts.push([p[0] + Math.cos(a) * (L / seg), p[1] + Math.sin(a) * (L / seg)]); if (rnd() < 0.28 && j > 2) { let b = a + (rnd() < 0.5 ? -1 : 1) * 0.9; const sub: Vec[] = [pts[j]]; for (let m = 1; m < 5; m++) { b += (rnd() - 0.5) * 0.7; sub.push([sub[m - 1][0] + Math.cos(b) * L * 0.07, sub[m - 1][1] + Math.sin(b) * L * 0.07]); } lines.push({ pts: sub, w: 0.5, from: j / seg }); } }
    lines.push({ pts, w: 1, from: 0 });
  }
  engine.actor({ life: dur, layer: 0, draw: (ctx, k, age) => {
    const g = ease.out(k / 0.32), a = ease.hump(k, 0.03, 0.35); ctx.translate(at[0], at[1]); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const l of lines) { const t = clamp01((g - l.from) / (1 - l.from || 1)), m = Math.max(1, Math.ceil(t * (l.pts.length - 1))), p = l.pts.slice(0, m + 1); if (t <= 0 || p.length < 2) continue; for (let j = 1; j < p.length; j++) { const w = l.w * (1 - (j / l.pts.length) * 0.75) * 0.2 * Math.min(1.8, 0.6 + r * 0.25); strokeLine(ctx, [p[j - 1], p[j]], w * 1.7, `rgba(6,3,8,${0.85 * a})`); strokeLine(ctx, [p[j - 1], p[j]], w * 0.62, rgba(c, 0.9 * a * (0.75 + 0.25 * Math.sin(age * 0.01 + j)))); } }
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 0.9, c, 0.45 * a);
  } });
  engine.emitter(dur * 0.45, 40, () => { const p = inside(e, at, r); burst(e, p, rnd() < 0.5 ? 'steine' : 'rauch', 1, 0.5, { c: '#4b3f52', c2: '#8d8096', scale: 0.9 }); });
};
const ranken: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, n = Math.max(3, Math.min(18, Math.round(step.count ?? 9))), dark = mix(c, '#0c1408', 0.55);
  const vines = Array.from({ length: n }, (_, i) => { const a0 = (i / n) * TAU + rnd() * 0.4, curl = (rnd() < 0.5 ? -1 : 1) * lerp(0.9, 2.3, rnd()), L = r * lerp(0.75, 1.08, rnd()); return { L, wait: rnd() * 0.12, pts: Array.from({ length: 25 }, (_, j) => { const t = j / 24, a = a0 + curl * t * t, d = L * Math.sin(t * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) ; return [Math.cos(a) * d + Math.sin(t * 9 + i) * 0.07, Math.sin(a) * d + Math.cos(t * 8 + i) * 0.07] as Vec; }) }; });
  engine.actor({ life: dur, layer: 1, draw: (ctx, k, age) => {
    ctx.translate(at[0], at[1]); ctx.lineCap = 'round'; const a = k > 0.82 ? (1 - k) / 0.18 : 1; ctx.globalAlpha = a;
    for (const v of vines) {
      const g = ease.inOut((k - v.wait) / 0.34), m = Math.floor(g * 24), W = 0.17 * Math.min(1.6, 0.6 + r * 0.2);
      for (let j = 1; j <= m; j++) { const w = W * (1 - (j / 25) * 0.82) * Math.min(1, (m - j + 1) / 4 + 0.25); strokeLine(ctx, [v.pts[j - 1], v.pts[j]], w * 1.55, dark); strokeLine(ctx, [v.pts[j - 1], v.pts[j]], w, c); }
      for (let j = 3; j <= m; j += 3) { const p = v.pts[j], q = v.pts[j - 1], ang = Math.atan2(p[1] - q[1], p[0] - q[0]), s = ease.back((m - j) / 5) * 0.23 * Math.min(1.5, 0.6 + r * 0.2); if (s <= 0) continue; for (const side of j % 2 ? [1] : [-1]) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang + side * (1.1 + Math.sin(age * 0.003 + j) * 0.1) + Math.PI / 2); ctx.translate(0, -s); ctx.fillStyle = j % 6 ? c2 : mix(c, c2, 0.5); symbol(ctx, 'leaf', s, 0); ctx.restore(); } }
    }
  }, end: () => burst(e, at, 'blaetter', engine.amount(26), r * 0.9) });
};
const wolke: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, rate = ((step.count ?? 40) / dur) * 1000;
  engine.emitter(dur * 0.78, rate, () => { const p = inside(e, at, r * 0.8), sz = Math.min(1.5, 0.5 + r * 0.3); engine.pool.spawn({ whirl: true, cx: at[0], cy: at[1], ang: Math.atan2(p[1] - at[1], p[0] - at[0]), rad: dist(p, at), w: lerp(0.12, 0.5, rnd()) * e.speed, pull: 0.18, vz: 0.12, life: engine.between(1100, 2100), s0: 0.55 * sz, s1: 1.25 * sz, c0: rnd() < 0.6 ? c : c2, c1: c, shape: 'puff', add: false, a: 0.55, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.9, seed: rnd() }); });
  if (step.form === 'blasen') engine.emitter(dur * 0.8, 16, () => { const p = inside(e, at, r * 0.85); engine.pool.spawn({ x: p[0], y: p[1], vz: 0.7, life: engine.between(500, 900), s0: 0.05, s1: 0.2, c0: c2, c1: c2, shape: 'glow', a: 0.9 }); });
  if (step.form === 'glut') engine.emitter(dur * 0.9, 22, () => { const p = inside(e, at, r); engine.pool.spawn({ x: p[0], y: p[1], vz: 1.1, turb: 1, life: engine.between(700, 1300), s0: 0.09, s1: 0.01, c0: '#ffd9a0', c1: '#ff7a2c', shape: 'hot', seed: rnd() }); });
};

// ------------------------------------------------------------------ magic
const motes: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e;
  engine.emitter(dur * 0.85, ((step.count ?? 40) / dur) * 1000, () => { const p = inside(e, at, r); engine.pool.spawn({ x: p[0], y: p[1], vz: engine.between(0.6, 2.2) * e.speed, turb: 0.9, life: engine.between(700, 1500), s0: lerp(0.07, 0.17, rnd()), s1: 0.01, c0: c2, c1: c, shape: 'hot', seed: rnd() }); });
};
const SYMBOL: Record<string, Shape> = { plus: 'plus', herz: 'heart', stern: 'star', schaedel: 'skull', feder: 'feather', rune: 'rune', note: 'note' };
const symbole: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, shape = SYMBOL[step.form ?? 'plus'] ?? 'plus', soft = shape === 'feather';
  engine.emitter(dur * 0.8, ((step.count ?? 14) / dur) * 1000, () => { const p = inside(e, at, r * 0.9), s = lerp(0.15, 0.31, rnd()); engine.pool.spawn({ x: p[0], y: p[1], vz: engine.between(0.9, 1.9) * e.speed, turb: soft ? 0.9 : 0.25, life: engine.between(900, 1500), s0: s, s1: s * 0.7, c0: c2, c1: c, shape, add: shape !== 'skull', seed: rnd(), vr: soft ? 1 : 0, rot: soft ? rnd() * TAU : (rnd() - 0.5) * 0.3 }); engine.pool.spawn({ x: p[0], y: p[1], vz: 1.4, life: 900, s0: s * 1.9, s1: s, c0: c, c1: c, shape: 'glow', a: 0.35 }); });
};
const sog: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2, rnd } = e;
  engine.emitter(dur * 0.8, (e.step.count ?? 60) / (dur / 1000), () => { const life = Math.min(dur, engine.between(350, 720)), rad = r * lerp(0.75, 1.2, rnd()); engine.pool.spawn({ whirl: true, cx: at[0], cy: at[1], ang: rnd() * TAU, rad, w: 3.4 * e.speed, pull: -rad / (life / 1000), life, x: at[0] + rad, y: at[1], s0: 0.17, s1: 0.05, c0: c, c1: c2, shape: 'hot', a: 0.95 }); });
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => { const g = ease.in(k); glow(ctx, at[0], at[1], r * 0.9 * g * (1 + Math.sin(age * 0.05) * 0.1), c, 0.9 * ease.hump(k, 0.2, 0.08), 'hot'); ring(ctx, at[0], at[1], r * (1 - ease.inOut(k)), r * 0.2, c, c2, 0.5 * k); } });
};
const runen: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, tips = Math.max(3, Math.min(9, Math.round(step.count ?? 6))), jump = tips > 4 ? 2 : 1, seeds = Array.from({ length: 18 }, () => rnd());
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
    const p = ease.inOut(k / 0.3), a = ease.hump(k, 0.06, 0.25) * (0.88 + 0.12 * Math.sin(age * 0.008)), t = age * 0.00045 * e.speed;
    ctx.translate(at[0], at[1]); glow(ctx, 0, 0, r * 1.35, c, 0.42 * a); ctx.lineCap = 'round';
    const line = (w: number, f: () => void) => { for (const [m, col, al] of [[3.6, c, 0.24], [1, mix(c, c2, 0.62), 0.98]] as [number, string, number][]) { ctx.lineWidth = w * m; ctx.strokeStyle = rgba(col, al * a); ctx.beginPath(); f(); ctx.stroke(); } };
    const W = 0.035 * Math.min(1.7, 0.6 + r * 0.25);
    line(W * 1.3, () => ctx.arc(0, 0, r, t - Math.PI / 2, t - Math.PI / 2 + TAU * p)); line(W, () => ctx.arc(0, 0, r * 0.8, -t * 2, -t * 2 - TAU * p, true)); line(W * 0.8, () => ctx.arc(0, 0, r * 0.36, t * 3, t * 3 + TAU * p));
    const v = (i: number) => { const ang = -t * 2 + (i / tips) * TAU - Math.PI / 2; return [Math.cos(ang) * r * 0.8, Math.sin(ang) * r * 0.8] as Vec; };
    line(W, () => { for (let i = 0; i < tips; i++) { const q = clamp01(p * tips - i), A = v(i), B = v(i + jump); if (q <= 0) continue; ctx.moveTo(A[0], A[1]); ctx.lineTo(lerp(A[0], B[0], q), lerp(A[1], B[1], q)); } });
    seeds.forEach((s, i) => { const q = ease.back(p * seeds.length * 0.6 - i * 0.5); if (q <= 0) return; ctx.save(); ctx.rotate(t * 1.4 + (i / seeds.length) * TAU); ctx.translate(0, -r * 0.9); ctx.strokeStyle = rgba(mix(c, c2, 0.75), a); symbol(ctx, 'rune', r * 0.062 * q, s); ctx.restore(); });
    for (let i = 0; i < tips; i++) { const A = v(i); glow(ctx, A[0], A[1], r * 0.17 * p, c2, 0.95 * a, 'hot'); }
  } });
  engine.emitter(dur * 0.75, 26, () => { const a = rnd() * TAU; engine.pool.spawn({ x: at[0] + Math.cos(a) * r, y: at[1] + Math.sin(a) * r, vz: engine.between(0.5, 1.7), life: engine.between(500, 1100), s0: 0.1, s1: 0.01, c0: c2, c1: c, shape: 'hot', turb: 0.4, seed: rnd() }); });
};
const portal: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2, rnd } = e, rx = 0.66;
  engine.actor({ life: dur, layer: 1, draw: (ctx, k, age) => {
    const o = k < 0.2 ? ease.back(k / 0.2) : k > 0.84 ? 1 - ease.in((k - 0.84) / 0.16) : 1; if (o <= 0.01) return;
    const y = at[1] - r * 0.35; ctx.translate(at[0], y); ctx.save(); ctx.scale(rx * o, k < 0.2 ? Math.min(1, o * 1.1) : o);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#05020c'); g.addColorStop(0.42, rgba(mix(c, '#06030f', 0.75), 0.98)); g.addColorStop(0.82, rgba(c, 0.88)); g.addColorStop(1, rgba(c2, 0.9)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let arm = 0; arm < 6; arm++) { const pts: Vec[] = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = (arm / 6) * TAU + t * 4.2 - age * 0.0032, q = r * (0.06 + 0.92 * t); pts.push([Math.cos(a) * q, Math.sin(a) * q]); } strokeLine(ctx, pts, r * 0.1, rgba(c, 0.32)); strokeLine(ctx, pts, r * 0.03, rgba(c2, 0.7)); }
    for (let i = 0; i < 16; i++) { const t = (i * 0.137 + age * 0.0004) % 1, a = i * 2.4 + t * 3; glow(ctx, Math.cos(a) * r * (1 - t) * 0.9, Math.sin(a) * r * (1 - t) * 0.9, 0.09, '#ffffff', Math.sin(Math.PI * t)); }
    const rim = (w: number, col: string, al: number, f: number) => { ctx.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU, q = r * (1 + 0.028 * Math.sin(a * 7 + age * 0.007 * f) + 0.02 * Math.sin(a * 11 - age * 0.009)); ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.lineWidth = w; ctx.strokeStyle = rgba(col, al); ctx.stroke(); };
    rim(r * 0.24, c, 0.22, 1); rim(r * 0.1, c, 0.6, -1); rim(r * 0.035, '#ffffff', 0.9, 1); ctx.restore(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, r * 1.9 * o, c, 0.42);
  } });
  engine.emitter(dur * 0.8, 70, () => { const a = rnd() * TAU, s = 1; engine.pool.spawn({ x: at[0] + Math.cos(a) * r * rx, y: at[1] - r * 0.35 + Math.sin(a) * r, vx: -Math.sin(a) * s * 2.6 + Math.cos(a) * 1.1, vy: Math.cos(a) * s * 2.6 + Math.sin(a) * 1.1, drag: 1.4, life: engine.between(300, 800), s0: 0.11, s1: 0.02, c0: '#ffffff', c1: c, shape: 'spark', stretch: 4, seed: rnd() }); });
};
const tornado: StepRunner = (e) => {
  const { engine, from, to, step, r, dur, c, c2, rnd } = e, rows = 26, H = Math.max(3.4, r * 2.3), moves = step.path && step.path !== 'punkt';
  const spot = (k: number): Vec => (moves ? flightPoint(from, to, step.path, ease.inOut(k / 0.8)) : [e.at[0] + Math.sin(k * 11) * 0.18 * r, e.at[1] + Math.cos(k * 8) * 0.12 * r]);
  engine.actor({ life: dur, layer: 1, draw: (ctx, k, age) => {
    const a = ease.hump(k, 0.14, 0.2), g = ease.out(k / 0.2), [x, y] = spot(k); ctx.lineCap = 'round';
    glow(ctx, x, y, r * 0.95, '#000000', 0.45 * a);
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1), w = r * (0.13 + 0.72 * t ** 1.5) * g, yy = y - H * t * g, sway = Math.sin(age * 0.0035 - t * 3.2) * 0.34 * t * r, spin = age * 0.011 * (1.4 - t * 0.6) + i * 1.7;
      ctx.lineWidth = (H / rows) * 1.7; ctx.strokeStyle = rgba(mix(c, '#000000', 0.42), 0.3 * a); ctx.beginPath(); ctx.ellipse(x + sway, yy, w, w * 0.3, 0, 0, TAU); ctx.stroke();
      for (const [o, col, al, lw] of [[0, c, 0.62, 0.85], [2.2, c2, 0.62, 0.3], [4.1, c2, 0.34, 0.5]] as [number, string, number, number][]) { ctx.lineWidth = (H / rows) * lw; ctx.strokeStyle = rgba(col, al * a); ctx.beginPath(); ctx.ellipse(x + sway, yy, w, w * 0.3, 0, spin + o, spin + o + 1.5); ctx.stroke(); }
    }
  } });
  engine.emitter(dur * 0.85, 46, (k) => { const [x, y] = spot(k), rock = rnd() < 0.35; engine.pool.spawn({ whirl: true, cx: x, cy: y - rnd() * H * 0.5, ang: rnd() * TAU, rad: r * lerp(0.3, 0.75, rnd()), w: lerp(6, 11, rnd()), pull: 0.35 * r, vz: engine.between(0.9, 2.6), life: engine.between(700, 1300), s0: rock ? 0.12 : 0.3, s1: rock ? 0.08 : 0.8, c0: rock ? mix(c, '#000000', 0.5) : c2, c1: c, shape: rock ? 'rock' : 'puff', add: false, a: rock ? 1 : 0.32, vr: 6, seed: rnd() }); });
};
const kuppel: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2, rnd } = e, hex: Vec[] = [], s = r * 0.2;
  for (let row = -7; row <= 7; row++) for (let col = -7; col <= 7; col++) { const x = col * s * 1.74 + (row & 1 ? s * 0.87 : 0), y = row * s * 1.5; if (Math.hypot(x, y) < r * 1.02) hex.push([x, y]); }
  engine.actor({ life: dur, layer: 2, draw: (ctx, k, age) => {
    const g = k < 0.16 ? ease.back(k / 0.16) : 1, a = ease.hump(k, 0.06, 0.22), sweep = ((age * 0.0011) % 1.7) * 2.6 - 1.4;
    ctx.translate(at[0], at[1]); ctx.scale(g, g);
    const f = ctx.createRadialGradient(-r * 0.25, -r * 0.35, r * 0.1, 0, 0, r); f.addColorStop(0, rgba(c2, 0.2 * a)); f.addColorStop(0.55, rgba(c, 0.09 * a)); f.addColorStop(0.9, rgba(c, 0.42 * a)); f.addColorStop(1, rgba(c2, 0.85 * a)); ctx.fillStyle = f; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    for (const [x, y] of hex) { const d = Math.hypot(x, y) / r, sh = Math.max(0, 1 - Math.abs((x + y) / r / 1.4 - sweep) * 2.6), al = (0.14 + 0.42 * d * d + 0.75 * sh) * a; ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU + Math.PI / 6, X = x + Math.cos(q) * s * 0.93, Y = y + Math.sin(q) * s * 0.93, m = Math.min(1, (r * 0.985) / (Math.hypot(X, Y) || 1)); ctx.lineTo(X * m, Y * m); } ctx.closePath(); if (sh > 0.05) { ctx.fillStyle = rgba(c, 0.32 * sh * a); ctx.fill(); } ctx.lineWidth = 0.028; ctx.strokeStyle = rgba(mix(c, c2, 0.5), al); ctx.stroke(); }
    ctx.lineWidth = 0.05; ctx.strokeStyle = rgba('#ffffff', 0.85 * a); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.lineWidth = 0.13; ctx.strokeStyle = rgba('#ffffff', 0.35 * a); ctx.beginPath(); ctx.arc(0, 0, r * 0.86, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke(); glow(ctx, 0, 0, r * 1.6, c, 0.24 * a);
  } });
  engine.emitter(dur * 0.8, 18, () => { const a = rnd() * TAU; engine.pool.spawn({ whirl: true, cx: at[0], cy: at[1], ang: a, rad: r, w: 1.1, life: 800, s0: 0.12, s1: 0.02, c0: '#ffffff', c1: c, shape: 'hot' }); });
};
const finsternis: StepRunner = (e) => {
  const { engine, at, r, dur, c, c2, rnd } = e;
  engine.actor({ life: dur, layer: 1, draw: (ctx, k, age) => {
    const g = ease.out(k / 0.28), a = ease.hump(k, 0.12, 0.24), R = r * g; if (R < 0.02) return;
    const f = ctx.createRadialGradient(at[0], at[1], 0, at[0], at[1], R * 1.1); f.addColorStop(0, `rgba(2,0,5,${0.97 * a})`); f.addColorStop(0.72, `rgba(4,1,9,${0.93 * a})`); f.addColorStop(0.9, rgba(mix(c, '#05020a', 0.75), 0.62 * a)); f.addColorStop(1, rgba(c, 0)); ctx.fillStyle = f; ctx.beginPath(); ctx.arc(at[0], at[1], R * 1.1, 0, TAU); ctx.fill();
    ctx.lineCap = 'round';
    for (let i = 0; i < 15; i++) { const b = (i / 15) * TAU + age * 0.00022, pts: Vec[] = []; for (let j = 0; j <= 9; j++) { const t = j / 9, q = R * (0.72 + 0.62 * t * (0.7 + 0.3 * Math.sin(age * 0.002 + i * 1.7))), w = b + Math.sin(t * 4 + age * 0.0028 + i) * 0.17 * t; pts.push([at[0] + Math.cos(w) * q, at[1] + Math.sin(w) * q]); } for (let j = 1; j < pts.length; j++) strokeLine(ctx, [pts[j - 1], pts[j]], 0.3 * (1 - j / 10) * Math.min(1.5, r * 0.4), `rgba(5,1,10,${0.88 * a})`); }
  } });
  engine.emitter(dur * 0.8, 34, () => { const a = rnd() * TAU; engine.pool.spawn({ whirl: true, cx: at[0], cy: at[1], ang: a, rad: r * lerp(0.85, 1.15, rnd()), w: 0.8, pull: -0.15 * r, life: engine.between(700, 1300), s0: 0.12, s1: 0.02, c0: c2, c1: c, shape: 'hot', a: 0.8 }); });
};
const geister: StepRunner = (e) => {
  const { engine, step, at, r, dur, c, c2, rnd } = e, n = Math.max(1, Math.min(9, Math.round(step.count ?? 4)));
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU + rnd(), turn = (rnd() < 0.5 ? -1 : 1) * lerp(1.6, 3.2, rnd()), top = lerp(1.5, 2.7, rnd()) * Math.min(1.5, 0.6 + r * 0.3), sz = lerp(0.24, 0.36, rnd()) * Math.min(1.5, 0.7 + r * 0.2);
    const pos = (t: number): Vec => { const a = a0 + turn * t, d = r * lerp(0.75, 0.25, t); return [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * 0.7 - top * ease.inOut(t)]; };
    const go = () => engine.actor({ life: dur * 0.8, layer: 2, draw: (ctx, k, age) => {
      const al = ease.hump(k, 0.15, 0.35), p = pos(k); ctx.lineCap = 'round';
      for (let j = 14; j > 0; j--) { const A = pos(Math.max(0, k - j * 0.018)), B = pos(Math.max(0, k - (j - 1) * 0.018)); strokeLine(ctx, [A, B], sz * 1.5 * (1 - j / 15), rgba(c, 0.28 * al)); strokeLine(ctx, [A, B], sz * 0.7 * (1 - j / 15), rgba(c2, 0.3 * al)); }
      glow(ctx, p[0], p[1], sz * 3, c, 0.6 * al); ctx.translate(p[0], p[1]); ctx.rotate(Math.sin(age * 0.006 + i) * 0.25); ctx.globalAlpha = al; ctx.fillStyle = c2; symbol(ctx, 'skull', sz, 0); ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(8,3,14,.9)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * sz * 0.32, -sz * 0.08, sz * 0.21, 0, TAU); ctx.fill(); } ctx.beginPath(); ctx.ellipse(0, sz * 0.62, sz * 0.14, sz * 0.24, 0, 0, TAU); ctx.fill();
    } });
    if (i) engine.actor({ life: 1 + i * dur * 0.2 / n, layer: 0, end: go }); else go();
  }
};

// ------------------------------------------------------------------ register
const ALL: FieldId[] = ['color', 'color2', 'size', 'count', 'speed', 'at', 'shake', 'sound'];
const without = (...f: FieldId[]) => ALL.filter((x) => !f.includes(x));
export const STEP_DEFS: StepDef[] = [
  { type: 'projektil', label: 'Geschoss', hint: 'Fliegt vom Zaubernden zum Ziel', group: 'Flug', fields: ['form', 'path', 'color', 'color2', 'size', 'count', 'shake', 'sound'], forms: [['kugel', 'Kugel'], ['stern', 'Stern'], ['splitter', 'Splitter'], ['tropfen', 'Tropfen'], ['schaedel', 'Schädel'], ['pfeil', 'Pfeil']], defaults: { duration: 520, size: 1, count: 1, path: 'gerade', color: '#ff8a3c', color2: '#fff1c9', form: 'kugel' }, run: projektil },
  { type: 'strahl', label: 'Strahl', hint: 'Durchgehender Strahl bis zum Ziel', group: 'Flug', fields: ['form', 'color', 'color2', 'size', 'shake', 'sound'], forms: [['energie', 'Energie'], ['frost', 'Frost']], defaults: { duration: 900, size: 1, color: '#d18cff', color2: '#f6e6ff', form: 'energie' }, run: strahl },
  { type: 'blitz', label: 'Blitz', hint: 'Zackt mit Ästen, flackert', group: 'Flug', fields: ['form', 'color', 'color2', 'size', 'count', 'shake', 'sound'], forms: [['linie', 'Von der Figur'], ['himmel', 'Vom Himmel']], defaults: { duration: 520, size: 1, count: 1, color: '#9db4ff', color2: '#ffffff', form: 'linie' }, run: blitz },
  { type: 'kette', label: 'Kettenblitz', hint: 'Springt vom Ziel weiter', group: 'Flug', fields: ['color', 'color2', 'size', 'count', 'shake', 'sound'], defaults: { duration: 1000, size: 3, count: 4, color: '#9db4ff', color2: '#ffffff' }, run: kette },
  { type: 'explosion', label: 'Feuerwolke', hint: 'Heiße Wolke, die zu Rauch wird', group: 'Einschlag', fields: ALL, defaults: { duration: 800, size: 2.4, count: 110, color: '#ff6a1f', color2: '#ffe9a8' }, run: explosion },
  { type: 'ausbruch', label: 'Ausbruch', hint: 'Teilchen fliegen auseinander', group: 'Einschlag', fields: ['form', ...ALL], forms: [['glut', 'Glut'], ['funken', 'Funken'], ['splitter', 'Splitter'], ['tropfen', 'Tropfen'], ['steine', 'Steine'], ['sterne', 'Sterne'], ['blaetter', 'Blätter'], ['rauch', 'Rauch']], defaults: { duration: 700, size: 1.6, count: 40, color: '#ff8a3c', color2: '#fff1c9', form: 'glut' }, run: ausbruch },
  { type: 'schockwelle', label: 'Schockwelle', hint: 'Ringe, die sich ausbreiten', group: 'Einschlag', fields: without('speed'), defaults: { duration: 620, size: 3, count: 1, color: '#ffb066', color2: '#ffffff' }, run: schockwelle },
  { type: 'hagel', label: 'Hagel', hint: 'Fällt von oben und schlägt ein', group: 'Einschlag', fields: ['form', ...without('speed')], forms: [['eis', 'Eis'], ['feuer', 'Feuer'], ['stein', 'Stein']], defaults: { duration: 1400, size: 2.6, count: 40, color: '#8fd8ff', color2: '#f2fbff', form: 'eis' }, run: hagel },
  { type: 'hieb', label: 'Hieb', hint: 'Klingenbogen am Ziel', group: 'Einschlag', fields: without('speed'), defaults: { duration: 420, size: 1.2, count: 1, color: '#c9c2d6', color2: '#ffffff' }, run: hieb },
  { type: 'gebiss', label: 'Gebiss', hint: 'Zähne schnappen zu', group: 'Einschlag', fields: without('count', 'speed'), defaults: { duration: 760, size: 1, color: '#fff4dc', color2: '#a63a48' }, run: gebiss },
  { type: 'leuchten', label: 'Leuchten', hint: 'Heller Schein', group: 'Licht', fields: without('count', 'speed'), defaults: { duration: 800, size: 2, color: '#ffc27a', color2: '#ffffff' }, run: leuchten },
  { type: 'strahlen', label: 'Strahlenkranz', hint: 'Lichtstrahlen in alle Richtungen', group: 'Licht', fields: without('speed'), defaults: { duration: 1400, size: 2.2, count: 14, color: '#ffe08a', color2: '#fffbe9' }, run: strahlen },
  { type: 'saeule', label: 'Lichtsäule', hint: 'Fällt senkrecht vom Himmel', group: 'Licht', fields: without('count', 'speed'), defaults: { duration: 1500, size: 1.3, color: '#ffe08a', color2: '#fffbe9' }, run: saeule },
  { type: 'boden', label: 'Spur am Boden', hint: 'Bleibt liegen und verblasst', group: 'Boden', fields: ['form', ...without('count', 'speed')], forms: [['brand', 'Brandfleck'], ['frost', 'Reif'], ['pfuetze', 'Pfütze']], defaults: { duration: 2600, size: 1.8, color: '#ff6a1f', color2: '#ffffff', form: 'brand' }, run: boden },
  { type: 'flammen', label: 'Flammen', hint: 'Der Boden brennt', group: 'Boden', fields: ALL, defaults: { duration: 1800, size: 1.6, count: 40, color: '#ff5a1a', color2: '#ffd77a' }, run: flammen },
  { type: 'kristalle', label: 'Kristalle', hint: 'Wachsen aus dem Boden', group: 'Boden', fields: without('speed'), defaults: { duration: 1600, size: 1.3, count: 14, color: '#6cc4f5', color2: '#f2fbff' }, run: kristalle },
  { type: 'risse', label: 'Risse', hint: 'Der Boden bricht auf', group: 'Boden', fields: without('color2', 'speed'), defaults: { duration: 2000, size: 3, count: 8, color: '#ff8a3c' }, run: risse },
  { type: 'ranken', label: 'Ranken', hint: 'Wachsen, greifen, verwelken', group: 'Boden', fields: without('speed'), defaults: { duration: 2400, size: 2, count: 9, color: '#4d8a35', color2: '#9ad75f' }, run: ranken },
  { type: 'wolke', label: 'Wolke', hint: 'Rauch oder Gas, das stehen bleibt', group: 'Boden', fields: ['form', ...ALL], forms: [['ruhig', 'Ruhig'], ['blasen', 'Mit Blasen'], ['glut', 'Mit Glut']], defaults: { duration: 2400, size: 2, count: 60, color: '#6e6a78', color2: '#a6a1b2', form: 'ruhig' }, run: wolke },
  { type: 'runen', label: 'Runenkreis', hint: 'Zeichnet sich und dreht sich', group: 'Magie', fields: ALL, defaults: { duration: 2400, size: 2, count: 6, color: '#b48cff', color2: '#fff3ff' }, run: runen },
  { type: 'portal', label: 'Portal', hint: 'Öffnet sich als wirbelnder Riss', group: 'Magie', fields: without('count', 'speed'), defaults: { duration: 2600, size: 1.5, color: '#7a5cff', color2: '#c9f2ff' }, run: portal },
  { type: 'sog', label: 'Sog', hint: 'Sammelt Kraft in einem Punkt', group: 'Magie', fields: ALL, defaults: { duration: 700, size: 1.6, count: 60, color: '#d18cff', color2: '#ffffff' }, run: sog },
  { type: 'kuppel', label: 'Schutzkuppel', hint: 'Wabenschild um das Ziel', group: 'Magie', fields: without('count', 'speed'), defaults: { duration: 2000, size: 1.2, color: '#79b8ff', color2: '#eaf5ff' }, run: kuppel },
  { type: 'tornado', label: 'Wirbelsturm', hint: 'Trichter mit Trümmern', group: 'Magie', fields: ['path', ...without('count', 'speed')], defaults: { duration: 2600, size: 1.6, color: '#8f8a9e', color2: '#e6e1ee', path: 'punkt' }, run: tornado },
  { type: 'finsternis', label: 'Finsternis', hint: 'Schluckt alles Licht', group: 'Magie', fields: without('count', 'speed'), defaults: { duration: 2600, size: 3, color: '#5a3d8f', color2: '#c39bff' }, run: finsternis },
  { type: 'geister', label: 'Geister', hint: 'Seelen steigen auf', group: 'Magie', fields: without('speed'), defaults: { duration: 1900, size: 1.3, count: 4, color: '#7de0b0', color2: '#e4fff2' }, run: geister },
  { type: 'symbole', label: 'Symbole', hint: 'Zeichen steigen auf', group: 'Magie', fields: ['form', ...ALL], forms: [['plus', 'Plus'], ['herz', 'Herz'], ['stern', 'Stern'], ['feder', 'Feder'], ['schaedel', 'Schädel'], ['rune', 'Rune'], ['note', 'Note']], defaults: { duration: 1200, size: 1, count: 14, color: '#74d39a', color2: '#eafff2', form: 'plus' }, run: symbole },
  { type: 'funkeln', label: 'Funkeln', hint: 'Lichtpunkte steigen auf', group: 'Magie', fields: ALL, defaults: { duration: 1400, size: 1.4, count: 50, color: '#ffc27a', color2: '#fff6e0' }, run: motes },
];
for (const d of STEP_DEFS) RUNNERS[d.type] = d.run;
export const stepDef = (type: string) => STEP_DEFS.find((d) => d.type === type);
export const newStep = (type: string, patch: Partial<Step> = {}): Step => ({ type, delay: 0, ...(stepDef(type)?.defaults ?? {}), ...patch });
