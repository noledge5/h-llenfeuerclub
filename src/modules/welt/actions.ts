import { emit } from '@/core/bus';
import { createEntity, deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useEntities } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { campaignId, toast } from '@/core/store';
import type { Entity, Id, Kind, LoreType, PlaceType } from '@/core/types';
import { loreType, placeType, stateInfo, type StateLog } from './model';

export const WORLD_KINDS: Kind[] = ['place', 'lore', 'note', 'npc', 'faction', 'quest', 'event', 'scene', 'map', 'character', 'handout', 'adventure'];
/** All entries of the campaign that tell something about the world. One live query for the whole module. */
export const useWorld = () => useEntities(WORLD_KINDS as any, { scope: 'kampagne' }) as Entity<any>[] | undefined;
export const viewHref = (view: string, extra: Record<string, string> = {}) => moduleHref('welt', undefined, { ansicht: view, ...extra });

export async function createPlace(type: PlaceType, parentId?: Id | null, name?: string) {
  const e = await createEntity('place', { name: name ?? `Neu: ${placeType(type).one}`, campaignId: campaignId(), data: { type, parentId: parentId ?? null } });
  navigate(`m/welt/${e.id}?neu=1`);
  return e;
}
export async function createLore(type: LoreType, name?: string) {
  const e = await createEntity('lore', { name: name ?? `Neu: ${loreType(type).one}`, campaignId: campaignId(), data: { type } });
  navigate(`m/welt/${e.id}?neu=1`);
  return e;
}
export async function createNote(name = 'Neue Notiz') { const e = await createEntity('note', { name, campaignId: campaignId() }); navigate(`m/welt/${e.id}?neu=1`); return e; }

export async function moveParty(campaign: Entity<'campaign'>, place: Entity<any>) {
  const before = campaign.data.locationId ?? null;
  await updateEntity<'campaign'>(campaign.id, { data: { locationId: place.id } }, { version: false });
  if (!place.data.discovered) await updateEntity(place.id, { data: { discovered: true } });
  emit('party.moved', { placeId: place.id, name: place.name }, campaign.id);
  toast(`Die Gruppe ist jetzt hier: ${place.name}.`, { tone: 'gut', action: { label: 'Rückgängig', run: () => void updateEntity<'campaign'>(campaign.id, { data: { locationId: before } }, { version: false }) } });
}
export async function removeEntry(e: Entity<any>, then?: string) {
  await deleteEntity(e.id);
  if (then !== undefined) navigate(then);
  toast(`„${e.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } });
}
/** Changes the state of a place and keeps the history with the ingame date. */
export async function setPlaceState(id: Id, state: string, at: number, text?: string) {
  await updateEntity(id, (e: Entity<any>) => { const log: StateLog[] = e.data.stateLog ?? []; if (!log.length && e.data.state) log.push({ id: newId(), at, state: e.data.state, text: 'Ausgangslage' }); e.data.state = state; e.data.stateLog = [...log, { id: newId(), at, state, text: text?.trim() || undefined }]; });
  toast(`Zustand: ${stateInfo(state)?.name ?? state}.`);
}
