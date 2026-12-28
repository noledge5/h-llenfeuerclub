import { expect, it } from 'vitest';
import { pinCount, swing, windowSize } from './games';
it('lock', () => { expect(pinCount(10)).toBeLessThan(pinCount(20)); expect(windowSize(10, 8)).toBeGreaterThan(windowSize(20, 0)); for (let t = 0; t < 9; t += .13) expect(swing(t, .7)).toSatisfy((x: number) => x >= 0 && x <= 1); });
