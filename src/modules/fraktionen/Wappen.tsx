import { memo, useId } from 'react';
import type { Entity } from '@/core/types';
import { useAssetUrl } from '@/core/assets';
import { mix } from '../personen/seed';
import { type Arms, armsOf, tincture } from './arms';
import { CHARGES } from './charges';

const SHAPE: Record<string, string> = {
  halbrund: 'M8 8H92V62Q92 98 50 114Q8 98 8 62Z', dreieck: 'M6 8Q50 14 94 8Q96 72 50 116Q4 72 6 8Z', tartsche: 'M10 14Q24 14 26 6Q50 12 74 6Q76 14 90 14Q84 34 92 58Q92 96 50 114Q8 96 8 58Q16 34 10 14Z', rund: 'M50 10A49 50 0 1 1 49.9 10Z', spitzoval: 'M50 4Q92 30 86 72Q78 104 50 118Q22 104 14 72Q8 30 50 4Z',
};
function field(d: string, b: string) {
  const P = (x: string, k = 0) => <path key={k} d={x} fill={b} />;
  switch (d) {
    case 'gespalten': return P('M50 0H100V124H50Z'); case 'geteilt': return P('M0 58H100V124H0Z'); case 'schraeg': return P('M0 0L100 108V124H0Z'); case 'schraeglinks': return P('M100 0L0 108V124H100Z');
    case 'geviert': return P('M50 0H100V56H50ZM0 56H50V124H0Z'); case 'sparren': return P('M50 44L104 92V124L50 74L-4 124V92Z'); case 'andreas': return P('M-6 6L8 -8L50 42L92 -8L106 6L64 58L106 112L92 126L50 76L8 126L-6 112L36 58Z'); case 'kreuz': return P('M39 0H61V44H100V66H61V124H39V66H0V44H39Z');
    case 'pfahl': return P('M33 0H67V124H33Z'); case 'balken': return P('M0 38H100V78H0Z'); case 'schraegbalken': return P('M-6 8L16 -10L110 92L88 116Z'); case 'haupt': return P('M0 0H100V32H0Z');
    case 'streifen': return <>{[0, 2, 4].map((i) => P(`M${i * 17} 0h17v124h-17Z`, i))}</>; case 'schach': return <>{Array.from({ length: 30 }, (_, i) => { const x = i % 5, y = Math.floor(i / 5); return (x + y) % 2 ? P(`M${x * 20} ${y * 21}h20v21h-20Z`, i) : null; })}</>;
    case 'rauten': return <>{Array.from({ length: 45 }, (_, i) => { const x = (i % 5) * 25, y = Math.floor(i / 5) * 15 - 4, o = Math.floor(i / 5) % 2 ? 12.5 : 0; return P(`M${x + o - 12} ${y}l12 -15l12 15l-12 15Z`, i); }).filter((_, i) => Math.floor(i / 5) % 2)}</>;
    case 'spitze': return P('M50 26L104 124H-4Z'); case 'wellen': return <>{[34, 62, 90].map((y) => P(`M-5 ${y}q14 -12 27 0t27 0t27 0t27 0v14q-14 12 -27 0t-27 0t-27 0t-27 0Z`, y))}</>; case 'zinnen': return P('M0 62V46H14V60H29V46H43V60H57V46H71V60H86V46H100V124H0Z');
    default: return null;
  }
}
/** A painted shield: field, division, charge, bronze rim. */
export function Shield({ arms, size = 64, title }: { arms: Arms; size?: number | string; title?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), a = tincture(arms.a).color, b = tincture(arms.b).color, c = tincture(arms.chargeColor), d = SHAPE[arms.shape] ?? SHAPE.halbrund;
  const I = CHARGES[arms.charge]?.icon, n = arms.count, edge = mix(c.color, '#0b0612', c.metal ? 0.72 : 0.5);
  const s = n === 1 ? 58 : 32, y0 = arms.shape === 'rund' ? 60 : 55;
  const at: [number, number][] = n === 1 ? [[50, y0]] : n === 2 ? [[32, y0], [68, y0]] : [[31, y0 - 16], [69, y0 - 16], [50, y0 + 19]];
  return <svg viewBox="0 0 100 122" role="img" aria-label={title ?? 'Wappen'} style={{ width: size, height: 'auto', aspectRatio: '100 / 122', flex: 'none', display: 'block', filter: 'drop-shadow(0 5px 7px rgba(0,0,0,.5))' }}>
    <defs><clipPath id={`c${id}`}><path d={d} /></clipPath>
      <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".34" /><stop offset=".42" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#0b0612" stopOpacity=".5" /></linearGradient>
      <linearGradient id={`r${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4d795" /><stop offset=".5" stopColor="#a87a35" /><stop offset="1" stopColor="#5a3b18" /></linearGradient></defs>
    <g clipPath={`url(#c${id})`}><path d="M0 0H100V124H0Z" fill={a} /><g stroke="#0b0612" strokeOpacity=".5" strokeWidth="1">{field(arms.division, b)}</g>{arms.division === 'bord' && <path d={d} fill="none" stroke={b} strokeWidth="24" />}
      {I && at.map(([x, y], i) => <g key={i}><I x={x - s / 2 + 1} y={y - s / 2 + 1.6} width={s} height={s} style={{ color: '#0b0612', opacity: 0.45 }} /><I x={x - s / 2} y={y - s / 2} width={s} height={s} style={{ color: c.color, stroke: edge, strokeWidth: 9, paintOrder: 'stroke' }} /></g>)}
      <path d={d} fill={`url(#l${id})`} /></g>
    <path d={d} fill="none" stroke="#0b0612" strokeWidth="6.5" strokeLinejoin="round" /><path d={d} fill="none" stroke={`url(#r${id})`} strokeWidth="4" strokeLinejoin="round" />
  </svg>;
}
/** Coat of arms of a faction: always the same for the same id, unless the game master changed it (data.arms). */
export const Wappen = memo(function Wappen({ entity, size = 40 }: { entity?: Pick<Entity<any>, 'id' | 'name' | 'data' | 'image'>; size?: number | string }) {
  const url = useAssetUrl(entity?.image);
  if (!entity) return null;
  if (url) return <span className="bild" style={{ width: size, aspectRatio: '100 / 122' }}><img src={url} alt={`Wappen: ${entity.name}`} /></span>;
  return <Shield arms={armsOf(entity)} size={size} title={`Wappen: ${entity.name}`} />;
});
export default Wappen;
