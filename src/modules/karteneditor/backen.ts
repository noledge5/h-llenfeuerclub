import { saveAsset } from '@/core/assets';
import { createEntity, db, updateEntity } from '@/core/db';
import { listEntities } from '@/core/hooks';
import type { Entity, Id, MapData } from '@/core/types';
import type { GenResult } from './gen/common';
import { cellFor, mapDataOf, tokensFor } from './karte';
import { compile, storeDoc, type Doc } from './model';
import { fontsReady, renderAll } from './render/compose';
import { makeCanvas } from './render/ink';

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Das Bild der Karte konnte nicht gespeichert werden.'))), 'image/webp', 0.9));
export async function backdropOf(d: Doc): Promise<ImageBitmap | null> { const a = d.backdrop ? await db.assets.get(d.backdrop.assetId) : undefined; return a ? createImageBitmap(a.blob).catch(() => null) : null; }
/** Paints the layers into one picture and returns its asset id. */
export async function bake(d: Doc, name: string): Promise<{ assetId: Id; cell: number }> {
  await fontsReady();
  const cell = cellFor(d.w, d.h), [c, x] = makeCanvas(d.w * cell, d.h * cell); renderAll(x, d, cell, await backdropOf(d));
  const a = await saveAsset(await toBlob(c), { name: `${name}.webp`, tags: ['Karte'], folder: 'Karten', license: 'Eigenes Werk' }); c.width = 0;
  return { assetId: a.id, cell };
}
/** Saves the source layers and what follows from them; the picture is baked too unless `picture` is false. Figures and fog stay. */
export async function saveDoc(id: Id, d: Doc, name: string, patch: Partial<MapData> = {}, picture = true) {
  const pic = picture ? await bake(d, name) : null, old = pic ? ((await db.entities.get(id)) as Entity<'map'> | undefined)?.data.background?.assetId : null;
  await updateEntity<'map'>(id, (e) => {
    const now = compile(d), before = e.data;
    // the state of doors and chests on the table wins over the drawing
    const walls = now.walls.map((w) => { const b = before.walls.find((x) => x.id === w.id); return b && b.kind === w.kind ? { ...w, open: b.open ?? w.open, locked: b.locked ?? w.locked } : w; }), objects = now.objects!.map((m) => ({ ...m, state: before.objects?.find((x) => x.id === m.id)?.state ?? m.state })), lights = now.lights.map((l) => ({ ...l, on: before.lights.find((x) => x.id === l.id)?.on ?? l.on }));
    e.data = { ...before, ...patch, w: d.w, h: d.h, ...now, walls, objects, lights: [...lights, ...before.lights.filter((l) => l.tokenId)], editor: storeDoc(d), ...(pic ? { cell: pic.cell, background: { ...before.background, assetId: pic.assetId } } : {}) };
  }, { version: picture });
  if (pic && old && old !== pic.assetId) await dropPicture(old);
}
/** A picture nobody shows any more is only ballast. */
async function dropPicture(assetId: Id) {
  const a = await db.assets.get(assetId); if (!a?.tags.includes('Karte') || a.folder !== 'Karten') return;
  if (!(await db.entities.filter((e) => e.image === assetId || JSON.stringify(e.data?.background ?? '').includes(assetId) || JSON.stringify(e.data?.editor?.backdrop ?? '').includes(assetId)).count())) await db.assets.delete(assetId);
}
export async function createFromGenerator(res: GenResult, name: string, campaignId: Id | null, cr: [number, number] | null): Promise<{ map: Entity<'map'>; foes: number; empty: boolean }> {
  const data = mapDataOf(res), monsters = cr && res.spawns.length ? await listEntities('monster', campaignId) : [];
  data.tokens = cr ? tokensFor(res.spawns, monsters, cr, res.doc.gen?.seed, res.folk) : [];
  const pic = await bake(res.doc, name); data.background = { assetId: pic.assetId }; data.cell = pic.cell;
  const map = await createEntity('map', { name, campaignId, data, image: await thumb(res.doc, name), source: 'eigen' });
  return { map, foes: data.tokens.length, empty: !!cr && res.spawns.length > 0 && !data.tokens.length };
}
export async function thumb(d: Doc, name: string): Promise<Id> { const k = Math.max(6, Math.min(24, Math.round(640 / d.w))), [c, x] = makeCanvas(d.w * k, d.h * k); renderAll(x, d, k, await backdropOf(d)); return (await saveAsset(await toBlob(c), { name: `${name} klein.webp`, tags: ['Karte'], folder: 'Vorschau' })).id; }
/** Paints a map that came from pure code (mineMap, imports) and hangs the picture on it. */
export async function bakeMap(id: Id) {
  const e = (await db.entities.get(id)) as Entity<'map'> | undefined; if (!e?.data.editor) return;
  const { readDoc } = await import('./model'), d = readDoc(e.data.editor, e.data), pic = await bake(d, e.name), image = e.image ?? (await thumb(d, e.name));
  await updateEntity<'map'>(id, { image, data: { cell: pic.cell, background: { ...e.data.background, assetId: pic.assetId } } }, { version: false });
}
