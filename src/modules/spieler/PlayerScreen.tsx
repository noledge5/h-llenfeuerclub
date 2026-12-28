import { lazy, Suspense, useEffect, useState } from 'react';
import { useRoute } from '@/core/router';
import { useApp } from '@/core/store';
import { Buehne, Filmbuehne, MapView } from './Buehne';
import { useBuehne } from './lokal';
import { Tischplatte, useTisch } from './Tischplatte';
import { playPuzzle } from '@/modules/raetsel/store';

const Geraet = lazy(() => import('./Geraet')), Fern = lazy(() => import('./Fern'));

/** `#/spieler` = beamer or TV (second window of the same browser), `#/spieler/<code>` = a player's own device. */
export default function PlayerScreen() {
  const { path } = useRoute();
  if (path[1] && path[2] === 'fern') return <Suspense fallback={<div className="laden" role="status"><span className="sr">Lädt</span></div>}><Fern key={path[1]} code={path[1].toUpperCase()} schluessel={path[3]} /></Suspense>;
  return path[1] ? <Suspense fallback={<div className="laden" role="status"><span className="sr">Lädt</span></div>}><Geraet key={path[1]} code={path[1].toUpperCase()} /></Suspense> : <Beamer />;
}
function Beamer() {
  const [campaignId, setCampaign] = useState(useApp.getState().campaignId), view = useBuehne(campaignId), tisch = useTisch();
  const [idle, setIdle] = useState(false), [hint, setHint] = useState(!document.fullscreenElement);
  // the other window may change the campaign
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === 'hfc-campaign') setCampaign(e.newValue); }; addEventListener('storage', f); return () => removeEventListener('storage', f); }, []);
  useEffect(() => {
    let t: any;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), 2500); };
    const full = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => undefined); };
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) full(); };
    const change = () => setHint(!document.fullscreenElement);
    // two quick taps on a puzzle (a touch board in class) are two moves, not a wish for full screen
    const twice = (e: MouseEvent) => { if (!(e.target as Element)?.closest?.('.rd-raetsel, .rd-messen')) full(); };
    wake(); addEventListener('pointermove', wake); addEventListener('keydown', key); addEventListener('dblclick', twice); document.addEventListener('fullscreenchange', change);
    document.title = 'Spielerbildschirm';
    return () => { clearTimeout(t); removeEventListener('pointermove', wake); removeEventListener('keydown', key); removeEventListener('dblclick', twice); document.removeEventListener('fullscreenchange', change); };
  }, []);
  return <div className={`rd-schirm${idle ? ' ruhig' : ''}`}>
    {view && <Buehne view={view} onMove={(m) => { if (view.puzzle) void playPuzzle(view.puzzle.id, m); }} karte={view.replay && Filmbuehne ? <Suspense fallback={null}><Filmbuehne key={view.replay.id} {...view.replay} /></Suspense> : view.mapId && tisch.an ? <Tischplatte mapId={view.mapId} /> : view.mapId && MapView ? <Suspense fallback={null}><MapView mapId={view.mapId} role="spieler" interactive={false} /></Suspense> : undefined} />}
    {hint && !idle && <p className="rd-vollbild"><kbd>F</kbd> für Vollbild</p>}
  </div>;
}
