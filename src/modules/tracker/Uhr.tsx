import type { CSSProperties } from 'react';
import type { TrackerData } from '@/core/types';
import { anteil, mitEinheit, rest, stand } from './logic';
import './tracker.css';

const P = (r: number, turn: number) => { const a = turn * Math.PI * 2 - Math.PI / 2; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)].map((n) => n.toFixed(2)).join(' '); };
const ring = (r0: number, r1: number, from: number, to: number) => { const big = to - from > .5 ? 1 : 0; return to - from > .9999 ? `M${P(r1, 0)}A${r1} ${r1} 0 1 1 ${P(r1, .5)}A${r1} ${r1} 0 1 1 ${P(r1, 0)}M${P(r0, 0)}A${r0} ${r0} 0 1 0 ${P(r0, .5)}A${r0} ${r0} 0 1 0 ${P(r0, 0)}Z` : `M${P(r1, from)}A${r1} ${r1} 0 ${big} 1 ${P(r1, to)}L${P(r0, to)}A${r0} ${r0} 0 ${big} 0 ${P(r0, from)}Z`; };
const STAR = [0, 3, 6, 2, 5, 1, 4].map((i, n) => `${n ? 'L' : 'M'}${P(49, i / 7)}`).join('') + 'Z';
/** embers of the finale: fixed directions, so that nothing jumps on re-render */
const FUNKEN = Array.from({ length: 26 }, (_, i) => ({ a: (i * 137.5) % 360, d: 90 + ((i * 53) % 70), t: ((i * 29) % 40) / 100 }));

/** Large ritual clock. The closer to the end, the stronger it glows; full = it bursts into flame. */
export function Ritualuhr({ data, size = 320, onSet, name }: { data: TrackerData; size?: number | string; onSet?: (v: number) => void; name: string }) {
  const a = anteil(data), n = data.max <= 24 ? Math.max(1, Math.round(data.max)) : 40, on = data.max <= 24 ? data.value : a * n, gap = n > 1 ? .0045 : 0, countdown = data.style === 'countdown';
  const big = data.style === 'prozent' ? Math.round(a * 100) : countdown ? rest(data) : data.value, small = data.style === 'prozent' ? 'Prozent' : countdown ? (rest(data) ? mitEinheit(rest(data), data.unit).replace(/^\S+\s?/, '') || 'übrig' : 'abgelaufen') : `von ${data.max}`;
  return <div className={`ritual${a >= 1 ? ' voll' : a >= .75 ? ' heiss' : ''}`} style={{ '--a': a, '--f': data.color ?? 'var(--glut)', width: size } as CSSProperties}>
    <svg viewBox="0 0 200 200" role={onSet ? 'group' : 'img'} aria-label={`${name}: ${stand(data)}`}>
      <circle className="ritual-grund" cx="100" cy="100" r="97" />
      <g className="ritual-runen">{Array.from({ length: 60 }, (_, i) => <path key={i} d={`M${P(i % 5 ? 92.5 : 89.5, i / 60)}L${P(95.5, i / 60)}`} />)}</g>
      <circle className="ritual-reif" cx="100" cy="100" r="97" /><circle className="ritual-reif innen" cx="100" cy="100" r="87" />
      {Array.from({ length: n }, (_, i) => { const lit = i < Math.floor(on + 1e-6), part = !lit && i < on ? on - i : 0, from = i / n + gap, to = (i + 1) / n - gap; return <g key={i}><path d={ring(56, 84, from, to)} className={`ritual-feld${lit ? ' an' : ''}`} style={{ '--i': i / n } as CSSProperties} onClick={onSet && (() => { const v = data.max <= 24 ? i + 1 : Math.round(((i + 1) / n) * data.max); onSet(data.value === v ? (data.max <= 24 ? i : 0) : v); })}>{onSet && <title>{data.max <= 24 ? `Auf ${i + 1} setzen` : `Auf ${Math.round(((i + 1) / n) * data.max)} setzen`}</title>}</path>{part > .02 && <path d={ring(56, 84, from, from + (to - from) * part)} className="ritual-feld an" pointerEvents="none" />}</g>; })}
      <circle className="ritual-reif innen" cx="100" cy="100" r="53" /><path className="ritual-stern" d={STAR} />
      <text x="100" y="112" className="ritual-zahl" style={{ fontSize: String(big).length > 2 ? 46 : 58 }}>{big}</text><text x="100" y="130" className="ritual-klein">{small}</text>
    </svg>
    {a >= 1 && <span className="ritual-funken" aria-hidden>{FUNKEN.map((f, i) => <i key={i} style={{ '--w': `${f.a}deg`, '--d': `${f.d}%`, '--t': `${f.t}s` } as CSSProperties} />)}</span>}
  </div>;
}

/** Compact picture of a tracker in its own style, for rows and widgets. */
export function Anzeige({ data, name, onSet }: { data: TrackerData; name: string; onSet?: (v: number) => void }) {
  const a = anteil(data), style = { '--a': a, '--f': data.color ?? 'var(--glut)' } as CSSProperties, hot = a >= 1 ? ' voll' : a >= .75 ? ' heiss' : '';
  if (data.style === 'punkte' && data.max <= 20) return <div className={`tr-punkte${hot}`} style={style} role="group" aria-label={`${name}: ${stand(data)}`}>{Array.from({ length: data.max }, (_, i) => onSet ? <button key={i} type="button" className={i < data.value ? 'an' : ''} aria-label={`Auf ${i + 1} setzen`} onClick={() => onSet(data.value === i + 1 ? i : i + 1)}><i /></button> : <span key={i} className={i < data.value ? 'an' : ''}><i /></span>)}</div>;
  if (data.style === 'countdown' && data.max <= 20) return <div className={`tr-sand${hot}`} style={style} role="img" aria-label={`${name}: ${stand(data)}`}>{Array.from({ length: data.max }, (_, i) => <i key={i} className={i < data.max - data.value ? 'an' : ''} />)}</div>;
  return <div className={`tr-balken${hot}`} style={style} role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={data.max} aria-valuenow={data.value} aria-valuetext={stand(data)}><i />{(data.thresholds ?? []).filter((t) => t.at > 0 && t.at < data.max).map((t, i) => <b key={i} title={t.text} className={t.done ? 'um' : ''} style={{ left: `${(t.at / data.max) * 100}%` }} />)}</div>;
}
