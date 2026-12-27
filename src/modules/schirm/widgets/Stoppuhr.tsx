import { useEffect, useRef, useState } from 'react';
import { useSetting } from '@/core/hooks';
import type { WidgetProps } from '@/core/registry';
import { sound } from '@/core/sound';
import { toast } from '@/core/store';
import { Button, IconButton } from '@/ui';
import Pause from '~icons/lucide/pause';
import Play from '~icons/lucide/play';
import Reset from '~icons/lucide/rotate-ccw';
import { useInstance } from '../instance';
import { clockText, elapsed, isOver, reset, shown, toggle, type Watch, WATCH } from '../watch';

export default function Stoppuhr({ campaignId }: WidgetProps) {
  const { key } = useInstance();
  const [w, set] = useSetting<Watch>(`stoppuhr:${campaignId}:${key}`, WATCH), [now, setNow] = useState(Date.now()), rang = useRef(false);
  useEffect(() => { if (!w.running) { setNow(Date.now()); return; } const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, [w.running, w.since]);
  const over = isOver(w, now);
  useEffect(() => {
    if (!over || !w.running || w.rang) { if (!over) rang.current = false; return; }
    if (rang.current) return;
    rang.current = true; set({ ...w, running: false, acc: w.target, rang: true });
    sound.sfx('glocke'); toast('Die Zeit ist um', { tone: 'warnung' });
  }, [over, w]);
  const share = w.mode === 'ab' && w.target ? 1 - elapsed(w, now) / w.target : 1;
  return <div className={`stoppuhr${over ? ' um' : ''}${w.mode === 'ab' && share < .2 && !over && w.running ? ' knapp' : ''}`}>
    <div className="stoppuhr-reihe"><output aria-live="off">{clockText(shown(w, now), w.mode === 'auf')}</output>
      <Button variant="haupt" icon={w.running ? Pause : Play} aria-label={w.running ? 'Anhalten' : 'Starten'} onClick={() => set(toggle(w, Date.now()))} /><IconButton icon={Reset} label="Zurücksetzen" onClick={() => set(reset(w))} /></div>
    {w.mode === 'ab' && <div className="stoppuhr-lauf"><i style={{ width: `${Math.max(0, share * 100)}%` }} /></div>}
    <div className="stoppuhr-wahl">{[1, 2, 5, 10, 30].map((m) => <button key={m} type="button" aria-pressed={w.mode === 'ab' && w.target === m * 60_000} onClick={() => set(reset(w, { mode: 'ab', target: m * 60_000 }))}>{m} Min.</button>)}<button type="button" onClick={() => set({ ...w, mode: 'ab', target: (w.mode === 'ab' ? w.target : 0) + 30_000, rang: false })}>+30 s</button><button type="button" aria-pressed={w.mode === 'auf'} onClick={() => set(reset(w, { mode: 'auf' }))}>Hochzählen</button></div>
  </div>;
}
