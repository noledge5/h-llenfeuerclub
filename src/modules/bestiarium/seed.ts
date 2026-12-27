import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';

/** SRD monsters, ids `srd-monster-<slug>`. Built by tools/srd/monster.mjs. */
export async function srdMonsters(): Promise<Entity<'monster'>[]> {
  const rows = (await import('./srd.json')).default as any[];
  // old dates: library content never shows up under "recently edited"
  return rows.map((r) => draftEntity('monster', { ...r, campaignId: null, createdAt: 1, updatedAt: 1 }));
}
