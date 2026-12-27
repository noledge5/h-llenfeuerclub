import { useEffect, useRef } from 'react';
import Play from '~icons/lucide/play'; import Pause from '~icons/lucide/pause';
import { MOODS } from './catalog';
import { playMusic, setPaused, spectrum, useKlang } from './engine';
import { MOOD_ICONS } from './icons';

const N = MOODS.length, P = (r: number, a: number) => `${(300 + r * Math.cos(a)).toFixed(1)} ${(300 + r * Math.sin(a)).toFixed(1)}`;
const seg = (i: number, r0 = 150, r1 = 288) => { const a = ((i - 0.5) / N) * Math.PI * 2 - Math.PI / 2 + 0.012, b = ((i + 0.5) / N) * Math.PI * 2 - Math.PI / 2 - 0.012; return `M${P(r0, a)}L${P(r1, a)}A${r1} ${r1} 0 0 1 ${P(r1, b)}L${P(r0, b)}A${r0} ${r0} 0 0 0 ${P(r0, a)}Z`; };

/** The mood wheel: nine moods around a live spectrum. */
export function Rad() {
  const s = useKlang(), canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = canvas.current!, g = c.getContext('2d')!, data = new Uint8Array(1024), shown = new Float32Array(72); let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw); spectrum(data); const color = getComputedStyle(box.current!).getPropertyValue('--glanz-farbe') || '#ff8a3c';
      g.clearRect(0, 0, 400, 400); g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = 5;
      for (let i = 0; i < 72; i++) { const x = i < 36 ? i : 71 - i, bin = Math.floor(2 + (x / 36) ** 2.1 * 300), v = data[bin] / 255; shown[i] += (v - shown[i]) * 0.35; const a = (i / 72) * Math.PI * 2 + Math.PI / 2, r = 142, l = 3 + shown[i] * 46; g.globalAlpha = 0.3 + shown[i] * 0.7; g.beginPath(); g.moveTo(200 + Math.cos(a) * r, 200 + Math.sin(a) * r); g.lineTo(200 + Math.cos(a) * (r + l), 200 + Math.sin(a) * (r + l)); g.stroke(); }
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, []);
  const on = !!s.music || s.layers.length > 0, color = MOODS.find((m) => m.id === s.music?.id)?.color ?? 'var(--gold)';
  return <div className="kl-rad" ref={box} style={{ '--glanz': color } as any}>
    <svg viewBox="0 0 600 600" role="group" aria-label="Stimmungsrad">
      <circle cx="300" cy="300" r="296" className="kl-ring" />
      {MOODS.map((m, i) => { const I = MOOD_ICONS[m.id], a = (i / N) * Math.PI * 2 - Math.PI / 2, x = 300 + 218 * Math.cos(a), y = 300 + 218 * Math.sin(a), active = s.music?.id === m.id, go = () => void playMusic(active ? null : m.id);
        return <g key={m.id} role="button" tabIndex={0} aria-pressed={active} aria-label={`${m.name}: ${m.hint}`} className="kl-seg" style={{ '--f': m.color } as any} onClick={go} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }}>
          <title>{m.hint}</title><path d={seg(i)} /><svg x={x - 26} y={y - 42} width="52" height="52" viewBox="0 0 24 24" overflow="visible"><I width="24" height="24" /></svg><text x={x} y={y + 34} textAnchor="middle">{m.name}</text></g>; })}
    </svg>
    <canvas ref={canvas} width="400" height="400" aria-hidden />
    <div className="kl-nabe"><b>{s.music?.title ?? (s.layers.length ? 'Nur Umgebung' : 'Stille')}</b><span>{s.music ? s.music.detail : on ? '' : 'Wähle eine Stimmung'}</span>
      {on && <button type="button" onClick={() => setPaused(!s.paused)} aria-label={s.paused ? 'Weiter spielen' : 'Pause'}>{s.paused ? <Play aria-hidden /> : <Pause aria-hidden />}</button>}</div>
  </div>;
}
