/** Preview pictures: the arena that loops an effect and the small tiles of the wall. */
import { useEffect, useRef, useState } from 'react';
import type { EffectData } from '@/core/types';
import { type Camera, type Ctx, effectLength, Engine, glow, QUALITY, rng, TAU, type Vec } from './engine';
import { fit, useQuality, useReducedMotion } from './layer';

const floors = new Map<string, HTMLCanvasElement>();
/** Dark flagstones, painted once per size. */
function floor(w: number, h: number, cam: Camera): HTMLCanvasElement {
  const key = `${w}x${h}@${cam.zoom.toFixed(1)}`, old = floors.get(key);
  if (old) return old;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!, r = rng(42), z = cam.zoom, ox = -((cam.x % 1) + 1) * z, oy = -((cam.y % 1) + 1) * z;
  g.fillStyle = '#17121f'; g.fillRect(0, 0, w, h);
  for (let y = oy; y < h; y += z) for (let x = ox; x < w; x += z) {
    const l = 15 + r() * 8; g.fillStyle = `hsl(${262 + r() * 18} ${15 + r() * 9}% ${l}%)`; g.beginPath(); g.roundRect(x + z * 0.025, y + z * 0.025, z * 0.95, z * 0.95, z * 0.07); g.fill();
    g.fillStyle = 'rgba(255,240,220,.045)'; g.fillRect(x + z * 0.05, y + z * 0.03, z * 0.9, z * 0.03);
    if (r() < 0.3) { g.strokeStyle = 'rgba(5,2,10,.55)'; g.lineWidth = 1; g.beginPath(); let px = x + r() * z, py = y + r() * z; g.moveTo(px, py); for (let i = 0; i < 4; i++) { px += (r() - 0.5) * z * 0.5; py += (r() - 0.5) * z * 0.5; g.lineTo(px, py); } g.stroke(); }
  }
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, Math.max(w, h) * 0.62); v.addColorStop(0, 'rgba(8,4,14,0)'); v.addColorStop(1, 'rgba(8,4,14,.88)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  if (floors.size > 12) floors.clear();
  floors.set(key, c);
  return c;
}
/** Two playing pieces: a mage and a horned brute. */
function piece(ctx: Ctx, [x, y]: Vec, foe: boolean) {
  const c = foe ? '#f0585c' : '#8fb6ff';
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0.05, 0.14, 0.72, '#000000', 0.8);
  ctx.fillStyle = '#120d1c'; ctx.beginPath(); ctx.arc(0, 0, 0.46, 0, TAU); ctx.fill(); ctx.lineWidth = 0.07; ctx.strokeStyle = c; ctx.stroke(); ctx.lineWidth = 0.02; ctx.strokeStyle = '#e5bd68'; ctx.beginPath(); ctx.arc(0, 0, 0.51, 0, TAU); ctx.stroke();
  ctx.fillStyle = c; ctx.beginPath();
  if (foe) { ctx.moveTo(-0.3, -0.3); ctx.quadraticCurveTo(-0.2, -0.05, -0.12, -0.12); ctx.lineTo(0.12, -0.12); ctx.quadraticCurveTo(0.2, -0.05, 0.3, -0.3); ctx.quadraticCurveTo(0.34, 0, 0.2, 0.08); ctx.lineTo(0.12, 0.3); ctx.lineTo(-0.12, 0.3); ctx.lineTo(-0.2, 0.08); ctx.quadraticCurveTo(-0.34, 0, -0.3, -0.3); }
  else { ctx.moveTo(0.03, -0.36); ctx.lineTo(0.16, -0.04); ctx.lineTo(0.32, 0.02); ctx.lineTo(-0.32, 0.02); ctx.lineTo(-0.16, -0.04); ctx.closePath(); ctx.moveTo(-0.2, 0.07); ctx.lineTo(0.2, 0.07); ctx.lineTo(0.28, 0.32); ctx.lineTo(-0.28, 0.32); }
  ctx.closePath(); ctx.fill();
  if (foe) { ctx.fillStyle = '#120d1c'; ctx.beginPath(); ctx.arc(-0.09, 0.05, 0.04, 0, TAU); ctx.arc(0.09, 0.05, 0.04, 0, TAU); ctx.fill(); }
  ctx.restore();
}

export interface ArenaProps { data: EffectData; playing: boolean; rate: number; /** new number = from the start */ take: number; onTime?: (ms: number) => void }
export function Arena({ data, playing, rate, take, onTime }: ArenaProps) {
  const canvas = useRef<HTMLCanvasElement>(null), quality = useQuality(), reduced = useReducedMotion();
  const live = useRef({ playing, rate, onTime }); live.current = { playing, rate, onTime };
  const key = JSON.stringify(data.steps) + data.radius;
  useEffect(() => {
    const c = canvas.current!, ctx = c.getContext('2d')!;
    let shake = 0, raf = 0, last = performance.now(), t = 0, seen = true;
    const make = () => new Engine({ quality, reduced, seed: 5, onShake: (p) => { shake = p; } });
    let engine = make();
    const span = effectLength(data, 1100), quiet = { ...data, sound: undefined };
    const cells = Math.max(6.4, Math.min(11, (data.radius ?? 1.5) * 2.1 + 1.4));
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!seen || (QUALITY[quality].fps < 60 && now - last < 30)) return;
      const W = c.clientWidth, H = c.clientHeight, zoom = H / cells, wide = W / zoom, to: Vec = [wide * (wide > 9 ? 0.63 : 0.66), cells * 0.55], from: Vec = [Math.max(1, to[0] - Math.min(6, wide * 0.44)), cells * 0.6];
      if (!t) { engine = make(); engine.play(quiet, { from, to }); t = 0.001; }
      const ms = Math.min(50, now - last) * live.current.rate; last = now;
      if (live.current.playing) { engine.step(ms); t += ms; live.current.onTime?.(t); shake *= Math.exp(-ms / 130); }
      const dpr = fit(c, W, H, quality), cam = { x: 0, y: 0, zoom };
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(floor(c.width, c.height, { ...cam, zoom: zoom * dpr }), Math.sin(t * 0.09) * shake * 0.5, Math.cos(t * 0.11) * shake * 0.5);
      ctx.setTransform(zoom * dpr, 0, 0, zoom * dpr, 0, 0); piece(ctx, from, false); piece(ctx, to, true);
      engine.draw(ctx, { x: Math.sin(t * 0.09) * shake * -0.006, y: 0, zoom }, dpr);
      if (t > span) t = 0;
    };
    raf = requestAnimationFrame(loop);
    const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting; last = performance.now(); }); io.observe(c);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [key, quality, reduced, take]);
  return <canvas ref={canvas} className="fx-arena" role="img" aria-label="Vorschau: Der Effekt läuft zwischen zwei Figuren in einer Schleife" />;
}

/** Moment with the most going on, for the still picture. */
export function bestMoment(d: Pick<EffectData, 'steps'>): number {
  let best = 0, at = 300;
  for (let t = 100; t < effectLength(d, 0); t += 50) { const v = d.steps.reduce((n, s) => { const a = t - (s.delay ?? 0), l = Math.min(s.duration ?? 600, 1100); return n + (a > 90 && a < l * 0.8 ? Math.sqrt(s.size ?? 1) * (s.type === 'projektil' ? 0.7 : 1) : 0); }, 0); if (v > best + 0.01) { best = v; at = t; } }
  return at + 60;
}
const jobs: (() => void)[] = [];
let busy = false;
/** One still picture per frame, so the wall never blocks. */
function later(job: () => void) { jobs.push(job); if (busy) return; busy = true; const next = () => { const j = jobs.shift(); if (!j) { busy = false; return; } j(); setTimeout(next, 0); }; setTimeout(next, 30); }

function paintTile(c: HTMLCanvasElement, engine: Engine, d: EffectData) {
  const W = c.clientWidth, H = c.clientHeight, ctx = c.getContext('2d')!;
  if (!W || !H) return;
  const dpr = fit(c, W, H, 'mittel'), cells = Math.max(3.4, (d.radius ?? 1.5) * 2.5), zoom = H / cells, wide = W / zoom;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
  const g = ctx.createRadialGradient(c.width / 2, c.height * 0.55, 0, c.width / 2, c.height * 0.55, c.width * 0.7); g.addColorStop(0, '#2a2238'); g.addColorStop(1, '#0d0915'); ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  engine.draw(ctx, { x: -wide / 2, y: -cells * 0.55, zoom }, dpr);
}
/** Still picture; plays only while `active`. */
export function Tile({ data, active }: { data: EffectData; active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), [seen, setSeen] = useState(false), reduced = useReducedMotion();
  const key = JSON.stringify(data.steps) + data.radius;
  useEffect(() => { const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '200px' }); io.observe(canvas.current!); return () => io.disconnect(); }, []);
  useEffect(() => {
    if (!seen) return;
    const c = canvas.current!, make = () => { const e = new Engine({ quality: 'hoch', seed: 9 }); e.play({ ...data, sound: undefined }, { from: [-Math.max(2.2, (data.radius ?? 1.5) * 1.5), 0.4], to: [0, 0] }); return e; };
    if (!active || reduced) { let gone = false; later(() => { if (gone) return; const e = make(), end = bestMoment(data); for (let t = 0; t < end; t += 33) e.step(33); paintTile(c, e, data); }); return () => { gone = true; }; }
    let raf = 0, last = performance.now(), t = 0, e = make();
    const loop = (now: number) => { raf = requestAnimationFrame(loop); const ms = Math.min(50, now - last); last = now; t += ms; e.step(ms); paintTile(c, e, data); if (t > effectLength(data, 500)) { t = 0; e = make(); } };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [seen, active, key, reduced]);
  return <canvas ref={canvas} aria-hidden />;
}
