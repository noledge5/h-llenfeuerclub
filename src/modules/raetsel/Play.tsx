import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAssetUrl } from '@/core/assets';
import { useEntity } from '@/core/hooks';
import type { Entity, Id } from '@/core/types';
import LockIcon from '~icons/lucide/lock';
import Bulb from '~icons/lucide/lightbulb';
import { Device } from './devices';
import { numberLock } from './logic';
import { putState } from './store';
import { triumph } from './synth';
import './raetsel.css';

/** The machine with engraved clues and released hints. Nothing in here is only for the game master. */
export function PuzzleBoard({ entity, reveal }: { entity: Entity<'puzzle'>; reveal?: boolean }) {
  const d = entity.data, url = useAssetUrl(d.picture), was = useRef(d.solved);
  useEffect(() => { if (d.solved && !was.current) triumph(); was.current = d.solved; }, [d.solved]);
  const shown = d.hints.filter((h) => h.shown);
  return <div className={`rz-spiel${d.solved ? ' geloest' : ''}`}>
    <Device key={`${d.type}${d.level}${d.seed}`} type={d.type} level={d.level} seed={d.seed} state={d.state} done={d.solved} reveal={reveal} picture={url ?? undefined} set={(s) => void putState(entity, s)} />
    <div className="rz-beiwerk">
      {d.type === 'zahlen' && <ol className="rz-gravur">{numberLock(d.level, d.seed).clues.map((c) => <li key={c.text}>{c.text}</li>)}</ol>}
      {shown.map((h) => <p key={h.text} className="rz-hinweis"><Bulb aria-hidden />{h.text}</p>)}
      {d.solved && <p className="rz-sieg" role="status">Gelöst!{d.consequence && <span>{d.consequence}</span>}</p>}
    </div>
  </div>;
}
/** Full screen for the table: a tablet that goes round, or a second window on the beamer. Leaving needs a long press. */
export function PlayScreen({ id, onLeave }: { id: Id; onLeave: () => void }) {
  const e = useEntity<'puzzle'>(id), [hold, setHold] = useState(false), timer = useRef<any>(0);
  const down = () => { setHold(true); timer.current = setTimeout(onLeave, 1200); }, up = () => { setHold(false); clearTimeout(timer.current); };
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!e?.data?.type) return null;
  return createPortal(<div className="rz-buehne" role="dialog" aria-label={e.name}><h1>{e.name}</h1>{e.data.intro && !e.data.solved && <p>{e.data.intro}</p>}<PuzzleBoard entity={e} />
    <button type="button" className={`rz-verlassen${hold ? ' haelt' : ''}`} aria-label="Gedrückt halten, um zurückzukehren" title="Gedrückt halten" onPointerDown={down} onPointerUp={up} onPointerLeave={up} onKeyDown={(k) => { if (k.key === 'Enter' && !k.repeat) down(); }} onKeyUp={up}><LockIcon aria-hidden /></button></div>, document.body);
}
