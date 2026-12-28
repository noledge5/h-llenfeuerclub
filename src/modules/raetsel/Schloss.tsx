import { useEffect, useRef, useState } from 'react';
import { emit } from '@/core/bus';
import { Button, NumberInput } from '@/ui';
import { pinCount, pinSpeed, swing, windowSize } from './games';
import { tone, triumph, wrong } from './synth';

export function LockPick() {
  const [dc, setDc] = useState(15), [bonus, setBonus] = useState(5), [pin, setPin] = useState(-1), [picks, setPicks] = useState(3), [spots, setSpots] = useState<number[]>([]), [state, setState] = useState<'bereit' | 'laeuft' | 'offen' | 'gebrochen'>('bereit');
  const count = pinCount(dc), size = windowSize(dc, bonus), t0 = useRef(0), needle = useRef<SVGGElement>(null), pos = useRef(0);
  const start = () => { setSpots(Array.from({ length: count }, () => size / 2 + Math.random() * (1 - size))); setPin(0); setPicks(3); setState('laeuft'); t0.current = performance.now(); };
  useEffect(() => { if (state !== 'laeuft') return; let f = 0; const loop = (now: number) => { pos.current = swing((now - t0.current) / 1000, pinSpeed(dc, pin)); needle.current?.setAttribute('transform', `translate(0 ${470 - pos.current * 340})`); f = requestAnimationFrame(loop); }; f = requestAnimationFrame(loop); return () => cancelAnimationFrame(f); }, [state, pin, dc]);
  const tap = () => {
    if (state !== 'laeuft') return;
    if (Math.abs(pos.current - spots[pin]) <= size / 2) { tone(500 + pin * 90, .4); t0.current = performance.now(); if (pin + 1 === count) { setPin(count); setState('offen'); triumph(); emit('note.logged', { text: `Schloss geknackt (SG ${dc}).` }); } else setPin(pin + 1); } else { wrong(); if (picks === 1) { setPicks(0); setState('gebrochen'); emit('note.logged', { text: `Alle Dietriche abgebrochen (SG ${dc}).` }); } else setPicks(picks - 1); }
  };
  const w = 460 / count;
  return <div className="rz-spieltisch"><div className="rz-filz schloss">
    <svg viewBox="0 -24 600 584" className="rz-geraet" role="img" aria-label="Aufgeschnittenes Schloss" onPointerDown={tap}><defs><linearGradient id="rz-messing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0cb86" /><stop offset=".4" stopColor="#9a6d34" /><stop offset="1" stopColor="#4c3015" /></linearGradient></defs>
      <path d="M50 90H550L580 120V520L550 550H50L20 520V120Z" fill="url(#rz-messing)" stroke="#1a0f06" strokeWidth="6" /><path d={state === 'offen' ? 'M160 90V50a140 60 0 0 1 280 0' : 'M160 90V80a140 80 0 0 1 280 0v10'} fill="none" stroke="#b8b3c8" strokeWidth="26" /><rect x="50" y="118" width="500" height="372" rx="12" fill="#120c1c" />
      {Array.from({ length: count }, (_, i) => { const x = 70 + i * w, done = i < pin, y = 470 - (spots[i] ?? .5) * 340; return <g key={i}><rect x={x + 6} y="130" width={w - 12} height="350" rx="8" fill="#241c38" />{(state === 'laeuft' && i === pin) && <rect x={x + 6} y={y - (size * 340) / 2} width={w - 12} height={size * 340} fill="#ff8a3c" opacity=".55" />}<g transform={i === pin && state === 'laeuft' ? undefined : `translate(0 ${done ? y : 470})`} ref={i === pin && state === 'laeuft' ? needle : undefined}><rect x={x + 12} y="-10" width={w - 24} height="20" rx="6" fill={done ? '#74d39a' : '#e5bd68'} stroke="#1a0f06" strokeWidth="3" /></g></g>; })}
      <path d={`M0 520H${Math.max(70, 70 + Math.min(Math.max(pin, 0), count - 1) * w + w / 2)}v-24`} fill="none" stroke="#dfe8f4" strokeWidth="9" strokeLinecap="round" />
    </svg>
    <p role="status">{state === 'bereit' ? 'Triff jeden Stift im glühenden Bereich.' : state === 'offen' ? 'Klack. Das Schloss ist offen.' : state === 'gebrochen' ? 'Der letzte Dietrich ist abgebrochen.' : `Stift ${pin + 1} von ${count}. Dietriche: ${picks}`}</p>
    <div className="reihe">{state === 'laeuft' ? <Button variant="haupt" size="gross" onClick={tap}>Jetzt!</Button> : <Button variant="haupt" size="gross" onClick={start}>{state === 'bereit' ? 'Dietrich ansetzen' : 'Noch einmal'}</Button>}</div>
  </div><aside className="stapel"><h3>So geht es</h3><p>Die Spielleitung stellt das Schloss ein. Dann tippt der Dieb, sobald der Stift im glühenden Bereich steht. Drei Fehler, und der letzte Dietrich bricht.</p><label className="feld"><span>Schwierigkeitsgrad</span><NumberInput label="Schwierigkeitsgrad" value={dc} min={5} max={30} onChange={(v) => { setDc(v); setState('bereit'); setPin(-1); }} /></label><label className="feld"><span>Bonus mit Diebeswerkzeug</span><NumberInput label="Bonus" value={bonus} min={-5} max={17} onChange={(v) => { setBonus(v); setState('bereit'); setPin(-1); }} /></label></aside></div>;
}
