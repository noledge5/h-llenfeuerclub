import { afterEach, expect, it, vi } from 'vitest';
import { simulate } from './arena';
import type { SolidId } from './solids';

const area = { x0: -8, x1: 8, z0: -4, z1: 2.4 };
afterEach(() => { vi.restoreAllMocks(); });
it('dice come to rest flat, in sight and fast enough', () => {
  // the same throws every time: with real chance and few throws the rate itself was a throw of the dice
  let seed = 20261228; vi.spyOn(Math, 'random').mockImplementation(() => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; });
  for (const [name, solids, rate, n] of [['one', ['d20'], 0.8, 300], ['mixed', ['d20', 'd12', 'd10', 'd8', 'd6', 'd4'], 0.35, 60], ['many', Array(12).fill('d6'), 0.1, 40]] as [string, SolidId[], number, number][]) {
    let ok = 0, time = 0, off = 0, ms = performance.now();
    for (let i = 0; i < n; i++) { const f = simulate(solids, area); if (f.ok) ok++; time += f.steps / 60; for (let k = 0; k < f.count; k++) { const at = ((f.steps - 1) * f.count + k) * 7; off += Math.hypot(f.frames[at], f.frames[at + 2] + 0.8) / f.count; } }
    ms = performance.now() - ms;
    if (process.env.DEBUG_WU) process.stderr.write([name, 'ok', ok / n, 'sec', (time / n).toFixed(2), 'off', (off / n).toFixed(2), 'ms', (ms / n).toFixed(0)].join(' ') + '\n');
    expect(ok / n, name).toBeGreaterThan(rate); expect(time / n, name).toBeLessThan(3.2);
  }
});
