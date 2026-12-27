import { db, updateEntity } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import { resetsOn } from './logic';

export async function refill(event: string, campaign: Id | null) {
  const per = resetsOn[event] ?? [], rows = (await db.entities.where('kind').equals('feature').toArray()) as Entity<'feature'>[];
  for (const f of rows) if (!f.deletedAt && (f.campaignId === campaign || !f.campaignId) && f.data.uses?.used && per.includes(f.data.uses.per)) await updateEntity<'feature'>(f.id, (e) => { e.data.uses = { ...e.data.uses!, used: 0 }; }, { version: false });
}
