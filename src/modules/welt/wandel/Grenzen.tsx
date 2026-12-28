import { type CSSProperties, memo, useEffect, useId, useMemo, useRef } from 'react';
import type { Entity, Id, Pt } from '@/core/types';
import { Shield, Wappen } from '@/modules/fraktionen/Wappen';
import { type Fields, fieldsOf, labelSpot, mixFields, pathsOf, unpack } from './grenzen';

export interface Reich { k: number; name: string; color: string; arms?: any; image?: Id | null }
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const NEVER: Pt[] = [];

/**
 * The political layer over a map picture: washed colour, a stronger band along the border, names and coats of arms. When
 * the raster changes, the borders walk to their new place. The parent has the size of the picture and is a CSS container.
 */
export const Grenzen = memo(function Grenzen({ gw, gh, cells, realms, avoid = NEVER, sofort, vorschau, dauer = 1700, namen = true }: {
  gw: number; gh: number; /** packed, or the raster itself while somebody paints */ cells: string | Uint8Array; realms: Reich[]; /** needles, in cells of the raster */ avoid?: Pt[];
  /** no walking, for the brush */ sofort?: boolean; /** what a suggestion would change */ vorschau?: { cells: Uint8Array; k: number; color: string } | null; dauer?: number; namen?: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ''), lines = useRef(new Map<number, SVGPathElement>()), shown = useRef<Fields | null>(null);
  const F = useMemo(() => fieldsOf(typeof cells === 'string' ? unpack(cells, { gw, gh }) : cells, gw, gh), [cells, gw, gh]);
  const draw = (f: Fields) => { const p = pathsOf(f, gw, gh); lines.current.forEach((el, k) => el.setAttribute('d', p.get(k) ?? '')); shown.current = f; };
  useEffect(() => {
    const from = shown.current;
    if (!from || sofort || still()) { draw(F); return; }
    let run = 0; const t0 = performance.now(), tick = (t: number) => { const u = Math.min(1, Math.max(0, (t - t0) / dauer)), e = u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; draw(u >= 1 ? F : mixFields(from, F, e)); if (u < 1) run = requestAnimationFrame(tick); };
    run = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(run);
  }, [F, realms.length]);
  const spots = useMemo(() => (namen ? realms.map((r) => ({ r, at: labelSpot(F.get(r.k), gw, gh, r.name.length, avoid) })).filter((x) => x.at) : []), [F, realms, avoid, namen]);
  const plan = useMemo(() => { if (!vorschau) return ''; const c = Uint8Array.from(vorschau.cells, (v) => (v ? 1 : 0)); return pathsOf(fieldsOf(c, gw, gh), gw, gh).get(1) ?? ''; }, [vorschau, gw, gh]);
  return <div className="wn-lage" data-reiche={F.size}>
    <svg viewBox={`0 0 ${gw} ${gh}`} preserveAspectRatio="none" aria-hidden>
      <defs>{realms.map((r) => <clipPath key={r.k} id={`${id}c${r.k}`}><use href={`#${id}p${r.k}`} /></clipPath>)}
        {realms.map((r) => <path key={r.k} id={`${id}p${r.k}`} ref={(el) => { if (el) lines.current.set(r.k, el); else lines.current.delete(r.k); }} />)}</defs>
      {realms.map((r) => <g key={r.k} style={{ '--r': r.color } as CSSProperties}><use href={`#${id}p${r.k}`} className="wn-farbe" /><g clipPath={`url(#${id}c${r.k})`}><use href={`#${id}p${r.k}`} className="wn-band" /></g><use href={`#${id}p${r.k}`} className="wn-linie" /></g>)}
      {plan && <path d={plan} className="wn-vorschau" style={{ '--r': vorschau!.color } as CSSProperties} />}
    </svg>
    {spots.map(({ r, at }) => <span key={r.k} className="wn-name" style={{ left: `${(at!.x / gw) * 100}%`, top: `${(at!.y / gh) * 100}%`, fontSize: `${(at!.size / gw) * 100}cqw`, '--r': r.color } as CSSProperties}>{(r.arms || r.image) && <i>{r.image ? <Wappen entity={{ id: String(r.k), name: r.name, data: {}, image: r.image } as Entity<any>} size="100%" /> : <Shield arms={r.arms} size="100%" title={`Wappen: ${r.name}`} />}</i>}{r.name}</span>)}
  </div>;
});
