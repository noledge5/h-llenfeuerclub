import Play from '~icons/lucide/play'; import Pause from '~icons/lucide/pause'; import Off from '~icons/lucide/volume-x'; import Voice from '~icons/lucide/mic';
import type { WidgetProps } from '@/core/registry';
import { IconButton, Slider } from '@/ui';
import { MOODS } from './catalog';
import { playMusic, setDuck, setLevel, setPaused, stopAll, useKlang } from './engine';
import { MOOD_ICONS } from './icons';
import { nowText } from './Mini';
import './klang.css';

export default function Widget(_: WidgetProps) {
  const s = useKlang(), on = !!s.music || s.layers.length > 0;
  return <div className="kl-widget">
    <div className="kl-widget-kopf"><a href="#/m/klang">{nowText(s)}</a><IconButton size="klein" icon={s.paused ? Play : Pause} label={s.paused ? 'Weiter spielen' : 'Pause'} disabled={!on} onClick={() => setPaused(!s.paused)} /><IconButton size="klein" icon={Voice} label="Leiser zum Vorlesen" pressed={s.ducked} onClick={() => setDuck(!s.ducked)} /><IconButton size="klein" icon={Off} label="Alles aus" disabled={!on} onClick={stopAll} /></div>
    <div className="kl-widget-tasten">{MOODS.map((m) => { const I = MOOD_ICONS[m.id]; return <button type="button" key={m.id} title={m.hint} aria-pressed={s.music?.id === m.id} style={{ '--f': m.color } as any} onClick={() => void playMusic(s.music?.id === m.id ? null : m.id)}><I aria-hidden />{m.name}</button>; })}</div>
    <Slider label="Gesamtlautstärke" min={0} max={1} step={0.01} value={s.muted ? 0 : s.levels.master} onChange={(v) => setLevel('master', v)} />
  </div>;
}
