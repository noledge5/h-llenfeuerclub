import { liveQuery } from 'dexie';
import { db } from '@/core/db';
import type { Entity } from '@/core/types';
import { refreshDerived } from './bauen';

export function boot() {
  liveQuery(() => db.entities.where('kind').equals('character').toArray()).subscribe({ next: (rows) => { void refreshDerived(rows as Entity<'character'>[]); }, error: (e) => console.error('charaktere', e) });
}
