import { newId, updateEntity, db } from '@/core/db';
import { sound } from '@/core/sound';
import { type Film, setStage } from '@/core/stage';
import type { Entity, Id } from '@/core/types';

/** A scene card: picture, title and sound that enter together. Kept at the campaign (`data.auftritte`). */
export type Fahrt = Film['fahrt'];
export interface Auftritt { id: Id; titel: string; text?: string; assetId: Id | null; /** mood or playlist; undefined = leave the music alone, null = silence */ musik?: string | null; /** undefined = leave the ambience alone */ umgebung?: string[]; fahrt: Fahrt }
export const FAHRTEN: { value: Fahrt; label: string }[] = [{ value: 'naeher', label: 'Näher heran' }, { value: 'rechts', label: 'Nach rechts' }, { value: 'links', label: 'Nach links' }, { value: 'still', label: 'Ruhig' }];
export const neuerAuftritt = (p: Partial<Auftritt> = {}): Auftritt => ({ id: newId(), titel: '', assetId: null, fahrt: 'naeher', ...p });
export const auftritteVon = (c?: Entity<any> | null): Auftritt[] => (Array.isArray(c?.data?.auftritte) ? c!.data.auftritte : []);
/** Changes the cards from their stored state, so that two quick changes both count. */
export const aendereAuftritte = (campaignId: Id, fn: (l: Auftritt[]) => Auftritt[]) => updateEntity(campaignId, (c: Entity<any>) => { c.data.auftritte = fn(auftritteVon(c)); });

export async function spieleAuftritt(a: Auftritt) {
  if (a.musik !== undefined) sound.music(a.musik);
  if (a.umgebung) sound.ambience(a.umgebung);
  await setStage({ mode: a.assetId ? 'bild' : 'titel', assetId: a.assetId, entityId: null, title: a.titel || undefined, text: a.text ?? '', camera: null, film: { id: a.id, fahrt: a.fahrt } });
}
export async function spieleAuftrittMit(campaignId: Id, id: Id) { const a = auftritteVon(await db.entities.get(campaignId)).find((x) => x.id === id); if (a) await spieleAuftritt(a); return !!a; }
