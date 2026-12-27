import { expect, it } from 'vitest';
import { simulate } from './arena';
import type { SolidId } from './solids';

const area = { x0: -8, x1: 8, z0: -4, z1: 2.4 };
it('dice come to rest flat, in sight and fast enough', () => {
  for (const [name, solids, rate] of [['one', ['d20'], 0.8], ['mixed', ['d20', 'd12', 'd10', 'd8', 'd6', 'd4'], 0.35], ['many', Array(12).fill('d6'), 0.1]] as [string, SolidId[], number][]) {
    let ok = 0, time = 0, off = 0, ms = performance.now(); const n = 30;
    for (let i = 0; i < n; i++) { const f = simulate(solids, area); if (f.ok) ok++; time += f.steps / 60; for (let k = 0; k < f.count; k++) { const at = ((f.steps - 1) * f.count + k) * 7; off += Math.hypot(f.frames[at], f.frames[at + 2] + 0.8) / f.count; } }
    ms = performance.now() - ms;
    if (process.env.DEBUG_WU) process.stderr.write([name, 'ok', ok / n, 'sec', (time / n).toFixed(2), 'off', (off / n).toFixed(2), 'ms', (ms / n).toFixed(0)].join(' ') + '\n');
    expect(ok / n, name).toBeGreaterThan(rate); expect(time / n, name).toBeLessThan(3.2);
  }
});
