import { DEFAULT_CALENDAR, toTime } from '@/core/clock';
import { draftEntity, type NewEntity } from '@/core/db';
import type { Entity, Id, Kind } from '@/core/types';

export const EXAMPLE_ID = 'bsp-kampagne';
export const SOURCE = 'beispiel';
/** 11. Rabenflug 312, 18:40, a foggy autumn evening. Two days later the moon is full (28 day cycle, see core/clock.ts). */
export const NOW = toTime(DEFAULT_CALENDAR, 312, 9, 11, 18, 40);
export const date = (year: number, month: number, day: number, hour = 12, minute = 0) => toTime(DEFAULT_CALENDAR, year, month, day, hour, minute);

/** All ids are fixed and start with `bsp-`, so every cross reference can be checked by a test. */
export function make<K extends Kind>(kind: K, id: Id, init: NewEntity<K>): Entity<K> {
  return draftEntity(kind, { ...init, id, campaignId: EXAMPLE_ID, source: SOURCE });
}
export const list = (texts: string[], done = 0) => texts.map((text, i) => ({ id: `p${i + 1}`, text, done: i < done }));
