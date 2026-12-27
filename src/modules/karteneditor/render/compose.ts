import type { Doc, Label, Stamp } from '../model';
import { renderGround } from './ground';
import { INK, type Ctx } from './ink';
import { drawStamp, STAMP } from './stamps';

export const TITLE = '"Grenze Gotisch Variable", "Alegreya Variable", Georgia, serif';
export async function fontsReady() { try { await Promise.all([document.fonts.load(`40px ${TITLE}`), document.fonts.load('italic 40px "Alegreya Variable"')]); } catch { /* system font then */ } }
/** flat things first, crowns and roofs last; on world maps from north to south */
export const stampOrder = (d: Doc): Stamp[] => { const z = (s: Stamp) => { const t = STAMP.get(s.t); return t?.flat ? 0 : t?.high ? 2 : 1; }; return d.theme === 'welt' ? [...d.stamps].sort((a, b) => a.y - b.y) : [...d.stamps].sort((a, b) => z(a) - z(b)); };
export function drawLabel(c: Ctx, l: Label, k: number) {
  c.save(); c.translate(l.x * k, l.y * k); if (l.r) c.rotate((l.r * Math.PI) / 180);
  const water = l.tone === 'hell'; c.font = `${water ? 'italic 500' : '560'} ${l.size * k}px ${water ? '"Alegreya Variable", Georgia, serif' : TITLE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = Math.max(2, l.size * k * 0.2); c.strokeStyle = water ? 'rgba(186,196,166,.75)' : 'rgba(240,225,186,.9)'; c.strokeText(l.text, 0, 0); c.fillStyle = l.tone === 'rot' ? '#8a2720' : water ? '#38565a' : INK; c.fillText(l.text, 0, 0); c.restore();
}
/** The picture the players see. Rooms names, traps and secret doors are not in it. */
export function renderAll(c: Ctx, d: Doc, k: number, backdrop?: CanvasImageSource | null) {
  if (backdrop) { c.drawImage(backdrop, 0, 0, d.w * k, d.h * k); } else renderGround(c, d, k);
  if (!d.layers.objekte?.hidden) for (const s of stampOrder(d)) drawStamp(c, s, k);
  if (!d.layers.schrift?.hidden) for (const l of d.labels) if (!l.dm) drawLabel(c, l, k);
}
