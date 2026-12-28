import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import type { PublicWorld } from '@/core/visibility';
import Party from '~icons/game-icons/campfire';
import { PLACE_ICON } from '../icons';
import { placeType, stateInfo } from '../model';
import { Grenzen } from './Grenzen';
import './wandel.css';

export const RUINS = new Set(['verwuestet', 'zerstoert']);
/** The world for the group: beamer, phone and preview draw the same. Only what is in `world`. */
export function Weltschau({ world: w, moving = true }: { world: PublicWorld; moving?: boolean }) {
  const url = useAssetUrl(w.image), box = useRef<HTMLDivElement>(null), [wide, setWide] = useState(0), avoid = useMemo(() => w.pins.map((p) => [(p.x / w.w) * w.gw, (p.y / w.h) * w.gh] as [number, number]), [w.pins, w.gw, w.gh, w.w, w.h]);
  // the whole map fits on a screen; on a phone it stays readable and can be pushed around
  useEffect(() => { const b = box.current!, fit = () => { const a = w.w / w.h, all = Math.min(b.clientWidth, b.clientHeight * a); setWide(all < 560 && b.clientHeight > b.clientWidth ? Math.min(b.clientHeight * a, 760) : all); }; const ro = new ResizeObserver(fit); fit(); ro.observe(b); return () => ro.disconnect(); }, [w.w, w.h]);
  const start = w.party ?? w.pins[0], placed = useRef(false);
  useEffect(() => { const b = box.current; if (!b || !wide || placed.current) return; placed.current = true; if (start) b.scrollLeft = (start.x / w.w) * wide - b.clientWidth / 2; }, [wide]);
  const at = (p: { x: number; y: number }): CSSProperties => ({ left: `${(p.x / w.w) * 100}%`, top: `${(p.y / w.h) * 100}%` });
  return <div className="wn-schau">
    <div className="wn-rahmen" ref={box} tabIndex={0} role="group" aria-label={`Weltkarte, ${w.stand.date}: ${w.stand.name}`}>
      <div className="wn-flaeche" style={{ width: wide, height: (wide * w.h) / w.w, background: w.color ?? '#cdbf9c' }}>{url && <img src={url} alt="" draggable={false} />}
        <Grenzen gw={w.gw} gh={w.gh} cells={w.cells} realms={w.realms} avoid={avoid} sofort={!moving} />
        {w.pins.map((p) => { const I = PLACE_ICON[p.type as keyof typeof PLACE_ICON], s = stateInfo(p.state); return <span key={p.id} className={`wn-ort${placeType(p.type).rank < 5 ? ' gross' : ''}${s && RUINS.has(s.id) ? ' ruine' : ''}`} style={at(p)}><i>{I && <I aria-hidden />}</i><b>{p.name}</b></span>; })}
        {w.party && <span className="wn-gruppe" style={at(w.party)}><Party aria-label="Hier seid ihr" /></span>}</div></div>
    <header key={w.stand.id}><small>{w.stand.date}</small><h1>{w.stand.name}</h1>{w.stand.text && <p>{w.stand.text}</p>}</header>
  </div>;
}
