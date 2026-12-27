import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db, newId } from './db';
import type { Asset, Id } from './types';

const urls = new Map<Id, string>();
const waiting = new Set<() => void>();
/** A picture that is not in this browser's database (player devices get it over the network). */
export function provideAsset(id: Id, blob: Blob) { if (urls.has(id)) return; urls.set(id, URL.createObjectURL(blob)); waiting.forEach((f) => f()); }

async function sha(blob: Blob) {
  try {
    const d = await crypto.subtle.digest('SHA-1', await blob.arrayBuffer());
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch { return undefined; }
}
async function shrink(blob: Blob, max: number): Promise<{ blob: Blob; w?: number; h?: number }> {
  try {
    const bmp = await createImageBitmap(blob);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1) return { blob, w: bmp.width, h: bmp.height };
    const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return { blob: await c.convertToBlob({ type: 'image/webp', quality: 0.9 }), w: c.width, h: c.height };
  } catch { return { blob }; }
}

/** Stores a file once (same content = same asset). Pictures are scaled down to `max` px. */
export async function saveAsset(file: Blob, opts: { name?: string; tags?: string[]; folder?: string; license?: string; max?: number } = {}): Promise<Asset> {
  const image = file.type.startsWith('image/') && file.type !== 'image/svg+xml';
  const { blob, w, h } = image ? await shrink(file, opts.max ?? 4096) : { blob: file, w: undefined, h: undefined };
  const hash = await sha(blob);
  const same = hash ? await db.assets.where('hash').equals(hash).first() : undefined;
  if (same) return same;
  const asset: Asset = { id: newId(), name: opts.name ?? (file as File).name ?? 'Datei', type: blob.type || file.type, size: blob.size, blob, w, h, hash, tags: opts.tags ?? [], folder: opts.folder, license: opts.license, createdAt: Date.now() };
  await db.assets.put(asset);
  return asset;
}
export async function assetUrl(id: Id): Promise<string | undefined> {
  if (urls.has(id)) return urls.get(id);
  const a = await db.assets.get(id);
  if (!a) return undefined;
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(a.blob));
  return urls.get(id);
}
export function useAssetUrl(id?: Id | null): string | undefined {
  const [url, setUrl] = useState<string | undefined>(id ? urls.get(id) : undefined);
  useEffect(() => {
    let on = true;
    const look = () => { if (!id) setUrl(undefined); else void assetUrl(id).then((u) => on && setUrl(u)); };
    look(); waiting.add(look);
    return () => { on = false; waiting.delete(look); };
  }, [id]);
  return url;
}
export const useAssets = (filter?: (a: Asset) => boolean, deps: any[] = []) =>
  useLiveQuery(async () => (await db.assets.orderBy('createdAt').reverse().toArray()).filter(filter ?? (() => true)), deps);
