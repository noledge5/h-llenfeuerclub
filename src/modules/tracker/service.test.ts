import { beforeEach, expect, it } from 'vitest';
import { emit, on } from '@/core/bus';
import { advanceTime } from '@/core/clock';
import { createEntity, db, updateEntity } from '@/core/db';
import { setTracker, startTracker } from './service';

startTracker();
const heard: string[] = [];
on('tracker.reached', (p) => heard.push(p.text));
const wait = () => new Promise((r) => setTimeout(r, 60));
beforeEach(async () => { await db.entities.clear(); heard.length = 0; });

it('connects trackers with rounds, ingame time, hands and foreign writers', async () => {
  const c = await createEntity('campaign', { name: 'K', data: { time: 1000 } });
  const cave = await createEntity('tracker', { name: 'Höhle', campaignId: c.id, data: { max: 2, style: 'countdown', takt: 'runde', thresholds: [{ at: 2, text: 'Sie stürzt ein' }] } });
  const moon = await createEntity('tracker', { name: 'Mond', campaignId: c.id, data: { max: 2, style: 'countdown', takt: 'spielzeit', schritt: 1440, dueTime: 1000 + 2880 } });
  const rite = await createEntity('tracker', { name: 'Ritual', campaignId: c.id, data: { max: 10, thresholds: [{ at: 7, text: 'Der Boden bebt' }] } });
  for (const round of [1, 2, 3]) { emit('combat.round', { combatId: 'x', round }, c.id); await wait(); }
  expect((await db.entities.get(cave.id))!.data.value).toBe(2);
  await advanceTime(c.id, 1440); await wait();
  expect((await db.entities.get(moon.id))!.data.value).toBe(1);
  await setTracker(rite.id, (v) => v + 3); await wait();
  await updateEntity<'tracker'>(rite.id, { data: { value: 8 } });
  emit('tracker.changed', { trackerId: rite.id, name: 'Ritual', value: 8, max: 10 }, c.id); await wait();
  await setTracker(rite.id, 9); await wait();
  expect(heard).toEqual(['Sie stürzt ein', 'Der Boden bebt']);
  expect((await db.entities.get(rite.id))!.data.verlauf.map((v: any) => v.to)).toEqual([9, 8, 3]);
});
