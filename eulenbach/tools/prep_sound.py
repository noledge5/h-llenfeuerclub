#!/usr/bin/env python3
"""Cut, fade, loop and level a 16-bit WAV (48 kHz) for the built-in sounds. Standard library only.

    python3 tools/prep_sound.py in.wav out.wav [--start S] [--len S] [--loop X] [--fade-in S] [--fade-out S]
                                               [--rms R] [--peak P]

--loop X   makes a seamless loop: the X seconds after the cut are cross-faded (equal power) into its start,
           so the end runs into the beginning without a click (play it with a looping AudioBufferSource).
--rms R    scales to this RMS (0..1), but never above --peak; without --rms the peak is scaled to --peak.
"""
import argparse, array, math, wave

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--start', type=float, default=0); ap.add_argument('--len', type=float, default=0)
ap.add_argument('--loop', type=float, default=0); ap.add_argument('--fade-in', type=float, default=0.005)
ap.add_argument('--fade-out', type=float, default=0); ap.add_argument('--rms', type=float, default=0)
ap.add_argument('--peak', type=float, default=0.89)
o = ap.parse_args()

w = wave.open(o.src); ch, sr, n = w.getnchannels(), w.getframerate(), w.getnframes()
assert w.getsampwidth() == 2, '16-bit WAV expected'
a = array.array('h', w.readframes(n)); w.close()
x = [v / 32768.0 for v in a]
fr = lambda s: int(round(s * sr))
s0 = fr(o.start); ln = fr(o.len) if o.len else n - s0 - fr(o.loop)
X = fr(o.loop)
assert s0 + ln + X <= n, 'cut runs past the end'
seg = x[s0 * ch:(s0 + ln) * ch]
if X:
    tail = x[(s0 + ln) * ch:(s0 + ln + X) * ch]
    for i in range(X):
        t = (i + 0.5) / X; gi, go = math.sin(t * math.pi / 2), math.cos(t * math.pi / 2)
        for c in range(ch):
            k = i * ch + c; seg[k] = seg[k] * gi + tail[k] * go
else:
    fi, fo = fr(o.fade_in), fr(o.fade_out)
    for i in range(min(fi, ln)):
        g = i / fi
        for c in range(ch): seg[i * ch + c] *= g
    for i in range(min(fo, ln)):
        g = i / fo
        for c in range(ch): seg[(ln - 1 - i) * ch + c] *= g
pk = max(abs(v) for v in seg) or 1
rms = math.sqrt(sum(v * v for v in seg[::4]) / max(1, len(seg[::4]))) or 1
g = min(o.rms / rms, o.peak / pk) if o.rms else o.peak / pk
out = array.array('h', (max(-32767, min(32767, int(round(v * g * 32768)))) for v in seg))
w = wave.open(o.dst, 'wb'); w.setnchannels(ch); w.setsampwidth(2); w.setframerate(sr); w.writeframes(out.tobytes()); w.close()
print(o.dst, '%.2f s' % (ln / sr), 'gain %.2f' % g, 'rms %.3f' % (rms * g), 'peak %.2f' % (pk * g))
