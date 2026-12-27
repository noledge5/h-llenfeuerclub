import { draftEntity } from '@/core/db';
import type { Entity } from '@/core/types';

/** SRD spells, ids `srd-zauber-<deutscher-name>`. Built by tools/srd/zauber.mjs. */
export async function srdSpells(): Promise<Entity<'spell'>[]> {
  const rows = (await import('./srd.json')).default as any[];
  return rows.map((r) => draftEntity('spell', { ...r, campaignId: null, visibility: 'players', createdAt: 1, updatedAt: 1 }));
}
