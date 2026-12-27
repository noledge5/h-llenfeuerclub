import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAssetUrl } from '@/core/assets';
import { useEntity } from '@/core/hooks';
import type { Entity, Id } from '@/core/types';
import type { PublicPuzzle } from '@/core/visibility';
import LockIcon from '~icons/lucide/lock';
import Bulb from '~icons/lucide/lightbulb';
import { Device } from './devices';
import { type Move, publicPuzzle, type PuzzleView, type Reveal, revealOf } from './moves';
import { playPuzzle } from './store';
import { triumph } from './synth';
import './raetsel.css';

/** The machine with engraved clues and released hints. Draws only the public side, so it is the same on the desk, the beamer and a phone. */
export function PuzzleBoard({ puzzle: p, move, reveal }: { puzzle: PublicPuzzle<PuzzleView>; /** left out = only to look at */ move?: (m: Move) => void; reveal?: Reveal }) {
  const v = p.device, url = useAssetUrl(p.picture), was = useRef(p.solved);
  useEffect(() => { if (p.solved && !was.current && move) triumph(); was.current = p.solved; }, [p.solved]);
  return <div className={`rz-spiel${p.solved ? ' geloest' : ''}`} inert={!move}>
    <Device v={v} reveal={reveal} picture={url ?? undefined} move={move ?? (() => {})} />
    <div className="rz-beiwerk">
      {v.type === 'zahlen' && <ol className="rz-gravur">{v.clues.map((c) => <li key={c}>{c}</li>)}</ol>}
      {!p.solved && p.hints.map((h, i) => <p key={i} className="rz-hinweis"><Bulb aria-hidden />{h}</p>)}
      {p.solved && <p className="rz-sieg" role="status">Gelöst!{p.consequence && <span>{p.consequence}</span>}</p>}
    </div>
  </div>;
}
/** The same on the game master's own device, straight from the stored entry. */
export function OwnBoard({ entity: e, reveal }: { entity: Entity<'puzzle'>; reveal?: boolean }) {
  const p = useMemo(() => publicPuzzle(e), [e]);
  return p && <PuzzleBoard key={`${e.data.type}${e.data.level}${e.data.seed}`} puzzle={p} reveal={reveal ? revealOf(e.data) : undefined} move={(m) => void playPuzzle(e.id, m)} />;
}
/** Full screen for the table: a tablet that goes round, or a second window on the beamer. Leaving needs a long press. */
export function PlayScreen({ id, onLeave }: { id: Id; onLeave: () => void }) {
  const e = useEntity<'puzzle'>(id), [hold, setHold] = useState(false), timer = useRef<any>(0);
  const down = () => { setHold(true); timer.current = setTimeout(onLeave, 1200); }, up = () => { setHold(false); clearTimeout(timer.current); };
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!e?.data?.type) return null;
  return createPortal(<div className="rz-buehne" role="dialog" aria-label={e.name}><h1>{e.name}</h1>{e.data.intro && !e.data.solved && <p>{e.data.intro}</p>}<OwnBoard entity={e} />
    <button type="button" className={`rz-verlassen${hold ? ' haelt' : ''}`} aria-label="Gedrückt halten, um zurückzukehren" title="Gedrückt halten" onPointerDown={down} onPointerUp={up} onPointerLeave={up} onKeyDown={(k) => { if (k.key === 'Enter' && !k.repeat) down(); }} onKeyUp={up}><LockIcon aria-hidden /></button></div>, document.body);
}
