import { expect, it } from 'vitest';
import { eyeHold, eyeRoll, eyeStart, eyeWants, pinCount, swing, windowSize } from './games';
it('dragon eye', () => {
  let s = eyeRoll(eyeStart(), 4, 5); expect(s.pot).toBe(9); s = eyeHold(s); expect(s).toMatchObject({ you: 9, pot: 0, turn: 'foe' });
  s = eyeHold(eyeRoll(s, 6, 6)); expect(s.foe).toBe(12); expect(eyeRoll(s, 1, 1)).toMatchObject({ you: 0, foe: 12, turn: 'foe' }); expect(eyeRoll({ ...s, pot: 20 }, 1, 5)).toMatchObject({ you: 9, pot: 0 });
  expect(eyeHold({ ...s, you: 45, pot: 6 })).toMatchObject({ over: true, you: 51 }); expect(eyeWants({ ...s, turn: 'foe', pot: 17 }, false)).toBe(false);
});
it('lock', () => { expect(pinCount(10)).toBeLessThan(pinCount(20)); expect(windowSize(10, 8)).toBeGreaterThan(windowSize(20, 0)); for (let t = 0; t < 9; t += .13) expect(swing(t, .7)).toSatisfy((x: number) => x >= 0 && x <= 1); });
