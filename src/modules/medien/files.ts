import { saveAsset } from '@/core/assets';
import { db, updateEntity } from '@/core/db';
import type { Asset, Id } from '@/core/types';
import { swapIds, usageOf } from './usage';

export interface Found { file: File; folder?: string }
/** Files and whole folders of a drop. Must be called inside the drop event: the browser empties the list afterwards. */
export async function fromDrop(dt: DataTransfer): Promise<Found[]> {
  const entries = [...dt.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean) as FileSystemEntry[], out: Found[] = [];
  if (!entries.length) return [...dt.files].map((file) => ({ file }));
  const walk = async (e: FileSystemEntry, folder?: string): Promise<void> => {
    if (e.isFile) { out.push({ file: await new Promise<File>((ok, no) => (e as FileSystemFileEntry).file(ok, no)), folder }); return; }
    const reader = (e as FileSystemDirectoryEntry).createReader(), path = folder ? `${folder}/${e.name}` : e.name;
    for (;;) { const part = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no)); if (!part.length) break; for (const x of part) await walk(x, path); }
  };
  for (const e of entries) await walk(e);
  return out;
}
export const fromInput = (list: FileList): Found[] => [...list].map((file) => ({ file, folder: file.webkitRelativePath ? file.webkitRelativePath.split('/').slice(0, -1).join('/') : undefined }));

export async function importFiles(list: Found[], folder: string | undefined, step: (n: number) => void) {
  let fresh = 0, known = 0;
  const use = list.filter((f) => !f.file.name.startsWith('.'));
  for (const [i, f] of use.entries()) {
    const before = Date.now(), a = await saveAsset(f.file, { name: f.file.name.replace(/\.[^.]+$/, ''), folder: f.folder ?? folder });
    if (a.createdAt >= before) fresh++; else known++;
    step(i + 1);
  }
  return { fresh, known };
}
/** All entries that used the old file now use the new one, then the old one goes. `keep` leaves name and tags of the new one alone. */
export async function swapAsset(old: Asset, next: Asset, keep = false) {
  if (old.id === next.id) return;
  const used = usageOf([old.id], await db.entities.toArray()).get(old.id) ?? [];
  for (const e of used) await updateEntity(e.id, (x) => { Object.assign(x, swapIds(x, old.id, next.id)); });
  if (!keep) await db.assets.update(next.id, { name: old.name, tags: old.tags, folder: old.folder, license: old.license, source: old.source, favorite: old.favorite });
  await db.assets.delete(old.id);
}
/** null = the result would not be smaller */
export async function shrinkAsset(a: Asset, max: number): Promise<Asset | null> {
  const bmp = await createImageBitmap(a.blob), k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.86 });
  if (blob.size >= a.size) return null;
  const next = await saveAsset(blob, { name: a.name, max: 100_000 });
  await swapAsset(a, next);
  return next;
}
/** 64 bits: is each pixel of a 9 x 8 grey version brighter than its right neighbour? */
export async function lookOf(a: Asset): Promise<string | undefined> {
  try {
    const c = new OffscreenCanvas(9, 8), g = c.getContext('2d')!; g.drawImage(await createImageBitmap(a.blob), 0, 0, 9, 8);
    const p = g.getImageData(0, 0, 9, 8).data, v = (x: number, y: number) => { const i = (y * 9 + x) * 4; return p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11; };
    const s = Array.from({ length: 64 }, (_, i) => (v(i % 8, i >> 3) > v((i % 8) + 1, i >> 3) ? '1' : '0')).join('');
    return s.includes('1') ? s : undefined; // an even picture says nothing
  } catch { return undefined; }
}
export const removeAsset = (id: Id) => db.assets.delete(id);
