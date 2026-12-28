import { useEffect, useRef, useState } from 'react';
import { useSetting } from '@/core/hooks';
import { setStage, useStage } from '@/core/stage';
import type { Id, MapData } from '@/core/types';
import { Button, IconButton, Segmented, Slider, Toggle } from '@/ui';
import TuneIcon from '~icons/lucide/sliders-horizontal';
import LeftIcon from '~icons/lucide/rotate-cw';
import RightIcon from '~icons/lucide/rotate-ccw';
import { FINISHES } from './figur';
import { type Blick, BLICKE } from './kamera';
import { RAUM, type Raum, type RaumSettings } from './raum';
import './tisch3d.css';

/** Looks and settings of the 3D table. `picked` = the figure whose eyes "Augenhöhe" uses. */
export function Leiste({ raum, map, live, picked }: { raum: Raum; map: MapData; live: boolean; picked?: Id }) {
  const [own, setOwn] = useSetting<Partial<RaumSettings>>('tisch3d:ansicht', {}), set = { ...RAUM, ...own }, stage = useStage(), [blick, setBlick] = useState<Blick>(raum.blick), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { raum.onBlick = setBlick; setBlick(raum.blick); return () => { raum.onBlick = undefined; }; }, [raum]);
  useEffect(() => { if (!open) return; const f = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener('pointerdown', f, true); return () => removeEventListener('pointerdown', f, true); }, [open]);
  const patch = (p: Partial<RaumSettings>) => setOwn({ ...own, ...p }), hero = map.tokens.some((t) => t.side === 'held' || t.id === picked);
  return <div className="st-bedienung t3-leiste" ref={box}>
    <div className="t3-blicke" role="group" aria-label="Blick">{BLICKE.filter((b) => b.id !== 'auge' || hero).map((b) => <button key={b.id} type="button" aria-pressed={blick === b.id} onClick={() => raum.setBlick(b.id, picked)}>{b.name}</button>)}</div>
    <IconButton size="klein" icon={LeftIcon} label="Nach links drehen (Q)" onClick={() => raum.turn(-45)} /><IconButton size="klein" icon={RightIcon} label="Nach rechts drehen (E)" onClick={() => raum.turn(45)} />
    <IconButton size="klein" icon={TuneIcon} label="Ansicht einstellen" pressed={open} onClick={() => setOpen(!open)} />
    {open && <div className="t3-karte" role="dialog" aria-label="Ansicht einstellen">
      <label className="st-regler"><span>Mauern {(set.wall * (map.grid.unit || 1.5)).toLocaleString('de-DE', { maximumFractionDigits: 1 })} m</span><Slider label="Höhe der Mauern" min={20} max={250} step={5} value={Math.round(set.wall * 100)} onChange={(v) => patch({ wall: v / 100 })} /></label>
      <Segmented label="Miniaturen" value={set.finish} onChange={(v) => patch({ finish: v })} options={FINISHES.map((f) => ({ value: f.id, label: f.name }))} />
      <Toggle checked={set.facing} onChange={(v) => patch({ facing: v })}>Miniaturen drehen sich zu dir</Toggle>
      {live && <><Toggle checked={!!stage.raum} onChange={(v) => void setStage({ raum: v, camera: null })}>Beamer zeigt 3D</Toggle><Button onClick={() => { const v = raum.view(); void setStage({ raum: true, camera: v }); setOpen(false); }}>Beamer sieht, was du siehst</Button></>}
      <p className="leise">Rechte Maustaste gedrückt ziehen dreht den Tisch, mit zwei Fingern geht es auch. Handys zeigen immer die flache Karte.</p>
    </div>}
  </div>;
}
