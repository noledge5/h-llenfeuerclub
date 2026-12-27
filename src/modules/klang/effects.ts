import { SHOTS } from './catalog';
import { type Bench, pick, rnd } from './bench';

/** The 20 effects. Each draws itself at time t into `out`; `wet` is how much hall it gets. */
interface Fx { wet: number; play: (b: Bench, out: AudioNode, t: number) => void; /** gain that brings it to the common loudness */ level?: number }
const BLADE = [[1, 1, 0.9], [1.47, 0.7, 0.7], [2.09, 0.55, 0.5], [2.56, 0.4, 0.4], [3.39, 0.3, 0.28]] as const;
const COIN = [[1, 1, 0.5], [1.59, 0.6, 0.34], [2.33, 0.4, 0.2]] as const;
const GLASS = [[1, 1, 0.55], [2.32, 0.5, 0.3], [4.25, 0.25, 0.12]] as const;
const BELL = [[0.5, 0.5, 5.5], [1, 1, 4.2], [1.19, 0.6, 3.2], [1.5, 0.4, 2.6], [2, 0.55, 2.2], [2.74, 0.3, 1.5], [3.76, 0.2, 0.9], [5.4, 0.12, 0.5]] as const;

const boom = (b: Bench, out: AudioNode, t: number, peak = 0.9, d = 1.2) => { b.tone({ f: 105, f2: 27, t, a: 0.006, d, peak, dest: out }); b.noise({ type: 'lowpass', f: 1500, f2: 90, t, a: 0.004, d: d * 1.15, peak: peak * 0.95, rate: 0.6, dest: out }); };
const knock = (b: Bench, out: AudioNode, t: number, f: number, peak: number) => { b.noise({ f, q: 3, t, a: 0.001, d: 0.045, peak: peak * 1.6, white: true, dest: out }); b.tone({ f: f * 0.32, f2: f * 0.22, t, a: 0.001, d: 0.06, peak: peak * 0.7, dest: out }); };
const brassNote = (b: Bench, out: AudioNode, t: number, f: number, h: number, peak: number) => {
  const lp = b.filter('lowpass', 500, 1.1, out); lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.07); lp.frequency.linearRampToValueAtTime(1500, t + 0.07 + h);
  for (const [det, l] of [[-6, 1], [5, 1], [0, 0.6]]) b.tone({ type: 'sawtooth', f, detune: det, t, a: 0.03, h, d: 0.28, peak: peak * l * 0.33, dest: lp, vib: h > 0.4 ? [5.4, f * 0.006] : undefined });
};
/** a creature's throat: growl modulated saws through moving formants */
const throat = (b: Bench, out: AudioNode, t: number, dur: number, f0: number, peak: number) => {
  const c = b.ctx, amp = b.gain(0, out), drive = b.drive(3.2, amp), am = c.createGain(), sum = c.createGain(); am.gain.value = 0.6; sum.connect(am);
  const growl = c.createOscillator(), gd = c.createGain(); growl.type = 'sawtooth'; growl.frequency.setValueAtTime(31, t); growl.frequency.linearRampToValueAtTime(22, t + dur); gd.gain.value = 0.4; growl.connect(gd); gd.connect(am.gain); b.run(growl, t, t + dur + 0.1, gd);
  for (const [f, q, g] of [[420, 3.5, 1], [980, 4, 0.7], [2200, 3, 0.35]]) { const bp = b.filter('bandpass', f * 0.7, q, b.gain(g, drive)); bp.frequency.setValueAtTime(f * 0.65, t); bp.frequency.linearRampToValueAtTime(f * 1.35, t + dur * 0.35); bp.frequency.linearRampToValueAtTime(f * 0.55, t + dur); am.connect(bp); }
  for (const [m, l] of [[1, 0.6], [1.013, 0.6], [0.5, 0.8], [1.5, 0.25]]) { const o = c.createOscillator(), g = b.gain(l, sum); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * m * 0.8, t); o.frequency.linearRampToValueAtTime(f0 * m * 1.4, t + dur * 0.3); o.frequency.linearRampToValueAtTime(f0 * m * 0.6, t + dur); o.connect(g); b.run(o, t, t + dur + 0.1, g); }
  b.noise({ f: 700, f2: 300, q: 0.6, t, a: dur * 0.3, d: dur * 0.7, peak: 0.5, dest: sum });
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(peak, t + dur * 0.18); amp.gain.setValueAtTime(peak, t + dur * 0.5); amp.gain.linearRampToValueAtTime(0, t + dur + 0.05);
};
const chime = (b: Bench, out: AudioNode, t: number, notes: number[], step: number, peak: number) => notes.forEach((f, i) => { b.tone({ f, t: t + i * step, a: 0.012, d: 1.5, peak, dest: out }); b.tone({ f: f * 2.003, t: t + i * step, a: 0.006, d: 0.8, peak: peak * 0.35, dest: out }); });

export const FX: Record<string, Fx> = {
  schwert: { wet: 0.16, play: (b, out, t) => { b.noise({ f: 700, fMid: 3400, f2: 900, q: 1.4, t, a: 0.07, d: 0.16, peak: 0.55, white: true, dest: out }); const f = rnd(1750, 2350); b.modal(out, t + 0.1, f, BLADE, 0.17); b.modal(out, t + 0.104, f * 1.017, BLADE, 0.1); b.noise({ type: 'highpass', f: 5200, t: t + 0.1, a: 0.001, d: 0.05, peak: 0.4, white: true, dest: out }); } },
  pfeil: { wet: 0.12, play: (b, out, t) => { b.pluck(out, t, 45, 0.7, { soft: 0.75, seconds: 0.5, bright: 1500 }); b.noise({ f: 2900, f2: 1100, q: 3.2, t: t + 0.03, a: 0.05, d: 0.26, peak: 0.6, white: true, dest: out }); b.noise({ type: 'lowpass', f: 1300, f2: 200, t: t + 0.33, a: 0.001, d: 0.11, peak: 0.8, dest: out }); b.tone({ f: 190, f2: 80, t: t + 0.33, a: 0.001, d: 0.14, peak: 0.5, dest: out }); b.tone({ f: 62, t: t + 0.34, a: 0.004, d: 0.32, peak: 0.12, vib: [24, 9], dest: out }); } },
  treffer: { wet: 0.08, play: (b, out, t) => { b.tone({ f: 185, f2: 46, t, a: 0.002, d: 0.2, peak: 0.85, dest: out }); b.noise({ type: 'lowpass', f: 2600, f2: 260, t, a: 0.001, d: 0.15, peak: 0.9, dest: out }); for (let i = 0; i < 4; i++) b.noise({ f: rnd(900, 2300), q: 4, t: t + 0.012 + i * 0.013, a: 0.001, d: 0.03, peak: 0.5, white: true, dest: out }); } },
  feuerball: { wet: 0.22, play: (b, out, t) => { b.noise({ f: 240, fMid: 1500, f2: 2600, q: 0.7, t, a: 0.3, d: 0.16, peak: 0.55, dest: out }); boom(b, out, t + 0.38, 0.85, 1.5); b.noise({ f: 420, f2: 160, q: 0.5, t: t + 0.4, a: 0.06, d: 1.9, peak: 0.55, rate: 0.8, dest: out }); for (let i = 0; i < 16; i++) b.noise({ f: rnd(1200, 4600), q: 5, t: t + 0.5 + rnd(1.5) ** 1.3, a: 0.001, d: rnd(0.02, 0.06), peak: rnd(0.12, 0.42), white: true, dest: out }); } },
  blitz: { wet: 0.2, play: (b, out, t) => {
    b.noise({ type: 'highpass', f: 2400, t, a: 0.001, d: 0.09, peak: 0.95, white: true, dest: out }); b.noise({ type: 'lowpass', f: 3800, f2: 140, t, a: 0.001, d: 0.7, peak: 0.7, white: true, dest: out });
    const g = b.gain(0, out), bp = b.filter('bandpass', 1900, 0.8, g); const o = b.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(118, t); o.connect(bp); b.run(o, t, t + 0.62, g);
    for (let i = 0; i < 26; i++) { const x = t + i * 0.022; g.gain.setValueAtTime(Math.random() < 0.6 ? rnd(0.15, 0.6) * (1 - i / 28) : 0, x); bp.frequency.setValueAtTime(rnd(900, 4200), x); o.frequency.setValueAtTime(rnd(80, 190), x); } g.gain.setValueAtTime(0, t + 0.6);
    b.noise({ type: 'lowpass', f: 320, f2: 70, t: t + 0.14, a: 0.08, d: 1.7, peak: 0.75, rate: 0.5, dest: out }); } },
  eis: { wet: 0.3, play: (b, out, t) => { b.noise({ type: 'highpass', f: 5200, f2: 2600, t, a: 0.09, d: 0.5, peak: 0.24, white: true, dest: out }); for (let i = 0; i < 15; i++) { const x = t + 0.03 + (i / 15) ** 1.4 * 0.75; b.modal(b.pan(rnd(-0.7, 0.7), out), x, rnd(1900, 5200) * (1 - i * 0.022), GLASS, rnd(0.05, 0.12)); } for (let i = 0; i < 5; i++) b.noise({ f: rnd(1800, 3600), q: 7, t: t + 0.1 + i * 0.07 + rnd(0.03), a: 0.001, d: 0.045, peak: 0.6, white: true, dest: out }); b.tone({ f: 130, f2: 62, t: t + 0.08, a: 0.01, d: 0.45, peak: 0.28, dest: out }); } },
  heilung: { wet: 0.55, play: (b, out, t) => { chime(b, out, t, [392, 493.9, 587.3, 784, 987.8, 1174.7], 0.105, 0.13); for (const f of [196, 293.7, 392, 493.9]) b.tone({ type: 'triangle', f, t: t + 0.05, a: 0.5, h: 0.5, d: 1.3, peak: 0.07, dest: out }); b.noise({ type: 'highpass', f: 6800, t: t + 0.2, a: 0.6, d: 1, peak: 0.045, white: true, dest: out }); } },
  teleport: { wet: 0.42, play: (b, out, t) => { for (const [f, d] of [[210, 0], [213, 0.01], [318, 0.03]]) b.tone({ f, f2: f * 6.2, t: t + d, a: 0.42, d: 0.12, peak: 0.16, vib: [17, 26], dest: out }); b.noise({ f: 380, fMid: 1900, f2: 5600, q: 2.2, t, a: 0.46, d: 0.09, peak: 0.6, dest: out }); boom(b, out, t + 0.56, 0.4, 0.5); chime(b, out, t + 0.57, [1318.5, 987.8, 740, 493.9], 0.055, 0.09); } },
  tuer: { wet: 0.2, play: (b, out, t) => {
    const g = b.gain(0, out), a = b.filter('bandpass', 620, 5, g), c = b.filter('bandpass', 1450, 6, g), o = b.ctx.createOscillator(); o.type = 'sawtooth'; o.connect(a); o.connect(c); b.run(o, t, t + 1.35, g);
    let x = t; o.frequency.setValueAtTime(70, t); while (x < t + 1.2) { const p = (x - t) / 1.2; o.frequency.linearRampToValueAtTime(62 + 95 * Math.sin(p * 2.6) + rnd(-14, 14), x + 0.05); g.gain.linearRampToValueAtTime(0.42 * Math.sin(p * Math.PI) * rnd(0.45, 1), x + 0.05); x += 0.05; } g.gain.linearRampToValueAtTime(0, t + 1.3);
    knock(b, out, t + 1.32, 420, 0.5); b.tone({ f: 82, f2: 44, t: t + 1.33, d: 0.28, peak: 0.6, dest: out }); } },
  truhe: { wet: 0.18, play: (b, out, t) => { knock(b, out, t, 1900, 0.4); b.modal(out, t, 2700, COIN, 0.06); knock(b, out, t + 0.12, 1300, 0.45); const o = b.gain(0.55, out); FX.tuer.play(b, o, t + 0.22); chime(b, out, t + 1.05, [1046.5, 1318.5, 1568, 2093], 0.07, 0.055); } },
  muenzen: { wet: 0.14, play: (b, out, t) => { const n = 9; for (let i = 0; i < n; i++) { const x = t + i * 0.052 + rnd(0.03) + (i > 6 ? 0.12 : 0); b.modal(b.pan(rnd(-0.4, 0.4), out), x, rnd(2900, 5100), COIN, rnd(0.09, 0.2)); b.noise({ type: 'highpass', f: 6000, t: x, a: 0.001, d: 0.012, peak: 0.3, white: true, dest: out }); } } },
  wuerfel: { wet: 0.08, play: (b, out, t) => { let x = t, gap = 0.115; for (let i = 0; i < 9; i++) { const p = b.pan(-0.4 + i * 0.09, out); knock(b, p, x, rnd(1300, 2500), 0.62 * 0.88 ** i); if (i % 2) knock(b, p, x + rnd(0.018, 0.032), rnd(1500, 2700), 0.4 * 0.88 ** i); x += gap; gap *= 0.84; } } },
  bruellen: { wet: 0.32, level: 0.9, play: (b, out, t) => { throat(b, out, t, 1.7, rnd(74, 96), 0.7); b.tone({ f: 58, f2: 34, t, a: 0.25, h: 0.5, d: 0.9, peak: 0.34, dest: out }); } },
  herzschlag: { wet: 0.05, play: (b, out, t) => { for (const x of [0, 0.86, 1.72]) for (const [d, p] of [[0, 0.95], [0.24, 0.62]]) { b.tone({ f: 74, f2: 36, t: t + x + d, a: 0.012, d: 0.17, peak: p, dest: out }); b.noise({ type: 'lowpass', f: 160, t: t + x + d, a: 0.008, d: 0.08, peak: p * 0.5, dest: out }); } } },
  glocke: { wet: 0.4, play: (b, out, t) => { b.modal(out, t, 294, BELL, 0.2); b.noise({ f: 1400, q: 1, t, a: 0.001, d: 0.04, peak: 0.4, dest: out }); } },
  fanfare: { wet: 0.3, play: (b, out, t) => { const seq: [number, number, number][] = [[392, 0, 0.1], [392, 0.16, 0.06], [392, 0.28, 0.06], [523.3, 0.4, 0.3], [659.3, 0.78, 0.12], [784, 0.96, 0.9]]; for (const [f, d, h] of seq) { brassNote(b, out, t + d, f, h, 0.42); brassNote(b, out, t + d, f * 0.75, h, 0.24); } b.tone({ f: 98, f2: 82, t: t + 0.96, a: 0.01, d: 0.9, peak: 0.42, dest: out }); } },
  donner: { wet: 0.25, play: (b, out, t) => { b.noise({ type: 'lowpass', f: 2600, f2: 180, t, a: 0.004, d: 0.4, peak: 0.85, dest: out }); let x = t + 0.08; for (let i = 0; i < 6; i++) { b.noise({ type: 'lowpass', f: rnd(170, 420), f2: 60, t: x, a: rnd(0.04, 0.16), d: rnd(0.8, 1.7), peak: 0.8 * 0.82 ** i, rate: 0.42, dest: out }); x += rnd(0.18, 0.5); } b.tone({ f: 52, f2: 26, t, a: 0.05, d: 2.4, peak: 0.5, dest: out }); } },
  schritte: { wet: 0.16, play: (b, out, t) => { for (let i = 0; i < 6; i++) { const x = t + i * 0.44 + rnd(0.02), p = b.pan(i % 2 ? 0.22 : -0.22, out); b.tone({ f: rnd(98, 122), f2: 52, t: x, a: 0.003, d: 0.1, peak: 0.62, dest: p }); b.noise({ type: 'lowpass', f: 900, t: x, a: 0.002, d: 0.05, peak: 0.55, dest: p }); b.noise({ f: 2600, q: 0.7, t: x + 0.07, a: 0.02, d: 0.09, peak: 0.2, white: true, dest: p }); } } },
  magie: { wet: 0.5, play: (b, out, t) => { chime(b, out, t, [523.3, 740, 880, 1108.7, 1480, 1760, 2217.5], 0.06, 0.085); for (const [f, p] of [[440, -0.5], [554.4, 0], [659.3, 0.5]]) b.tone({ f, f2: f * 1.5, t, a: 0.4, d: 0.9, peak: 0.07, vib: [6.2, 9], dest: b.pan(p, out) }); b.noise({ f: 3000, fMid: 6800, f2: 2200, q: 2.4, t, a: 0.24, d: 0.7, peak: 0.12, white: true, dest: out }); } },
  klick: { wet: 0.08, play: (b, out, t) => { knock(b, out, t, 1700, 0.4); knock(b, out, t + 0.07, 1200, 0.3); } },
  falle: { wet: 0.16, play: (b, out, t) => { knock(b, out, t, 2300, 0.45); const x = t + 0.16; b.noise({ type: 'highpass', f: 1800, t: x, a: 0.001, d: 0.06, peak: 0.85, white: true, dest: out }); b.modal(out, x, rnd(820, 1010), [[1, 1, 0.6], [1.81, 0.8, 0.5], [2.67, 0.6, 0.35], [4.1, 0.4, 0.2]], 0.2); b.tone({ type: 'triangle', f: 320, f2: 150, t: x, a: 0.002, d: 0.42, peak: 0.22, vib: [38, 46], dest: out }); b.tone({ f: 120, f2: 50, t: x, a: 0.002, d: 0.2, peak: 0.6, dest: out }); } },
};

/** Plays an effect: the recording when there is one, with the synthesised body added where that makes it richer. */
export function playEffect(b: Bench, id: string, out: AudioNode, t: number) {
  const shot = SHOTS[id], buf = shot && b.k.shots[shot.file], fx = FX[id] ?? FX.magie;
  if (!buf) return fx.play(b, out, t);
  b.sample(out, t, buf, shot.gain, rnd(0.95, 1.05));
  if (id === 'feuerball') { boom(b, out, t + 0.42, 0.7, 1.4); for (let i = 0; i < 10; i++) b.noise({ f: rnd(1200, 4200), q: 5, t: t + 0.6 + rnd(1.3), a: 0.001, d: 0.04, peak: rnd(0.1, 0.3), white: true, dest: out }); }
  if (id === 'treffer') b.tone({ f: 170, f2: 48, t, a: 0.002, d: 0.18, peak: 0.45, dest: out });
  if (id === 'falle') { b.modal(out, t + 0.02, pick([880, 960, 1040]), [[1, 1, 0.6], [1.81, 0.8, 0.5], [2.67, 0.5, 0.3]], 0.16); b.tone({ type: 'triangle', f: 300, f2: 150, t: t + 0.02, d: 0.4, peak: 0.16, vib: [38, 40], dest: out }); }
}
export { BELL, BLADE, COIN, GLASS, brassNote, knock, throat };
