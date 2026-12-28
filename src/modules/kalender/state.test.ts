import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CALENDAR, toTime } from '@/core/clock';
import { createEntity, db, updateEntity } from '@/core/db';
import type { Entity } from '@/core/types';
import { applyWeather, rest } from './state';

describe('Wetter der Kampagne', () => {
  it('erzähltes Wetter bleibt für heute stehen und wechselt erst am nächsten Tag', async () => {
    const now = toTime(DEFAULT_CALENDAR, 312, 9, 12, 16, 30), c = await createEntity('campaign', { name: 'Test', campaignId: null, data: { time: now, weather: { kind: 'nebel', temperature: 8, text: 'Kühler Herbstabend' } } as any });
    const read = async () => ((await db.entities.get(c.id)) as Entity<'campaign'>).data;
    await applyWeather(c.id); expect((await read()).weather).toMatchObject({ kind: 'nebel', temperature: 8, text: 'Kühler Herbstabend' });
    await updateEntity<'campaign'>(c.id, { data: { time: now + 1440 } });
    await applyWeather(c.id); expect((await read()).weather?.text).not.toBe('Kühler Herbstabend');
    // the plain start value of a new campaign is no story
    const n = await createEntity('campaign', { name: 'Neu', campaignId: null, data: { time: now } }); await applyWeather(n.id); expect(((await db.entities.get(n.id)) as Entity<'campaign'>).data.weather?.text).toBeTruthy();
  });
  it('die lange Rast der Gruppe heilt, und wer am Boden liegt, bleibt liegen', async () => {
    const a = await createEntity('character', { name: 'A', data: { hp: 3, maxHp: 11, classes: [], resources: [], features: [] } as any }), b = await createEntity('character', { name: 'B', data: { hp: 0, maxHp: 9, classes: [], resources: [], features: [] } as any });
    const c = await createEntity('campaign', { name: 'Rast', campaignId: null, data: { time: 1000, party: [a.id, b.id] } as any });
    await rest(c, 'lang', DEFAULT_CALENDAR); const hp = async (id: string) => ((await db.entities.get(id)) as Entity<'character'>).data.hp;
    expect([await hp(a.id), await hp(b.id), ((await db.entities.get(c.id)) as Entity<'campaign'>).data.time]).toEqual([11, 0, 1480]);
  });
});
