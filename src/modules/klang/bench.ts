/**
 * Workbench of the synthesiser: small building blocks on any BaseAudioContext, so the same code plays live and renders
 * offline in the tests. A Bench remembers its sources and can stop them all.
 */
export interface Kit { ctx: BaseAudioContext; pink: AudioBuffer; white: AudioBuffer; ir: AudioBuffer; shots: Record<string, AudioBuffer | undefined>; loops: Record<string, AudioBuffer | undefined> }
export interface Generator { /** plan everything that starts in [from, to) */ schedule: (from: number, to: number) => void; stop: () => void }

export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const SILENT = 0.0001;

export function makeKit(ctx: BaseAudioContext): Kit {
  const sr = ctx.sampleRate;
  const pink = ctx.createBuffer(2, sr * 5, sr), white = ctx.createBuffer(1, sr * 2, sr);
  const m = Math.floor(sr * 0.05), over = new Float32Array(sr * 5 + m);
  for (let c = 0; c < 2; c++) {
    const d = pink.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < over.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; over[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18; }
    d.set(over.subarray(0, d.length)); // what would follow the end is mixed into the start: no tick and no dip at the loop point
    for (let i = 0; i < m; i++) { const x = ((i / m) * Math.PI) / 2; d[i] = d[i] * Math.sin(x) + over[d.length + i] * Math.cos(x); }
  }
  const w = white.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
  const len = Math.floor(sr * 2.6), ir = ctx.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) { // hall: early reflections, then a tail that gets darker
    const d = ir.getChannelData(c); let lp = 0;
    for (let i = 0; i < len; i++) { const x = i / len, n = (Math.random() * 2 - 1) * (1 - x) ** 3.2, k = 0.75 - 0.6 * x; lp += (n - lp) * k; d[i] = i < sr * 0.012 ? 0 : lp; }
    for (let r = 0; r < 7; r++) d[Math.floor(sr * (0.013 + 0.011 * r + rnd(0.006)))] += (0.55 - r * 0.06) * (r % 2 ? -1 : 1);
  }
  return { ctx, pink, white, ir, shots: {}, loops: {} };
}

export interface Shape { t: number; /** attack */ a?: number; /** hold */ h?: number; /** decay */ d: number; peak: number; dest: AudioNode }
export class Bench {
  readonly live = new Set<AudioScheduledSourceNode>();
  private strings = new Map<string, AudioBuffer>();
  constructor(readonly k: Kit) {}
  get ctx() { return this.k.ctx; }
  gain(v: number, dest: AudioNode) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }
  filter(type: BiquadFilterType, f: number, q: number, dest: AudioNode) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(dest); return n; }
  pan(p: number, dest: AudioNode) { const n = this.ctx.createStereoPanner(); n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(dest); return n; }
  /** hall send: what goes in comes out of `dest` with reverb */
  hall(amount: number, dest: AudioNode) { const c = this.ctx.createConvolver(); c.buffer = this.k.ir; const g = this.gain(amount, dest); c.connect(g); return c; }
  drive(amount: number, dest: AudioNode) { const s = this.ctx.createWaveShaper(), c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(amount * x) / Math.tanh(amount); } s.curve = c; s.oversample = '2x'; s.connect(dest); return s; }
  run(src: AudioScheduledSourceNode, t: number, end?: number, last?: AudioNode) {
    this.live.add(src); src.onended = () => { this.live.delete(src); try { src.disconnect(); last?.disconnect(); } catch { /* gone */ } };
    src.start(Math.max(0, t)); if (end !== undefined) src.stop(Math.max(0, end)); return src;
  }
  env(p: AudioParam, { t, a = 0.005, h = 0, d, peak }: Omit<Shape, 'dest'>) {
    p.setValueAtTime(SILENT, Math.max(0, t)); p.exponentialRampToValueAtTime(Math.max(SILENT * 2, peak), t + a); if (h) p.setValueAtTime(Math.max(SILENT * 2, peak), t + a + h); p.exponentialRampToValueAtTime(SILENT, t + a + h + d);
    return t + a + h + d;
  }
  tone(o: Shape & { f: number; f2?: number; type?: OscillatorType; detune?: number; vib?: [number, number] }) {
    const x = this.ctx.createOscillator(), g = this.ctx.createGain(); x.type = o.type ?? 'sine'; x.detune.value = o.detune ?? 0;
    const end = this.env(g.gain, o); x.frequency.setValueAtTime(o.f, Math.max(0, o.t)); if (o.f2) x.frequency.exponentialRampToValueAtTime(o.f2, end);
    if (o.vib) { const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = o.vib[0]; lg.gain.setValueAtTime(0, Math.max(0, o.t)); lg.gain.linearRampToValueAtTime(o.vib[1], o.t + Math.min(0.5, (end - o.t) / 2)); l.connect(lg); lg.connect(x.frequency); this.run(l, o.t, end + 0.02, lg); }
    x.connect(g); g.connect(o.dest); this.run(x, o.t, end + 0.02, g); return x;
  }
  noise(o: Shape & { type?: BiquadFilterType; f: number; f2?: number; fMid?: number; q?: number; rate?: number; white?: boolean }) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = o.white ? this.k.white : this.k.pink; s.loop = true; s.playbackRate.value = o.rate ?? 1; f.type = o.type ?? 'bandpass'; f.Q.value = o.q ?? 0.8;
    const end = this.env(g.gain, o), t = Math.max(0, o.t); f.frequency.setValueAtTime(o.f, t);
    if (o.fMid) f.frequency.exponentialRampToValueAtTime(o.fMid, t + (end - t) * 0.45); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, end);
    s.connect(f); f.connect(g); g.connect(o.dest); this.live.add(s); s.onended = () => { this.live.delete(s); try { g.disconnect(); } catch { /* gone */ } }; s.start(t, rnd(o.white ? 1.5 : 4)); s.stop(end + 0.02);
  }
  /** struck body: bell, blade, coin, glass. Partials: ratio, level, seconds. */
  modal(dest: AudioNode, t: number, f: number, partials: readonly (readonly [number, number, number])[], peak: number) {
    for (const [r, l, d] of partials) if (f * r < 15000) this.tone({ f: f * r, t, a: 0.0015, d, peak: peak * l, dest });
  }
  sample(dest: AudioNode, t: number, buf: AudioBuffer, gain = 1, rate = 1, offset = 0) {
    const s = this.ctx.createBufferSource(), g = this.gain(gain, dest); s.buffer = buf; s.playbackRate.value = rate; s.connect(g); this.live.add(s); s.onended = () => { this.live.delete(s); try { g.disconnect(); } catch { /* gone */ } }; s.start(Math.max(0, t), offset); return s;
  }
  /** endless filtered noise with a slow swell */
  bed(dest: AudioNode, o: { type?: BiquadFilterType; f: number; q?: number; gain: number; rate?: number; lfo?: [number, number]; swell?: [number, number] }) {
    const s = this.ctx.createBufferSource(), g = this.gain(o.gain, dest), f = this.filter(o.type ?? 'bandpass', o.f, o.q ?? 0.7, g);
    s.buffer = this.k.pink; s.loop = true; s.playbackRate.value = o.rate ?? 1; s.connect(f); this.live.add(s); s.start(0, rnd(4));
    const lfo = (rate: number, depth: number, p: AudioParam) => { const l = this.ctx.createOscillator(), lg = this.ctx.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg); lg.connect(p); this.live.add(l); l.start(); };
    if (o.lfo) lfo(o.lfo[0], o.lfo[1], f.frequency); if (o.swell) lfo(o.swell[0], o.gain * o.swell[1], g.gain);
    return g;
  }
  loop(dest: AudioNode, buf: AudioBuffer, gain = 1) { const s = this.ctx.createBufferSource(), g = this.gain(gain, dest); s.buffer = buf; s.loop = true; s.connect(g); this.live.add(s); s.start(0, rnd(buf.duration)); return g; }
  /** Karplus-Strong string, cached per pitch and colour */
  string(midi: number, soft: number, seconds: number): AudioBuffer {
    const key = `${midi}|${soft}|${seconds}`, hit = this.strings.get(key); if (hit) return hit;
    const sr = this.ctx.sampleRate, len = Math.floor(sr * seconds), f = hz(midi), n = Math.max(2, Math.round(sr / f)), b = this.ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    let prev = 0, peak = 0; for (let i = 0; i < n; i++) { prev = prev * soft + (Math.random() * 2 - 1) * (1 - soft); d[i] = prev; }
    let mean = 0; for (let i = 0; i < n; i++) mean += d[i] / n; for (let i = 0; i < n; i++) d[i] -= mean;
    const decay = Math.min(0.9995, 0.996 + 0.0028 * Math.min(1, 220 / f)) ** (f > 700 ? 2 : 1);
    for (let i = n; i < len; i++) d[i] = decay * 0.5 * (d[i - n] + (i - n + 1 < i ? d[i - n + 1] : d[i - n]));
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i])); const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < len; i++) d[i] = (d[i] / (peak || 1)) * (i > len - fade ? (len - i) / fade : 1);
    this.strings.set(key, b); return b;
  }
  pluck(dest: AudioNode, t: number, midi: number, vel: number, o: { soft?: number; seconds?: number; bright?: number } = {}) {
    const s = this.ctx.createBufferSource(), g = this.gain(vel, dest), f = this.filter('lowpass', (o.bright ?? 2800) * (0.6 + 0.6 * Math.min(1, vel * 2)), 0.4, g); s.buffer = this.string(midi, o.soft ?? 0.55, o.seconds ?? 2.4);
    s.connect(f); this.live.add(s); s.onended = () => { this.live.delete(s); try { g.disconnect(); } catch { /* gone */ } }; s.start(Math.max(0, t));
  }
  stop() { for (const s of this.live) { try { s.onended = null; s.stop(); s.disconnect(); } catch { /* never started */ } } this.live.clear(); }
}

/** Events at random distances. */
export class Chance {
  private next = -1;
  constructor(private min: number, private max: number, private fire: (t: number) => void, private first = rnd(0.2, 1)) {}
  run(from: number, to: number) {
    if (this.next < 0) this.next = from + this.min * this.first * 0.6;
    if (this.next < from - 5) this.next = from + rnd(this.min) * 0.3; // the tab slept
    while (this.next < to) { this.fire(Math.max(from, this.next)); this.next += rnd(this.min, this.max); }
  }
}
