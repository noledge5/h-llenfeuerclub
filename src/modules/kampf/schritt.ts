import { db } from '@/core/db';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { remember } from '@/modules/spieltisch/verlauf';
import { optionen, rueckgaengig, type Tat, tu } from './aktionen';
import * as L from './logik';

/** One step in the fight that the undo of the table takes back too. */
export async function schritt(mapId: Id | null | undefined, kampf: Id, label: string, tat: Tat) {
  const letzter = async () => (await db.versions.where('entityId').equals(kampf).primaryKeys()).sort((a, b) => Number(b) - Number(a))[0];
  const r = await tu(kampf, tat);
  if (!r) return r;
  if (!mapId) return r;
  let stand = await letzter();
  remember(mapId, label, async (back) => {
    if (back) { if ((await letzter()) !== stand) { toast('Im Kampf ist seitdem mehr geschehen. Nimm es dort Schritt für Schritt zurück.', { tone: 'warnung' }); return; } await rueckgaengig(kampf); }
    else { await tu(kampf, tat); stand = await letzter(); }
  });
  return r;
}
/** On to the next one in the order, from the table or from a phone. */
export async function weiter(mapId: Id | null | undefined, kampf: Id) { const o = await optionen(); return schritt(mapId, kampf, 'Nächster Zug', (x) => L.naechster(x.status === 'pause' ? L.fortsetze(x) : x, Date.now(), { dauern: o.dauern, wellen: o.wellen })); }
