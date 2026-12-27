import { emit } from '@/core/bus';
import { createEntity, db, draftEntity, newId, updateEntity } from '@/core/db';
import { navigate } from '@/core/router';
import { sound } from '@/core/sound';
import { setStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity, Id, SceneType } from '@/core/types';
import { applyPatch, diffEntity, edgesOf, History, layoutGraph, startScene, type Adventure, type Move, type Scene, type Step } from './logic';
import { buildTemplate, type Template } from './templates';

/** Writes of the story editor. Everything that changes the board goes through record(), so it can be undone. */

const histories = new Map<Id, History>();
export const historyOf = (adventureId: Id) => { let h = histories.get(adventureId); if (!h) histories.set(adventureId, (h = new History())); return h; };
const batch = <T,>(run: () => Promise<T>) => db.transaction('rw', db.entities, db.versions, run);
const read = async (ids: Id[]) => (await db.entities.bulkGet(ids)) as (Entity | undefined)[];

/** Runs a change and remembers what it did to the given and the returned (new) entities. */
export async function record(adventureId: Id, label: string, ids: Id[], run: () => Promise<Id[] | void>): Promise<Id[]> {
  const before = new Map((await read(ids)).filter(Boolean).map((e) => [e!.id, structuredClone(e!)]));
  const made = (await batch(run)) ?? [];
  const all = [...new Set([...ids, ...made])], after = await read(all);
  historyOf(adventureId).push({ label, changes: all.map((id, i) => diffEntity(before.get(id), after[i])).filter((c) => c !== null) });
  return made;
}
async function play(step: Step, side: 'before' | 'after') {
  await db.transaction('rw', db.entities, async () => {
    for (const c of step.changes) {
      const e = await db.entities.get(c.id), p = c[side];
      if (e) await db.entities.put(p ? { ...applyPatch(e, p), updatedAt: Date.now() } : { ...e, deletedAt: Date.now() });
    }
  });
}
export async function undo(adventureId: Id) { const s = historyOf(adventureId).undo(); if (s) await play(s, 'before'); }
export async function redo(adventureId: Id) { const s = historyOf(adventureId).redo(); if (s) await play(s, 'after'); }

export const scenesOf = async (adventureId: Id): Promise<Scene[]> => (await db.entities.where('kind').equals('scene').toArray()).filter((e) => !e.deletedAt && e.data.adventureId === adventureId) as Scene[];

const NEW_NAMES: Record<SceneType, string> = { szene: 'Neue Szene', begegnung: 'Neue Begegnung', ereignis: 'Neues Ereignis', dialog: 'Neues Gespräch', entscheidung: 'Neue Entscheidung', ende: 'Neues Ende' };
export async function addScene(a: Adventure, o: { type?: SceneType; x: number; y: number; from?: Id; label?: string }): Promise<Id> {
  const type = o.type ?? 'szene', id = newId();
  await record(a.id, 'Szene anlegen', o.from ? [o.from] : [], async () => {
    await createEntity('scene', { id, name: NEW_NAMES[type], campaignId: a.campaignId, data: { type, adventureId: a.id, x: Math.round(o.x), y: Math.round(o.y) } });
    if (o.from) await updateEntity<'scene'>(o.from, (e) => { e.data.next = [...(e.data.next ?? []), { id: newId(), to: id, label: o.label }]; });
    return [id];
  });
  return id;
}
export const connect = (a: Id, from: Id, to: Id) => record(a, 'Verbinden', [from], async () => { await updateEntity<'scene'>(from, (e) => { if (!e.data.next.some((n) => n.to === to)) e.data.next.push({ id: newId(), to }); }); });
export const editEdge = (a: Id, from: Id, edge: Id, patch: { label?: string; condition?: string; to?: Id }) => record(a, 'Wahl ändern', [from], async () => { await updateEntity<'scene'>(from, (e) => { e.data.next = e.data.next.map((n) => (n.id === edge ? { ...n, ...patch } : n)); }); });
/** Deletes scenes and edges in one step. The scenes go to the trash. */
export async function removeParts(a: Id, sceneIds: Id[], edges: { from: Id; id: Id }[]) {
  const from = [...new Set(edges.map((e) => e.from))];
  await record(a, sceneIds.length ? 'Szenen löschen' : 'Verbindung lösen', [...new Set([...sceneIds, ...from])], async () => {
    for (const id of sceneIds) await db.entities.update(id, { deletedAt: Date.now() });
    for (const f of from) await updateEntity<'scene'>(f, (e) => { e.data.next = e.data.next.filter((n) => !edges.some((x) => x.id === n.id)); });
  });
  if (sceneIds.length) toast(sceneIds.length === 1 ? 'Szene liegt im Papierkorb.' : `${sceneIds.length} Szenen liegen im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void undo(a) } });
}
export const moveScenes = (a: Id, to: { id: Id; x: number; y: number }[], label = 'Verschieben') => record(a, label, to.map((t) => t.id), async () => { for (const t of to) await updateEntity<'scene'>(t.id, { data: { x: Math.round(t.x), y: Math.round(t.y) } }, { version: false }); });
export async function arrange(a: Id) {
  const scenes = await scenesOf(a), start = startScene(scenes, ((await db.entities.get(a)) as Adventure | undefined)?.data.startId)?.id, pos = layoutGraph(scenes.map((s) => s.id), edgesOf(scenes), { start });
  await moveScenes(a, scenes.map((s) => ({ id: s.id, ...pos.get(s.id)! })), 'Anordnen');
}
export const setType = (a: Id, ids: Id[], type: SceneType) => record(a, 'Art ändern', ids, async () => { for (const id of ids) await updateEntity<'scene'>(id, { data: { type } }); });

// ------------------------------------------------------------------ copy and paste
let clip: Scene[] = [];
export const hasClip = () => clip.length > 0;
export function copyScenes(scenes: Scene[]) { clip = structuredClone(scenes); return clip.length; }
/** Pastes with the connections between the copied scenes, connections to others are dropped. */
export async function pasteScenes(a: Adventure, shift = 60): Promise<Id[]> {
  if (!clip.length) return [];
  const map = new Map(clip.map((s) => [s.id, newId()]));
  return record(a.id, 'Einfügen', [], async () => {
    for (const s of clip) await createEntity('scene', { ...s, id: map.get(s.id)!, campaignId: a.campaignId, createdAt: undefined, updatedAt: undefined, data: { ...s.data, adventureId: a.id, x: s.data.x + shift, y: s.data.y + shift, done: false, chosen: undefined, order: undefined, next: s.data.next.filter((n) => map.has(n.to)).map((n) => ({ ...n, id: newId(), to: map.get(n.to)! })) } });
    return [...map.values()];
  });
}

// ------------------------------------------------------------------ tree
export async function applyMoves(all: Entity<any>[], moves: Move[]) {
  await batch(async () => { for (const m of moves) { const e = all.find((x) => x.id === m.id)!; await updateEntity(m.id, { data: { order: m.order, [e.kind === 'scene' ? 'adventureId' : 'parentId']: m.parentId } }, { version: false }); } });
}
export async function removeBranch(ids: Id[], name: string) {
  const at = Date.now();
  await db.transaction('rw', db.entities, async () => { for (const id of ids) await db.entities.update(id, { deletedAt: at }); });
  toast(`„${name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void db.transaction('rw', db.entities, async () => { for (const id of ids) await db.entities.update(id, { deletedAt: null }); }) } });
}
const TYPE_MUSIC: Partial<Record<SceneType, string>> = { begegnung: 'kampf', ereignis: 'unheimlich', dialog: 'ruhe', ende: 'sieg' };
const BASE_MUSIC: Record<Template['id'], string> = { dorf: 'geheimnis', dungeon: 'unheimlich', krimi: 'geheimnis', reise: 'reise', ueberfall: 'geheimnis' };
/** Writes a ready-made graph with the words the user filled in. */
export async function createFromTemplate(t: Template, words: Record<string, string>, campaignId: Id, parentId?: Id | null): Promise<Id> {
  const { adventure, scenes } = buildTemplate(t, words), id = newId(), ids = new Map(scenes.map((s) => [s.key, newId()]));
  const drafts = scenes.map((s) => draftEntity('scene', { id: ids.get(s.key)!, name: s.name, campaignId, secret: s.secret, body: s.body, source: 'eigen', data: { type: s.type, adventureId: id, readAloud: s.read, consequence: s.effect, condition: s.condition, minutes: s.min, music: TYPE_MUSIC[s.type] ?? BASE_MUSIC[t.id], checklist: (s.check ?? []).map((text) => ({ id: newId(), text, done: false })), next: (s.next ?? []).map(([to, label, condition]) => ({ id: newId(), to: ids.get(to)!, label, condition })), trigger: s.trigger ?? null } }));
  const pos = layoutGraph(drafts.map((d) => d.id), edgesOf(drafts), { start: drafts[0].id });
  for (const d of drafts) Object.assign(d.data, pos.get(d.id));
  await db.transaction('rw', db.entities, async () => {
    await db.entities.put(draftEntity('adventure', { id, name: adventure.name, summary: adventure.summary, secret: adventure.secret, campaignId, source: 'eigen', tags: [t.name], data: { level: 'abenteuer', status: 'entwurf', order: Date.now(), parentId: parentId ?? null, startId: drafts[0].id } }));
    await db.entities.bulkPut(drafts);
  });
  emit('entity.created', { id, kind: 'adventure', name: adventure.name }, campaignId);
  return id;
}

// ------------------------------------------------------------------ at the table
export const playHref = (id: Id) => `#/m/abenteuer/${encodeURIComponent(id)}/spielen`;
/** Clears what the last picture or handout left behind, so no old title stays on the players' screen. */
export const showMap = (mapId: Id) => setStage({ mode: 'karte', mapId, title: undefined, text: undefined, entityId: null, assetId: null, camera: null });
/** One click: scene runs, music, map on the players' screen, the party is at the place. */
export async function startSceneNow(scene: Scene) {
  const cid = scene.campaignId, d = scene.data;
  if (d.done) await updateEntity<'scene'>(scene.id, { data: { done: false } }, { version: false });
  if (cid) await updateEntity<'campaign'>(cid, { data: { currentSceneId: scene.id, nextSceneId: null, ...(d.placeId ? { locationId: d.placeId } : {}) } }, { version: false });
  if (cid) await dropDue(cid, scene.id);
  if (d.adventureId) await updateEntity<'adventure'>(d.adventureId, (a) => { if (a.data.status !== 'fertig') a.data.status = 'laeuft'; }, { version: false });
  if (d.music) sound.music(d.music);
  if (d.mapId) await showMap(d.mapId);
  emit('scene.started', { sceneId: scene.id, name: scene.name }, cid);
  const place = d.placeId ? await db.entities.get(d.placeId) : undefined;
  if (place) emit('party.moved', { placeId: place.id, name: place.name }, cid);
}
/** Done, consequence noted. `edge` = the way the group chose, it becomes the next scene. */
export async function finishScene(scene: Scene, edge?: Scene['data']['next'][number]) {
  const cid = scene.campaignId, c = cid ? ((await db.entities.get(cid)) as Entity<'campaign'> | undefined) : undefined;
  await updateEntity<'scene'>(scene.id, { data: { done: true, chosen: edge?.id ?? scene.data.chosen, outcome: { at: Date.now(), time: c?.data.time, label: edge?.label, consequence: scene.data.consequence } } });
  if (c) await updateEntity<'campaign'>(c.id, { data: { currentSceneId: c.data.currentSceneId === scene.id ? null : c.data.currentSceneId, nextSceneId: edge?.to ?? null } }, { version: false });
  if (edge) emit('note.logged', { text: `Entscheidung in „${scene.name}“: ${edge.label || 'Weiter'}${scene.data.consequence ? `. Folge: ${scene.data.consequence}` : ''}`, marked: true }, cid);
  else if (scene.data.consequence) emit('note.logged', { text: `Folge aus „${scene.name}“: ${scene.data.consequence}`, marked: true }, cid);
  emit('scene.completed', { sceneId: scene.id, name: scene.name }, cid);
  if (scene.data.type === 'ende' && scene.data.adventureId) await updateEntity<'adventure'>(scene.data.adventureId, { data: { status: 'fertig', endingId: scene.id } }, { version: false });
}
export const reopenScene = (scene: Scene) => updateEntity<'scene'>(scene.id, { data: { done: false, chosen: undefined } }, { version: false });

// ------------------------------------------------------------------ due events
export interface Due { id: Id; sceneId: Id; why: string; at: number }
export const DUE_KEY = (campaignId: Id | null) => `abenteuer:faellig:${campaignId ?? ''}`;
export async function addDue(campaignId: Id, scenes: Scene[], why: string) {
  await db.transaction('rw', db.kv, async () => {
    const key = DUE_KEY(campaignId), old: Due[] = (await db.kv.get(key))?.value ?? [];
    await db.kv.put({ key, value: [...old.filter((d) => !scenes.some((s) => s.id === d.sceneId)), ...scenes.map((s) => ({ id: newId(), sceneId: s.id, why, at: Date.now() }))].slice(-30) });
  });
  for (const s of scenes) toast(`Fällig: ${s.name} (${why})`, { tone: 'warnung', action: { label: 'Öffnen', run: () => navigate(playHref(s.id)) } });
}
export const dropDue = (campaignId: Id, sceneId: Id) => db.transaction('rw', db.kv, async () => { const key = DUE_KEY(campaignId), old: Due[] = (await db.kv.get(key))?.value ?? []; await db.kv.put({ key, value: old.filter((d) => d.sceneId !== sceneId) }); });
