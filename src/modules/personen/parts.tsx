import { type ComponentType, useEffect, useRef, useState } from 'react';
import { TextArea } from '@/ui';
import { attitudeLevel, changeAttitude, type Npc, signedText } from './logic';

/** Text that reads like a card and can be changed on the spot. */
export function Line({ label, icon: I, value, onChange, placeholder, className = '' }: { label: string; icon?: ComponentType<any>; value?: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return <label className={`personen-zeile ${className}`}><span>{I && <I aria-hidden />}{label}</span><TextArea rows={1} value={value} onChange={onChange} placeholder={placeholder} /></label>;
}
/** Slider from hate to love. Writes on release, so one drag is one step of the history. */
export function AttitudeSlider({ npc, why }: { npc: Npc; why?: string }) {
  const [v, setV] = useState(npc.data.attitude), busy = useRef(false), timer = useRef<any>(0);
  useEffect(() => { if (!busy.current) setV(npc.data.attitude); }, [npc.data.attitude]);
  const save = (n: number) => { clearTimeout(timer.current); busy.current = false; if (n !== npc.data.attitude) void changeAttitude(npc.id, n - npc.data.attitude, why); };
  const a = attitudeLevel(v);
  return <div className="personen-haltung" style={{ '--h': a.color } as any}>
    <div><b>{a.name}</b><span>{signedText(v)}</span></div>
    <input type="range" min={-100} max={100} aria-label={`Haltung von ${npc.name} zur Gruppe`} aria-valuetext={`${a.name}, ${v}`} value={v} onChange={(e) => { busy.current = true; const n = Number(e.target.value); setV(n); clearTimeout(timer.current); timer.current = setTimeout(() => save(n), 900); }} onPointerUp={(e) => save(Number(e.currentTarget.value))} onKeyUp={(e) => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') { const n = Number(e.currentTarget.value); clearTimeout(timer.current); timer.current = setTimeout(() => save(n), 500); } }} onBlur={(e) => save(Number(e.currentTarget.value))} />
    <div className="personen-haltung-enden"><span>Hass</span><span>Liebe</span></div>
  </div>;
}
