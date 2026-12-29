import type { FaceCut } from '@/core/portrait';
import type { Id } from '@/core/types';
import type { Wunsch } from './typen';

/** Pictures that players send for their hero. Pure: size, pieces and checks. Nobody else sees one before the game master's yes. */
export interface Bildwunsch { id: string; at: number; von: string; spieler: string; fuer: Id; name: string; cut: FaceCut; stand: 'offen' | 'ja' | 'nein' }
/** What the sender hears about it. */
export interface PublicBildwunsch { id: string; fuer: Id; name: string; stand: Bildwunsch['stand'] }
export const bildFuer = (b?: Bildwunsch): PublicBildwunsch | null => (b ? { id: b.id, fuer: b.fuer, name: b.name, stand: b.stand } : null);

type Stueck = Extract<Wunsch, { a: 'bild' }>;
/** The relay takes 16 KB per message and 25 of them a second. Base64 pieces must be divisible by 4 so that they join. */
export const STUECK = 12_000, TAKT = 55, BYTES = 330_000, KANTE = 1024;
const MAX = Math.ceil((BYTES * 4) / 3 / STUECK) + 1, ARTEN = new Set(['image/webp', 'image/jpeg', 'image/png']);
const zahl = (v: unknown, min: number, max: number, sonst: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : sonst);
export const ausschnittAus = (c: any): FaceCut => ({ x: zahl(c?.x, 0, 1, 0.5), y: zahl(c?.y, 0, 1, 0.4), zoom: zahl(c?.zoom, 1, 5, 1) });

/** Takes the pieces apart from each other: one picture per player, in order, no bigger than agreed. */
export class Empfang {
  private laeuft = new Map<string, { id: string; fuer: string; type: string; n: number; parts: string[] }>();
  add(von: string, w: Stueck): { id: string; fuer: string; blob: Blob } | null {
    if (typeof w.id !== 'string' || w.id.length > 40 || typeof w.b !== 'string' || !w.b || w.b.length > STUECK || w.b.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(w.b)) return null;
    if (w.i === 0) {
      if (typeof w.fuer !== 'string' || !ARTEN.has(w.type) || !Number.isInteger(w.n) || w.n < 1 || w.n > MAX) return null;
      this.laeuft.set(von, { id: w.id, fuer: w.fuer, type: w.type, n: w.n, parts: [] });
    }
    const l = this.laeuft.get(von);
    if (!l || l.id !== w.id || l.parts.length !== w.i) return null;
    l.parts.push(w.b); if (l.parts.length < l.n) return null;
    this.laeuft.delete(von);
    const raw = atob(l.parts.join('')), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return { id: l.id, fuer: l.fuer, blob: new Blob([bytes], { type: l.type }) };
  }
}

/**
 * The phone paints the photo anew: small enough for the wire, and without what a camera writes into the file, like the
 * place where it was taken.
 */
export async function verkleinere(file: Blob): Promise<{ blob: Blob; w: number; h: number }> {
  const img = await createImageBitmap(file); let kante = KANTE, out: Blob | null = null, c = document.createElement('canvas');
  for (const guete of [0.88, 0.8, 0.7, 0.7, 0.6]) {
    const k = Math.min(1, kante / Math.max(img.width, img.height)); c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.fillStyle = '#1b162a'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const als = (type: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, type, guete));
    // browsers that cannot write WebP answer with a PNG, which is far too big for a photo
    out = await als('image/webp'); if (out?.type !== 'image/webp') out = await als('image/jpeg');
    if (out && out.size <= BYTES) break;
    if (guete <= 0.7) kante *= 0.75;
  }
  img.close();
  if (!out || out.size > BYTES) throw new Error('zu gross');
  return { blob: out, w: c.width, h: c.height };
}
