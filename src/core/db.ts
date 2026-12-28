import Dexie, { type Table } from 'dexie';
import { nanoid } from 'nanoid';
import { emit } from './bus';
import type { Asset, Entity, Id, Kind, Link, LogEntry } from './types';

export interface Version { id?: number; entityId: Id; at: number; snapshot: Entity }
export interface Setting { key: string; value: any }

class AppDb extends Dexie {
  entities!: Table<Entity<any>, Id>;
  assets!: Table<Asset, Id>;
  log!: Table<LogEntry, number>;
  versions!: Table<Version, number>;
  kv!: Table<Setting, string>;
  constructor() {
    super('hoellenfeuerclub');
    this.version(1).stores({
      entities: 'id, kind, campaignId, [campaignId+kind], updatedAt, name, *tags, deletedAt',
      assets: 'id, name, type, hash, *tags, createdAt',
      log: '++id, at, campaignId, type, [campaignId+type]',
      versions: '++id, entityId, at',
      kv: 'key',
    });
  }
}

export const db = new AppDb();
export const newId = (): Id => nanoid(12);

export type NewEntity<K extends Kind> = Partial<Omit<Entity<K>, 'data' | 'kind'>> & { name: string; data?: Partial<Entity<K>['data']> };

/** Defaults so that a fresh entity is always valid for its module. */
const DEFAULTS: Partial<Record<Kind, () => Record<string, any>>> = {
  campaign: () => ({ rules: '2024', time: 0, weather: { kind: 'klar', temperature: 14 }, party: [], scenery: 'glut' }),
  session: () => ({ number: 1, status: 'geplant', checklist: [], sceneIds: [] }),
  todo: () => ({ done: false }),
  tracker: () => ({ value: 0, max: 6, style: 'uhr', thresholds: [] }),
  adventure: () => ({ level: 'abenteuer', status: 'entwurf', order: Date.now() }),
  scene: () => ({ type: 'szene', x: 0, y: 0, next: [], checklist: [], npcIds: [] }),
  encounter: () => ({ foes: [], waves: [] }),
  quest: () => ({ type: 'neben', status: 'offen', goals: [], reward: {} }),
  handout: () => ({ style: 'pergament', text: '' }),
  place: () => ({ type: 'region' }),
  faction: () => ({ type: 'Gilde', reputation: 0, relations: [] }),
  lore: () => ({ type: 'sonstiges' }),
  event: () => ({ time: 0, type: 'geschichte' }),
  npc: () => ({ attitude: 0, status: 'lebt', relations: [], memories: [], schedule: [] }),
  monster: () => ({ size: 'mittel', type: 'Humanoid', ac: 10, hp: 10, speed: { gehen: 9 }, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, cr: 0, xp: 10, pb: 2, senses: { passiv: 10 }, traits: [], actions: [] }),
  item: () => ({ category: 'ausruestung' }),
  spell: () => ({ level: 0, school: 'hervorrufung', castingTime: 'Aktion', range: '18 m', components: { v: true, s: true }, duration: 'Unmittelbar', classes: [] }),
  character: () => ({ rules: '2024', species: '', background: '', classes: [], xp: 0, abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, skills: {}, saves: [], languages: ['Gemeinsprache'], proficiencies: [], feats: [], features: [], hp: 10, maxHp: 10, tempHp: 0, hitDiceUsed: 0, deathSaves: { success: 0, fail: 0 }, exhaustion: 0, inspiration: false, conditions: [], slotsUsed: {}, resources: [], spells: [], inventory: [], coins: { gm: 0, sm: 0, km: 0 }, speed: 9 }),
  map: () => ({ w: 30, h: 20, cell: 70, grid: { type: 'quadrat', visible: true, unit: 1.5 }, walls: [], lights: [], tokens: [], objects: [], fog: { enabled: false, ops: [] }, ambient: 1 }),
  combat: () => ({ status: 'vorbereitung', round: 0, turn: 0, combatants: [], log: [] }),
  figure: () => ({ design: {} }),
  effect: () => ({ steps: [] }),
  playlist: () => ({ category: 'musik', tracks: [], loop: true }),
  table: () => ({ category: 'Eigene', rows: [] }),
  automation: () => ({ enabled: true, confirm: true, trigger: { event: '' }, conditions: [], actions: [] }),
  proposal: () => ({ actions: [], status: 'offen' }),
};

export function draftEntity<K extends Kind>(kind: K, init: NewEntity<K>): Entity<K> {
  const now = Date.now();
  return {
    id: init.id ?? newId(), kind, campaignId: init.campaignId ?? null, name: init.name, summary: init.summary, image: init.image,
    tags: init.tags ?? [], favorite: init.favorite ?? false, visibility: init.visibility ?? 'dm', knownBy: init.knownBy, body: init.body, secret: init.secret,
    data: { ...(DEFAULTS[kind]?.() ?? {}), ...(init.data ?? {}) } as Entity<K>['data'],
    links: init.links ?? [], source: init.source, createdAt: init.createdAt ?? now, updatedAt: init.updatedAt ?? now, deletedAt: null,
  };
}

/** Pass campaignId: the active campaign, or null for the library. */
export async function createEntity<K extends Kind>(kind: K, init: NewEntity<K>): Promise<Entity<K>> {
  const e = draftEntity(kind, init);
  await db.entities.put(e);
  emit('entity.created', { id: e.id, kind, name: e.name }, e.campaignId);
  return e;
}

/** Merge into the entity. `patch.data` is merged one level deep. A function gets a copy to change. */
export async function updateEntity<K extends Kind = any>(
  id: Id,
  patch: Partial<Omit<Entity<K>, 'data'>> & { data?: Partial<Entity<K>['data']> } | ((e: Entity<K>) => void),
  opts: { version?: boolean } = {},
): Promise<Entity<K> | undefined> {
  return db.transaction('rw', db.entities, db.versions, async () => {
    const old = (await db.entities.get(id)) as Entity<K> | undefined;
    if (!old) return undefined;
    const next = structuredClone(old);
    if (typeof patch === 'function') patch(next);
    else {
      const { data, ...rest } = patch;
      Object.assign(next, rest);
      if (data) next.data = { ...(next.data as any), ...(data as any) };
    }
    next.updatedAt = Date.now();
    if (opts.version !== false) await keepVersion(old);
    await db.entities.put(next);
    return next;
  });
}

/** At most one version per entity and minute, at most 40 per entity. */
async function keepVersion(old: Entity) {
  if (old.kind === 'combat' || old.kind === 'proposal') return;
  const all = await db.versions.where('entityId').equals(old.id).sortBy('at');
  const last = all[all.length - 1];
  if (last && Date.now() - last.at < 60_000) return;
  await db.versions.add({ entityId: old.id, at: Date.now(), snapshot: old });
  if (all.length > 40) await db.versions.bulkDelete(all.slice(0, all.length - 40).map((v) => v.id!));
}

/** Into the trash. `purgeEntity` deletes for good. */
export async function deleteEntity(id: Id) {
  const e = await db.entities.get(id);
  if (!e) return;
  await db.entities.update(id, { deletedAt: Date.now() });
  emit('entity.deleted', { id, kind: e.kind, name: e.name }, e.campaignId);
}
export const restoreEntity = (id: Id) => db.entities.update(id, { deletedAt: null });
export async function purgeEntity(id: Id) {
  await db.entities.delete(id);
  await db.versions.where('entityId').equals(id).delete();
  // what a module keeps about one entry has its id at the end of the key (recording of a fight, for example)
  await db.kv.bulkDelete((await db.kv.toCollection().primaryKeys()).filter((k) => k.endsWith(`:${id}`)));
}

export async function duplicateEntity<K extends Kind>(id: Id, patch: Partial<Entity<K>> = {}): Promise<Entity<K> | undefined> {
  const e = (await db.entities.get(id)) as Entity<K> | undefined;
  if (!e) return undefined;
  const now = Date.now();
  const copy = { ...structuredClone(e), id: newId(), name: `${e.name} (Kopie)`, createdAt: now, updatedAt: now, source: e.source?.startsWith('srd') ? 'eigen' : e.source, ...patch } as Entity<K>;
  await db.entities.put(copy);
  return copy;
}

/** Links go one way, the other side is found by useBacklinks(). */
export async function linkEntities(from: Id, to: Id, rel = 'verbunden', note?: string) {
  await updateEntity(from, (e) => { if (!e.links.some((l: Link) => l.to === to && l.rel === rel)) e.links.push({ to, rel, note }); });
}
export async function unlinkEntities(from: Id, to: Id, rel?: string) {
  await updateEntity(from, (e) => { e.links = e.links.filter((l: Link) => l.to !== to || (rel && l.rel !== rel)); });
}

/** Everything that points at an entity: links, [[Name]] in texts, ids inside data. */
export async function findBacklinks(id: Id): Promise<Entity[]> {
  const me = await db.entities.get(id);
  if (!me) return [];
  const mention = `[[${me.name.toLowerCase()}`;
  return db.entities.filter((e) => {
    if (e.id === id || e.deletedAt) return false;
    if (e.links.some((l: Link) => l.to === id)) return true;
    const text = `${e.body ?? ''} ${e.secret ?? ''}`.toLowerCase();
    if (text.includes(mention)) return true;
    if (e.kind === 'monster' || e.kind === 'spell' || e.kind === 'rule') return false;
    return JSON.stringify(e.data).includes(`"${id}"`);
  }).toArray();
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}
export const setSetting = (key: string, value: any) => db.kv.put({ key, value });
