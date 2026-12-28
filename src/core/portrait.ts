import { saveAsset } from './assets';
import { db, updateEntity } from './db';
import type { Entity, Id, Token } from './types';

/**
 * A picture of one's own for a hero, person or creature. The whole picture becomes `image` (sheet, card, players' screen),
 * a square cut around the face becomes `data.face` (tokens, lists, fights, phones). Both win over a painted figure.
 */
export interface FaceCut { x: number; y: number; zoom: number }
type Some = Pick<Entity<any>, 'image'> & { data?: Record<string, any> };

export const faceOf = (e?: Some | null): Id | undefined => e?.data?.face ?? e?.image ?? undefined;
/** What a new token carries. Null means: look it up at the figure. */
export const tokenImageOf = (e?: Some | null): Id | null => e?.data?.face ?? (e?.data?.figureId ? null : e?.image ?? null);
/** Keeps the face in sight where a frame has another shape than the picture. */
export const focusOf = (e?: Some | null) => ({ objectPosition: e?.data?.faceCut ? `${Math.round(e.data.faceCut.x * 100)}% ${Math.round(e.data.faceCut.y * 100)}%` : '50% 22%' });

/** First guess: portraits stand upright and the face sits in the upper third. */
export const guessCut = (w: number, h: number): FaceCut => (h > w * 1.15 ? { x: 0.5, y: 0.3, zoom: 1.3 } : { x: 0.5, y: 0.45, zoom: 1 });
/** The visible square in pixels. It never leaves the picture. */
export function cutSquare(w: number, h: number, c: FaceCut) {
  const side = Math.min(w, h) / Math.max(1, c.zoom), at = (v: number, all: number) => Math.max(0, Math.min(all - side, v * all - side / 2));
  return { x: at(c.x, w), y: at(c.y, h), side };
}

async function paint(img: ImageBitmap, x: number, y: number, sw: number, sh: number, w: number, h: number): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, sw, sh, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Bild lässt sich nicht speichern'))), 'image/webp', 0.92));
}
const KINDS = ['character', 'npc', 'monster'];
async function eachToken(id: Id, change: (t: Token) => void) {
  for (const m of await db.entities.where('kind').equals('map').filter((x) => !x.deletedAt && (x.data.tokens ?? []).some((t: Token) => t.entityId === id)).toArray())
    await updateEntity<'map'>(m.id, (e) => { for (const t of e.data.tokens) if (t.entityId === id) change(t); }, { version: false });
}
/** Sets picture and face everywhere, also at tokens that stand on maps already. Pictures somebody gave a single token stay. */
async function put(id: Id, next: { image?: Id; face: Id | null; faceCut: FaceCut | null }, token: Id | null): Promise<() => Promise<void>> {
  const e = (await db.entities.get(id)) as Entity<any> | undefined;
  if (!e) return async () => {};
  const f = e.data.figureId ? await db.entities.get(e.data.figureId) : undefined, known = new Set([e.image, e.data.face, (f?.data as any)?.tokenAsset, (f?.data as any)?.portraitAsset].filter(Boolean)), kept = new Map<Id, [Id | null | undefined, boolean]>();
  const before = { image: e.image, face: e.data.face ?? null, faceCut: e.data.faceCut ?? null };
  await updateEntity(id, { image: next.image, data: { face: next.face, faceCut: next.faceCut } });
  // somebody in another shape keeps the picture of the beast and gets the new one when changing back
  await eachToken(id, (t) => { const o = t.gestalt ? t.gestalt.vorher : t; if (o.image && !known.has(o.image)) return; kept.set(t.id, [o.image, !!t.gestalt]); o.image = token; });
  return async () => {
    await updateEntity(id, { image: before.image, data: { face: before.face, faceCut: before.faceCut } });
    await eachToken(id, (t) => { const k = kept.get(t.id); if (k) (t.gestalt && k[1] ? t.gestalt.vorher : t).image = k[0] as any; });
  };
}
/**
 * Returns a function that takes it back. The file is painted anew: a phone needs no 4 MB, and pictures from ComfyUI
 * carry their prompt inside the file, which must not travel to the players.
 */
export async function setPortrait(id: Id, file: Blob, cut?: FaceCut): Promise<() => Promise<void>> {
  const e = await db.entities.get(id), img = await createImageBitmap(file), w = img.width, h = img.height, c = cut ?? guessCut(w, h), q = cutSquare(w, h, c), k = Math.min(1, 2048 / Math.max(w, h));
  const [whole, face] = await Promise.all([paint(img, 0, 0, w, h, w * k, h * k), paint(img, q.x, q.y, q.side, q.side, 512, 512)]); img.close();
  const name = e?.name ?? 'Bild', a = await saveAsset(whole, { name: `${name} (eigenes Bild)`, tags: ['Porträt'] }), b = await saveAsset(face, { name: `${name} (Gesicht)`, tags: ['Porträt'] });
  return put(id, { image: a.id, face: b.id, faceCut: c }, b.id);
}
/** A face for somebody without an entry of their own, a guest at the tavern table for example. */
export async function saveFace(file: Blob, name: string): Promise<Id> {
  const img = await createImageBitmap(file), q = cutSquare(img.width, img.height, guessCut(img.width, img.height)), face = await paint(img, q.x, q.y, q.side, q.side, 512, 512); img.close();
  return (await saveAsset(face, { name: `${name} (Gesicht)`, tags: ['Porträt'] })).id;
}
/** Back to the painted figure or the generated picture. */
export async function clearPortrait(id: Id): Promise<() => Promise<void>> {
  const e = await db.entities.get(id), f = (e?.data as any)?.figureId ? await db.entities.get((e!.data as any).figureId) : undefined;
  return put(id, { image: (f?.data as any)?.portraitAsset ?? undefined, face: null, faceCut: null }, (f?.data as any)?.tokenAsset ?? null);
}
/** The own picture to go on with, if there is one. Painted figures and generated coins do not count. */
export async function ownPicture(e: Entity<any>): Promise<Blob | null> {
  if (!e.image || !KINDS.includes(e.kind)) return null;
  const a = await db.assets.get(e.image);
  return a && (e.data.face || !a.tags.some((t) => t === 'figur' || t === 'wesen')) ? a.blob : null;
}
