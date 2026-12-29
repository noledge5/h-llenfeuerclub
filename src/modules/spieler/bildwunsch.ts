import { db, getSetting } from '@/core/db';
import { type FaceCut, setPortrait } from '@/core/portrait';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { PORTRAETS, portraetDatei } from './boot';
import type { Bildwunsch } from './portraet';

/** The game master's side of a picture from a phone. The list is small and travels in every projection, the file lies beside it. */
type Liste = Record<string, Bildwunsch>;
const aendere = (fn: (l: Liste) => Liste) => db.transaction('rw', db.kv, async () => { await db.kv.put({ key: PORTRAETS, value: fn(((await db.kv.get(PORTRAETS))?.value ?? {}) as Liste) }); });
/** Own hero, or somebody who follows them. */
export async function darfBild(held: Entity<'character'> | undefined, fuer: Id): Promise<Entity<any> | null> {
  if (!held) return null; if (fuer === held.id) return held;
  const e = (await db.entities.get(fuer)) as Entity<any> | undefined; return e?.kind === 'npc' && !e.deletedAt && e.data.begleiter?.von === held.id ? e : null;
}
/** Puts a complete picture in front of the game master. Returns a sentence when it is no picture. A newer one replaces the one that waits. */
export async function legeVor(b: Omit<Bildwunsch, 'stand' | 'at'>, blob: Blob): Promise<string | null> {
  try { const img = await createImageBitmap(blob), ok = img.width > 15 && img.height > 15 && Math.max(img.width, img.height) <= 4096; img.close(); if (!ok) throw new Error('size'); } catch { return 'Dieses Bild lässt sich nicht lesen. Versuch es mit einem anderen.'; }
  await db.kv.put({ key: portraetDatei(b.von), value: { id: b.id, blob } });
  await aendere((l) => ({ ...l, [b.von]: { ...b, at: Date.now(), stand: 'offen' } })); return null;
}
/** Only the first answer counts, and only for the picture that was on the screen. */
async function antworte(b: Bildwunsch, stand: 'ja' | 'nein') { let mein = false; await aendere((l) => (l[b.von]?.id === b.id && l[b.von].stand === 'offen' ? ((mein = true), { ...l, [b.von]: { ...l[b.von], stand } }) : l)); return mein; }
export async function nimmBild(b: Bildwunsch, cut: FaceCut) {
  const datei = await getSetting<{ id: string; blob: Blob } | null>(portraetDatei(b.von), null), e = await db.entities.get(b.fuer);
  if (datei?.id !== b.id) return;
  if (!e || e.deletedAt) { if (await antworte(b, 'nein')) toast(`${b.name} gibt es nicht mehr.`, { tone: 'warnung' }); return; }
  if (!(await antworte(b, 'ja'))) return;
  try { const undo = await setPortrait(b.fuer, datei.blob, cut); await db.kv.delete(portraetDatei(b.von)); toast(`${b.name} hat ein neues Bild`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void undo() } }); }
  catch { await aendere((l) => (l[b.von]?.id === b.id ? { ...l, [b.von]: { ...l[b.von], stand: 'offen' } } : l)); toast('Das Bild ließ sich nicht speichern. Vielleicht ist der Speicher des Browsers voll.', { tone: 'gefahr' }); }
}
export async function lehneAb(b: Bildwunsch) { if (await antworte(b, 'nein')) await db.kv.delete(portraetDatei(b.von)); }
/** End of the round, or somebody was thrown out. */
export async function vergissBilder(von?: string) {
  const l = await getSetting<Liste>(PORTRAETS, {});
  if (von) { await db.kv.delete(portraetDatei(von)); await aendere(({ [von]: _, ...rest }) => rest); } else await db.kv.bulkDelete([PORTRAETS, ...Object.keys(l).map(portraetDatei)]);
}
