import { Bench, type Generator, hz, type Kit, rnd } from './bench';

/**
 * Generated music with a real score. Each mood has a mode, a metre, two eight-bar sections with chords and a written tune,
 * and a form that adds and drops instruments, so a piece breathes over one to three minutes before it repeats.
 * Tune: 'degree:length' in eighths, '_' = rest, '#'/'b' = accidental, negative = below the root. Chords: degree, '+' = major.
 */
export interface Score {
  key: number; scale: number[]; bpm: number; pulses: 6 | 8; level: number;
  a: string; aTune: string; b: string; bTune: string;
  /** section and instruments: l lute, h harp, b bass, f flute, v fiddle, e bells, r brass, s strings, c choir, g drone, o ostinato, d hand drums, D war drums, t timpani, x shaker */
  form: string[]; arp?: string; drums?: string; ost?: string; swing?: number;
}
const M = { ionisch: [0, 2, 4, 5, 7, 9, 11], dorisch: [0, 2, 3, 5, 7, 9, 10], phrygisch: [0, 1, 3, 5, 7, 8, 10], lydisch: [0, 2, 4, 6, 7, 9, 11], mixolydisch: [0, 2, 4, 5, 7, 9, 10], aeolisch: [0, 2, 3, 5, 7, 8, 10] };
export const SCORES: Record<string, Score> = {
  dorf: { key: 62, scale: M.dorisch, bpm: 126, pulses: 6, level: 0.7, a: '1 7 3 1 1 3 7 1', aTune: '1:2 2:1 3:1 5:2 | 4:2 3:1 2:1 1:2 | 3:2 4:1 5:1 7:2 | 5:4 _:2 | 8:2 7:1 5:1 4:2 | 3:2 4:1 3:1 2:2 | 1:2 3:1 2:1 -1:2 | 1:4 _:2', b: '5 3 7 4 7 1 7 1', bTune: '5:3 6:1 5:1 4:1 | 3:2 4:2 5:2 | 7:3 8:1 7:1 5:1 | 4:4 _:2 | 5:2 4:1 3:1 4:2 | 3:2 2:1 1:1 2:2 | 3:1 4:1 5:2 2:2 | 1:4 _:2', form: ['A:lbg', 'A:lbgf', 'A:lbgfdx', 'B:lbgvdx', 'A:lbgfvdx', 'B:lbsfdx', 'A:lgv'], arp: '0 2 1 2 3 2', drums: 'D.ttdt' },
  reise: { key: 55, scale: M.mixolydisch, bpm: 104, pulses: 8, level: 0.77, a: '1 5 1 4 4 2 5 1', aTune: '1:3 5:1 5:2 6:2 | 5:3 3:1 2:4 | 1:3 5:1 8:2 7:2 | 6:6 _:2 | 8:3 7:1 6:2 5:2 | 4:3 3:1 4:2 6:2 | 5:3 3:1 2:2 3:2 | 1:6 _:2', b: '1 7 4 1 1 4 7 1', bTune: '5:2 6:1 7:1 8:4 | 7:2 6:2 5:4 | 6:2 7:1 8:1 9:4 | 8:2 7:2 8:4 | 10:3 9:1 8:2 7:2 | 8:3 7:1 6:4 | 5:2 6:2 4:2 2:2 | 1:6 _:2', form: ['A:hb', 'A:hbfx', 'B:hbfsdx', 'A:hbvsdx', 'B:hbrsdx', 'A:hbfvsdx', 'B:hsf'], arp: '0 1 2 3 4 3 2 1', drums: 'D..t.dt.' },
  staunen: { key: 60, scale: M.lydisch, bpm: 88, pulses: 6, level: 1.5, a: '1 5 2 1 1 6 2 1', aTune: '5:4 8:2 | 7:4 5:2 | 4:3 5:1 6:2 | 5:6 | 5:4 9:2 | 8:4 7:2 | 6:3 7:1 5:2 | 3:6', b: '3 6 2 5 5 6 2 1', bTune: '3:2 5:2 7:2 | 8:4 7:2 | 6:2 4:2 6:2 | 5:6 | 9:2 8:2 7:2 | 8:4 5:2 | 4:3 3:1 2:2 | 1:6', form: ['A:h', 'A:he', 'B:hesb', 'A:hfsbc', 'B:hfesbc', 'A:hec'], arp: '0 2 4 3 2 1' },
  geheimnis: { key: 57, scale: M.aeolisch, bpm: 84, pulses: 8, level: 1.2, a: '1 4 5+ 1 1 4 5+ 1', aTune: '1:1 _:1 3:1 _:1 2:1 1:1 _:2 | 5:1 _:1 4:1 3:1 4:2 _:2 | 3:1 _:1 2:1 1:1 2:1 _:1 -1#:2 | 1:4 _:4 | 1:1 _:1 3:1 _:1 5:1 6:1 _:2 | 5:1 _:1 4:1 3:1 2:2 _:2 | 3:1 2:1 1:1 2:1 -1#:2 _:2 | 1:4 _:4', b: '1 3 4 5+ 6 4 5+ 1', bTune: '5:3 6:1 5:2 4:2 | 3:3 4:1 3:2 2:2 | 4:3 5:1 4:2 3:2 | 2:6 _:2 | 8:3 7:1 6:2 5:2 | 6:3 5:1 4:2 3:2 | 2:2 3:2 4:2 -1#:2 | 1:6 _:2', form: ['A:bx', 'A:lbx', 'A:lbexd', 'B:lbfsd', 'A:lbfexd', 'B:hvsg', 'A:hbe'], arp: '0 _ 2 _ 3 _ 2 _', drums: 'd...t..t' },
  unheimlich: { key: 52, scale: M.phrygisch, bpm: 58, pulses: 8, level: 2.2, a: '1 6 2 1 1 4 2 1', aTune: '1:6 2:2 | 1:8 | 3:4 2:4 | 1:6 _:2 | 5:6 6:2 | 5:4 4:4 | 3:2 2:2 1:4 | _:8', b: '1 6 1 4 3 2 7 1', bTune: '8:6 7:2 | 6:8 | 5:4 6:2 5:2 | 4:8 | 3:4 4:2 3:2 | 2:8 | 1:4 -1:2 1:2 | 1:6 _:2', form: ['A:gt', 'A:gsv', 'B:gce', 'A:gscvt', 'B:gsce', 'A:gh'], arp: '0 _ _ 2 _ _ 1 _' },
  kampf: { key: 50, scale: M.aeolisch, bpm: 140, pulses: 8, level: 0.72, a: '1 1 6 5+ 1 3 4 1', aTune: '1:3 1:1 5:2 4:2 | 3:3 2:1 1:4 | 6:3 5:1 4:2 3:2 | 2:4 5:4 | 1:3 1:1 5:2 4:2 | 3:3 4:1 5:4 | 6:2 5:2 4:2 2:2 | 1:6 _:2', b: '6 3 4 1 4 5+ 5+ 1', bTune: '8:4 7:2 6:2 | 5:6 3:2 | 6:4 5:2 4:2 | 3:6 1:2 | 4:3 5:1 6:2 8:2 | 7#:3 6:1 5:4 | 5:2 4:2 3:2 2:2 | 1:6 _:2', form: ['A:oD', 'A:oDbr', 'A:oDbrsx', 'B:oDbvsx', 'A:oDbrvs', 'B:Dbrcst', 'A:oDbx'], ost: '1 1 8 1 1 8 1 5', drums: 'D.dDt.dt' },
  boss: { key: 48, scale: M.aeolisch, bpm: 126, pulses: 8, level: 0.68, a: '1 5+ 1 4 6 1 4 5+', aTune: '1:4 3:2 2:2 | 1:2 -1#:2 1:4 | 5:4 6:2 5:2 | 4:4 3:4 | 8:4 7:2 6:2 | 5:2 4:2 5:4 | 6:3 5:1 4:2 3:2 | 2:4 -1#:4', b: '6 1 4 5+ 1 4 5+ 1', bTune: '8:6 9b:2 | 8:8 | 6:4 8:4 | 7#:8 | 5:3 6:1 5:2 3:2 | 4:3 5:1 4:2 2:2 | 3:2 4:2 5:2 7#:2 | 8:6 _:2', form: ['A:oDt', 'A:oDtrb', 'B:oDtcsb', 'A:oDtrcsb', 'B:oDtrcsvb', 'A:Dtcg', 'B:oDtrcsb'], ost: '1 1 1 2 1 1 8 7', drums: 'DdDt.DDt' },
  sieg: { key: 62, scale: M.ionisch, bpm: 112, pulses: 8, level: 0.78, a: '1 5 6 1 4 1 5 1', aTune: '5:1 5:1 5:2 8:4 | 7:1 8:1 9:2 8:4 | 10:3 9:1 8:2 6:2 | 5:6 5:2 | 6:3 7:1 8:2 6:2 | 5:3 6:1 5:2 3:2 | 4:2 3:2 2:2 5:2 | 8:6 _:2', b: '1 6 4 5 4 1 5 1', bTune: '3:2 4:2 5:4 | 6:2 5:2 3:4 | 4:2 5:2 6:4 | 5:8 | 8:2 7:2 6:4 | 5:2 4:2 3:4 | 2:2 3:2 4:2 5:2 | 8:6 _:2', form: ['A:rtb', 'A:rtbshd', 'B:fhsbx', 'A:rvtbshd', 'B:vhsbcd', 'A:rftbschd'], arp: '0 1 2 3 2 1 2 1', drums: 'D.tDt.tt' },
  ruhe: { key: 55, scale: M.ionisch, bpm: 66, pulses: 6, level: 1.1, a: '1 5 4 5 6 5 2 1', aTune: '3:4 2:1 1:1 | 2:4 5:2 | 6:4 5:1 3:1 | 2:6 | 3:4 2:1 1:1 | 2:3 3:1 5:2 | 6:2 5:2 2:2 | 1:6', b: '1 4 5 6 4 2 5 1', bTune: '5:4 6:2 | 8:4 6:2 | 5:3 3:1 2:2 | 3:6 | 6:4 8:2 | 9:3 8:1 6:2 | 5:2 3:2 2:2 | 1:6', form: ['A:h', 'A:hf', 'B:hfs', 'A:hvsb', 'B:hesb', 'A:hf'], arp: '0 1 2 3 2 1' },
};

export interface Note { bar: number; pulse: number; len: number; semi: number }
const semitone = (scale: number[], deg: number) => { const i = deg > 0 ? deg - 1 : deg, o = Math.floor(i / 7); return scale[((i % 7) + 7) % 7] + 12 * o; };
export function parseTune(text: string, scale: number[]): Note[] {
  const out: Note[] = [];
  text.split('|').forEach((bar, b) => { let p = 0; for (const w of bar.trim().split(/\s+/)) { const m = /^(_|-?\d+)([#b]?):(\d+)$/.exec(w); if (!m) throw new Error(`Note ${w}`); const len = Number(m[3]); if (m[1] !== '_') out.push({ bar: b, pulse: p, len, semi: semitone(scale, Number(m[1])) + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) }); p += len; } });
  return out;
}
export const parseChords = (text: string, scale: number[]): number[][] => text.split(' ').map((w) => { const d = parseInt(w, 10), r = semitone(scale, d); return [r, w.endsWith('+') ? r + 4 : semitone(scale, d + 2), semitone(scale, d + 4)]; });
export const barsOf = (text: string) => text.split('|').map((bar) => bar.trim().split(/\s+/).reduce((n, w) => n + Number(w.split(':')[1]), 0));

/** Seconds until the piece comes back to its beginning. */
export const songSeconds = (s: Score) => (s.form.length * 8 * s.pulses * 30) / s.bpm;

export function makeSong(k: Kit, id: string, out: AudioNode): Generator {
  const s = SCORES[id] ?? SCORES.ruhe, b = new Bench(k), bus = b.gain(s.level, out), hall = b.hall(0.75, bus);
  const send = (g: number, wet: number, pan = 0) => { const n = b.gain(g, b.pan(pan, bus)); n.connect(b.gain(wet, hall)); return n; };
  const ch = { lute: send(0.5, 0.35, -0.25), harp: send(0.5, 0.6, 0.2), flute: send(0.55, 0.7, 0.22), fiddle: send(0.5, 0.6, -0.3), bells: send(0.5, 0.8, 0.35), brass: send(0.55, 0.45, 0.12), strings: send(0.6, 0.6), choir: send(0.6, 0.9), bass: send(0.6, 0.12), drums: send(0.8, 0.22), drone: send(0.4, 0.3) };
  const pulse = 30 / s.bpm, barLen = pulse * s.pulses, sec = { A: { chords: parseChords(s.a, s.scale), tune: parseTune(s.aTune, s.scale) }, B: { chords: parseChords(s.b, s.scale), tune: parseTune(s.bTune, s.scale) } };
  const centre = 60, near = (semi: number, c = centre) => { let m = s.key + semi; while (m < c - 6) m += 12; while (m > c + 6) m -= 12; return m; };
  const saws = (dest: AudioNode, m: number, t: number, len: number, a: number, r: number, peak: number, cut: number, vib = 0.004) => { const lp = b.filter('lowpass', cut, 0.5, dest), f = hz(m); for (const d of [-7, 0, 7]) b.tone({ type: 'sawtooth', f, detune: d, t, a, h: Math.max(0.01, len - a), d: r, peak: peak / 3, vib: [5.1 + d * 0.03, f * vib], dest: lp }); };
  const flute = (m: number, t: number, len: number, v: number) => { const f = hz(m); b.tone({ f, t, a: 0.055, h: Math.max(0.02, len - 0.12), d: 0.17, peak: 0.24 * v, vib: [5.2, f * 0.007], dest: ch.flute }); b.tone({ type: 'triangle', f: f * 2, t, a: 0.05, h: Math.max(0.02, len - 0.14), d: 0.12, peak: 0.034 * v, vib: [5.2, f * 0.014], dest: ch.flute }); b.noise({ f: f * 2, q: 6, t, a: 0.03, h: len * 0.5, d: 0.12, peak: 0.05 * v, dest: ch.flute }); };
  const fiddle = (m: number, t: number, len: number, v: number) => { const body = b.filter('peaking', 1150, 1.4, b.filter('lowpass', 3600, 0.5, ch.fiddle)); body.gain.value = 7; const f = hz(m); for (const d of [-4, 4]) b.tone({ type: 'sawtooth', f, detune: d, t, a: 0.07, h: Math.max(0.02, len - 0.13), d: 0.14, peak: 0.075 * v, vib: [5.7, f * 0.009], dest: body }); };
  const bell = (m: number, t: number, v: number) => { const f = hz(m); b.tone({ f, t, a: 0.003, d: 2.1, peak: 0.16 * v, dest: ch.bells }); b.tone({ f: f * 2.76, t, a: 0.002, d: 0.7, peak: 0.055 * v, dest: ch.bells }); b.tone({ f: f * 5.4, t, a: 0.002, d: 0.22, peak: 0.025 * v, dest: ch.bells }); };
  const brass = (m: number, t: number, len: number, v: number) => { const lp = b.filter('lowpass', 420, 1, ch.brass), f = hz(m); lp.frequency.setValueAtTime(420, Math.max(0, t)); lp.frequency.linearRampToValueAtTime(2300 * v + 300, t + 0.08); lp.frequency.linearRampToValueAtTime(1150, t + len); for (const d of [-6, 6]) b.tone({ type: 'sawtooth', f, detune: d, t, a: 0.035, h: Math.max(0.02, len - 0.12), d: 0.16, peak: 0.13 * v, vib: len > 0.6 ? [5.3, f * 0.005] : undefined, dest: lp }); };
  const choir = (m: number, t: number, len: number, v: number) => { const f = hz(m); for (const [ff, q, g] of [[620, 4, 1], [1050, 5, 0.6], [2700, 6, 0.2]]) { const bp = b.filter('bandpass', ff, q, b.gain(g, ch.choir)); for (const d of [-9, 6]) b.tone({ type: 'sawtooth', f, detune: d, t, a: 0.35, h: Math.max(0.05, len - 0.5), d: 0.6, peak: 0.13 * v, vib: [4.8, f * 0.006], dest: bp }); } };
  const drum = (kind: string, t: number, war: boolean) => {
    const v = rnd(0.88, 1.06);
    if (kind === 'D') { b.tone({ f: war ? 104 : 118, f2: war ? 42 : 58, t, a: 0.003, d: war ? 0.5 : 0.32, peak: (war ? 0.62 : 0.4) * v, dest: ch.drums }); b.noise({ type: 'lowpass', f: 900, f2: 200, t, a: 0.002, d: 0.09, peak: 0.36 * v, dest: ch.drums }); }
    if (kind === 'd') { b.tone({ f: 142, f2: 70, t, a: 0.003, d: 0.24, peak: 0.3 * v, dest: ch.drums }); b.noise({ type: 'lowpass', f: 1200, t, a: 0.002, d: 0.05, peak: 0.16 * v, dest: ch.drums }); }
    if (kind === 't') { b.noise({ f: war ? 1500 : 1900, q: 1.1, t, a: 0.001, d: 0.09, peak: 0.26 * v, white: true, dest: ch.drums }); b.tone({ f: 330, f2: 230, t, a: 0.001, d: 0.07, peak: 0.13 * v, dest: ch.drums }); }
  };
  const arp = s.arp?.split(' '), ost = s.ost?.split(' ').map(Number);
  let bar = 0, start = -1;
  function play(n: number, t: number) {
    const [name, parts] = s.form[Math.floor(n / 8) % s.form.length].split(':') as ['A' | 'B', string], i = n % 8, { chords, tune } = sec[name], c = chords[i], has = (x: string) => parts.includes(x), human = () => rnd(-0.006, 0.006);
    const strum = (dest: AudioNode, o: { soft: number; seconds: number; bright: number }, base: number, v: number) => arp?.forEach((w, p) => { if (w === '_') return; const x = Number(w), m = near(c[0], base) + (c[x % 3] - c[0]) + 12 * Math.floor(x / 3); b.pluck(dest, t + p * pulse + human(), m, v * (p === 0 ? 1 : p % 2 ? 0.62 : 0.78) * rnd(0.9, 1.1), o); });
    if (has('l')) strum(ch.lute, { soft: 0.42, seconds: 1.9, bright: 3300 }, 57, 0.4);
    if (has('h')) strum(ch.harp, { soft: 0.68, seconds: 2.8, bright: 2600 }, 60, 0.44);
    if (has('b')) { const m = near(c[0], 41), half = s.pulses / 2; b.pluck(ch.bass, t + human(), m, 0.7, { soft: 0.82, seconds: 2.4, bright: 900 }); b.tone({ f: hz(m), t, a: 0.02, h: barLen * 0.5, d: barLen * 0.3, peak: 0.2, dest: ch.bass }); if (has('d') || has('D') || has('o')) b.pluck(ch.bass, t + half * pulse, near(c[2], 41), 0.45, { soft: 0.82, seconds: 1.6, bright: 900 }); }
    if (has('g') && i % 4 === 0) for (const [d, p] of [[0, 0.26], [7, 0.14], [12, 0.07]]) saws(ch.drone, near(0, 43) + d, t, barLen * 4, 0.8, 0.9, p, 620, 0.002);
    if (has('s') && (i % 2 === 0 || chords[i - 1][0] !== c[0])) { const long = i % 2 === 0 && chords[i + 1]?.[0] === c[0] ? 2 : 1; for (const x of c) saws(ch.strings, near(x), t, barLen * long, Math.min(0.5, barLen * 0.3), 0.6, 0.13, 1500); saws(ch.strings, near(c[0], 46), t, barLen * long, 0.3, 0.6, 0.13, 700); }
    if (has('c')) for (const x of c) choir(near(x, 62), t, barLen, 0.7);
    if (has('o') && ost) ost.forEach((d, p) => saws(ch.strings, near(c[0], 45) + semitone(s.scale, d), t + p * pulse, pulse * 0.42, 0.006, 0.09, p % 4 === 0 ? 0.36 : 0.24, p % 4 === 0 ? 2300 : 1500, 0));
    if (has('d') || has('D')) { const line = s.drums ?? ''; for (let p = 0; p < s.pulses; p++) { let kind = line[p] ?? '.'; if (i === 7 && p >= s.pulses - 3 && has('D')) kind = p === s.pulses - 1 ? 'D' : 'd'; if (kind !== '.') drum(kind, t + p * pulse + human() * 0.5, has('D')); } }
    if (has('x')) for (let p = 0; p < s.pulses; p++) b.noise({ type: 'highpass', f: 6200, t: t + p * pulse + human(), a: 0.008, d: 0.045, peak: p % 2 ? 0.075 : 0.045, white: true, dest: ch.drums });
    if (has('t') && (i % 4 === 0 || i === 7)) { const roll = i === 7 ? 6 : 1; for (let r = 0; r < roll; r++) b.tone({ f: hz(near(c[0], 38)) * 1.06, f2: hz(near(c[0], 38)), t: t + (i === 7 ? barLen * 0.5 + r * pulse * 0.5 : 0), a: 0.004, d: i === 7 ? 0.5 : 1.5, peak: i === 7 ? 0.14 + r * 0.05 : 0.46, dest: ch.drums }); }
    for (const x of tune) if (x.bar === i) {
      const at = t + x.pulse * pulse + Math.abs(human()), len = x.len * pulse * 0.94, v = x.pulse === 0 ? 1 : 0.86;
      let m = s.key + x.semi;
      if (has('f')) { while (m < 69) m += 12; flute(m, at, len, v); m = s.key + x.semi; }
      if (has('v')) { while (m < 62) m += 12; fiddle(m, at, len, v); m = s.key + x.semi; }
      if (has('e')) { while (m < 74) m += 12; bell(m, at, v); m = s.key + x.semi; }
      if (has('r')) { while (m < 55) m += 12; while (m > 76) m -= 12; brass(m, at, len, v); if (x.len >= 3) brass(m - 12, at, len, v * 0.7); }
    }
  }
  return {
    schedule(from, to) { if (start < 0) start = from + 0.06; if (start + bar * barLen < from - 2) { start = from + 0.06 - bar * barLen; } while (start + bar * barLen < to) { play(bar, start + bar * barLen); bar++; } },
    stop() { b.stop(); try { bus.disconnect(); } catch { /* gone */ } },
  };
}
