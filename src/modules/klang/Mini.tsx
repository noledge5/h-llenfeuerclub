import { useState } from 'react';
import Play from '~icons/lucide/play'; import Pause from '~icons/lucide/pause'; import Off from '~icons/lucide/volume-x'; import Next from '~icons/lucide/skip-forward'; import Voice from '~icons/lucide/mic'; import Notes from '~icons/game-icons/musical-notes';
import { useRoute } from '@/core/router';
import { Button, IconButton, Slider } from '@/ui';
import { advance, inPlaylist, layerName, setDuck, setLevel, setPaused, stopAll, useKlang, wake } from './engine';
import { iconFor } from './icons';
import './klang.css';

export function nowText(s: ReturnType<typeof useKlang.getState>) { return s.music?.title ?? (s.layers.length ? s.layers.map((l) => layerName(l.id)).join(', ') : 'Stille'); }
/** Small player on every page once something was played. */
export default function Mini() {
  const s = useKlang(), { path } = useRoute(), [open, setOpen] = useState(false);
  if (!s.used || path[0] === 'spieler' || path.length === 0 || (path[0] === 'm' && path[1] === 'klang')) return null;
  const on = !!s.music || s.layers.length > 0, I = s.music ? iconFor(s.music.id) : s.layers[0] ? iconFor(s.layers[0].id) : Notes;
  if (!on && !open) return null;
  if (s.status === 'wartet') return <div className="kl-mini" data-bereich="spielen"><Button variant="haupt" size="klein" icon={Play} onClick={wake}>Ton aktivieren</Button></div>;
  return <div className="kl-mini" data-bereich="spielen" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
    {open && <div className="kl-mini-mehr">
      <label><span>Lautstärke</span><Slider label="Gesamtlautstärke" min={0} max={1} step={0.01} value={s.muted ? 0 : s.levels.master} onChange={(v) => setLevel('master', v)} /></label>
      <div className="reihe"><Button size="klein" icon={Voice} pressed={s.ducked} onClick={() => setDuck(!s.ducked)}>Leiser zum Vorlesen</Button><Button size="klein" icon={Off} onClick={() => { stopAll(); setOpen(false); }}>Alles aus</Button><a className="knopf klein" href="#/m/klang">Zum Klangpult</a></div>
    </div>}
    <div className="kl-mini-zeile"><button type="button" className="kl-mini-name" aria-expanded={open} aria-label={`${nowText(s)}, Klangregler ${open ? 'schließen' : 'öffnen'}`} onClick={() => setOpen(!open)}><I aria-hidden /><b>{nowText(s)}</b></button>
      {inPlaylist() && <IconButton size="klein" icon={Next} label="Nächstes Stück" onClick={() => void advance(1)} />}
      <IconButton size="klein" icon={s.paused ? Play : Pause} label={s.paused ? 'Weiter spielen' : 'Pause'} onClick={() => setPaused(!s.paused)} /></div>
  </div>;
}
