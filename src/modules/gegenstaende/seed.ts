import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';

/** SRD equipment and magic items, ids `srd-ding-<deutscher-name>`. Built by tools/srd/dinge.mjs. */
export async function srdItems(): Promise<Entity<'item'>[]> {
  const rows = (await import('./srd.json')).default as any[];
  return rows.map((r) => draftEntity('item', { ...r, campaignId: null, visibility: r.data.magic ? 'dm' : 'players', createdAt: 1, updatedAt: 1 }));
}
