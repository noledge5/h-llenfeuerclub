import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { db, setSetting } from '@/core/db';
import { adoptMarks } from '@/core/library';
import type { Asset, Entity, Id, Kind, LogEntry } from '@/core/types';
import { entitiesOf, isSnapshotKey, remapEntities, remapValue, settingsOf } from '../kampagnen/kopie';
import { fromJson, toJson } from '../kampagnen/packen';
import { takeSnapshot } from '../kampagnen/zeitpunkte';

export const FORMAT = 'hoellenfeuerclub';
export const FORMAT_VERSION = 1;
type AssetRow = Omit<Asset, 'blob'> & { file: string };
export interface BackupData { format: typeof FORMAT; version: number; at: number; scope: 'kampagne' | 'alles'; campaigns: { id: Id; name: string }[]; entities: Entity<any>[]; assets: AssetRow[]; log: LogEntry[]; settings: { key: string; value: any }[] }
export interface Backup { data: BackupData; files: Record<string, Uint8Array> }

/** Belongs to this device or is written again at the start. */
const localSetting = (key: string) => isSnapshotKey(key) || key.startsWith('sicherung:') || key.startsWith('seed:') || key === 'stage';
const isStock = (e: Entity<any>) => e.campaignId === null && !!e.source?.startsWith('srd') && e.updatedAt <= e.createdAt && !e.favorite && !e.deletedAt;

function strings(v: any, out: Set<string>) {
  if (typeof v === 'string') { out.add(v); if (v.length > 12) for (const t of v.match(/[\w-]{6,}/g) ?? []) out.add(t); }
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object' && !ArrayBuffer.isView(v)) for (const [k, x] of Object.entries(v)) { out.add(k); strings(x, out); }
}
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'video/mp4': 'mp4', 'application/pdf': 'pdf' };

/** One campaign with its pictures and the own library entries it uses, or everything. */
export async function collect(campaign: Id | null): Promise<Backup> {
  let entities: Entity<any>[], assets: Asset[], log: LogEntry[], settings: { key: string; value: any }[];
  if (campaign) {
    entities = await entitiesOf(campaign);
    const seen = new Set(entities.map((e) => e.id));
    settings = await settingsOf(campaign);
    let fresh: any[] = [...entities, ...settings];
    const used = new Set<string>();
    while (fresh.length) {
      fresh.forEach((e) => strings(e, used));
      const more = (await db.entities.where('id').anyOf([...used].filter((x) => !seen.has(x))).toArray()).filter((e) => e.campaignId === null && (!e.source?.startsWith('srd') || !!e.data?.face));
      more.forEach((e) => seen.add(e.id));
      entities.push(...more);
      fresh = more;
    }
    assets = await db.assets.where('id').anyOf([...used]).toArray();
    log = await db.log.where('campaignId').equals(campaign).toArray();
  } else {
    entities = (await db.entities.toArray()).filter((e) => !isStock(e));
    assets = await db.assets.toArray();
    log = await db.log.toArray();
    settings = await db.kv.filter((r) => !localSetting(r.key)).toArray();
  }
  const files: Record<string, Uint8Array> = {}, rows: AssetRow[] = [];
  for (const { blob, ...a } of assets) {
    const file = `dateien/${a.id}.${EXT[a.type] ?? 'bin'}`;
    files[file] = new Uint8Array(await blob.arrayBuffer());
    rows.push({ ...a, file });
  }
  const campaigns = entities.filter((e) => e.kind === 'campaign').map((e) => ({ id: e.id, name: e.name }));
  return { data: { format: FORMAT, version: FORMAT_VERSION, at: Date.now(), scope: campaign ? 'kampagne' : 'alles', campaigns, entities, assets: rows, log, settings }, files };
}

/** Pictures and sound are packed already, only the text is worth compressing. */
export const toZip = (b: Backup) => zipSync({ 'data.json': [strToU8(toJson(b.data)), { level: 6 }], ...Object.fromEntries(Object.entries(b.files).map(([k, v]) => [k, [v, { level: 0 }] as [Uint8Array, { level: 0 }]])) });
/** Text only. Pictures stay out, so the list of files is empty. */
export const toJsonFile = (b: Backup) => toJson({ ...b.data, assets: [] });

export function readBackup(bytes: Uint8Array): Backup {
  let files: Record<string, Uint8Array> = {}, text: string;
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try { files = unzipSync(bytes); } catch { throw new Error('Die ZIP-Datei ist beschädigt.'); }
    if (!files['data.json']) throw new Error('In dieser ZIP-Datei steckt keine Sicherung (data.json fehlt).');
    text = strFromU8(files['data.json']);
  } else text = strFromU8(bytes);
  let data: any;
  try { data = fromJson(text); } catch { throw new Error('Die Datei lässt sich nicht lesen. Wähle eine Sicherung als ZIP oder JSON.'); }
  if (data?.format !== FORMAT || !Array.isArray(data.entities)) throw new Error('Das ist keine Sicherung des Höllenfeuerclubs.');
  if (!(data.version <= FORMAT_VERSION)) throw new Error('Diese Sicherung stammt aus einer neueren Fassung der App. Lade die App zuerst neu.');
  const now = Date.now();
  const entities = data.entities.filter((e: any) => e && typeof e.id === 'string' && typeof e.kind === 'string' && typeof e.name === 'string')
    .map((e: any) => ({ ...e, campaignId: e.campaignId ?? null, data: e.data ?? {}, tags: e.tags ?? [], links: e.links ?? [], visibility: e.visibility ?? 'dm', createdAt: e.createdAt ?? now, updatedAt: e.updatedAt ?? now }));
  const assets = (Array.isArray(data.assets) ? data.assets : []).filter((a: any) => a && typeof a.id === 'string' && files[a.file]);
  return { data: { ...data, entities, assets, log: data.log ?? [], settings: (data.settings ?? []).filter((s: any) => typeof s?.key === 'string' && !localSetting(s.key)), campaigns: entities.filter((e: any) => e.kind === 'campaign').map((e: any) => ({ id: e.id, name: e.name })) }, files };
}

export interface Preview {
  campaigns: { id: Id; name: string; entries: number; exists: boolean }[];
  kinds: { kind: Kind; count: number }[];
  total: number; assets: number; bytes: number; fresh: number; same: number;
  conflicts: { id: Id; name: string; kind: Kind; newer: 'datei' | 'hier' }[];
}
const content = ({ createdAt: _c, updatedAt: _u, ...e }: Entity<any>) => JSON.stringify(e, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
/** Does the entry of the file win over the one that is here? What somebody changed by hand beats what the app brought along, however fresh that is. */
export function wins(file: Entity<any>, here: Entity<any> | undefined): boolean {
  if (!here) return true;
  const own = file.updatedAt > file.createdAt, ownHere = here.updatedAt > here.createdAt;
  return file.campaignId === null && here.campaignId === null && own !== ownHere ? own : file.updatedAt > here.updatedAt;
}
export async function preview(b: Backup): Promise<Preview> {
  const here = new Map((await db.entities.bulkGet(b.data.entities.map((e) => e.id))).filter((e): e is Entity<any> => !!e).map((e) => [e.id, e]));
  const kinds = new Map<Kind, number>();
  const p: Preview = { campaigns: b.data.campaigns.map((c) => ({ ...c, exists: here.has(c.id), entries: b.data.entities.filter((e) => e.campaignId === c.id && e.id !== c.id && !e.deletedAt).length })), kinds: [], total: b.data.entities.length, assets: b.data.assets.length, bytes: b.data.assets.reduce((s, a) => s + (b.files[a.file]?.length ?? 0), 0), fresh: 0, same: 0, conflicts: [] };
  for (const e of b.data.entities) {
    kinds.set(e.kind, (kinds.get(e.kind) ?? 0) + 1);
    const h = here.get(e.id);
    if (!h) p.fresh++; else if (h.updatedAt === e.updatedAt || content(h) === content(e)) p.same++; else p.conflicts.push({ id: e.id, name: e.name, kind: e.kind, newer: wins(e, h) ? 'datei' : 'hier' });
  }
  p.kinds = [...kinds].map(([kind, count]) => ({ kind, count })).sort((a, c) => c.count - a.count);
  return p;
}

/**
 * merge: new entries are added, the newer state of an entry wins.
 * replace: the campaigns of the file become exactly like in the file, a snapshot is taken first. Other campaigns stay.
 * copy: everything of the campaigns gets new ids and stands next to what is there.
 */
export type ImportMode = 'merge' | 'replace' | 'copy';
export async function importBackup(b: Backup, mode: ImportMode): Promise<{ campaigns: Id[]; written: number }> {
  let { entities, log, settings } = b.data, campaigns = b.data.campaigns.map((c) => c.id);
  const existing = new Set((await db.entities.bulkGet(campaigns)).filter(Boolean).map((e) => e!.id));
  if (mode === 'copy') {
    const own = entities.filter((e) => e.campaignId !== null), { entities: copies, map } = remapEntities(own);
    entities = [...entities.filter((e) => e.campaignId === null), ...copies];
    log = log.filter((l) => l.campaignId).map((l) => remapValue(l, map));
    settings = settings.filter((s) => campaigns.some((c) => s.key.includes(c))).map((s) => ({ key: remapValue(s.key, map), value: remapValue(s.value, map) }));
    campaigns = campaigns.map((c) => map.get(c)!);
    for (const e of entities) if (campaigns.includes(e.id)) e.name = `${e.name} (Kopie)`;
  }
  if (mode === 'replace') for (const c of existing) await takeSnapshot(c, 'sicherheit', 'Vor dem Einspielen einer Sicherung');
  const assets: Asset[] = b.data.assets.map(({ file, ...a }) => ({ ...a, tags: a.tags ?? [], blob: new Blob([b.files[file] as Uint8Array<ArrayBuffer>], { type: a.type }) }));
  let written = 0;
  await db.transaction('rw', db.entities, db.assets, db.log, db.kv, async () => {
    if (mode === 'replace') {
      const keep = new Set(entities.map((e) => e.id));
      for (const c of campaigns) {
        await db.entities.where('campaignId').equals(c).filter((e) => !keep.has(e.id)).delete();
        await db.log.where('campaignId').equals(c).delete();
      }
    }
    const here = new Map((await db.entities.bulkGet(entities.map((e) => e.id))).filter(Boolean).map((e) => [e!.id, e!]));
    const put = entities.filter((e) => { const h = here.get(e.id); return wins(e, h) || (mode === 'replace' && e.campaignId !== null); });
    written = put.length;
    await db.entities.bulkPut(put);
    await db.assets.bulkPut(assets);
    const logs = log.filter((l) => mode !== 'merge' || (l.campaignId && !existing.has(l.campaignId))).map(({ id: _, ...l }) => l);
    if (logs.length) await db.log.bulkAdd(logs);
    for (const s of settings) if (mode === 'replace' || !(await db.kv.get(s.key))) await db.kv.put(s);
  });
  // files of older versions carry stars and monster knowledge inside the library entries
  await adoptMarks(campaigns);
  return { campaigns, written };
}

// ------------------------------------------------------------------ reminder and files
export const LAST = 'sicherung:zuletzt';
export const markBackup = () => setSetting(LAST, Date.now());
export const backupName = (name: string, ext: string, at = new Date()) => `${name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sicherung'}-${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}.${ext}`;
export function download(content: Uint8Array | string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content as BlobPart], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
/** Files nothing points at any more: not in entries, versions or settings. */
export async function unusedAssets(): Promise<Asset[]> {
  const used = new Set<string>();
  await db.entities.each((e) => strings(e, used));
  await db.versions.each((v) => strings(v.snapshot, used));
  await db.kv.filter((r) => !isSnapshotKey(r.key) && !r.key.startsWith('sicherung:')).each((r) => strings(r.value, used));
  for (const r of await db.kv.where('key').startsWith('zeitpunkt-daten:').toArray()) strings((await import('../kampagnen/zeitpunkte')).unpack(r.value), used);
  return db.assets.filter((a) => !used.has(a.id) && !a.favorite && !a.folder).toArray();
}
