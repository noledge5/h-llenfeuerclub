import { type ReactNode, useEffect, useId, useMemo, useRef } from 'react';
import { DEFAULT_CALENDAR, gameDate, sunTimes } from '@/core/clock';
import type { CalendarData, Weather } from '@/core/types';
import { light, skyColors, skyPosition } from '../kalender/sky';
import { hash } from '../kalender/weather';
import { type JourneyData, type Leg, km, terrainById, type TerrainId } from './travel';

const H = 272, BASE = 196;
const AMP: Record<TerrainId, [number, number]> = { strasse: [3, 90], ebene: [4, 110], huegel: [15, 74], kueste: [3, 80], wald: [6, 90], gebirge: [12, 60], sumpf: [2, 60], wueste: [11, 95], eis: [6, 70], tiefe: [7, 40], wasser: [0, 60] };
const tree = 'M0-46 11-25H6L16-6H3V2H-3V-6H-16L-6-25H-11Z', pine = 'M0-60 9-36H5L13-16H7L17 0H-17L-7-16H-13L-5-36H-9Z';

/** One ground with its shapes, drawn between x0 and x1. */
function Ground({ t, x0, x1, y, tint, seed }: { t: TerrainId; x0: number; x1: number; y: (x: number) => number; tint: (c: string, k?: number) => string; seed: number }) {
  const out: ReactNode[] = [], w = x1 - x0;
  const row = (gap: number, draw: (x: number, i: number, r: number) => ReactNode, jitter = .7) => { for (let i = 0, x = x0 + gap / 2; x < x1 - 4 && i < 200; i++, x += gap) out.push(draw(Math.min(x1 - 6, Math.max(x0 + 6, x + (hash(seed, i) - .5) * gap * jitter)), i, hash(seed + 9, i))); };
  const key = (n: string, i: number) => n + i;
  if (t === 'gebirge' || t === 'eis') row(88, (x, i, r) => { const h = 72 + r * 62, b = 64 + r * 22; return <g key={key('b', i)} transform={`translate(${x} ${y(x) + 6})`}><path d={`M${-b} 0 ${-b * .42} ${-h * .56} ${-b * .24} ${-h * .5} 0 ${-h} ${b * .26} ${-h * .6} ${b * .4} ${-h * .66} ${b} 0Z`} fill={tint(t === 'eis' ? '#9db6d1' : '#6b7088', 1.4)} /><path d={`M0 ${-h} ${b * .26} ${-h * .6} ${b * .4} ${-h * .66} ${b} 0H${b * .12}L${b * .02} ${-h * .45}Z`} fill="#000" opacity=".2" /><path d={`M0 ${-h} ${b * .2} ${-h * .68} ${b * .08} ${-h * .73} 0 ${-h * .62} ${-b * .1} ${-h * .73} ${-b * .19} ${-h * .62}Z`} fill={tint('#eef3fb')} /></g>; });
  if (t === 'wald') { row(26, (x, i, r) => <path key={key('w', i)} d={pine} fill={tint('#2c5140', 2)} transform={`translate(${x} ${y(x) - 4}) scale(${.8 + r * .5})`} />); row(22, (x, i, r) => <path key={key('v', i)} d={r > .45 ? pine : tree} fill={tint('#1f3b2b')} transform={`translate(${x} ${y(x) + 8}) scale(${.85 + r * .55})`} />, 1); }
  if (t === 'huegel') row(70, (x, i, r) => <path key={key('h', i)} d={tree} fill={tint('#35552f')} transform={`translate(${x} ${y(x) + 2}) scale(${.55 + r * .4})`} />, 1);
  if (t === 'ebene' || t === 'strasse') row(t === 'ebene' ? 74 : 120, (x, i, r) => (r > .62 ? <path key={key('e', i)} d={tree} fill={tint('#3d5a31')} transform={`translate(${x} ${y(x) + 1}) scale(${.6 + r * .35})`} /> : <path key={key('g', i)} d="M-9 2Q-7-8-10-13M-3 2Q-2-9 1-17M4 2Q4-8 9-12" stroke={tint('#a9b35e')} strokeWidth="2.4" fill="none" transform={`translate(${x} ${y(x)})`} />), 1);
  if (t === 'strasse') row(130, (x, i) => <g key={key('z', i)} transform={`translate(${x + 30} ${y(x + 30)})`} fill={tint('#8a6a45')}><rect x="-2" y="-26" width="4" height="28" /><path d="M-14-26H9L15-20.5 9-15H-14Z" /></g>);
  if (t === 'sumpf') { row(64, (x, i, r) => <g key={key('s', i)} transform={`translate(${x} ${y(x)}) scale(${.9 + r * .5})`} fill="none" stroke={tint('#3b4636')} strokeWidth="4" strokeLinecap="round"><path d="M0 2C2-14-4-24 2-40M0-18C10-24 12-32 18-34M0-24C-8-30-10-36-16-36" /></g>, 1); row(30, (x, i, r) => <g key={key('r', i)} transform={`translate(${x} ${y(x) + 4}) scale(${.8 + r * .5})`}><path d="M-5 0Q-4-14-7-24M3 0Q3-14 5-28" stroke={tint('#74834f')} strokeWidth="2" fill="none" /><rect x="3" y="-34" width="4.6" height="11" rx="2.3" fill={tint('#6b4326')} /></g>, 1); }
  if (t === 'wueste') row(84, (x, i, r) => (r > .4 ? <path key={key('k', i)} d="M-4 2V-34A4 4 0 0 1 4-34V-18H9V-26A3 3 0 0 1 15-26V-12H4V2ZM-4-14H-14V-24A3 3 0 0 0-20-24V-8H-4Z" fill={tint('#4f6f45')} transform={`translate(${x} ${y(x)}) scale(${.6 + r * .4})`} /> : null), 1);
  if (t === 'kueste') { out.push(<rect key="meer" x={x0} y={BASE - 34} width={w} height="26" fill={tint('#3f86a3')} />); row(120, (x, i, r) => <g key={key('p', i)} transform={`translate(${x} ${y(x) + 2}) scale(${.8 + r * .3})`}><path d="M0 2Q4-22-2-44" stroke={tint('#6b4a2c')} strokeWidth="4" fill="none" /><path d="M-2-44Q-20-52-27-36-14-44-2-44ZM-2-44Q16-54 24-38 12-45-2-44ZM-2-44Q-14-62-28-54-13-52-2-44ZM-2-44Q8-62 21-57 7-54-2-44Z" fill={tint('#41683d')} /></g>, 1); }
  if (t === 'wasser') { for (let k = 0; k < 3; k++) { let d = ''; for (let x = x0; x < x1 - 4; x += 26) d += `M${x} ${BASE + 6 + k * 15}q6.5-7 13 0t13 0`; out.push(<path key={`m${k}`} d={d} fill="none" stroke={tint('#a9dbea')} strokeWidth="2" opacity={.6 - k * .15} />); } }
  if (t === 'tiefe') { out.push(<path key="d" d={`M${x0} 0H${x1}V60${Array.from({ length: Math.ceil(w / 22) }, (_, i) => `L${Math.max(x0, x1 - i * 22 - 11)} ${74 + hash(seed, i) * 62}L${Math.max(x0, x1 - i * 22 - 22)} 58`).join('')}Z`} fill={tint('#2c2436')} />); row(56, (x, i, r) => <g key={key('f', i)} transform={`translate(${x} ${y(x) + 2}) scale(${.7 + r * .6})`}><path d="M-3 0V-14H3V0Z" fill="#d6c7ea" /><path d="M-13-12Q0-34 13-12Z" fill="#8fd6ff" /></g>, 1); }
  return <g>{out}</g>;
}
const Town = ({ x, y, big, lit, tint }: { x: number; y: number; big: boolean; lit: boolean; tint: (c: string) => string }) => <g transform={`translate(${x} ${y + 3})`}><g fill={tint('#544a5e')}><path d="M-34 0V-16L-24-26-14-16V0Z" /><path d="M14 0V-15L25-27 36-15V0Z" />{big && <path d="M-9 0V-44H-12V-52H-6V-48H-2V-52H2V-48H6V-52H12V-44H9V0Z" />}{!big && <path d="M-14 0V-20L0-34 14-20V0Z" />}</g>{lit && <g fill="#ffcf6b"><rect x="-27" y="-13" width="5" height="6" /><rect x="22" y="-13" width="5" height="6" /><rect x="-3" y={big ? -36 : -16} width="6" height="8" /></g>}</g>;

/** The way as a long picture: ground, stops, camps, the party. */
export function Band({ data, legs, camps, time, cal = DEFAULT_CALENDAR, weather, small }: { data: JourneyData; legs: Leg[]; camps: number[]; time: number; cal?: CalendarData; weather?: Weather; small?: boolean }) {
  const id = useId(), box = useRef<HTMLDivElement>(null);
  const total = legs.length ? legs[legs.length - 1].start + legs[legs.length - 1].km : 1;
  const nights = data.log.length + camps.length, W = small ? 520 : Math.max(1120, Math.min(7000, Math.max(nights * 120, legs.length * 230)) + 160), pad = small ? 34 : 80;
  const px = (k: number) => pad + (Math.max(0, Math.min(total, k)) / (total || 1)) * (W - 2 * pad);
  const g = gameDate(time, cal), minute = g.hour * 60 + g.minute, { rise, set } = sunTimes(time, cal), c = skyColors(minute, rise, set, weather?.kind), lit = light(minute, rise, set).day < .5;
  const tAt = (x: number): TerrainId => { const l = legs.find((q) => x <= px(q.start + q.km)) ?? legs[legs.length - 1]; return l?.terrain ?? 'ebene'; };
  const ground = useMemo(() => { const raw = (x: number) => { const [a, f] = AMP[tAt(x)]; return BASE - a * (.6 + .5 * Math.sin(x / f * 2.1) + .35 * Math.sin(x / f * 4.7 + 2)); }; return (x: number) => (raw(x - 24) + raw(x - 8) + raw(x + 8) + raw(x + 24)) / 4; }, [legs, W]);
  const line = (a: number, b: number, dy = 0) => { let d = `M${a} ${ground(a) + dy}`; for (let x = a + 8; x < b; x += 8) d += `L${x.toFixed(0)} ${(ground(x) + dy).toFixed(1)}`; return `${d}L${b} ${ground(b) + dy}`; };
  // names that would run into their neighbour move above their houses
  const crowded = new Set<number>(); let edge = -99;
  data.stops.forEach((s, i) => { const x = px(i ? legs[i - 1].start + legs[i - 1].km : 0), w = s.name.length * 10.5, first = i === 0, last = i === data.stops.length - 1, left = first ? 14 : last ? W - 14 - w : x - w / 2; if (!first && !last && (left < edge + 12 || x + w / 2 > W - 26 - data.stops[data.stops.length - 1].name.length * 10.5)) crowded.add(i); else edge = left + w; });
  const at = px(data.progress), sun = skyPosition(minute, rise, set);
  useEffect(() => { box.current?.scrollTo({ left: (at / W) * box.current.scrollWidth - box.current.clientWidth / 2, behavior: 'smooth' }); }, [data.progress, W]);
  const fire = (k: number, past: boolean, i: number) => { const x = px(k), y = ground(x) + 14; return <g key={`${past}${i}`} transform={`translate(${x} ${y})`} opacity={past ? 1 : .6}>{past && <circle r="17" cy="-7" fill="#ff8a3c" opacity=".25" />}<path d="M-8 1 8-3M-8-3 8 1" stroke="#3a2212" strokeWidth="3" strokeLinecap="round" /><path className={past ? 'rei-flamme' : undefined} d="M0-21C6-13 8-10 6-4 4 0-4 0-6-4-8-9-2-12 0-21Z" fill={past ? '#ffb04a' : 'none'} stroke={past ? '#ff7a2c' : '#ffe0b0'} strokeWidth="1.4" />{!small && <text className="rei-tagmarke" y="21">{past ? `Tag ${i + 1}` : `Tag ${data.log.length + i + 1}`}</text>}</g>; };
  return <div ref={box} className={`rei-band${small ? ' klein' : ''}`} tabIndex={small ? undefined : 0} role="img" aria-label={`${km(data.progress)} von ${km(total)} geschafft`}>
    <svg viewBox={`0 0 ${W} ${H}`} style={small ? undefined : { minWidth: W * .86 }} preserveAspectRatio={small ? 'xMidYMax slice' : undefined}>
      <defs><linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.top} /><stop offset=".8" stopColor={c.low} /></linearGradient><radialGradient id={`${id}g`}><stop offset="0" stopColor="#ffe9ad" /><stop offset=".3" stopColor="#ffc861" stopOpacity=".5" /><stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></radialGradient></defs>
      <rect width={W} height={H} fill={`url(#${id}s)`} />
      {lit && <g fill="#fff">{Array.from({ length: Math.round(W / 14) }, (_, i) => <circle key={i} cx={hash(31, i) * W} cy={hash(32, i) * 120} r={.5 + hash(33, i) * 1.2} opacity={.3 + hash(34, i) * .7} />)}</g>}
      {sun && <g transform={`translate(${W * (.5 + sun.x * .42)} ${BASE + sun.y * 165})`}><circle r="90" fill={`url(#${id}g)`} /><circle r="15" fill="#fff1bf" /></g>}
      <path d={(() => { let d = `M0 ${H}`; for (let x = 0; x <= W; x += 20) d += `L${x} ${142 + Math.sin(x / 130) * 16 + Math.sin(x / 53) * 7}`; return `${d}L${W} ${H}Z`; })()} fill={c.tint('#6c7f98', 3)} opacity=".75" />
      {legs.map((l, i) => { const x0 = i ? px(l.start) : 0, x1 = i === legs.length - 1 ? W : px(l.start + l.km); return x1 - x0 < 2 ? null : <g key={l.to.id}><Ground t={l.terrain} x0={x0} x1={x1} y={ground} tint={c.tint} seed={i * 17 + 3} /></g>; })}
      {legs.map((l, i) => { const x0 = i ? px(l.start) : 0, x1 = i === legs.length - 1 ? W : px(l.start + l.km) + 1; return x1 - x0 < 2 ? null : <path key={l.to.id} d={`${line(x0, x1, 4)}L${x1} ${H}L${x0} ${H}Z`} fill={c.tint(terrainById(l.terrain).color, .5)} opacity={l.terrain === 'wasser' ? .82 : 1} />; })}
      <path d={line(pad, W - pad, 14)} fill="none" stroke="#1a0f12" strokeOpacity=".45" strokeWidth="7" strokeLinecap="round" /><path d={line(pad, W - pad, 14)} fill="none" stroke="#f3e2b8" strokeOpacity=".8" strokeWidth="2.6" strokeDasharray="3 9" strokeLinecap="round" />
      {at > pad + 1 && <path d={line(pad, at, 14)} fill="none" stroke="#ff9a3c" strokeWidth="5" strokeLinecap="round" />}
      {data.stops.map((s, i) => { const k = i ? legs[i - 1].start + legs[i - 1].km : 0, x = px(k), y = ground(x); const up = crowded.has(i); return <g key={s.id}><Town x={x} y={y} big={i === 0 || i === data.stops.length - 1} lit={lit} tint={c.tint} />{!small && <text className="rei-ort" x={x} y={up ? y - 62 : H - 14} textAnchor={i === 0 ? 'start' : i === data.stops.length - 1 ? 'end' : 'middle'} dx={i === 0 ? -pad + 14 : i === data.stops.length - 1 ? pad - 14 : 0}>{s.name}</text>}</g>; })}
      {data.log.filter((l) => l.at < total).map((l, i) => fire(l.at, true, i))}{camps.slice(0, -1).map((k, i) => fire(k, false, i))}
      <g className="rei-gruppe" transform={`translate(${at} ${ground(at) + 12})`}><ellipse cy="3" rx="20" ry="5" fill="#000" opacity=".4" /><path d="M0 0V-62" stroke="#f3dca0" strokeWidth="3.6" strokeLinecap="round" /><path className="rei-fahne" d="M1-62H38L29-50 38-38H1Z" fill="#c2342f" stroke="#ffd98a" strokeWidth="1.8" /><circle cx="15" cy="-50" r="5" fill="#ffd98a" /></g>
    </svg></div>;
}
