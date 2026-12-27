import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { burning, DIRS, feedback, fireSize, GEMS, gemLock, GUARDS, guards, type Level, maze, mazePath, mirrorPuzzle, NOTES, numberLock, pairCards, type PuzzleType, RUNES, sayText, sequence, slide, slideSize, type State, trace } from './logic';
import { click, tone, wrong } from './synth';

export interface DeviceProps { level: Level; seed: string; state: State; set: (s: State) => void; /** no input any more */ done?: boolean; picture?: string; /** game master looks at the answer */ reveal?: boolean }
const press = (run: () => void, off?: boolean) => off ? {} : { role: 'button', tabIndex: 0, onClick: run, onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } } };

/** Shared picture: stone slab in a bronze ring or frame. */
function Frame({ children, round, label }: { children: ReactNode; round?: boolean; label: string }) {
  return <svg viewBox="0 0 600 600" className="rz-geraet" role="group" aria-label={label}>
    <defs>
      <linearGradient id="rz-bronze" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0cb86" /><stop offset=".35" stopColor="#9a6d34" /><stop offset=".7" stopColor="#4c3015" /><stop offset="1" stopColor="#b98a4a" /></linearGradient>
      <radialGradient id="rz-stein" cx=".5" cy=".35" r=".8"><stop offset="0" stopColor="#4a4162" /><stop offset=".6" stopColor="#2a2340" /><stop offset="1" stopColor="#151022" /></radialGradient>
      <radialGradient id="rz-licht"><stop offset="0" stopColor="#fff3cf" /><stop offset=".35" stopColor="#ffb45a" /><stop offset="1" stopColor="#ff7a1e" stopOpacity="0" /></radialGradient>
      <linearGradient id="rz-walze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1808" /><stop offset=".22" stopColor="#c49a5a" /><stop offset=".5" stopColor="#f6deb0" /><stop offset=".78" stopColor="#c49a5a" /><stop offset="1" stopColor="#2a1808" /></linearGradient>
      <filter id="rz-glut" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
    {round ? <><circle cx="300" cy="300" r="292" fill="url(#rz-bronze)" /><circle cx="300" cy="300" r="262" fill="url(#rz-stein)" stroke="#120c1c" strokeWidth="5" /></>
      : <><path d="M34 4H566L596 34V566L566 596H34L4 566V34Z" fill="url(#rz-bronze)" /><path d="M46 28H554L572 46V554L554 572H46L28 554V46Z" fill="url(#rz-stein)" stroke="#120c1c" strokeWidth="5" /></>}
    {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, k = round ? 277 : 0; const [x, y] = round ? [300 + k * Math.cos(a), 300 + k * Math.sin(a)] : [[18, 300], [582, 300], [300, 17], [300, 583], [40, 40], [560, 40], [40, 560], [560, 560]][i]; return <circle key={i} cx={x} cy={y} r="8" fill="#e8c078" stroke="#3a2511" strokeWidth="3" />; })}
    {children}
  </svg>;
}

function Zahlen({ level, seed, state, set, done, reveal }: DeviceProps) {
  const p = useMemo(() => numberLock(level, seed), [level, seed]), n = p.code.length, w = 440 / n, wheels: number[] = state.wheels;
  const spin = (i: number, d: number) => { click(); set({ ...state, pulled: false, wheels: wheels.map((v, j) => (j === i ? (v + d + 10) % 10 : v)) }); };
  const pull = () => { const right = p.code.every((c, i) => c === wheels[i]); if (!right) wrong(); set({ ...state, pulled: true, tries: (state.tries ?? 0) + 1 }); };
  return <Frame label="Zahlenschloss">
    {wheels.map((v, i) => { const x = 80 + i * w; return <g key={i}>
      <rect x={x + 5} y="110" width={w - 10} height="230" rx="14" fill="url(#rz-walze)" stroke="#1a0f06" strokeWidth="6" />
      {[-1, 0, 1].map((o) => <text key={o} x={x + w / 2} y={246 + o * 78} textAnchor="middle" className="rz-ziffer" opacity={o ? .4 : 1} fontSize={o ? 46 : 84}>{(v + o + 10) % 10}</text>)}
      <g className="rz-griff" aria-label={`Rad ${i + 1} höher`} {...press(() => spin(i, 1), done)}><rect x={x + 5} y="48" width={w - 10} height="60" fill="transparent" /><path d={`M${x + w / 2 - 24} 94l24-30 24 30z`} fill="url(#rz-bronze)" stroke="#1a0f06" strokeWidth="3" /></g>
      <g className="rz-griff" aria-label={`Rad ${i + 1} tiefer`} {...press(() => spin(i, -1), done)}><rect x={x + 5} y="342" width={w - 10} height="60" fill="transparent" /><path d={`M${x + w / 2 - 24} 356l24 30 24-30z`} fill="url(#rz-bronze)" stroke="#1a0f06" strokeWidth="3" /></g>
      {reveal && <text x={x + w / 2} y="134" textAnchor="middle" fill="#7a1010" fontSize="24" fontWeight="700">{p.code[i]}</text>}
    </g>; })}
    <path d="M72 198h456M72 262h456" stroke="#ff8a3c" strokeWidth="3" opacity=".55" />
    <g className="rz-griff" aria-label="Riegel ziehen" {...press(pull, done)}><path d="M170 430H430L450 455V505L430 530H170L150 505V455Z" fill={done ? '#74d39a' : 'url(#rz-bronze)'} stroke="#1a0f06" strokeWidth="5" /><text x="300" y="495" textAnchor="middle" className="rz-schrift" fontSize="42" fill="#1a0f06">{done ? 'Offen' : 'Riegel ziehen'}</text></g>
  </Frame>;
}
const GEM_COLOR = ['#e8424d', '#35c47c', '#4e8dff', '#ffae3b', '#a86bff', '#dfe8f4'];
const Gem = ({ x, y, r, c }: { x: number; y: number; r: number; c: number }) => <g transform={`translate(${x} ${y}) scale(${r / 50})`}><path d="M-30-42H30L48-14 0 48-48-14Z" fill={GEM_COLOR[c]} stroke="#120c1c" strokeWidth="4" /><path d="M-30-42-18-14H18L30-42M-48-14H48M-18-14 0 48 18-14" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" /><path d="M-30-42-18-14-48-14Z" fill="#fff" opacity=".35" /></g>;
function Kombi({ level, seed, state, set, done, reveal }: DeviceProps) {
  const p = useMemo(() => gemLock(level, seed), [level, seed]), guesses: number[][] = state.guesses, cur: number[] = state.cur, rows = 6, shown = guesses.slice(-rows);
  const add = (c: number) => { if (cur.length < p.n) { tone(500 + c * 90, .3, .1); set({ ...state, cur: [...cur, c] }); } };
  const test = () => { if (cur.length === p.n) { if (feedback(p.code, cur).exact < p.n) click(); set({ guesses: [...guesses, cur], cur: [] }); } };
  const step = 330 / p.n;
  const row = (g: number[], y: number, r: number) => Array.from({ length: p.n }, (_, i) => <g key={i}><circle cx={90 + step * i} cy={y} r={r + 6} fill="#0f0a18" stroke="url(#rz-bronze)" strokeWidth="4" />{g[i] !== undefined && <Gem x={90 + step * i} y={y} r={r} c={g[i]} />}</g>);
  return <Frame label="Edelsteinschloss">
    {shown.map((g, i) => { const f = feedback(p.code, g), y = 72 + i * 50; return <g key={guesses.length - shown.length + i}>{row(g, y, 17)}<g aria-label={`${f.exact} richtig, ${f.near} am falschen Platz`}>{Array.from({ length: p.n }, (_, k) => <circle key={k} cx={424 + k * 27} cy={y} r="10" fill={k < f.exact ? '#ffd9a0' : k < f.exact + f.near ? '#8a5a2a' : '#0f0a18'} stroke={k < f.exact + f.near ? '#ff8a3c' : '#4a4162'} strokeWidth="3" filter={k < f.exact ? 'url(#rz-glut)' : undefined} />)}</g></g>; })}
    {!done && <>{row(cur, 402, 26)}
      <g className="rz-griff" aria-label="Letzten Stein zurücknehmen" {...press(() => set({ ...state, cur: cur.slice(0, -1) }))}><circle cx="446" cy="402" r="25" fill="#362c52" stroke="#e5bd68" strokeWidth="3" /><path d="M456 390 444 402l12 12M444 402" fill="none" stroke="#f3eada" strokeWidth="5" strokeLinecap="round" /></g>
      <g className="rz-griff" aria-label="Kombination prüfen" opacity={cur.length === p.n ? 1 : .4} {...press(test)}><circle cx="516" cy="402" r="33" fill="#ff8a3c" stroke="#ffe0b0" strokeWidth="4" /><path d="M500 403l11 12 21-25" fill="none" stroke="#1a0f07" strokeWidth="7" strokeLinecap="round" /></g>
      {Array.from({ length: p.colors }, (_, c) => <g key={c} className="rz-griff" aria-label={GEMS[c]} {...press(() => add(c))}><circle cx={300 + (c - (p.colors - 1) / 2) * 82} cy="502" r="38" fill="#1b162a" stroke="url(#rz-bronze)" strokeWidth="5" /><Gem x={300 + (c - (p.colors - 1) / 2) * 82} y={502} r={26} c={c} /></g>)}</>}
    {(reveal || done) && row(p.code, done ? 480 : 552, done ? 32 : 9)}
  </Frame>;
}
/** Own picture for the sliding relief: castle, dragon and two moons. */
export function Relief() {
  return <g><rect width="540" height="540" fill="#241a3d" /><circle cx="400" cy="120" r="70" fill="#ffd9a0" /><circle cx="428" cy="106" r="62" fill="#241a3d" /><circle cx="120" cy="90" r="22" fill="#b9a1ff" />
    <path d="M0 400 90 300 170 370 260 250 350 360 430 290 540 390V540H0Z" fill="#43315f" /><path d="M0 460 120 400 260 450 400 400 540 460V540H0Z" fill="#1a1230" />
    <path d="M200 440V300h20v-20h15v20h15v-20h15v20h5V220l30-50 30 50v80h5v-20h15v20h15v-20h15v20h20v140Z" fill="#6d5a8f" stroke="#120c1c" strokeWidth="5" /><path d="M285 440v-60a18 18 0 0 1 36 0v60Z" fill="#ff8a3c" /><path d="M292 260h16v26h-16zM222 330h14v22h-14zM362 330h14v22h-14z" fill="#ffc27a" />
    <path d="M60 220c40-60 90-70 130-40 30-30 70-20 90 0-30-5-50 5-60 25 30 5 40 25 30 45-20-20-50-20-70-5-20 30-60 30-80 0-10-20-25-28-40-25Z" fill="#e8424d" stroke="#3a0d14" strokeWidth="5" /><path d="M130 200 90 130l80 40M200 190l20-70 30 70" fill="#a92a38" stroke="#3a0d14" strokeWidth="5" /><circle cx="86" cy="214" r="5" fill="#fff" /><path d="M60 222 20 240l30 8-20 14 38-6" fill="#ffae3b" />
    {[[40, 40], [220, 60], [300, 110], [500, 230], [470, 40], [330, 30]].map(([x, y]) => <path key={x} d={`M${x} ${y - 9}l3 6 6 3-6 3-3 6-3-6-6-3 6-3z`} fill="#fff3cf" />)}</g>;
}
function Schiebe({ level, state, set, done, picture, reveal }: DeviceProps) {
  const n = slideSize(level), tiles: number[] = state.tiles, s = 540 / n;
  return <Frame label="Schieberelief"><g transform="translate(30 30)"><rect width="540" height="540" fill="#0b0813" />
    <clipPath id={`rz-platte-${n}`}><rect x="2" y="2" width={s - 4} height={s - 4} rx="9" /></clipPath>
    {[...tiles.keys()].sort((a, b) => tiles[a] - tiles[b]).map((i) => { const t = tiles[i]; if (t === n * n - 1 && !done) return null; const x = (i % n) * s, y = Math.floor(i / n) * s;
      return <g key={t} className="rz-platte rz-griff" style={{ transform: `translate(${x}px, ${y}px)` }} aria-label={`Platte ${t + 1}`} {...press(() => { const next = slide(tiles, n, i); if (next !== tiles) { click(); set({ tiles: next, moves: state.moves + 1 }); } }, done)}>
        <g clipPath={`url(#rz-platte-${n})`}><g transform={`translate(${-(t % n) * s} ${-Math.floor(t / n) * s})`}>{picture ? <image href={picture} width="540" height="540" preserveAspectRatio="xMidYMid slice" /> : <Relief />}</g></g>
        <rect x="3" y="3" width={s - 6} height={s - 6} rx="9" fill="none" stroke="#f0cb86" strokeOpacity={done ? .15 : .75} strokeWidth="4" />{(reveal || level === 1) && !done && <text x="16" y="38" className="rz-schrift" fontSize="32" fill="#fff" stroke="#120c1c" strokeWidth="5" paintOrder="stroke">{t + 1}</text>}
      </g>; })}</g></Frame>;
}
/** Rune circle and bells: listen, then answer. */
function Folge({ type, level, seed, state, set, done, reveal }: DeviceProps & { type: 'runen' | 'klang' }) {
  const seq = useMemo(() => sequence(type, level, seed), [type, level, seed]), [lit, setLit] = useState(-1), [input, setInput] = useState<number[]>([]), [playing, setPlaying] = useState(false), [bad, setBad] = useState(false);
  const timers = useRef<any[]>([]); useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const k = Math.min(state.k, seq.length), n = type === 'runen' ? 6 : 5, freq = (i: number) => (type === 'klang' ? NOTES[i] : 262 * 2 ** ([0, 3, 5, 7, 10, 12][i] / 12));
  const strike = (i: number, visible = true) => { tone(freq(i), type === 'klang' ? 1.1 : .5); if (visible) { setLit(i); timers.current.push(setTimeout(() => setLit(-1), 330)); } };
  const play = (count = k) => { timers.current.forEach(clearTimeout); timers.current = []; setInput([]); setBad(false); setPlaying(true); const beat = [720, 620, 520][level - 1]; seq.slice(0, count).forEach((x, i) => timers.current.push(setTimeout(() => strike(x, type === 'runen' || level < 3), 350 + i * beat))); timers.current.push(setTimeout(() => setPlaying(false), 350 + count * beat)); };
  const hit = (i: number) => {
    if (playing) return; strike(i);
    const next = [...input, i];
    if (seq[input.length] !== i) { setBad(true); setInput([]); timers.current.push(setTimeout(wrong, 200)); set({ ...state, misses: (state.misses ?? 0) + 1 }); return; }
    setBad(false);
    if (next.length < k) { setInput(next); return; }
    setInput([]); const won = k === seq.length; set({ ...state, k: k + 1 });
    if (!won) timers.current.push(setTimeout(() => play(k + 1), 900));
  };
  return <Frame round label={type === 'runen' ? 'Runenkreis' : 'Glockenspiel'}>
    {Array.from({ length: n }, (_, i) => { const on = lit === i || done;
      if (type === 'runen') { const a = (i / n) * Math.PI * 2 - Math.PI / 2, x = 300 + 180 * Math.cos(a), y = 300 + 180 * Math.sin(a); return <g key={i} className="rz-griff" aria-label={`Rune ${i + 1}`} {...press(() => hit(i), done)}>{on && <circle cx={x} cy={y} r="88" fill="url(#rz-licht)" />}<circle cx={x} cy={y} r="58" fill={on ? '#ff8a3c' : '#1b162a'} stroke="url(#rz-bronze)" strokeWidth="8" /><text x={x} y={y + 24} textAnchor="middle" fontSize="66" fill={on ? '#2b1405' : '#cbb8ff'} fontFamily="'Segoe UI Historic','Noto Sans Runic',serif">{RUNES[i]}</text></g>; }
      const x = 110 + i * 95, s = 1.25 - i * .13; return <g key={i} className={`rz-griff${lit === i ? ' rz-schwingt' : ''}`} style={{ transformOrigin: `${x}px 170px` }} aria-label={`Glocke ${i + 1}`} {...press(() => hit(i), done)}><path d={`M${x} 170v${50}`} stroke="#c49a5a" strokeWidth="6" />{on && <circle cx={x} cy="290" r="80" fill="url(#rz-licht)" />}<g transform={`translate(${x} 220) scale(${s})`}><path d="M-12 0h24c10 40 20 60 36 80H-48c16-20 26-40 36-80Z" fill={on ? '#ffc27a' : 'url(#rz-bronze)'} stroke="#1a0f06" strokeWidth="4" /><circle cy="88" r="9" fill="#e8c078" stroke="#1a0f06" strokeWidth="3" /></g><rect x={x - 44} y="160" width="88" height="200" fill="transparent" /></g>; })}
    {type === 'klang' && <path d="M70 165H530" stroke="url(#rz-bronze)" strokeWidth="14" strokeLinecap="round" />}
    <g className="rz-griff" aria-label="Folge vorspielen" {...press(() => play(), done || playing)}><circle cx="300" cy={type === 'runen' ? 300 : 440} r="62" fill={bad ? '#7a1d22' : '#362c52'} stroke="#e5bd68" strokeWidth="5" />{done ? <path d={`M272 ${type === 'runen' ? 302 : 442}l20 22 38-46`} fill="none" stroke="#74d39a" strokeWidth="12" strokeLinecap="round" /> : playing ? <text x="300" y={type === 'runen' ? 312 : 452} textAnchor="middle" className="rz-schrift" fontSize="34" fill="#ffc27a">Horcht</text> : <path d={`M282 ${type === 'runen' ? 268 : 408}l48 32-48 32z`} fill="#ffc27a" />}</g>
    <g aria-label={`${Math.min(k, seq.length)} von ${seq.length}`}>{seq.map((_, i) => <circle key={i} cx={300 + (i - (seq.length - 1) / 2) * 24} cy={type === 'runen' ? 390 : 535} r="7" fill={done || i < k - 1 ? '#74d39a' : i < k - 1 + 1 && input.length ? '#ffc27a' : '#0f0a18'} stroke="#e5bd68" strokeWidth="2" />)}</g>
    {reveal && <text x="300" y={type === 'runen' ? 226 : 110} textAnchor="middle" fontSize="28" fill="#ffc27a">{seq.map((i) => (type === 'runen' ? RUNES[i] : i + 1)).join(' ')}</text>}
  </Frame>;
}
const SIGNS = ['M0-30 9-9 30 0 9 9 0 30-9 9-30 0-9-9Z', 'M-26 12a26 26 0 1 1 38 14 20 20 0 1 0-38-14Z', 'M0-30C18-8 24 4 24 12a24 24 0 0 1-48 0C-24 4-18-8 0-30Z', 'M-6-30H6V-6H30V6H6V30H-6V6H-30V-6H-6Z', 'M-30 0C-12-24 12-24 30 0 12 24-12 24-30 0ZM0-10a10 10 0 1 0 .1 0Z', 'M-24-26H24L0 26Z', 'M0-28 27-8 17 24H-17L-27-8Z', 'M-28 20-20-16-6 4 0-26 6 4 20-16 28 20Z', 'M-8 30V-4a16 16 0 1 1 16 0V6h12V16H8V30Z', 'M-28-10H-12L0-28 12-10H28L18 6 24 28 0 16-24 28-18 6Z'];
function Paare({ level, seed, state, set, done, reveal }: DeviceProps) {
  const cards = useMemo(() => pairCards(level, seed), [level, seed]), cols = level === 3 ? 5 : 4, rows = cards.length / cols, [open, setOpen] = useState<number[]>([]), found: number[] = state.found;
  const w = 520 / cols, h = 520 / rows, timer = useRef<any>(0); useEffect(() => () => clearTimeout(timer.current), []);
  const flip = (i: number) => { if (open.length === 2 || open.includes(i) || found.includes(cards[i])) return; click(); const next = [...open, i]; setOpen(next); if (next.length < 2) return; const same = cards[next[0]] === cards[next[1]]; timer.current = setTimeout(() => { setOpen([]); if (same) tone(880, .7); set({ found: same ? [...found, cards[i]] : found, turns: state.turns + 1 }); }, same ? 450 : 1000); };
  return <Frame label="Siegelpaare">{cards.map((id, i) => { const x = 40 + (i % cols) * w, y = 40 + Math.floor(i / cols) * h, up = open.includes(i) || found.includes(id) || done; return <g key={i} className="rz-griff" aria-label={up ? `Zeichen ${id + 1}` : `Verdeckte Platte ${i + 1}`} {...press(() => flip(i), done)}><rect x={x + 5} y={y + 5} width={w - 10} height={h - 10} rx="12" fill={up ? '#ecdcb9' : '#362c52'} stroke="url(#rz-bronze)" strokeWidth="5" />{up || reveal ? <path d={SIGNS[id]} fillRule="evenodd" transform={`translate(${x + w / 2} ${y + h / 2}) scale(${Math.min(w, h) / 88})`} fill={found.includes(id) ? '#22673f' : up ? '#8d1c22' : '#6d5a8f'} /> : <path d={`M${x + w / 2} ${y + h / 2 - 20}l20 20-20 20-20-20z`} fill="none" stroke="#8a76b8" strokeWidth="4" />}</g>; })}</Frame>;
}
function Labyrinth({ level, seed, state, set, done, reveal }: DeviceProps) {
  const m = useMemo(() => maze(level, seed), [level, seed]), { n, cells } = m, s = 520 / n, svg = useRef<SVGGElement>(null), [local, setLocal] = useState<number[] | null>(null), trail: number[] = local ?? state.trail ?? [0], at = trail.at(-1)!;
  const live = useRef(trail); live.current = trail;
  const step = (c: number): boolean => { const t = live.current, cur = t.at(-1)!; const dir = DIRS.find(([dx, dy]) => cur + dx + dy * n === c && Math.abs((c % n) - (cur % n)) + Math.abs(Math.floor(c / n) - Math.floor(cur / n)) === 1); if (!dir || !(cells[cur] & dir[2])) return false; live.current = t.at(-2) === c ? t.slice(0, -1) : [...t, c]; setLocal(live.current); return true; };
  const commit = () => { set({ at: live.current.at(-1), trail: live.current }); setLocal(null); };
  const follow = (e: React.PointerEvent) => { if (done || !(e.buttons & 1 || e.pointerType === 'touch')) return; const b = svg.current!.ownerSVGElement!.getBoundingClientRect(), k = 600 / b.width, x = Math.floor(((e.clientX - b.left) * k - 40) / s), y = Math.floor(((e.clientY - b.top) * k - 40) / s); for (let i = 0; i < n * 2; i++) { const c = live.current.at(-1)!, cx = c % n, cy = Math.floor(c / n); if (cx === x && cy === y) break; const dx = Math.sign(x - cx), dy = Math.sign(y - cy), first = Math.abs(x - cx) >= Math.abs(y - cy); if (!((first && dx && step(c + dx)) || (dy && step(c + dy * n)) || (dx && step(c + dx)))) break; } };
  const key = (e: KeyboardEvent) => { const d = ({ ArrowUp: -n, ArrowRight: 1, ArrowDown: n, ArrowLeft: -1 } as Record<string, number>)[e.key]; if (!d || done) return; e.preventDefault(); if (step(live.current.at(-1)! + d)) commit(); };
  const line = (p: number[]) => p.map((c, i) => `${i ? 'L' : 'M'}${40 + ((c % n) + .5) * s} ${40 + (Math.floor(c / n) + .5) * s}`).join('');
  const walls = useMemo(() => cells.map((c, i) => { const x = 40 + (i % n) * s, y = 40 + Math.floor(i / n) * s; return `${c & 2 ? '' : `M${x + s} ${y}v${s}`}${c & 4 ? '' : `M${x} ${y + s}h${s}`}`; }).join(''), [cells]);
  return <Frame label="Irrgarten"><g ref={svg} tabIndex={0} className="rz-irrgarten" aria-label="Funke, mit Pfeiltasten oder Finger bewegen" onKeyDown={key} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); follow(e); }} onPointerMove={follow} onPointerUp={() => { if (local) commit(); }} onPointerCancel={() => { if (local) commit(); }}>
    <rect x="40" y="40" width="520" height="520" fill="#0f0a1a" /><path d={`M40 40H560V560H40Z${walls}`} fill="none" stroke="#8a76b8" strokeWidth={level === 3 ? 4 : 6} strokeLinecap="square" />
    {reveal && <path d={line(mazePath(m, at))} fill="none" stroke="#74d39a" strokeWidth="5" strokeDasharray="3 10" strokeLinecap="round" />}
    <path d={line(trail)} fill="none" stroke="#ff8a3c" strokeOpacity=".6" strokeWidth={s * .22} strokeLinecap="round" strokeLinejoin="round" />
    <path d={`M${560 - s * .82} ${560 - s * .1}v${-s * .45}a${s * .32} ${s * .32} 0 0 1 ${s * .64} 0v${s * .45}z`} fill="#ffc27a" />
    <circle cx={40 + ((at % n) + .5) * s} cy={40 + (Math.floor(at / n) + .5) * s} r={s * .75} fill="url(#rz-licht)" /><circle cx={40 + ((at % n) + .5) * s} cy={40 + (Math.floor(at / n) + .5) * s} r={s * .2} fill="#fff3cf" /></g></Frame>;
}
function Spiegel({ level, seed, state, set, done, reveal }: DeviceProps) {
  const p = useMemo(() => mirrorPuzzle(level, seed), [level, seed]), { n } = p, s = 500 / n, beam = trace(p, state.m), c = (v: number) => 50 + (v + .5) * s, tx = p.target % n, ty = Math.floor(p.target / n), path = beam.points.map(([x, y], i) => `${i ? 'L' : 'M'}${c(Math.max(-.8, Math.min(n - .2, x)))} ${c(Math.max(-.8, Math.min(n - .2, y)))}`).join('');
  return <Frame label="Lichtspiegel"><rect x="50" y="50" width="500" height="500" fill="#0f0a1a" />{Array.from({ length: n * n }, (_, i) => <rect key={i} x={52 + (i % n) * s} y={52 + Math.floor(i / n) * s} width={s - 4} height={s - 4} rx="6" fill={(i + Math.floor(i / n)) % 2 ? '#1d1730' : '#231b3a'} />)}
    <path d={path} fill="none" stroke="#ff8a3c" strokeWidth="16" strokeOpacity=".35" strokeLinejoin="round" /><path d={path} fill="none" stroke="#fff3cf" strokeWidth="5" strokeLinejoin="round" filter="url(#rz-glut)" />
    <path d={`M14 ${c(p.row) - 26}h26l14 26-14 26H14z`} fill="#ffc27a" stroke="#3a2511" strokeWidth="4" />
    <g transform={`translate(${c(tx)} ${c(ty)})`}>{beam.hit && <circle r={s * .9} fill="url(#rz-licht)" />}<path d={`M0${-s * .4} ${s * .26}${-s * .1} ${s * .16} ${s * .38}H${-s * .16}L${-s * .26}${-s * .1}Z`} fill={beam.hit ? '#fff3cf' : '#5b3ea8'} stroke="#e5bd68" strokeWidth="4" /></g>
    {Object.keys(p.mirrors).map((key) => { const i = Number(key), o = state.m[i], x = c(i % n), y = c(Math.floor(i / n)); return <g key={i} className="rz-griff" aria-label={`Spiegel Reihe ${Math.floor(i / n) + 1} Spalte ${(i % n) + 1} drehen`} {...press(() => { click(); set({ m: { ...state.m, [i]: o ? 0 : 1 } }); }, done)}><circle cx={x} cy={y} r={s * .42} fill="#1b162a" fillOpacity=".55" stroke={reveal && o !== p.mirrors[i] ? '#f0585c' : 'url(#rz-bronze)'} strokeWidth="5" /><g className="rz-spiegel" style={{ transform: `translate(${x}px, ${y}px) rotate(${o ? 45 : -45}deg)` }}><rect x={-s * .38} y="-7" width={s * .76} height="14" rx="5" fill="#cfe0f5" stroke="#5b3c1c" strokeWidth="4" /></g></g>; })}
  </Frame>;
}
function Hebel({ level, state, set, done, reveal }: DeviceProps) {
  const n = fireSize(level), lit = burning(state.open, n), s = 500 / n;
  return <Frame label="Flammenfeld">{lit.map((on, i) => { const x = 50 + ((i % n) + .5) * s, y = 50 + (Math.floor(i / n) + .5) * s, k = s / 170; return <g key={i} className="rz-griff" aria-label={`Schale ${i + 1}, ${on ? 'brennt' : 'aus'}`} {...press(() => { tone(on ? 220 : 330, .25, .12); set({ open: state.open.map((v: number, j: number) => (j === i ? 1 - v : v)), moves: state.moves + 1 }); }, done)}>
    <rect x={x - s / 2 + 5} y={y - s / 2 + 5} width={s - 10} height={s - 10} rx="14" fill={on ? '#3a2436' : '#1b162a'} stroke={reveal && state.open[i] ? '#74d39a' : '#4a4162'} strokeWidth="4" />
    <g transform={`translate(${x} ${y}) scale(${k})`}>{on && <><circle cy="-14" r="78" fill="url(#rz-licht)" opacity=".7" /><path className="rz-flamme" style={{ '--v': `${(i * 37) % 9 / 10}s` } as CSSProperties} d="M0-66C8-36 36-28 32 2a32 32 0 0 1-64 0C-34-16-20-24-14-40c6 8 8 12 10 18C2-34-4-48 0-66Z" fill="#ff8a3c" /><path d="M0-30C4-14 16-10 14 6a14 14 0 0 1-28 0C-14-8-4-12 0-30Z" fill="#fff3cf" /></>}<path d="M-50 18H50C46 48 24 56 10 58V70H26V80H-26V70H-10V58C-24 56-46 48-50 18Z" fill="url(#rz-bronze)" stroke="#1a0f06" strokeWidth="4" /></g></g>; })}</Frame>;
}
const FACES = ['M-34-20C-50-46-20-62 0-60 20-62 50-46 34-20 54 0 44 40 20 46L0 60-20 46C-44 40-54 0-34-20Z', 'M-36-50-20-40H20L36-50C46-10 40 40 0 58-40 40-46-10-36-50Z', 'M0-60C40-60 44-20 32 0L16 40 6 44 10 62 0 50-10 62-6 44-16 40-32 0C-44-20-40-60 0-60Z', 'M-30-44A14 14 0 1 1-44-24C-56 20-24 54 0 54S56 20 44-24A14 14 0 1 1 30-44C10-56-10-56-30-44Z'];
function Waechter({ level, seed, state, set, done, reveal }: DeviceProps) {
  const p = useMemo(() => guards(level, seed), [level, seed]), n = p.says.length, w = 540 / n, wrongDoors: number[] = state.wrong ?? [];
  return <div className="rz-waechter"><Frame label="Die Wächter">
    <text x="300" y="78" textAnchor="middle" className="rz-schrift" fontSize="32" fill="#ffc27a">{p.rule}</text>
    {p.says.map((_, i) => { const x = 30 + (i + .5) * w, open = state.chosen === i, bad = wrongDoors.includes(i); return <g key={i} className="rz-griff" aria-label={`Tür hinter ${GUARDS[i].dat} öffnen`} {...press(() => { if (bad) return; if (i === p.door) set({ ...state, chosen: i }); else { wrong(); set({ ...state, wrong: [...wrongDoors, i] }); } }, done)}>
      <path d={`M${x - w * .38} 520V290a${w * .38} ${w * .38} 0 0 1 ${w * .76} 0v230z`} fill={open ? '#ffc27a' : bad ? '#0a0710' : '#5b3c1c'} stroke="url(#rz-bronze)" strokeWidth="8" />{!open && !bad && <path d={`M${x} ${290 - w * .36}V520M${x - w * .36} 350h${w * .72}M${x - w * .36} 460h${w * .72}`} stroke="#2a1808" strokeWidth="5" />}{open && <circle cx={x} cy="400" r={w * .5} fill="url(#rz-licht)" />}
      <g transform={`translate(${x} 178) scale(${Math.min(1, w / 175)})`}><path d={FACES[i]} fill={reveal && p.liars.includes(i) ? '#7a1d22' : '#8d82a8'} stroke="#120c1c" strokeWidth="5" /><circle cx="-15" cy="-8" r="6" fill={open ? '#ff8a3c' : '#120c1c'} /><circle cx="15" cy="-8" r="6" fill={open ? '#ff8a3c' : '#120c1c'} /><path d={i === 1 ? 'M-8 6H8L0 22Z' : 'M-14 26Q0 34 14 26M0 6v10'} fill={i === 1 ? '#e5bd68' : 'none'} stroke="#120c1c" strokeWidth="4" /></g>
      <text x={x} y="550" textAnchor="middle" className="rz-schrift" fontSize="28" fill="#f3eada">{GUARDS[i].name}</text></g>; })}
  </Frame><ul>{p.says.map((s, i) => <li key={i}><b>{GUARDS[i].name}</b><span>„{sayText(s, i)}“</span></li>)}</ul></div>;
}
export function Device({ type, ...p }: DeviceProps & { type: PuzzleType }) {
  switch (type) {
    case 'zahlen': return <Zahlen {...p} />; case 'kombi': return <Kombi {...p} />; case 'schiebe': return <Schiebe {...p} />;
    case 'runen': case 'klang': return <Folge type={type} {...p} />; case 'paare': return <Paare {...p} />; case 'labyrinth': return <Labyrinth {...p} />;
    case 'spiegel': return <Spiegel {...p} />; case 'hebel': return <Hebel {...p} />; case 'logik': return <Waechter {...p} />;
  }
}
