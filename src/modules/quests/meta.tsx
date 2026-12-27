import type { CSSProperties } from 'react';
import Crown from '~icons/game-icons/crown';
import Signs from '~icons/game-icons/direction-signs';
import HeartKey from '~icons/game-icons/heart-key';
import Mask from '~icons/game-icons/domino-mask';
import Banner from '~icons/game-icons/vertical-banner';
import Cycle from '~icons/game-icons/cycle';
import { hash, type QuestType, typeInfo } from './logic';

const ICONS: Record<QuestType, any> = { haupt: Crown, neben: Signs, persoenlich: HeartKey, geheim: Mask, fraktion: Banner, wiederkehrend: Cycle };
export const typeIcon = (t: QuestType) => ICONS[t] ?? Signs;

/** A blob of wax, a little different for every quest. */
function blob(seed: number) {
  const n = 14, pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = 43 + ((Math.imul(seed ^ (i * 7919), 2654435761) >>> 0) % 100) / 100 * 6; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; });
  const mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const s = mid(pts[n - 1], pts[0]);
  return `M${s.map((x) => x.toFixed(1)).join(' ')}${pts.map((p, i) => { const m = mid(p, pts[(i + 1) % n]); return `Q${p.map((x) => x.toFixed(1)).join(' ')} ${m.map((x) => x.toFixed(1)).join(' ')}`; }).join('')}Z`;
}
export function Seal({ type, seed = type, size = 58 }: { type: QuestType; seed?: string; size?: number }) {
  const I = typeIcon(type), t = typeInfo(type);
  return <span className="quests-siegel" title={t.label} style={{ '--w': t.color, width: size, height: size } as CSSProperties}>
    <svg viewBox="0 0 100 100" aria-hidden><path d={blob(hash(seed))} className="wachs" /><circle cx="50" cy="50" r="33" className="rand" /></svg><I aria-hidden /><span className="sr">{t.label}</span>
  </span>;
}

/** Torn paper edge as a clip path, stable per quest. */
export function tornEdge(id: string, step = 9): string {
  let s = hash(id);
  const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 2 ** 32; };
  const out: string[] = [], j = () => (rnd() * 4).toFixed(1);
  for (let x = 0; x <= 100; x += step) out.push(`${x}% ${j()}px`);
  for (let y = step; y <= 100; y += step) out.push(`calc(100% - ${j()}px) ${y}%`);
  for (let x = 100; x >= 0; x -= step) out.push(`${x}% calc(100% - ${j()}px)`);
  for (let y = 100 - step; y > 0; y -= step) out.push(`${j()}px ${y}%`);
  return `polygon(${out.join(',')})`;
}
export const tilt = (id: string) => ((hash(id) % 100) / 100 - 0.5) * 4.4;
