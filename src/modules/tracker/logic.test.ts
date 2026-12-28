import { describe, expect, it } from 'vitest';
import type { TrackerData } from '@/core/types';
import { nachRunde, nachUhr, setzen, stand, zuruecksetzen } from './logic';

const t = (p: Partial<TrackerData> = {}): TrackerData => ({ value: 0, max: 10, style: 'uhr', thresholds: [], ...p });
const at = { jetzt: 1000 };

describe('thresholds', () => {
  it('fire once, also when several are passed in one step', () => {
    const d = t({ thresholds: [{ at: 5, text: 'Donner' }, { at: 3, text: 'Rauch' }] });
    expect(setzen(d, 6, at).map((f) => f.text)).toEqual(['Rauch', 'Donner']);
    expect(setzen(d, 2, at)).toEqual([]);
    expect(setzen(d, 7, at)).toEqual([]);
  });
  it('announce the full mark once and use the text of a threshold there', () => {
    const d = t({ thresholds: [{ at: 10, text: 'Der Dämon tritt hervor' }] });
    expect(setzen(d, 99, at)).toEqual([{ at: 10, text: 'Der Dämon tritt hervor', voll: true }]);
    expect(d.value).toBe(10);
    expect(setzen(d, 10, at)).toEqual([]);
    expect(setzen(t(), 10, at)).toEqual([{ at: 10, text: '', voll: true }]);
  });
  it('are armed again after a reset', () => {
    const d = t({ thresholds: [{ at: 3, text: 'Rauch' }] });
    setzen(d, 3, at); zuruecksetzen(d, 2000);
    expect(d.value).toBe(0);
    expect(setzen(d, 4, at)).toHaveLength(1);
  });
});
describe('countdown', () => {
  it('shows the rest', () => {
    expect(stand(t({ style: 'countdown', max: 4, unit: 'Runden' }))).toBe('noch 4 Runden');
    expect(stand(t({ style: 'countdown', max: 4, value: 3, unit: 'Runden' }))).toBe('noch 1 Runde');
    expect(stand(t({ style: 'countdown', max: 2, value: 1, unit: 'Nächte' }))).toBe('noch 1 Nacht');
    expect(stand(t({ style: 'countdown', max: 4, value: 4 }))).toBe('abgelaufen');
    expect(stand(t({ style: 'prozent', max: 100, value: 45 }))).toBe('45 %');
  });
  it('counts combat rounds, round 1 is free, the same round never counts twice', () => {
    const d = t({ max: 4, takt: 'runde' });
    const go = (r: number, c = 'k') => { const v = nachRunde(d, c, r); if (v !== undefined) setzen(d, v, at); return d.value; };
    expect(go(1)).toBe(0); expect(go(2)).toBe(1); expect(go(2)).toBe(1); expect(go(3)).toBe(2); expect(go(2)).toBe(1); expect(go(3)).toBe(2);
    expect(go(1, 'neu')).toBe(2); expect(go(2, 'neu')).toBe(3);
  });
  it('follows ingame time in both directions, a running day still counts', () => {
    const d = t({ max: 2, takt: 'spielzeit', schritt: 1440, dueTime: 10_000 + 2 * 1440 });
    expect(nachUhr(d, { spielzeit: 10_000 })).toBe(0);
    expect(nachUhr(d, { spielzeit: 10_000 + 600 })).toBe(0);
    expect(nachUhr(d, { spielzeit: 10_000 + 1440 })).toBe(1);
    expect(nachUhr(d, { spielzeit: 99_999 })).toBe(2);
  });
  it('moves the end when the value is changed by hand', () => {
    const d = t({ max: 5, takt: 'spielzeit', schritt: 60, dueTime: 300 });
    setzen(d, 3, { jetzt: 0, spielzeit: 0 });
    expect(d.dueTime).toBe(120);
    const e = t({ max: 5, takt: 'echtzeit', ende: 300_000 });
    expect(nachUhr(e, { jetzt: 60_000 })).toBe(1);
    setzen(e, 4, { jetzt: 0 });
    expect(e.ende).toBe(60_000);
    expect(nachUhr(t({ takt: 'echtzeit', ende: null }), { jetzt: 5 })).toBeUndefined();
  });
});
describe('history', () => {
  it('joins quick taps and keeps the reason', () => {
    const d = t();
    setzen(d, 1, { jetzt: 0 }); setzen(d, 2, { jetzt: 500 }); setzen(d, 1, { jetzt: 900 }); setzen(d, 3, { jetzt: 950, grund: 'Kampfrunde' });
    expect(d.verlauf!.map((v) => [v.from, v.to, v.grund])).toEqual([[1, 3, 'Kampfrunde'], [2, 1, undefined], [0, 2, undefined]]);
  });
});
