import { useId, useMemo, useRef, useState } from 'react';
import { DAY, formatDuration, formatTime, formatYear, gameDate, moonsAt, sunTimes, yearLength } from '@/core/clock';
import type { CalendarData, Weather } from '@/core/types';
import { arc, at, hourAngle, moonPath, segment, skyColors, skyPosition } from './sky';
import { hash } from './weather';

const SEASON = { fruehling: ['#2f5a3a', '#8fd48a'], sommer: ['#6b5418', '#f3cf6a'], herbst: ['#6d3417', '#f0a05e'], winter: ['#2c3c63', '#b7ccf5'] } as const;
const GROUND = { fruehling: '#4f8a48', sommer: '#7d9440', herbst: '#a1642c', winter: '#d3dcea' } as const;
const STARS = Array.from({ length: 80 }, (_, i) => { const a = hash(5, i) * Math.PI * 2, r = Math.sqrt(hash(6, i)); return { x: Math.cos(a) * r, y: Math.sin(a) * r * .9 - .1, s: .5 + hash(7, i) * 1.5, d: hash(8, i) * 4 }; });

export function MoonFace({ phase, r, color = '#efe9ff' }: { phase: number; r: number; color?: string }) {
  return <g><circle r={r} fill="#171531" stroke={color} strokeOpacity=".55" strokeWidth={Math.max(.7, r * .07)} /><path d={moonPath(r, phase)} fill={color} /><g fill="#000" opacity=".13"><circle cx={r * -.25} cy={r * -.3} r={r * .2} /><circle cx={r * .3} cy={r * .12} r={r * .26} /><circle cx={r * -.12} cy={r * .48} r={r * .15} /></g></g>;
}

/** The sky above the party: sun, moons with their phases, land in the colours of the season, weather. */
export function SkyScene({ time, cal, weather, R }: { time: number; cal: CalendarData; weather?: Weather; R: number }) {
  const id = useId(), g = gameDate(time, cal), { rise, set } = sunTimes(time, cal), minute = g.hour * 60 + g.minute;
  const kind = weather?.kind ?? 'klar', c = skyColors(minute, rise, set, kind), hy = R * .34;
  const sun = skyPosition(minute, rise, set), strong = (weather?.strength ?? .5) > .5;
  const drops = kind === 'regen' || kind === 'gewitter' || kind === 'schnee' || kind === 'asche';
  const hill = (y: number, amp: number, k: number, seed: number) => { let d = `M${-R} ${R}L${-R} ${y}`; for (let i = 0; i <= 12; i++) d += `L${-R + (i / 12) * 2 * R} ${y + Math.sin(i * k + seed) * amp + Math.sin(i * 1.7 * k + seed * 2) * amp * .4}`; return `${d}L${R} ${R}Z`; };
  return <g>
    <defs><clipPath id={`${id}c`}><circle r={R} /></clipPath><linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.top} /><stop offset=".72" stopColor={c.low} /></linearGradient>
      <radialGradient id={`${id}g`}><stop offset="0" stopColor="#fff3c4" stopOpacity=".95" /><stop offset=".25" stopColor="#ffc861" stopOpacity=".5" /><stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></radialGradient>
      <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#060812" stopOpacity="0" /><stop offset=".55" stopColor="#060812" stopOpacity=".72" /><stop offset="1" stopColor="#060812" stopOpacity=".9" /></linearGradient></defs>
    <g clipPath={`url(#${id}c)`}>
      <rect x={-R} y={-R} width={2 * R} height={2 * R} fill={`url(#${id}s)`} />
      {c.day < .7 && <g opacity={(1 - c.day / .7) * (kind === 'klar' ? 1 : .25)}>{STARS.map((s, i) => <circle key={i} className="kal-stern" cx={s.x * R} cy={s.y * R} r={s.s * R / 170} fill="#fff" style={{ animationDelay: `${s.d}s` }} />)}</g>}
      {moonsAt(time, cal).map((m, i) => { const p = skyPosition(minute - m.phase * DAY, rise, set); return p && <g key={m.name + i} transform={`translate(${p.x * R * (.72 - i * .14)} ${hy + p.y * R * (1.02 - i * .16)})`} opacity={(.35 + .65 * (1 - c.day)) * (kind === 'klar' || kind === 'wolkig' ? 1 : .35)}><circle r={R * .2} fill={m.color} opacity={.16 * (1 - c.day)} /><MoonFace phase={m.phase} r={R * (i ? .07 : .105)} color={m.color} /></g>; })}
      {sun && <g transform={`translate(${sun.x * R * .76} ${hy + sun.y * R * 1.04})`} opacity={kind === 'klar' ? 1 : kind === 'wolkig' ? .85 : .35}><circle r={R * .42} fill={`url(#${id}g)`} /><circle r={R * .095} fill="#fff1bf" /></g>}
      {kind !== 'klar' && kind !== 'nebel' && <g className="kal-wolken" fill={c.tint(kind === 'wolkig' ? '#eef3f8' : kind === 'asche' ? '#4d4346' : '#7e8794')} opacity={kind === 'wolkig' ? .85 : .95}>{[[-.55, -.52, .3], [.1, -.68, .38], [.62, -.45, .27], ...(kind === 'wolkig' ? [] : [[-.2, -.4, .34], [.4, -.72, .3], [-.8, -.7, .3]])].map(([x, y, s], i) => <g key={i} transform={`translate(${x * R} ${y * R}) scale(${s * R / 100})`}><ellipse rx="70" ry="24" /><circle cx="-26" cy="-16" r="28" /><circle cx="14" cy="-26" r="36" /><circle cx="46" cy="-10" r="22" /></g>)}</g>}
      <path d={hill(hy - R * .1, R * .07, .9, 1)} fill={c.tint('#7f93a8', 2.4)} />
      <path d={hill(hy + R * .02, R * .05, .7, 4)} fill={c.tint(GROUND[g.season], 1.6)} opacity=".92" />
      <g transform={`translate(${R * .43} ${hy - R * .06}) scale(${R / 180})`} fill={c.tint('#4a4252')}><path d="M-26 10V-24h6v-6h6v6h6v-6h6v6h4V-46l9-16 9 16v22h4v-6h6v6h6v-6h6v6h4V10Z" />{c.day < .45 && <g fill="#ffcf6b"><rect x="-1" y="-40" width="5" height="8" /><rect x="-16" y="-14" width="5" height="7" /><rect x="24" y="-14" width="5" height="7" /></g>}</g>
      <path d={hill(hy + R * .15, R * .045, 1.1, 2)} fill={c.tint(GROUND[g.season], .6)} />
      <g fill={c.tint(g.season === 'winter' ? '#8fa3b8' : '#2f4d33')}>{[-.82, -.7, -.6, -.46, .72, .85].map((x, i) => <path key={i} transform={`translate(${x * R} ${hy + R * .16}) scale(${(R / 180) * (1 + hash(3, i) * .7)})`} d="M0-34 9-16H4L13 0H-13L-4-16H-9Z" />)}</g>
      {kind === 'gewitter' && <path className="kal-blitz" d={`M${-R * .22} ${-R * .4}l${R * .09} ${R * .2}h${-R * .08}l${R * .13} ${R * .28}l${-R * .03} ${-R * .2}h${R * .08}l${-R * .08} ${-R * .28}Z`} fill="#fff6c9" />}
      {drops && <g className={kind === 'schnee' || kind === 'asche' ? 'kal-flocken' : 'kal-regen'}>{Array.from({ length: strong ? 60 : 28 }, (_, i) => { const x = (hash(21, i) * 2.2 - 1.1) * R, y = (hash(22, i) * 2 - 1) * R; return kind === 'schnee' || kind === 'asche' ? <circle key={i} cx={x} cy={y} r={(1 + hash(23, i) * 1.8) * R / 160} fill={kind === 'schnee' ? '#fff' : '#a8989a'} opacity=".85" /> : <path key={i} d={`M${x} ${y}l${-R * .03} ${R * .11}`} stroke="#cfe3f5" strokeWidth={R / 130} opacity=".6" />; })}</g>}
      {kind === 'nebel' && <g className="kal-nebel" fill={c.tint('#dfe6ea')}>{[-.05, .14, .32, .5].map((y, i) => <ellipse key={i} cx={(i % 2 ? .3 : -.3) * R} cy={y * R} rx={R * 1.1} ry={R * .12} opacity={strong ? .62 : .4} />)}</g>}
      {kind === 'sturm' && <g className="kal-wind" fill="none" stroke="#e6edf5" strokeWidth={R / 60} strokeLinecap="round" opacity=".7">{[-.3, -.08, .14].map((y, i) => <path key={i} d={`M${-R * .8} ${y * R}h${R * (1 + i * .15)}q${R * .16} 0 ${R * .16} ${-R * .1}q0 ${-R * .09} ${-R * .1} ${-R * .08}`} />)}</g>}
      <rect x={-R} y={hy - R * .06} width={2 * R} height={R} fill={`url(#${id}d)`} />
    </g>
  </g>;
}

const TICKS = Array.from({ length: 144 }, (_, i) => { const [x, y] = at(i % 6 ? 247 : 242, i * 2.5), [u, v] = at(250, i * 2.5); return `M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`; }).join('');

/** Astrolabe: year ring outside, hour ring, moon orbits, sky in the middle. Turning a ring moves time on release. */
export function SkyDial({ time, cal, weather, onTurn }: { time: number; cal: CalendarData; weather?: Weather; onTurn: (minutes: number) => void }) {
  const id = useId(), svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ ring: 'stunde' | 'jahr'; last: number; sum: number } | null>(null);
  const [turn, setTurn] = useState(0), [ring, setRing] = useState<'stunde' | 'jahr' | null>(null);
  const now = time + turn, g = gameDate(now, cal), minute = g.hour * 60 + g.minute, { rise, set } = sunTimes(now, cal);
  const days = yearLength(cal) || 360, dayOfYear = ((g.dayIndex % days) + days) % days, yearTurn = -90 - ((dayOfYear + minute / DAY) / days) * 360;
  const moons = moonsAt(now, cal).slice(0, 4), R = 206 - moons.length * 25, sunA = hourAngle(minute);
  const hours = useMemo(() => Array.from({ length: 72 }, (_, i) => <path key={i} d={segment(212, 250, hourAngle(i * 20) - .15, hourAngle(i * 20 + 20) + .15)} fill={skyColors(i * 20 + 10, rise, set).ring} />), [rise, set]);
  const year = useMemo(() => {
    let sum = 0; const deg = 360 / days;
    return <>{cal.months.map((m, i) => { const a = sum * deg, b = (sum += m.days) * deg, s = SEASON[m.season ?? 'sommer']; if (m.days < 1) return null; return <g key={i}><path d={segment(256, 294, a, b)} fill={s[0]} stroke="#1a1020" strokeWidth="1.5" /><path id={`${id}m${i}`} d={arc(269, a, b)} fill="none" /><text className="kal-monat" fill={s[1]} style={{ fontSize: Math.min(19, ((b - a) / 360) * 1690 / Math.max(4, m.name.length) / .55) }}><textPath href={`#${id}m${i}`} startOffset="50%" textAnchor="middle">{m.name}</textPath></text></g>; })}
      <path d={Array.from({ length: Math.min(800, days) }, (_, i) => { const [x, y] = at(256, i * 360 / Math.min(800, days)), [u, v] = at(260, i * 360 / Math.min(800, days)); return `M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`; }).join('')} stroke="#f3eada" strokeOpacity=".4" strokeWidth=".8" />
      {cal.holidays.map((h, i) => { const a = (cal.months.slice(0, h.month).reduce((s, m) => s + m.days, 0) + h.day - .5) * deg, [x, y] = at(287, a); return <path key={i} transform={`translate(${x} ${y}) rotate(${a})`} d="M-5 0 0-4.5 5 0 0 4.5Z" fill="#ffc27a" stroke="#2a1306"><title>{h.name}</title></path>; })}</>;
  }, [cal, days, id]);
  const angle = (e: React.PointerEvent) => { const b = svg.current!.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  const handlers = (which: 'stunde' | 'jahr') => ({
    onPointerDown: (e: React.PointerEvent<SVGGElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { ring: which, last: angle(e), sum: 0 }; setRing(which); },
    onPointerMove: (e: React.PointerEvent<SVGGElement>) => { const d = drag.current; if (!d) return; const a = angle(e); let k = a - d.last; if (k > 180) k -= 360; if (k < -180) k += 360; d.sum += k; d.last = a; setTurn(which === 'stunde' ? Math.round(d.sum / 360 * 144) * 10 : -Math.round(d.sum / 360 * days) * DAY); },
    onPointerUp: () => { if (drag.current && turn) onTurn(turn); drag.current = null; setTurn(0); setRing(null); },
    onPointerCancel: () => { drag.current = null; setTurn(0); setRing(null); },
    onKeyDown: (e: React.KeyboardEvent) => { const small = which === 'stunde' ? 10 : DAY, big = which === 'stunde' ? 60 : 7 * DAY; const m = ({ ArrowRight: small, ArrowUp: small, ArrowLeft: -small, ArrowDown: -small, PageUp: big, PageDown: -big } as Record<string, number>)[e.key]; if (m) { e.preventDefault(); onTurn(m); } },
  });
  const [px, py] = at(231, sunA);
  return <svg ref={svg} className="kal-astro" viewBox="-306 -306 612 612" role="group" aria-label={`Astrolabium: ${formatTime(now, cal)} Uhr, ${g.day}. ${g.monthName}`}>
    <defs><radialGradient id={`${id}b`}><stop offset=".6" stopColor="#3a2513" /><stop offset=".93" stopColor="#8a5f2c" /><stop offset=".97" stopColor="#e5bd68" /><stop offset="1" stopColor="#5b3a18" /></radialGradient><filter id={`${id}l`} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" /></filter></defs>
    <circle r="302" fill={`url(#${id}b)`} /><circle r="296" fill="#170f1c" />
    <g className="kal-ring" {...handlers('jahr')} role="slider" tabIndex={0} aria-label="Jahresring drehen: Tage" aria-valuemin={1} aria-valuemax={days} aria-valuenow={dayOfYear + 1} aria-valuetext={`${g.day}. ${g.monthName}`}><g transform={`rotate(${yearTurn})`}>{year}</g></g>
    <circle r="253" fill="none" stroke="#e5bd68" strokeWidth="2.5" />
    <g className="kal-ring" {...handlers('stunde')} role="slider" tabIndex={0} aria-label="Stundenring drehen: Uhrzeit" aria-valuemin={0} aria-valuemax={1439} aria-valuenow={minute} aria-valuetext={`${formatTime(now, cal)} Uhr`}>{hours}<path d={TICKS} stroke="#f3eada" strokeOpacity=".55" strokeWidth="1" />
      {Array.from({ length: 24 }, (_, h) => { const [x, y] = at(228, hourAngle(h * 60)); return <text key={h} x={x} y={y} className={h % 6 ? 'kal-stunde' : 'kal-stunde gross'}>{h}</text>; })}</g>
    <circle r="210" fill="#120c1b" stroke="#e5bd68" strokeWidth="2" />
    <g className="kal-zeiger" transform={`rotate(${sunA})`}><path d={`M${R + 3} -3.5 212 -1.2V1.2L${R + 3} 3.5Z`} fill="#e5bd68" /></g>
    {moons.map((m, i) => { const r = R + 13.5 + i * 25, [x, y] = at(r, sunA - m.phase * 360); return <g key={m.name + i}><circle r={r} fill="none" stroke={m.color} strokeOpacity=".28" strokeDasharray="1 5" strokeWidth="1.6" strokeLinecap="round" /><g transform={`translate(${x} ${y})`}><title>{`${m.name}: ${m.label}`}</title><circle r="15" fill={m.color} opacity=".18" /><MoonFace phase={m.phase} r={10.5} color={m.color} /></g></g>; })}
    <g pointerEvents="none" transform={`translate(${px} ${py})`}><circle r="19" fill="#ffb347" opacity=".75" filter={`url(#${id}l)`} />{Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30})`} d="M-2.6-12 0-20 2.6-12Z" fill="#ffd98a" />)}<circle r="12" fill="#ffe6a6" stroke="#8a4a10" strokeWidth="1.5" /></g>
    <SkyScene time={now} cal={cal} weather={weather} R={R} /><circle r={R} fill="none" stroke="#e5bd68" strokeWidth="3" /><circle r={R - 4} fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="2" />
    <path d="M0-284-9-304H9Z" fill="#ffc27a" stroke="#2a1306" strokeWidth="1.5" />
    <g className="kal-anzeige" textAnchor="middle"><text y={R * .56} className="kal-uhr">{formatTime(now, cal)}</text><text y={R * .56 + 27} className="kal-tag">{g.weekday}, {g.day}. {g.monthName}</text>{R > 140 && <text y={R * .56 + 47} className="kal-jahr">{turn ? `${turn > 0 ? 'vor' : 'zurück'} um ${formatDuration(Math.abs(turn))}` : formatYear(g.year, cal)}</text>}</g>
    {ring && turn !== 0 && <g textAnchor="middle"><rect x="-92" y={-R * .55 - 25} width="184" height="36" rx="8" fill="#0b0813" fillOpacity=".86" stroke="#e5bd68" /><text y={-R * .55} className="kal-tag">{turn > 0 ? '+ ' : '− '}{formatDuration(Math.abs(turn))}</text></g>}
  </svg>;
}

/** Small round picture for widgets. */
export function SkyBadge({ time, cal, weather, size = 150 }: { time: number; cal: CalendarData; weather?: Weather; size?: number }) {
  const g = gameDate(time, cal), minute = g.hour * 60 + g.minute, { rise, set } = sunTimes(time, cal), [x, y] = at(91, hourAngle(minute));
  return <svg viewBox="-104 -104 208 208" width={size} height={size} className="kal-badge" role="img" aria-label={`${formatTime(time, cal)} Uhr`}>
    <circle r="102" fill="#6b4720" /><circle r="100" fill="#170f1c" />{Array.from({ length: 48 }, (_, i) => <path key={i} d={segment(84, 98, hourAngle(i * 30) - .3, hourAngle(i * 30 + 30) + .3)} fill={skyColors(i * 30 + 15, rise, set).ring} />)}
    <SkyScene time={time} cal={cal} weather={weather} R={82} /><circle r="83" fill="none" stroke="#e5bd68" strokeWidth="2.5" /><circle r="100" fill="none" stroke="#e5bd68" strokeWidth="2.5" />
    <circle cx={x} cy={y} r="8.5" fill="#ffe6a6" stroke="#8a4a10" strokeWidth="2" /></svg>;
}
