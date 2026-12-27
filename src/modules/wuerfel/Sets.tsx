import { useEffect, useRef, useState } from 'react';
import { Button, Panel, Toggle } from '@/ui';
import { SKINS, skinById } from './skins';
import { quickRoll } from './state';
import { hasWebgl, useDice3d, useDiceSkin, wantsCalm } from './useShow';

export function Sets() {
  const [skin, setSkin] = useDiceSkin(), [on, setOn] = useDice3d(), host = useRef<HTMLDivElement>(null), s = skinById(skin), [fail, setFail] = useState(!hasWebgl());
  useEffect(() => {
    if (fail || !host.current) return;
    let end: (() => void) | undefined, dead = false; const el = host.current;
    void import('./arena').then((m) => m.previewSet(el, skin, wantsCalm())).then((f) => { if (dead) f(); else end = f; }).catch(() => setFail(true));
    return () => { dead = true; end?.(); };
  }, [skin, fail]);
  return <Panel title="Dein Würfelsatz"><div className="wu-saetze">
    <div role="radiogroup" aria-label="Würfelsatz">{SKINS.map((k) => <button type="button" role="radio" key={k.id} aria-checked={k.id === s.id} className="wu-satz" onClick={() => setSkin(k.id)}><i style={{ background: `linear-gradient(150deg, ${k.edge}, ${k.base} 45%, ${k.vein})`, color: k.ink }} aria-hidden>20</i>{k.name}</button>)}</div>
    <div><div ref={host} className="wu-vorschau" role="img" aria-label={`Vorschau: ${s.name}`}>{fail && <p style={{ padding: 24 }}>Dieses Gerät zeigt keine 3D-Grafik. Deine Würfe erscheinen als Bild.</p>}</div>
      <div className="wu-satztext"><div><h3>{s.name}</h3><p>{s.text}</p></div><div className="reihe"><Toggle checked={on} onChange={setOn}>3D-Würfel</Toggle><Button variant="haupt" onClick={() => quickRoll('1d20+1d12+1d10+1d8+1d6+1d4', { label: s.name, openness: 'geheim' })}>Probewurf</Button></div></div></div>
  </div></Panel>;
}

