import { faceOf } from '@/core/portrait';
import { renderToStaticMarkup } from 'react-dom/server';
import { saveAsset } from '@/core/assets';
import { db } from '@/core/db';
import type { Entity, Id } from '@/core/types';
import { lightOf, pictureOf } from './lib';

/**
 * A picture for a creature that has none: its silhouette on a coin. Drawn once and kept as a file, so that sheet,
 * table, 3D view and the phones all show the same thing. Same creature, same file.
 */
export async function creaturePicture(m: Entity<'monster'>): Promise<Id | null> {
  if (faceOf(m)) return faceOf(m)!;
  const fig = m.data.figureId ? ((await db.entities.get(m.data.figureId)) as Entity<'figure'> | undefined) : undefined, own = fig?.data.portraitAsset ?? fig?.data.tokenAsset;
  if (own) return own;
  const I = pictureOf(m), c = lightOf(m.data), n = 320;
  try {
    const svg = renderToStaticMarkup(<I width={n * 0.66} height={n * 0.66} x={n * 0.17} y={n * 0.17} color="#f7ead0" />);
    const coin = `<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}" viewBox="0 0 ${n} ${n}"><defs><radialGradient id="g" cx=".5" cy=".32" r=".75"><stop offset="0" stop-color="${c}"/><stop offset=".55" stop-color="#4a3420"/><stop offset="1" stop-color="#170f12"/></radialGradient></defs><rect width="${n}" height="${n}" fill="url(#g)"/>${svg}</svg>`;
    const url = URL.createObjectURL(new Blob([coin], { type: 'image/svg+xml' })), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      const k = document.createElement('canvas'); k.width = k.height = n; k.getContext('2d')!.drawImage(img, 0, 0, n, n);
      const blob = await new Promise<Blob | null>((ok) => k.toBlob(ok, 'image/webp', 0.9));
      return blob ? (await saveAsset(blob, { name: m.name, tags: ['wesen'] })).id : null;
    } finally { URL.revokeObjectURL(url); }
  } catch { return null; /* no canvas: the table draws initials */ }
}
