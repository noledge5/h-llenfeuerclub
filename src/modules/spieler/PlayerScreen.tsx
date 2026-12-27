import { lazy, Suspense, useEffect, useState } from 'react';
import { useRoute } from '@/core/router';
import { useApp } from '@/core/store';
import { Buehne, MapView } from './Buehne';
import { useBuehne } from './lokal';

const Geraet = lazy(() => import('./Geraet'));

/** `#/spieler` = beamer or TV (second window of the same browser), `#/spieler/<code>` = a player's own device. */
export default function PlayerScreen() {
  const { path } = useRoute();
  return path[1] ? <Suspense fallback={<div className="laden" role="status"><span className="sr">Lädt</span></div>}><Geraet code={path[1].toUpperCase()} /></Suspense> : <Beamer />;
}
function Beamer() {
  const [campaignId, setCampaign] = useState(useApp.getState().campaignId), view = useBuehne(campaignId);
  const [idle, setIdle] = useState(false), [hint, setHint] = useState(!document.fullscreenElement);
  // the other window may change the campaign
  useEffect(() => { const f = (e: StorageEvent) => { if (e.key === 'hfc-campaign') setCampaign(e.newValue); }; addEventListener('storage', f); return () => removeEventListener('storage', f); }, []);
  useEffect(() => {
    let t: any;
    const wake = () => { setIdle(false); clearTimeout(t); t = setTimeout(() => setIdle(true), 2500); };
    const full = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.().catch(() => undefined); };
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey) full(); };
    const change = () => setHint(!document.fullscreenElement);
    wake(); addEventListener('pointermove', wake); addEventListener('keydown', key); addEventListener('dblclick', full); document.addEventListener('fullscreenchange', change);
    document.title = 'Spielerbildschirm';
    return () => { clearTimeout(t); removeEventListener('pointermove', wake); removeEventListener('keydown', key); removeEventListener('dblclick', full); document.removeEventListener('fullscreenchange', change); };
  }, []);
  if (!view) return <div className="sp-schirm" />;
  return <div className={`sp-schirm${idle ? ' ruhig' : ''}`}>
    <Buehne view={view} karte={view.mapId && MapView ? <Suspense fallback={null}><MapView mapId={view.mapId} role="spieler" interactive={false} /></Suspense> : undefined} />
    {hint && !idle && <p className="sp-vollbild"><kbd>F</kbd> für Vollbild</p>}
  </div>;
}
