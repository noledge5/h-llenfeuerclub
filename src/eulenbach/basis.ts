import { DEFAULT_CALENDAR, toTime } from '@/core/clock';
import { draftEntity, type NewEntity } from '@/core/db';
import type { Entity, Id, Kind } from '@/core/types';

export const EULENBACH_ID = 'eul-kampagne';
export const SOURCE = 'eigen';
/** 12. Rabenflug 312, late afternoon: the village comes into sight. Sunset, and with it the fog, is at six. */
export const NOW = toTime(DEFAULT_CALENDAR, 312, 9, 12, 16, 30);
export const DAWN = toTime(DEFAULT_CALENDAR, 312, 9, 13, 7, 0);
export const daysAgo = (n: number, hour = 12) => toTime(DEFAULT_CALENDAR, 312, 9, 12 - n, hour);
export const yearsAgo = (n: number) => toTime(DEFAULT_CALENDAR, 312 - n, 9, 12, 12);

/** All ids are fixed and start with `eul-`. The save of the old helper finds its scenes, clues and people by them. */
export function make<K extends Kind>(kind: K, id: Id, init: NewEntity<K>): Entity<K> {
  return draftEntity(kind, { ...init, id, campaignId: EULENBACH_ID, source: SOURCE });
}
