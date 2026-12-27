import { describe, expect, it } from 'vitest';
import { DAY, toTime, DEFAULT_CALENDAR } from '@/core/clock';
import { fitView, MAX_MPP, MIN_MPP, packLanes, partyHistory, passed, ticks, tOf, xOf, zoomAt } from './scale';

const Y = 360 * DAY;
describe('scale', () => {
  it('turns time into pixels and back', () => { const v = { t0: -5000, mpp: 12 }; expect(tOf(v, xOf(v, 777))).toBeCloseTo(777); });
  it('keeps the moment under the pointer while zooming', () => { const v = { t0: 0, mpp: 100 }; expect(tOf(zoomAt(v, 300, 2.5), 300)).toBeCloseTo(tOf(v, 300)); });
  it('stops at both ends', () => { expect(zoomAt({ t0: 0, mpp: 1 }, 0, 1e9).mpp).toBe(MIN_MPP); expect(zoomAt({ t0: 0, mpp: 1 }, 0, 1e-12).mpp).toBe(MAX_MPP); });
  it('fits everything', () => { const v = fitView([-3000 * Y, 2 * Y], 1000); expect(xOf(v, -3000 * Y)).toBeGreaterThanOrEqual(80); expect(xOf(v, 2 * Y)).toBeLessThanOrEqual(920); });
  it('has readable marks at every zoom, also before year 0', () => {
    for (let mpp = MIN_MPP; mpp < MAX_MPP; mpp *= 1.7) for (const t0 of [-900 * Y, 3 * Y + 77 * DAY]) {
      const v = { t0, mpp }, list = ticks(v, 1200);
      expect(list.length).toBeGreaterThan(0); expect(list.length).toBeLessThan(40);
      const xs = list.map((t) => xOf(v, t.t)); xs.slice(1).forEach((x, i) => expect(x - xs[i]).toBeGreaterThan(60));
    }
  });
  it('sets month marks on the first day', () => { const t = ticks({ t0: 0, mpp: DAY / 5 }, 1200).filter((x) => x.major); expect(t.map((x) => x.t)).toContain(toTime(DEFAULT_CALENDAR, 0, 1, 1)); });
});
describe('lanes', () => {
  it('never lets labels overlap and drops what does not fit', () => {
    const items = [0, 10, 20, 30, 200].map((x) => ({ x, w: 100 })), l = packLanes(items, 3);
    expect(l).toEqual([0, 1, 2, null, 0]);
  });
});
describe('events and history', () => {
  const ev = (time: number, type = 'geplant', done = false) => ({ data: { time, type, done } });
  it('finds planned events the clock passed, once', () => { const all = [ev(10), ev(20), ev(20, 'geschichte'), ev(20, 'geplant', true), ev(30)]; expect(passed(all, 10, 20)).toEqual([ev(20)]); });
  it('dates log entries with the clock changes around them', () => {
    const log: any[] = [{ id: 1, at: 5, type: 'scene.completed', payload: { sceneId: 's', name: 'Anfang' } }, { id: 2, at: 10, type: 'time.advanced', payload: { oldTime: 100, time: 160 } }, { id: 3, at: 11, type: 'combat.ended', payload: { combatId: 'k', rounds: 4 } }, { id: 4, at: 12, type: 'dice.rolled', payload: {} }];
    expect(partyHistory(log, 999).map((m) => [m.time, m.name, m.entityId])).toEqual([[100, 'Anfang', 's'], [160, 'Kampf überstanden (4 Runden)', 'k']]);
  });
});
