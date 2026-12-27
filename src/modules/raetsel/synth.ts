/** Small own voice for bells and clicks, independent of the music engine. */
let ac: AudioContext | null = null;
export function tone(freq: number, dur = .5, vol = .16, type: OscillatorType = 'sine') {
  try {
    ac ??= new AudioContext(); if (ac.state === 'suspended') void ac.resume();
    const t = ac.currentTime;
    for (const [mult, gain] of type === 'sine' ? [[1, 1], [2.76, .35], [5.4, .12]] : [[1, 1]]) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq * mult; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * gain, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur / Math.sqrt(mult));
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + .05);
    }
  } catch { /* no sound available */ }
}
export const click = () => tone(1400, .05, .05, 'square');
export const wrong = () => { tone(150, .3, .1, 'sawtooth'); };
export const triumph = () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => tone(f, .9), i * 130));
