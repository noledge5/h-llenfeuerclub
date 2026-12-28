import { describe, expect, it } from 'vitest';
import { cutSquare, faceOf, guessCut, tokenImageOf } from './portrait';

describe('Eigene Porträts', () => {
  it('hält den Ausschnitt im Bild', () => {
    for (const [w, h] of [[832, 1216], [1216, 832], [1024, 1024]]) for (const x of [0, 0.5, 1]) for (const y of [0, 0.3, 1]) for (const zoom of [0.5, 1, 2.5]) {
      const q = cutSquare(w, h, { x, y, zoom });
      expect(q.x).toBeGreaterThanOrEqual(0); expect(q.y).toBeGreaterThanOrEqual(0); expect(q.x + q.side).toBeLessThanOrEqual(w + 1e-6); expect(q.y + q.side).toBeLessThanOrEqual(h + 1e-6);
    }
  });
  it('vermutet das Gesicht bei hochkanten Bildern oben', () => { const q = cutSquare(832, 1216, guessCut(832, 1216)); expect(q.y + q.side / 2).toBeLessThan(1216 * 0.4); expect(q.side).toBeLessThan(832); });
  it('das eigene Bild gewinnt vor der gemalten Figur', () => {
    expect(tokenImageOf({ image: 'ganz', data: { figureId: 'f', face: 'gesicht' } })).toBe('gesicht'); expect(tokenImageOf({ image: 'ganz', data: { figureId: 'f' } })).toBeNull(); expect(tokenImageOf({ image: 'ganz', data: {} })).toBe('ganz'); expect(faceOf({ image: 'ganz' })).toBe('ganz'); expect(tokenImageOf(undefined)).toBeNull();
  });
});
