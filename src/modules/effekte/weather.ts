/** Weather over the map: one field of drops, flakes or leaves in screen pixels that moves along with the camera. */
import { boltPath, type Camera, type Ctx, glow, lerp, paintBolt, type Quality, QUALITY, rng, sprite, symbol, TAU, type Vec } from './engine';

export const WEATHER_KINDS = ['wolkig', 'regen', 'gewitter', 'schnee', 'nebel', 'sturm', 'asche', 'laub'] as const;
interface Bit { x: number; y: number; /** 0 far … 1 near */ d: number; s: number; v: number; seed: number; glow?: boolean }
interface Splash { x: number; y: number; age: number; r: number }
const DENSITY: Record<string, number> = { regen: 230, gewitter: 330, schnee: 260, nebel: 15, wolkig: 7, sturm: 260, asche: 150, laub: 46 };
const LEAF = ['#c8642a', '#d99a3a', '#a63a2c', '#8a7a34', '#e0b050'];
const mod = (a: number, n: number) => ((a % n) + n) % n;

export class WeatherField {
  bits: Bit[] = [];
  splashes: Splash[] = [];
  time = 0;
  /** brightness of the flash, 0…1 */
  flash = 0;
  private bolt: { paths: Vec[][]; at: number } | null = null;
  private next = 1400;
  private open = 0;
  private rnd: () => number;
  constructor(public kind: string, public w: number, public h: number, quality: Quality = 'hoch', intensity = 1, seed = Math.floor(Math.random() * 1e9)) {
    this.rnd = rng(seed);
    const r = this.rnd, big = kind === 'nebel' || kind === 'wolkig', area = Math.min(2.2, Math.max(0.35, (w * h) / 1_200_000));
    const n = Math.round((DENSITY[kind] ?? 0) * area * intensity * (big ? Math.max(0.6, QUALITY[quality].amount) : QUALITY[quality].amount));
    this.bits = Array.from({ length: n }, () => ({ x: r(), y: r(), d: r(), s: r(), v: r(), seed: r(), glow: kind === 'asche' && r() < 0.3 }));
  }
  /** size of the repeating tile */
  private get tw() { return this.w + 400; }
  private get th() { return this.h + 400; }
  step(ms: number) {
    this.time += ms;
    const dt = ms / 1000, t = this.time / 1000;
    for (const b of this.bits) {
      let vx = 0, vy = 0;
      switch (this.kind) {
        case 'regen': vy = lerp(760, 1300, b.d); vx = -vy * 0.13; break;
        case 'gewitter': vy = lerp(950, 1600, b.d); vx = -vy * 0.26; break;
        case 'schnee': vy = lerp(26, 92, b.d); vx = Math.sin(t * 0.8 + b.seed * TAU) * 26 - 14; break;
        case 'nebel': vx = lerp(9, 30, b.v); vy = Math.sin(t * 0.2 + b.seed * TAU) * 5; break;
        case 'wolkig': vx = lerp(12, 22, b.v); vy = 5; break;
        case 'sturm': vx = lerp(620, 1400, b.d); vy = Math.sin(t * 2 + b.seed * TAU) * 90 + 40; break;
        case 'asche': vy = b.glow ? -lerp(18, 60, b.v) : lerp(16, 52, b.d); vx = Math.sin(t * 0.7 + b.seed * TAU) * 24 + 8; break;
        case 'laub': vy = lerp(36, 84, b.v); vx = 46 + Math.sin(t * 1.3 + b.seed * TAU) * 60; break;
      }
      b.x = mod(b.x + (vx * dt) / this.tw, 1); b.y = mod(b.y + (vy * dt) / this.th, 1);
    }
    if (this.kind === 'regen' || this.kind === 'gewitter') {
      this.open += this.bits.length * 0.55 * dt;
      while (this.open > 1) { this.open--; if (this.splashes.length < 160) this.splashes.push({ x: this.rnd() * this.tw, y: this.rnd() * this.th, age: 0, r: lerp(4, 10, this.rnd()) }); }
      for (const s of this.splashes) s.age += ms;
      this.splashes = this.splashes.filter((s) => s.age < 340);
    }
    if (this.kind === 'gewitter') {
      this.next -= ms;
      this.flash *= Math.exp(-dt * 6.5);
      if (this.bolt && this.time - this.bolt.at > 420) this.bolt = null;
      // a second, weaker flicker right after the bolt; never faster than three flashes a second
      if (this.next <= 0) {
        const x = lerp(0.12, 0.88, this.rnd()) * this.w, main = !this.bolt && this.rnd() < 0.8;
        if (main) this.bolt = { paths: boltPath([x, -20], [x + lerp(-160, 160, this.rnd()), this.h * lerp(0.45, 0.85, this.rnd())], this.rnd, 0.13, 6), at: this.time };
        this.flash = main ? 1 : 0.5;
        this.next = main && this.rnd() < 0.5 ? 380 : lerp(3200, 8500, this.rnd());
      }
    }
  }
  draw(ctx: Ctx, cam: Camera) {
    const { w, h, tw, th, kind, time } = this, sx = cam.x * cam.zoom, sy = cam.y * cam.zoom;
    const at = (b: { x: number; y: number }, depth: number): Vec => [mod(b.x * tw - sx * depth, tw) - 200, mod(b.y * th - sy * depth, th) - 200];
    const veil = (c: string) => { ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); };
    ctx.save(); ctx.lineCap = 'round';
    switch (kind) {
      case 'regen': case 'gewitter': {
        const storm = kind === 'gewitter';
        veil(storm ? 'rgba(14,16,40,.34)' : 'rgba(24,34,58,.2)');
        for (const s of this.splashes) { const k = s.age / 340, [x, y] = at({ x: s.x / tw, y: s.y / th }, 1); ctx.globalAlpha = 0.5 * (1 - k); ctx.strokeStyle = '#cfe2ff'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(x, y, s.r * k + 1, (s.r * k + 1) * 0.5, 0, 0, TAU); ctx.stroke(); if (k < 0.5) { ctx.fillStyle = '#e6f0ff'; ctx.fillRect(x - 3 - 6 * k, y - 7 * k - 1, 1.6, 1.6); ctx.fillRect(x + 2 + 6 * k, y - 8 * k - 1, 1.6, 1.6); } }
        // three strokes instead of one per drop
        for (let l = 0; l < 3; l++) { ctx.globalAlpha = [0.26, 0.4, 0.58][l]; ctx.strokeStyle = '#c6dcff'; ctx.lineWidth = [0.8, 1.2, 1.8][l]; ctx.beginPath(); for (const b of this.bits) { if (Math.min(2, Math.floor(b.d * 3)) !== l) continue; const [x, y] = at(b, 1 + b.d * 0.3), L = lerp(13, 36, b.d); ctx.moveTo(x, y); ctx.lineTo(x + L * (storm ? 0.26 : 0.13), y - L); } ctx.stroke(); }
        ctx.globalAlpha = 1;
        if (this.flash > 0.01) veil(`rgba(206,218,255,${0.34 * this.flash})`);
        if (this.bolt) { ctx.globalCompositeOperation = 'lighter'; ctx.save(); const k = (time - this.bolt.at) / 420; paintBolt(ctx, this.bolt.paths, '#a9b8ff', (1 - k) * (Math.sin(time * 0.09) > -0.3 ? 1 : 0.4), 26); ctx.restore(); const end = this.bolt.paths[0][this.bolt.paths[0].length - 1]; glow(ctx, end[0], end[1], 190, '#a9b8ff', 0.7 * (1 - k)); }
        break;
      }
      case 'schnee':
        veil('rgba(190,214,240,.09)');
        for (const b of this.bits) { const [x, y] = at(b, 0.9 + b.d * 0.4), r = lerp(1.6, 6.5, b.d * b.d) * lerp(0.8, 1.2, b.s); glow(ctx, x, y, r * 1.7, '#ffffff', lerp(0.55, 0.95, b.d)); }
        break;
      case 'nebel': {
        veil('rgba(176,184,204,.13)');
        const s = sprite('puff', '#c4cada'); if (!s) break;
        for (const b of this.bits) { const [x, y] = at(b, 1), r = lerp(230, 430, b.s); ctx.globalAlpha = lerp(0.24, 0.42, b.d) * (0.8 + 0.2 * Math.sin(time * 0.0004 + b.seed * TAU)); ctx.drawImage(s, x - r, y - r * 0.62, r * 2, r * 1.24); }
        break;
      }
      case 'wolkig': {
        const s = sprite('puff', '#070512'); if (!s) break;
        for (const b of this.bits) { const [x, y] = at(b, 1), r = lerp(240, 420, b.s); ctx.globalAlpha = 0.34; ctx.drawImage(s, x - r, y - r * 0.6, r * 2, r * 1.2); }
        break;
      }
      case 'sturm': {
        veil('rgba(176,124,62,.24)');
        const s = sprite('puff', '#c79a5e');
        if (s) for (let i = 0; i < Math.min(16, this.bits.length); i++) { const b = this.bits[i], [x, y] = at(b, 1), r = lerp(170, 330, b.s); ctx.globalAlpha = 0.34; ctx.drawImage(s, x - r * 1.5, y - r * 0.5, r * 3, r); }
        for (let l = 0; l < 2; l++) { ctx.globalAlpha = l ? 0.62 : 0.34; ctx.strokeStyle = l ? '#f3d29b' : '#d7aa6c'; ctx.lineWidth = l ? 1.7 : 1; ctx.beginPath(); for (const b of this.bits) { if ((b.d > 0.6 ? 1 : 0) !== l) continue; const [x, y] = at(b, 1 + b.d * 0.4), L = lerp(16, 62, b.d); ctx.moveTo(x, y); ctx.lineTo(x - L, y - L * 0.08); } ctx.stroke(); }
        break;
      }
      case 'asche':
        veil('rgba(58,22,18,.2)');
        for (const b of this.bits) if (!b.glow) { const [x, y] = at(b, 0.9 + b.d * 0.4), r = lerp(1.5, 4.4, b.d); ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.0009 * (b.seed - 0.5) * 4 + b.seed * TAU); ctx.globalAlpha = 0.72; ctx.fillStyle = b.s > 0.5 ? '#a89c9c' : '#575058'; ctx.fillRect(-r, -r * 0.45, r * 2, r * 0.9); ctx.restore(); }
        ctx.globalCompositeOperation = 'lighter';
        for (const b of this.bits) if (b.glow) { const [x, y] = at(b, 1.1), f = 0.6 + 0.4 * Math.sin(time * 0.006 + b.seed * 40); glow(ctx, x, y, lerp(5, 11, b.s), '#ff7a2c', f, 'hot'); }
        break;
      case 'laub':
        for (const b of this.bits) { const [x, y] = at(b, 1 + b.d * 0.3), s = lerp(6, 13, b.d); ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.0016 * (b.seed > 0.5 ? 1 : -1) + b.seed * TAU); ctx.scale(Math.cos(time * 0.003 + b.seed * 20), 1); ctx.globalAlpha = 0.95; ctx.fillStyle = LEAF[Math.floor(b.s * LEAF.length) % LEAF.length]; symbol(ctx, 'leaf', s, 0); ctx.restore(); }
        break;
    }
    ctx.restore();
  }
}
/** 'sand', 'sandsturm', 'laubfall' and 'embers' are welcome too. */
export const weatherKind = (k: string) => (/sand/.test(k) ? 'sturm' : /laub|blaetter/.test(k) ? 'laub' : /glut|asche/.test(k) ? 'asche' : k);
