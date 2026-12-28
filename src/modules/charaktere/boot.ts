import { liveQuery } from 'dexie';
import { db } from '@/core/db';
import type { Entity } from '@/core/types';
import { refreshDerived, relink } from './bauen';
import { folgeGestalten } from './gestaltTaten';
import { followOwnRules, ownReady } from './eigen';

export function boot() {
  followOwnRules();
  folgeGestalten();
  liveQuery(() => db.entities.where('kind').equals('character').toArray()).subscribe({ next: async (rows) => { await ownReady; void refreshDerived(rows as Entity<'character'>[]); }, error: (e) => console.error('charaktere', e) });
  // the libraries are written after boot
  setTimeout(() => void relink().catch((e) => console.error('charaktere', e)), 6000);
}
