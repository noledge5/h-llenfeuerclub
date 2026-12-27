import { LOOPS } from './catalog';
import { Bench, Chance, type Generator, type Kit, pick, rnd } from './bench';
import { BELL, BLADE, COIN, FX, brassNote, knock, throat } from './effects';

/** Ambience layers: a recorded or synthesised bed plus single events at random times and places. */
type Build = (b: Bench, out: AudioNode, hall: AudioNode) => Chance[];

const VOWELS = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840], [440, 1020], [660, 1720]] as const;
/** People talking so far away that no word is understood: saw voices through jumping formants, in phrases with pauses. */
class Talkers {
  private v: { osc: OscillatorNode; f1: BiquadFilterNode; f2: BiquadFilterNode; g: GainNode; t: number; left: number; base: number; loud: number }[] = [];
  constructor(b: Bench, out: AudioNode, count: number, loud: number, bright = 1) {
    for (let i = 0; i < count; i++) {
      const p = b.pan(-0.85 + (1.7 * (i + 0.5)) / count, out), g = b.gain(0, p), f1 = b.filter('bandpass', 500, 4.5, g), f2 = b.filter('bandpass', 1500, 6, b.gain(0.45 * bright, g)), osc = b.ctx.createOscillator();
      osc.type = 'sawtooth'; osc.connect(f1); osc.connect(f2); b.live.add(osc); osc.start(0);
      this.v.push({ osc, f1, f2, g, t: rnd(1.5), left: 0, base: i % 3 === 2 ? rnd(175, 235) : rnd(88, 140), loud: loud * rnd(0.55, 1) });
    }
  }
  run(from: number, to: number) {
    for (const v of this.v) {
      if (v.t < from - 3) v.t = from;
      while (v.t < to) {
        if (v.left <= 0) { v.left = Math.floor(rnd(4, 15)); v.t += rnd(0.25, 2.6); continue; }
        const d = rnd(0.11, 0.25), [a, c] = pick(VOWELS), high = 1 + 0.16 * Math.sin(v.left * 0.7) + rnd(-0.05, 0.05);
        v.osc.frequency.setTargetAtTime(v.base * high * (v.left < 2 ? 0.86 : 1), v.t, 0.04); v.f1.frequency.setTargetAtTime(a, v.t, 0.025); v.f2.frequency.setTargetAtTime(c, v.t, 0.03);
        v.g.gain.setTargetAtTime(v.loud * rnd(0.5, 1), v.t, 0.022); v.g.gain.setTargetAtTime(v.loud * 0.08, v.t + d * 0.62, 0.035); v.t += d; v.left--;
        if (v.left <= 0) v.g.gain.setTargetAtTime(0, v.t, 0.05);
      }
    }
  }
}
const talkers = new WeakMap<Bench, Talkers[]>();
const talk = (b: Bench, out: AudioNode, count: number, loud: number, bright?: number) => { const l = talkers.get(b) ?? []; l.push(new Talkers(b, out, count, loud, bright)); talkers.set(b, l); };

const laugh = (b: Bench, out: AudioNode, t: number) => {
  const f = pick([128, 150, 220, 262]), n = Math.floor(rnd(4, 8)), p = b.pan(rnd(-0.8, 0.8), out), peak = rnd(0.05, 0.11);
  for (let i = 0; i < n; i++) { const x = t + i * rnd(0.15, 0.18), f1 = b.filter('bandpass', 760, 3.5, p), ff = f * (1.22 - i * 0.045); b.tone({ type: 'sawtooth', f: ff, f2: ff * 0.86, t: x, a: 0.02, d: 0.11, peak: peak * (1 - i * 0.07) * 2.4, dest: f1 }); b.noise({ f: 1300, q: 1, t: x, a: 0.015, d: 0.07, peak: peak * 0.7, dest: p }); }
};
const mug = (b: Bench, out: AudioNode, t: number) => { const p = b.pan(rnd(-0.8, 0.8), out); if (Math.random() < 0.6) { const f = rnd(1900, 3300), l = rnd(0.03, 0.075); b.modal(p, t, f, [[1, 1, 0.3], [2.4, 0.6, 0.16], [3.9, 0.3, 0.08]], l); if (Math.random() < 0.6) b.modal(p, t + rnd(0.03, 0.14), f * rnd(1.06, 1.22), [[1, 1, 0.26], [2.4, 0.5, 0.12]], l * 0.8); } else { b.tone({ f: 170, f2: 82, t, a: 0.002, d: 0.1, peak: 0.16, dest: p }); b.noise({ f: 700, t, a: 0.001, d: 0.05, peak: 0.16, dest: p }); } };
const drip = (b: Bench, out: AudioNode, t: number, peak = 0.16) => { const f = rnd(850, 2100), p = b.pan(rnd(-0.8, 0.8), out); b.tone({ f: f * 0.55, f2: f, t, a: 0.004, d: 0.07, peak, dest: p }); b.tone({ f, f2: f * 0.8, t: t + 0.05, a: 0.004, d: 0.13, peak: peak * 0.55, dest: p }); if (Math.random() < 0.3) b.tone({ f: f * 0.7, f2: f * 1.2, t: t + rnd(0.16, 0.3), a: 0.003, d: 0.06, peak: peak * 0.4, dest: p }); };
const crackle = (b: Bench, out: AudioNode, t: number, peak: number) => { const n = Math.random() < 0.18 ? 5 : 1; for (let i = 0; i < n; i++) b.noise({ f: rnd(900, 4800), q: rnd(3, 8), t: t + i * rnd(0.012, 0.05), a: 0.001, d: rnd(0.012, 0.06), peak: peak * rnd(0.3, 1), white: true, dest: out }); };

const BIRDS: ((b: Bench, out: AudioNode, t: number) => void)[] = [
  (b, o, t) => { const f = rnd(3300, 4700), n = Math.floor(rnd(5, 12)), s = rnd(0.06, 0.1); for (let i = 0; i < n; i++) b.tone({ f: f * rnd(0.97, 1.03), f2: f * 0.76, t: t + i * s, a: 0.008, d: s * 0.62, peak: 0.055, dest: o }); },
  (b, o, t) => { let x = t; const f = rnd(1800, 2500); for (const m of [1, 1.26, 0.94, 1.12, 1.5].slice(0, Math.floor(rnd(3, 6)))) { const d = rnd(0.1, 0.26); b.tone({ f: f * m, f2: f * m * rnd(0.86, 1.18), t: x, a: 0.025, h: d * 0.4, d: d * 0.6, peak: 0.065, vib: [rnd(14, 26), f * 0.02], dest: o }); x += d + rnd(0.04, 0.12); } },
  (b, o, t) => { for (const x of [0, 0.62, 1.24].slice(0, Math.floor(rnd(2, 4)))) for (const [f, d] of [[698, 0], [554, 0.24]]) { b.tone({ f, t: t + x * 1.6 + d, a: 0.03, h: 0.06, d: 0.12, peak: 0.075, dest: o }); } },
  (b, o, t) => { const f = rnd(5000, 6100); for (let i = 0; i < 3; i++) b.tone({ f, f2: f * 1.14, t: t + i * 0.2, a: 0.01, d: 0.1, peak: 0.035, dest: o }); },
  (b, o, t) => { for (let i = 0; i < 13; i++) knock(b, o, t + i * 0.052, 1150, 0.075 * Math.sin(((i + 2) / 16) * Math.PI)); },
];
const bird = (b: Bench, out: AudioNode, hall: AudioNode, t: number) => { const p = b.pan(rnd(-0.95, 0.95), out), l = rnd(0.35, 1), g = b.gain(l, p); b.gain(l * 0.5, hall); pick(BIRDS)(b, g, t); g.connect(hall); };
const owl = (b: Bench, hall: AudioNode, t: number) => { const f = rnd(330, 390); for (const [d, h, l] of [[0, 0.12, 0.7], [0.55, 0.06, 0.55], [0.78, 0.5, 1]] as const) { b.tone({ f: f * 0.96, f2: f * 0.9, t: t + d, a: 0.07, h, d: 0.22, peak: 0.17 * l, dest: hall }); b.noise({ f: f * 2, q: 3, t: t + d, a: 0.07, h, d: 0.2, peak: 0.045 * l, dest: hall }); } };
const thunder = (b: Bench, out: AudioNode, hall: AudioNode, t: number) => { const p = b.pan(rnd(-0.7, 0.7), out), g = b.gain(rnd(0.35, 0.95), p), buf = b.k.shots.thunder; g.connect(hall); if (buf) b.sample(g, t, buf, 1, rnd(0.72, 1.08)); else FX.donner.play(b, g, t); };
const gull = (b: Bench, out: AudioNode, t: number) => { const p = b.pan(rnd(-0.9, 0.9), out), f = rnd(1050, 1450), n = Math.floor(rnd(2, 6)); for (let i = 0; i < n; i++) { b.tone({ type: 'triangle', f: f * 0.8, f2: f * (i % 2 ? 1.05 : 1.24), t: t + i * 0.34, a: 0.05, d: 0.2, peak: 0.05, vib: [32, 40], dest: p }); } };
const steps = (b: Bench, out: AudioNode, t: number, n: number, gap: number, peak: number) => { const from = rnd(-0.8, 0.8), dir = rnd(-0.8, 0.8); for (let i = 0; i < n; i++) { const p = b.pan(from + ((dir - from) * i) / n, out), x = t + i * gap; b.tone({ f: 112, f2: 60, t: x, a: 0.003, d: 0.08, peak, dest: p }); b.noise({ f: 1500, q: 0.8, t: x, a: 0.002, d: 0.04, peak: peak * 0.6, dest: p }); } };
const chain = (b: Bench, out: AudioNode, t: number) => { const p = b.pan(rnd(-0.7, 0.7), out), n = Math.floor(rnd(6, 15)); let x = t; for (let i = 0; i < n; i++) { b.modal(p, x, rnd(1350, 2700), COIN, rnd(0.025, 0.07)); x += rnd(0.03, 0.12); } };
const WAR = [1, 0, 0, 0.5, 0, 0, 0.8, 0, 0.6, 0.6, 0, 0.5, 0, 0, 0, 0];

const BUILD: Record<string, Build> = {
  taverne: (b, out, hall) => {
    const room = b.gain(1, out); room.connect(b.gain(0.4, hall)); talk(b, room, 9, 0.3); b.bed(out, { f: 480, q: 0.5, gain: 0.16, swell: [0.06, 0.4] }); b.bed(out, { type: 'lowpass', f: 210, gain: 0.12 });
    return [new Chance(0.7, 4.2, (t) => mug(b, room, t)), new Chance(7, 19, (t) => laugh(b, room, t)), new Chance(13, 34, (t) => { b.noise({ f: 340, fMid: 520, f2: 300, q: 5, t, a: 0.12, d: 0.3, peak: 0.24, dest: room }); }), new Chance(0.12, 0.8, (t) => crackle(b, out, t, 0.05))];
  },
  stadt: (b, out, hall) => {
    const far = b.gain(1, out); far.connect(b.gain(0.3, hall)); talk(b, far, 8, 0.2, 1.4); b.bed(out, { f: 620, q: 0.4, gain: 0.2, swell: [0.045, 0.35] });
    const call = (t: number) => { const p = b.pan(rnd(-0.8, 0.8), far), f = rnd(165, 245), [a, c] = pick(VOWELS), n = Math.floor(rnd(2, 4)), x1 = b.filter('bandpass', a, 5, p), x2 = b.filter('bandpass', c, 7, b.gain(0.5, p)); for (let i = 0; i < n; i++) for (const d of [x1, x2]) b.tone({ type: 'sawtooth', f: f * (i ? 1.2 : 1), f2: f * (i === n - 1 ? 0.82 : 1.1), t: t + i * 0.3, a: 0.05, h: i === n - 1 ? 0.35 : 0.08, d: 0.16, peak: 0.26, dest: d }); };
    return [new Chance(5, 15, call), new Chance(9, 24, (t) => { const p = b.pan(rnd(-0.8, 0.8), far); for (let i = 0; i < 6; i++) { b.modal(p, t + i * 0.52, 1240, BLADE, 0.05); knock(b, p, t + i * 0.52, 800, 0.1); } }), new Chance(8, 22, (t) => { const n = 12, s = rnd(-0.9, 0.9); for (let i = 0; i < n; i++) knock(b, b.pan(s * (1 - (2 * i) / n), out), t + i * 0.2 + (i % 2) * 0.035, i % 2 ? 640 : 820, 0.11 * Math.sin(((i + 1) / (n + 1)) * Math.PI)); }),
      new Chance(32, 70, (t) => { for (let i = 0; i < 3; i++) b.modal(hall, t + i * 1.7, 392, BELL, 0.04); }), new Chance(10, 28, (t) => laugh(b, far, t)), new Chance(12, 30, (t) => bird(b, out, hall, t))];
  },
  wald: (b, out, hall) => {
    if (b.k.loops.wind) b.loop(out, b.k.loops.wind, 0.42); else b.bed(out, { f: 480, q: 0.6, gain: 0.3, lfo: [0.07, 190], swell: [0.05, 0.4] });
    b.bed(out, { type: 'highpass', f: 3600, gain: 0.05, swell: [0.09, 0.7] });
    return [new Chance(0.5, 3.2, (t) => bird(b, out, hall, t)), new Chance(2.5, 8, (t) => bird(b, out, hall, t)), new Chance(12, 34, (t) => { for (let i = 0; i < 3; i++) b.noise({ f: rnd(1600, 3200), q: 2, t: t + i * rnd(0.05, 0.16), a: 0.004, d: 0.05, peak: 0.16, white: true, dest: b.pan(0.5, out) }); })];
  },
  nacht: (b, out, hall) => {
    if (b.k.loops.wind) b.loop(out, b.k.loops.wind, 0.2); else b.bed(out, { f: 340, gain: 0.14, lfo: [0.05, 110], swell: [0.04, 0.4] });
    const cricket = (f: number, p: number, l: number) => { const d = b.pan(p, out); return (t: number) => { for (let i = 0; i < 4; i++) b.tone({ f, t: t + i * 0.036, a: 0.006, h: 0.009, d: 0.014, peak: l, dest: d }); }; };
    return [new Chance(0.44, 0.52, cricket(4350, -0.6, 0.05)), new Chance(0.6, 0.78, cricket(4780, 0.55, 0.036)), new Chance(0.9, 1.5, cricket(3980, 0.1, 0.025)), new Chance(12, 30, (t) => owl(b, hall, t)), new Chance(14, 40, (t) => { for (let i = 0; i < 4; i++) b.noise({ f: rnd(900, 2400), q: 2, t: t + i * 0.11, a: 0.01, d: 0.06, peak: 0.09, dest: b.pan(rnd(-0.8, 0.8), out) }); }), new Chance(38, 90, (t) => { b.tone({ f: 392, f2: 520, t, a: 0.7, h: 0.6, d: 1.1, peak: 0.045, vib: [4, 7], dest: hall }); })];
  },
  wind: (b, out) => { if (b.k.loops.wind) b.loop(out, b.k.loops.wind, 1); else { b.bed(out, { f: 520, q: 0.9, gain: 0.55, rate: 0.8, lfo: [0.11, 270], swell: [0.07, 0.55] }); b.bed(out, { f: 1250, q: 5, gain: 0.1, lfo: [0.053, 420], swell: [0.09, 0.9] }); } return [new Chance(6, 17, (t) => b.noise({ f: 380, fMid: 950, f2: 330, q: 1.6, t, a: rnd(1.2, 2.4), d: rnd(1.6, 3.4), peak: 0.32, dest: out }))]; },
  regen: (b, out) => { if (b.k.loops.rain) b.loop(out, b.k.loops.rain, 1); else { b.bed(out, { type: 'highpass', f: 1500, gain: 0.32, rate: 1.4 }); b.bed(out, { type: 'lowpass', f: 330, gain: 0.3, rate: 0.6 }); } return [new Chance(0.05, 0.4, (t) => b.tone({ f: rnd(1400, 3200), f2: rnd(900, 1500), t, a: 0.001, d: 0.028, peak: rnd(0.012, 0.045), dest: b.pan(rnd(-1, 1), out) }))]; },
  gewitter: (b, out, hall) => { if (b.k.loops.rain) b.loop(out, b.k.loops.rain, 0.95); b.bed(out, { type: 'highpass', f: 1300, gain: 0.17, rate: 1.3, swell: [0.06, 0.4] }); b.bed(out, { f: 430, q: 0.9, gain: 0.32, lfo: [0.13, 210], swell: [0.08, 0.6] }); return [new Chance(8, 22, (t) => thunder(b, out, hall, t), 0.4)]; },
  meer: (b, out) => {
    b.bed(out, { type: 'lowpass', f: 260, gain: 0.32, rate: 0.7, swell: [0.09, 0.4] }); b.bed(out, { type: 'highpass', f: 2400, gain: 0.04, swell: [0.11, 0.7] });
    const wave = (t: number) => { const p = b.pan(rnd(-0.5, 0.5), out), up = rnd(1.8, 3), l = rnd(0.6, 1); b.noise({ type: 'lowpass', f: 260, fMid: 1500, f2: 320, t, a: up, d: rnd(2.8, 4.4), peak: 0.62 * l, dest: p }); b.noise({ type: 'highpass', f: 1500, fMid: 2600, f2: 4600, q: 0.4, t: t + up * 0.72, a: 0.7, d: rnd(2.2, 3.6), peak: 0.15 * l, dest: p }); };
    return [new Chance(3.6, 6.6, wave, 0.1), new Chance(8, 26, (t) => gull(b, out, t)), new Chance(6, 16, (t) => { b.noise({ f: 260, fMid: 330, f2: 230, q: 9, t, a: 0.3, d: 0.6, peak: 0.42, dest: b.pan(0.4, out) }); })];
  },
  hoehle: (b, out, hall) => {
    if (b.k.loops.drops) b.loop(out, b.k.loops.drops, 0.9); b.bed(out, { type: 'bandpass', f: 118, q: 5, gain: 0.62, rate: 0.6, lfo: [0.05, 26], swell: [0.045, 0.45] }); b.bed(out, { f: 620, q: 3, gain: 0.035, swell: [0.07, 0.8] });
    for (const [f, g] of [[55, 0.075], [55.4, 0.075], [82.6, 0.035]]) { const o = b.ctx.createOscillator(); o.frequency.value = f; o.connect(b.gain(g, out)); b.live.add(o); o.start(0); }
    return [new Chance(0.7, 3.6, (t) => drip(b, hall, t, b.k.loops.drops ? 0.09 : 0.24)), new Chance(16, 42, (t) => { let x = t; for (let i = 0; i < 6; i++) { knock(b, hall, x, rnd(500, 1100), 0.24 * 0.8 ** i); x += rnd(0.07, 0.25); } }), new Chance(22, 55, (t) => b.tone({ f: 98, f2: 73, t, a: 1.6, h: 0.8, d: 2.6, peak: 0.11, dest: hall }))];
  },
  verlies: (b, out, hall) => {
    b.bed(out, { type: 'bandpass', f: 175, q: 2.4, gain: 0.5, rate: 0.7, lfo: [0.06, 60], swell: [0.05, 0.6] }); b.bed(out, { f: 940, q: 8, gain: 0.05, lfo: [0.043, 210], swell: [0.07, 0.9] });
    return [new Chance(1.4, 5.6, (t) => drip(b, hall, t, 0.17)), new Chance(8, 24, (t) => chain(b, hall, t)), new Chance(14, 38, (t) => steps(b, hall, t, Math.floor(rnd(5, 10)), rnd(0.5, 0.68), 0.26)), new Chance(26, 60, (t) => { const [a, c] = VOWELS[4], d = b.filter('bandpass', a, 5, hall), e = b.filter('bandpass', c, 6, hall); for (const x of [d, e]) b.tone({ type: 'sawtooth', f: 118, f2: 82, t, a: 0.6, h: 0.5, d: 1.4, peak: 0.2, vib: [4.4, 3], dest: x }); }),
      new Chance(30, 75, (t) => { b.tone({ f: 88, f2: 40, t, a: 0.004, d: 0.8, peak: 0.5, dest: hall }); b.modal(hall, t, 410, BLADE, 0.09); }), new Chance(0.1, 0.7, (t) => crackle(b, out, t, 0.05))];
  },
  feuer: (b, out) => { if (b.k.loops.fire) b.loop(out, b.k.loops.fire, 1); else { b.bed(out, { type: 'lowpass', f: 330, gain: 0.42, rate: 0.8, lfo: [0.31, 90], swell: [0.4, 0.3] }); b.bed(out, { f: 900, q: 0.6, gain: 0.07, swell: [0.7, 0.5] }); } return b.k.loops.fire ? [] : [new Chance(0.03, 0.5, (t) => crackle(b, out, t, 0.42)), new Chance(4, 13, (t) => { b.noise({ type: 'lowpass', f: 700, f2: 180, t, a: 0.05, d: 0.6, peak: 0.36, dest: out }); })]; },
  schlachtfeld: (b, out, hall) => {
    const far = b.filter('lowpass', 2600, 0.5, out); far.connect(b.gain(0.5, hall)); talk(b, far, 6, 0.2, 1.2); b.bed(out, { f: 560, q: 0.6, gain: 0.26, lfo: [0.09, 160], swell: [0.08, 0.6] });
    let step = 0;
    return [new Chance(0.178, 0.1781, (t) => { const v = WAR[step++ % 16]; if (v) { b.tone({ f: 92, f2: 44, t, a: 0.004, d: 0.4, peak: 0.34 * v, dest: far }); b.noise({ type: 'lowpass', f: 420, t, a: 0.002, d: 0.1, peak: 0.24 * v, dest: far }); } }), new Chance(0.35, 2.4, (t) => { const p = b.pan(rnd(-0.9, 0.9), far), f = rnd(1300, 2500), l = rnd(0.02, 0.07); b.modal(p, t, f, BLADE, l); b.noise({ type: 'highpass', f: 3000, t, a: 0.001, d: 0.03, peak: l * 2.5, white: true, dest: p }); if (Math.random() < 0.4) b.modal(p, t + rnd(0.12, 0.3), f * rnd(0.85, 1.2), BLADE, l * 0.8); }),
      new Chance(4, 12, (t) => { const n = 7; for (let i = 0; i < n; i++) b.tone({ type: 'sawtooth', f: rnd(130, 260), f2: rnd(120, 180), t: t + rnd(0.3), a: 0.25, h: 0.5, d: 0.8, peak: 0.1, dest: b.filter('bandpass', rnd(550, 1100), 3, b.pan(rnd(-0.9, 0.9), far)) }); }), new Chance(18, 42, (t) => { brassNote(b, hall, t, 146.8, 0.5, 0.2); brassNote(b, hall, t + 0.62, 220, 1.3, 0.22); }), new Chance(5, 15, (t) => { const p = b.pan(rnd(-0.8, 0.8), far); for (let i = 0; i < 5; i++) b.noise({ f: 2600, f2: 1100, q: 4, t: t + rnd(0.5), a: 0.06, d: 0.25, peak: 0.13, white: true, dest: p }); }), new Chance(24, 60, (t) => throat(b, far, t, 1.2, 105, 0.12))];
  },
  magisch: (b, out, hall) => {
    if (b.k.loops.hum) b.loop(out, b.k.loops.hum, 1); else for (const [f, g] of [[110, 0.09], [110.6, 0.09], [165, 0.05], [220.8, 0.035]]) { const o = b.ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(b.gain(g, out)); b.live.add(o); o.start(0); }
    const scale = [523.3, 587.3, 740, 784, 987.8, 1174.7, 1480];
    return [new Chance(0.9, 3.8, (t) => { const f = pick(scale), p = b.pan(rnd(-0.9, 0.9), hall); b.tone({ f, t, a: 0.02, d: 1.8, peak: rnd(0.03, 0.075), dest: p }); b.tone({ f: f * 2.01, t, a: 0.01, d: 0.8, peak: 0.018, dest: p }); }), new Chance(9, 24, (t) => b.noise({ f: 2200, fMid: 5200, f2: 1800, q: 5, t, a: 1.3, d: 1.9, peak: 0.075, white: true, dest: b.pan(rnd(-0.7, 0.7), hall) }))];
  },
};
export const HAS_AMBIENCE = (id: string) => id in BUILD;
/** recordings an ambience needs, names in public/klang/ton */
export const ambienceFiles = (id: string): string[] => ({ wald: ['wind'], nacht: ['wind'], gewitter: ['rain', 'thunder'] } as Record<string, string[]>)[id] ?? (LOOPS[id] ? [LOOPS[id]] : []);
/** brings every layer to about the same loudness at fader 1 */
const LEVEL: Record<string, [synth: number, recorded: number]> = {
  taverne: [1.3, 1.3], stadt: [1.5, 1.5], wald: [1.2, 1.7], nacht: [1.8, 2.2], wind: [0.8, 0.9], regen: [0.6, 1.5], gewitter: [0.9, 0.6], meer: [0.7, 0.7], hoehle: [0.7, 0.7], verlies: [1.3, 1.3], feuer: [0.6, 1.5], schlachtfeld: [1, 1], magisch: [0.75, 1.2],
};
export function makeAmbience(k: Kit, id: string, out: AudioNode): Generator {
  const b = new Bench(k), level = b.gain((LEVEL[id] ?? [1, 1])[ambienceFiles(id).some((f) => k.loops[f]) ? 1 : 0], out), hall = b.hall(0.9, level), events = (BUILD[id] ?? BUILD.wind)(b, level, hall), people = talkers.get(b) ?? [];
  return { schedule: (from, to) => { for (const e of events) e.run(from, to); for (const p of people) p.run(from, to); }, stop: () => { b.stop(); try { level.disconnect(); } catch { /* gone */ } } };
}
