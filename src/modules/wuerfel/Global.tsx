import { useEffect } from 'react';
import { useRoute } from '@/core/router';
import D20 from '~icons/game-icons/dice-twenty-faces-twenty';
import { DiceShow } from './DiceShow';
import { dismissRoll, listen, openTray, useDice } from './state';
import { Tray } from './Tray';
import './wuerfel.css';

listen();
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Once for the whole app: dice button, tray, flying dice. */
export default function Global() {
  const { tray, shown, shownAt, table } = useDice();
  const { path } = useRoute(), here = path[0] === 'm' && path[1] === 'wuerfel';
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'r' || e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('.schleier')) return;
      e.preventDefault(); openTray(!useDice.getState().tray);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  // fetch the 3D part while nobody waits for it
  useEffect(() => { const t = setTimeout(() => { void import('./arena').catch(() => undefined); }, 3500); return () => clearTimeout(t); }, []);
  return <>
    {!here && <button type="button" className="wu-knopf" aria-label="Würfel öffnen (Taste R)" title="Würfel (R)" aria-expanded={tray} onClick={() => openTray(!tray)}><D20 aria-hidden /></button>}
    {tray && <Tray onClose={() => openTray(false)} />}
    {!table && <DiceShow rolls={shown} at={shownAt} onDone={dismissRoll} />}
  </>;
}

