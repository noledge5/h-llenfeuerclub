import type { CSSProperties } from 'react';
import type { Area } from '@/core/types';
import type { School } from './logic';

const P = (n: number, r: number, turn = -90, cx = 50, cy = 50) => Array.from({ length: n }, (_, i) => { const a = ((i * 360) / n + turn) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const; });
const poly = (p: (readonly [number, number])[]) => `M${p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
const star = (n: number, a: number, b: number, turn = -90) => { const o = P(n, a, turn), i = P(n, b, turn + 180 / n); return poly(o.flatMap((p, k) => [p, i[k]])); };
const ticks = (n: number, a: number, b: number) => { const o = P(n, a), i = P(n, b); return o.map((p, k) => `M${p[0].toFixed(1)} ${p[1].toFixed(1)}L${i[k][0].toFixed(1)} ${i[k][1].toFixed(1)}`).join(''); };
const dots = (n: number, r: number, size: number, turn = -90) => P(n, r, turn).map(([x, y], k) => <circle key={`${r}-${k}`} cx={x} cy={y} r={size} fill="currentColor" stroke="none" />);

/** One drawing per school: warding shield, opened gate, all-seeing eye, bound heart, burst, twin masks, skull in the hourglass, squared circle. */
const DRAW: Record<School, React.ReactNode> = {
  bannmagie: <><path d={poly(P(4, 33))} /><path d={poly(P(4, 33, -45))} /><path d="M50 27c7 5 13 6 19 6 0 20-6 33-19 41-13-8-19-21-19-41 6 0 12-1 19-6z" fill="currentColor" fillOpacity=".16" /><path d="M50 35v31M39 46h22" strokeWidth="2.6" />{dots(4, 38, 1.8, -45)}</>,
  beschwoerung: <><path d={poly(P(3, 34))} /><path d={poly(P(3, 34, 90))} /><circle cx="50" cy="50" r="17" fill="currentColor" fillOpacity=".14" /><path d="M50 33c9 7 9 27 0 34-9-7-9-27 0-34z" strokeWidth="2.4" /><path d="M41 50h18" />{dots(6, 38, 2.6)}</>,
  erkenntnis: <><path d={ticks(24, 38, 33)} /><path d="M17 50c10-15 21-22 33-22s23 7 33 22c-10 15-21 22-33 22S27 65 17 50z" fill="currentColor" fillOpacity=".1" strokeWidth="2.4" /><circle cx="50" cy="50" r="12.5" strokeWidth="2.4" /><path d={star(8, 8, 3)} fill="currentColor" stroke="none" /><path d="M50 12v9M50 79v9" strokeWidth="2.4" /></>,
  verzauberung: <><path d="M50 72C26 57 27 36 38 34c6-1 10 3 12 8 2-5 6-9 12-8 11 2 12 23-12 38z" fill="currentColor" fillOpacity=".16" strokeWidth="2.4" /><path d="M22 58c18-26 38-26 56 0M22 42c18 26 38 26 56 0" /><path d={ticks(8, 39, 34)} strokeWidth="2.4" />{dots(8, 36, 1.6, -67.5)}</>,
  hervorrufung: <><path d={star(8, 38, 17)} fill="currentColor" fillOpacity=".14" strokeWidth="2" /><path d={star(8, 27, 10, -67.5)} /><path d="M50 36c2 8 10 10 8 19-1 6-5 9-8 9s-8-3-8-9c0-5 4-6 4-11 3 1 4 3 4 5 1-4 1-8 0-13z" fill="currentColor" stroke="none" /></>,
  illusion: <><path d="M50 18c-20 6-30 18-30 32s10 26 30 32c-9-10-12-20-12-32s3-22 12-32z" fill="currentColor" fillOpacity=".18" strokeWidth="2.2" /><path d="M50 18c20 6 30 18 30 32S70 76 50 82c9-10 12-20 12-32s-3-22-12-32z" strokeWidth="2.2" /><path d="M24 48c5-4 9-4 13 0M63 48c4-4 8-4 13 0" strokeWidth="2.4" /><path d={star(4, 9, 3)} fill="currentColor" stroke="none" />{dots(2, 38, 2)}</>,
  nekromantie: <><path d={poly(P(3, 37, 90))} /><path d="M50 27c-13 0-19 9-19 18 0 7 3 10 6 13v7h26v-7c3-3 6-6 6-13 0-9-6-18-19-18z" fill="currentColor" fillOpacity=".16" strokeWidth="2.4" /><circle cx="42.5" cy="47" r="4.6" fill="currentColor" stroke="none" /><circle cx="57.5" cy="47" r="4.6" fill="currentColor" stroke="none" /><path d="M50 53l-3 5h6zM43 65v6M50 65v7M57 65v6" strokeWidth="2.2" /></>,
  verwandlung: <><path d={poly(P(3, 38))} strokeWidth="2" /><path d="M31 41h38v26H31z" fill="currentColor" fillOpacity=".12" strokeWidth="2" /><circle cx="50" cy="54" r="12.5" strokeWidth="2.4" /><path d="M50 41.500a6.250 6.250 0 0 1 0 12.500 6.250 6.250 0 0 0 0 12.500" strokeWidth="2.2" />{dots(3, 38, 2.6)}</>,
};
export function Sigil({ school, size = 64, className, style, title }: { school: School; size?: number | string; className?: string; style?: CSSProperties; title?: string }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={style} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <circle cx="50" cy="50" r="47" strokeWidth="2" /><circle cx="50" cy="50" r="42.500" strokeWidth=".9" /><path d={ticks(48, 47, 44.5)} strokeWidth=".8" />{DRAW[school]}
  </svg>;
}

/** The area drawn on fields of 1.5 m, so that a group of teenagers sees at once whom it hits. */
export function AreaSketch({ area, size = 132 }: { area: Area; size?: number }) {
  const span = area.shape === 'kreis' || area.shape === 'aura' ? area.size * 2 : area.size, cells = Math.max(4, Math.ceil(span / 1.5) + 2), step = cells > 26 ? Math.ceil(cells / 13) : 1, u = 100 / cells, s = (area.size / 1.5) * u, m = 50;
  const lines = Array.from({ length: Math.floor(cells / step) + 1 }, (_, i) => i * step * u), left = (100 - s) / 2;
  const shape = area.shape === 'kreis' ? <circle cx={m} cy={m} r={s} /> : area.shape === 'aura' ? <><circle cx={m} cy={m} r={s} /><circle cx={m} cy={m} r={Math.max(2, u / 2.4)} className="wer" /></> : area.shape === 'wuerfel' ? <rect x={left} y={left} width={s} height={s} />
    : area.shape === 'linie' ? <><rect x={left} y={m - Math.max(1.5, ((area.width ?? 1.5) / 1.5) * u / 2)} width={s} height={Math.max(3, ((area.width ?? 1.5) / 1.5) * u)} /><circle cx={left - Math.max(2, u / 2.4)} cy={m} r={Math.max(2, u / 2.4)} className="wer" /></>
      : <><path d={`M${left} ${m}L${left + s} ${m - s / 2}A${s * 1.12} ${s * 1.12} 0 0 1 ${left + s} ${m + s / 2}Z`} /><circle cx={left - Math.max(2, u / 2.4)} cy={m} r={Math.max(2, u / 2.4)} className="wer" /></>;
  return <figure className="zb-flaeche" style={{ width: size }}><svg viewBox="0 0 100 100" aria-hidden>{lines.map((x) => <path key={x} className="feld" d={`M${x} 0V100M0 ${x}H100`} />)}{shape}</svg></figure>;
}
