import { liveQuery } from 'dexie';
import { db, updateEntity } from '@/core/db';
import { toast } from '@/core/store';
import type { CharacterData, Entity } from '@/core/types';

/**
 * A hero's figure follows the equipment on the sheet: draw the axe, and the token holds an axe. Every figure can switch it off.
 * The first look only remembers what is worn, so a figure designed by hand stays as it is until the equipment changes.
 */
export const wornKey = (d: CharacterData) => `~${(d.inventory ?? []).filter((i) => i.equipped).map((i) => `${i.name}/${i.slot ?? ''}`).sort().join('|')}`;
/** Keys used to hold the id of the item too. It arrives late when the library is still being filled, and nothing was put on or off by that. */
export const knownKey = (old: string | undefined) => (old === undefined || old.startsWith('~') ? old : `~${old.split('|').filter(Boolean).map((x) => x.slice(x.indexOf('/') + 1)).sort().join('|')}`);
export const follows = (f: Entity<'figure'>) => (f.data as any).gearFollows !== false;

async function dress(heroes: Entity<'character'>[]) {
  for (const h of heroes) {
    const id = h.data.figureId, f = id ? ((await db.entities.get(id)) as Entity<'figure'> | undefined) : undefined;
    if (!f || f.deletedAt || heroes.filter((x) => x.data.figureId === id).length > 1) continue;
    const key = wornKey(h.data), old = knownKey((f.data as any).gear);
    if (old === key) continue;
    if (old === undefined || !follows(f) || f.data.design.bild) { await updateEntity<'figure'>(f.id, { data: { gear: key } as any }, { version: false }); continue; }
    const { bakeFigure, equip } = await import('./bake'), before = f.data.design, design = await equip(before, h);
    await updateEntity<'figure'>(f.id, { data: { gear: key, design } as any });
    if (JSON.stringify(design) === JSON.stringify(before)) continue;
    await bakeFigure(f.id);
    toast(`Die Figur von ${h.name} zeigt die neue Ausrüstung.`, { action: { label: 'Rückgängig', run: () => void updateEntity<'figure'>(f.id, { data: { design: before } }).then(() => bakeFigure(f.id)) } });
  }
}
/** One window does it, the others wait until it closes. */
export function startWardrobe() {
  if (typeof location === 'undefined' || location.hash.startsWith('#/spieler')) return;
  const run = () => new Promise<void>(() => {
    let queue: Promise<unknown> = Promise.resolve();
    liveQuery(() => db.entities.where('kind').equals('character').filter((e) => !e.deletedAt && !!e.data.figureId).toArray() as Promise<Entity<'character'>[]>)
      .subscribe({ next: (l) => { queue = queue.then(() => dress(l)).catch((e) => console.error('Garderobe', e)); }, error: (e) => console.error('Garderobe', e) });
  });
  if (navigator.locks) void navigator.locks.request('hfc-garderobe', run).catch(() => {}); else void run();
}
