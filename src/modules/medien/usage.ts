import type { Asset, Entity, Id } from '@/core/types';

declare module '@/core/types' { interface Asset { /** where the file comes from: address or name */ source?: string } }

/** Which entries use which file. One pass over all texts, so it stays fast with thousands of entries. */
export function usageOf(assets: Iterable<Id>, entities: Entity<any>[]): Map<Id, Entity<any>[]> {
  const wanted = new Set(assets), out = new Map<Id, Entity<any>[]>();
  for (const e of entities) {
    if (e.deletedAt) continue;
    const text = JSON.stringify([e.image, e.data, e.links, e.body, e.secret]), seen = new Set<Id>();
    for (const m of text.matchAll(/[A-Za-z0-9_-]{8,40}/g)) if (wanted.has(m[0]) && !seen.has(m[0])) { seen.add(m[0]); out.set(m[0], [...(out.get(m[0]) ?? []), e]); }
  }
  return out;
}
/** Every mention of one file becomes another file. */
export function swapIds<T>(value: T, from: Id, to: Id): T { return JSON.parse(JSON.stringify(value), (_, v) => (v === from ? to : v)); }

export type MediaKind = 'bild' | 'ton' | 'dokument';
export const mediaKind = (a: Pick<Asset, 'type' | 'name'>): MediaKind => (a.type.startsWith('image/') ? 'bild' : a.type.startsWith('audio/') || /\.(mp3|ogg|opus|wav|m4a|flac)$/i.test(a.name) ? 'ton' : 'dokument');
export const formatSize = (n: number) => (n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${Math.round(n / 1024)} KB` : n < 1024 ** 3 ? `${(n / 1024 ** 2).toFixed(1).replace('.', ',')} MB` : `${(n / 1024 ** 3).toFixed(1).replace('.', ',')} GB`);

export const bitsApart = (a: string, b: string) => { let n = 0; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) n++; return n; };
/** Same content (hash) or nearly the same look (64 bits, at most 4 apart and the same proportions). */
export function duplicateGroups(list: { id: Id; hash?: string; look?: string; ratio?: number }[]): Id[][] {
  const left = [...list], out: Id[][] = [];
  while (left.length) {
    const a = left.shift()!, same = left.filter((b) => (!!a.hash && a.hash === b.hash) || (!!a.look && !!b.look && Math.abs((a.ratio ?? 1) - (b.ratio ?? 1)) < 0.03 && bitsApart(a.look, b.look) <= 4));
    if (same.length) { out.push([a.id, ...same.map((s) => s.id)]); for (const s of same) left.splice(left.indexOf(s), 1); }
  }
  return out;
}
/** Grid for a picture that becomes a map. */
export function mapGrid(w: number, h: number, cols: number) { const cell = w / Math.max(1, cols); return { w: Math.max(1, cols), h: Math.max(1, Math.round((h / cell) * 100) / 100), cell: Math.round(cell * 100) / 100 }; }
export const guessCols = (w: number) => Math.max(4, Math.round(w / 70));
