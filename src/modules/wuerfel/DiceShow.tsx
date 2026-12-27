import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Plate } from './Plate';
import type { RollEvent } from './types';
import { useShow } from './useShow';
import './wuerfel.css';

/**
 * Transparent stage over everything: dice roll across, the result stands large, then it is gone.
 * Never blocks the app underneath; any tap skips ahead. The players' screen can mount it too, with `players`.
 */
export function DiceShow({ rolls, at, onDone, players, skin }: { rolls: RollEvent[] | null; at: number; onDone?: () => void; /** blind rolls without numbers, secret ones not at all */ players?: boolean; skin?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const seen = players ? rolls?.filter((r) => !r.secret || r.blind) ?? null : rolls;
  const list = useRef<RollEvent[] | null>(null);
  if (JSON.stringify(list.current?.map((r) => r.id)) !== JSON.stringify(seen?.map((r) => r.id))) list.current = seen;
  const { phase, skip, flat } = useShow(host, list.current, at, { onDone, open: !players, skin });
  useEffect(() => {
    if (phase !== 'rollt' && phase !== 'fertig') return;
    // the click that started the roll must not skip it
    const start = Date.now(), f = () => { if (Date.now() - start > 180) skip(); };
    addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f);
  }, [phase, skip]);
  return createPortal(<div className={`wu-schau ${phase}${flat ? ' flach' : ''}`} aria-hidden={phase === 'leer'}>
    <div ref={host} className="wu-flug" />
    {list.current?.length && phase !== 'leer' && (phase !== 'rollt' || flat) ? <Plate key={at} rolls={list.current} rolling={phase === 'rollt'} blindView={players} /> : null}
  </div>, document.body);
}
