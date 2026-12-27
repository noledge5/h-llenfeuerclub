import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import type { HandoutFull } from './types';

export const dataOf = (e: Pick<Entity<'handout'>, 'data'>) => e.data as HandoutFull;
/** Everybody sees it on the players' screen and keeps it. */
export async function showToAll(e: Entity<'handout'>) {
  await updateEntity<'handout'>(e.id, { visibility: 'players' }, { version: false });
  await setStage({ mode: 'handout', entityId: e.id, assetId: null, title: undefined, text: undefined });
  toast(`„${e.name}“ liegt auf dem Spielerbildschirm`, { tone: 'gut' });
}
export async function clearStage() { await setStage({ mode: 'titel', entityId: null, assetId: null, title: undefined, text: undefined, camera: null }); }
export const setReader = (e: Entity<any>, who: Id, on: boolean) => updateEntity(e.id, (x) => { x.knownBy = on ? [...new Set([...(x.knownBy ?? []), who])] : (x.knownBy ?? []).filter((k) => k !== who); }, { version: false });
export async function trash(e: Entity<any>) {
  await deleteEntity(e.id);
  toast(`„${e.name}“ liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } });
}
