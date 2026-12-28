import { type ComponentType, type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import type { PublicGame } from '@/core/visibility';
import { Button, ConfirmButton } from '@/ui';
import Beggar from '~icons/game-icons/hood';
import Bread from '~icons/game-icons/bread-slice';
import Coins from '~icons/game-icons/two-coins';
import Crown from '~icons/game-icons/crown';
import Farmer from '~icons/game-icons/pitchfork';
import Flame from '~icons/game-icons/flame';
import Frog from '~icons/game-icons/frog';
import Guard from '~icons/game-icons/barbute';
import Jester from '~icons/game-icons/jester-hat';
import Knight from '~icons/game-icons/mounted-knight';
import Laurel from '~icons/game-icons/laurel-crown';
import Queen from '~icons/game-icons/queen-crown';
import Strong from '~icons/game-icons/biceps';
import Eye from '~icons/lucide/eye';
import Minus from '~icons/lucide/minus';
import Plus from '~icons/lucide/plus';
import { AIMS, type Arm, ARM_END, ARM_POWER, type ArmView, bidText, CARDS, cupCount, type CupMove, type CupView, type Eye as EyeState, EYE_GOAL, FACE, type FoolView, type GameId, HEAT_OUT, higher, infoOf, knifeDc, KNIVES, list, type Race, type Soup, soupDc, soupName, TACTICS, type Throw, TOADS, TRACK } from './regeln';
import './kneipe.css';

export const SEAT_COLORS = ['#e5a04a', '#6fb7e0', '#e0686c', '#86c46a', '#b99aec', '#e9dcc0'];
const vars = (o: Record<string, string | number>) => o as CSSProperties;

// ------------------------------------------------------------------ pieces
const PIPS: Record<number, [number, number][]> = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[26, 26], [50, 50], [74, 74]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
/** The one is the eye of the dragon. */
export function Die({ v, tilt = 0, off, className }: { v: number; tilt?: number; /** does not count */ off?: boolean; className?: string }) {
  return <svg viewBox="0 0 100 100" className={`kn-wuerfel${off ? ' blass' : ''} ${className ?? ''}`} style={{ rotate: `${tilt}deg` }} role="img" aria-label={v === 1 ? 'Drache' : `Würfel ${v}`}><rect x="5" y="5" width="90" height="90" rx="18" fill={v === 1 ? '#7a1d22' : '#ecdcb9'} stroke="#3a2511" strokeWidth="5" />
    {v === 1 ? <><path d="M14 50C34 22 66 22 86 50 66 78 34 78 14 50Z" fill="#ffc27a" stroke="#2b1405" strokeWidth="3" /><path d="M50 26C60 42 60 58 50 74 40 58 40 42 50 26Z" fill="#120c1c" /></> : PIPS[v].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="9" fill="#2c1d12" />)}</svg>;
}
const Cup = ({ n, up }: { n: number; up?: boolean }) => <svg viewBox="0 0 100 104" className={`kn-becher${up ? ' gehoben' : ''}`} role="img" aria-label={`Becher mit ${n} ${n === 1 ? 'Würfel' : 'Würfeln'}`}><path d="M24 8H76L90 92Q50 108 10 92Z" fill="#6d4022" stroke="#231208" strokeWidth="5" /><path d="M21 26H79M13 78Q50 92 87 78" fill="none" stroke="#c49a5a" strokeWidth="6" /><path d="M36 14L30 88" stroke="#a06a3c" strokeWidth="5" opacity=".6" /><text x="50" y="66" textAnchor="middle" fontSize="38" fill="#ffe3b5" className="kn-zahl">{n}</text></svg>;
const FIGURES: ComponentType<any>[] = [Jester, Beggar, Farmer, Guard, Knight, Queen, Crown];
function Card({ k, small, win }: { k: number | null; small?: boolean; win?: boolean }) {
  if (k === null) return <span className={`kn-karte rueck${small ? ' klein' : ''}`} role="img" aria-label="Verdeckte Karte"><Jester aria-hidden /></span>;
  const I = FIGURES[k]; return <span className={`kn-karte${small ? ' klein' : ''}${win ? ' siegt' : ''}${k === 0 ? ' narr' : ''}`}><small>{k}</small><I aria-hidden /><b>{CARDS[k]}</b></span>;
}
const LOOT = ['', 'Knopf', 'Kupferring', 'Silberlöffel', 'Perlenkette', 'Goldkelch', 'Rubin', 'Drachenei'];
function Face({ s, i, size }: { s: PublicGame['seats'][number]; i: number; size?: 'klein' }) {
  const url = useAssetUrl(s.image);
  return <span className={`kn-gesicht${size ? ' klein' : ''}`} style={vars({ '--platz': SEAT_COLORS[i % 6] })} title={s.name}>{url ? <img src={url} alt="" /> : <b aria-hidden>{(s.name.replace(/^(Der|Die|Das|Ein|Eine) /, '')[0] ?? '?').toUpperCase()}</b>}</span>;
}

// ------------------------------------------------------------------ the table
type Do = (m: unknown) => void;
interface Part { v: any; g: PublicGame; act?: Do }
/** One game, the same on the game master's screen, on the beamer and on a phone. It draws only what is in `view`. */
export function GameBoard({ view: g, move, rules, children }: { view: PublicGame; /** without it one can only watch */ move?: Do; /** with the rules below */ rules?: boolean; /** instead of the own hand */ children?: ReactNode }) {
  const game = g.game as GameId, info = infoOf(game), v = g.board, mine = !!g.me && g.turn.includes(g.me), stand = JSON.stringify([g.board, g.me]);
  // a second tap before the answer is there would be a second throw
  const [busy, setBusy] = useState(''), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const act = move && mine && !g.over ? (m: unknown) => { if (busy === stand) return; setBusy(stand); clearTimeout(wait.current); wait.current = setTimeout(() => setBusy(''), 1500); move(m); } : undefined;
  // on a phone the buttons may lie below the edge: bring them up when it is one's turn
  const hand = useRef<HTMLDivElement>(null), ready = !!act && !!rules;
  useEffect(() => { if (ready) hand.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [ready]);
  const P = PARTS[game], last = g.say.at(-1), names = (ids: string[]) => list(g.seats.filter((s) => ids.includes(s.id)).map((s) => s.name)), lone = g.seats.length > 1 && g.over?.length === g.seats.length;
  return <div className={`kn${g.over ? ' vorbei' : ''}`} data-spiel={game}>
    <header><h2>{info.name}</h2>{g.stake && <span className="kn-einsatz"><Coins aria-hidden />{g.stake}</span>}</header>
    <ol className="kn-plaetze" data-n={g.seats.length}>{g.seats.map((s, i) => <li key={s.id} className={`${g.turn.includes(s.id) ? 'dran' : ''}${g.over?.includes(s.id) ? ' sieg' : ''}${P.out?.(v, s.id) ? ' raus' : ''}${s.id === g.me ? ' ich' : ''}`} aria-current={g.turn.includes(s.id) || undefined}>
      <div><Face s={s} i={i} />{g.over?.includes(s.id) && <Laurel className="kn-kranz" aria-label="gewinnt" />}</div><b>{s.name}</b><div className="kn-stand"><P.Seat v={v} g={g} id={s.id} /></div></li>)}</ol>
    <div className="kn-mitte"><P.Centre v={v} g={g} /></div>
    <p className="kn-ansage" role="status">{g.over ? <strong>{!g.over.length ? 'Der Wirt behält alles.' : lone && game !== 'rennen' ? 'Unentschieden!' : `${names(g.over)} ${g.over.length > 1 ? 'gewinnen' : 'gewinnt'}!`}</strong> : null}<span>{last ?? 'Alle sitzen. Es kann losgehen.'}</span></p>
    {children ?? (move && <div className="kn-hand" ref={hand}>{P.Hand && g.me && !g.over && <P.Hand v={v} g={g} act={act} />}{!g.over && !mine && <p className="kn-wartet">{g.turn.length ? `${names(g.turn)} ${g.turn.length > 1 ? 'sind' : 'ist'} dran.` : 'Gleich geht es weiter.'}</p>}</div>)}
    {rules && <details className="kn-regeln"><summary>So geht es</summary>{info.how.map((t) => <p key={t}>{t}</p>)}</details>}
  </div>;
}

// ------------------------------------------------------------------ Drachenauge
const AugeSeat = ({ v, id }: { v: EyeState; id: string }) => <span className="kn-punkte"><strong>{v.score[id]}</strong><i><u style={{ width: `${Math.min(100, (v.score[id] / EYE_GOAL) * 100)}%` }} /></i></span>;
const AugeCentre = ({ v }: { v: EyeState }) => <div className="kn-topf"><div key={v.n} className="kn-wurf"><Die v={v.dice[0]} tilt={-9 + (v.n % 3) * 7} /><Die v={v.dice[1]} tilt={11 - (v.n % 4) * 6} /></div><strong>{v.pot}</strong><span>im Topf</span></div>;
const AugeHand = ({ v, act }: Part) => <div className="kn-knoepfe"><Button variant="haupt" size="gross" disabled={!act} onClick={() => act?.({ t: 'wurf' })}>Würfeln</Button><Button size="gross" disabled={!act || !v.pot} onClick={() => act?.({ t: 'sichern' })}>Topf sichern</Button></div>;

// ------------------------------------------------------------------ Lügenbecher
function BecherSeat({ v, id }: { v: CupView; id: string }) {
  if (v.open) return <span className="kn-wuerfelreihe">{v.open.dice[id].map((d, i) => <Die key={i} v={d} off={!cupCount([d], v.open!.bid.face)} />)}</span>;
  return v.counts[id] ? <Cup n={v.counts[id]} /> : <span>raus</span>;
}
function BecherCentre({ v, g }: { v: CupView; g: PublicGame }) {
  const bid = v.open?.bid ?? v.bid, by = g.seats.find((s) => s.id === bid?.by)?.name;
  return <div className="kn-gebot">{bid ? <><span>{by} bietet</span><div key={`${bid.n}-${bid.face}`} className="kn-wurf"><strong>{bid.n}</strong><em>×</em><Die v={bid.face} tilt={-5} /></div>{v.open ? <b className={v.open.count >= bid.n ? 'wahr' : 'falsch'}>{v.open.count >= bid.n ? 'Stimmt' : 'Gelogen'}, es {v.open.count === 1 ? 'ist' : 'sind'} {v.open.count}</b> : <span>{v.total} Würfel im Spiel, Drachen zählen mit</span>}</> : <><div className="kn-wurf"><Cup n={v.total} /></div><span>{v.total} Würfel unter den Bechern. Noch kein Gebot.</span></>}</div>;
}
function BecherHand({ v, g, act }: Part) {
  const x = v as CupView, bid = x.bid, least = (f: number) => (!bid ? 1 : f > bid.face ? bid.n : bid.n + 1);
  const [face, setFace] = useState(() => (bid && bid.face < 6 ? bid.face + 1 : 2)), [n, setN] = useState(1), low = least(face), count = Math.max(low, Math.min(n, x.total)), ok = count <= x.total && higher(bid, count, face), of = g.seats.find((s) => s.id === x.hint?.of)?.name;
  return <><div className="kn-eigen" role="group" aria-label="Deine Würfel">{(x.mine ?? []).map((d, i) => <Die key={`${x.round}-${i}`} v={d} tilt={(i % 3) * 5 - 5} />)}</div>
    {x.hint && <p className="kn-geheim"><Eye aria-hidden />{'failed' in x.hint ? `${of} verzieht keine Miene.` : `${of} hat ${x.hint.n ? `davon ${x.hint.n}` : 'keine einzige davon'}. Das weißt nur du.`}</p>}
    {act && <><div className="kn-bieten"><div className="kn-zaehler"><Button icon={Minus} aria-label="Weniger" disabled={count <= low} onClick={() => setN(count - 1)} /><strong aria-live="polite">{count}</strong><Button icon={Plus} aria-label="Mehr" disabled={count >= x.total} onClick={() => setN(count + 1)} /></div>
      <div className="kn-seiten" role="group" aria-label="Zahl">{[2, 3, 4, 5, 6].map((f) => <button key={f} type="button" aria-label={FACE[f]} aria-pressed={face === f} onClick={() => setFace(f)}><Die v={f} /></button>)}</div></div>
      <div className="kn-knoepfe"><Button variant="haupt" size="gross" disabled={!ok} onClick={() => act({ t: 'bieten', n: count, face } satisfies CupMove)}>{ok ? `${bidText(count, face)[0].toUpperCase()}${bidText(count, face).slice(1)} bieten` : 'Höher geht es nicht'}</Button><Button variant="gefahr" size="gross" disabled={!bid} onClick={() => act({ t: 'luege' })}>Lüge!</Button>{x.canRead && <Button size="gross" icon={Eye} onClick={() => act({ t: 'lesen' })}>Durchschauen</Button>}</div></>}</>;
}

// ------------------------------------------------------------------ Narrenkönig
const NarrSeat = ({ v, id }: { v: FoolView; id: string }) => <span className="kn-stapel"><strong>{v.won[id]}</strong>{v.open ? <Card k={v.open.cards[id]} small win={v.open.taker === id} /> : v.ready[id] ? <Card k={null} small /> : <span className="kn-karte klein frei" aria-label="überlegt" />}</span>;
const NarrCentre = ({ v }: { v: FoolView }) => <div className={`kn-beute${v.open ? (v.open.taker ? ' weg' : ' bleibt') : ''}`}><span>Runde {v.round} von 7</span><div>{v.on.map((k) => <span key={k} className="kn-schatz"><strong>{k}</strong><b>{LOOT[k]}</b></span>)}</div>{v.on.length > 1 && <span>zusammen {v.on.reduce((a, b) => a + b, 0)}</span>}</div>;
function NarrHand({ v, act }: Part) {
  const x = v as FoolView, [pick, setPick] = useState<number | null>(null), k = pick !== null && x.hand?.includes(pick) ? pick : null;
  return <><div className="kn-blatt" role="group" aria-label="Deine Karten">{(x.hand ?? []).map((c) => <button key={c} type="button" aria-pressed={k === c} disabled={!act} onClick={() => setPick(c)}><Card k={c} /></button>)}</div>
    {act ? <div className="kn-knoepfe"><Button variant="haupt" size="gross" disabled={k === null} onClick={() => { act({ t: 'karte', k }); setPick(null); }}>{k === null ? 'Wähle eine Karte' : `${CARDS[k]} verdeckt ablegen`}</Button></div> : x.mine !== null && <p className="kn-geheim">Du hast {CARDS[x.mine]} gelegt.</p>}</>;
}

// ------------------------------------------------------------------ Armdrücken
const ArmSeat = ({ v, id }: { v: ArmView; id: string }) => <span className="kn-kraft"><span role="img" aria-label={`${v.power[id]} von ${ARM_POWER} Kraft`}>{Array.from({ length: ARM_POWER }, (_, i) => <i key={i} className={i < v.power[id] ? 'voll' : ''} />)}</span><small>{v.open ? `${TACTICS.find((t) => t.id === v.open!.t[id])!.name}: ${v.open.total[id]}` : v.ready[id] ? 'bereit' : 'überlegt'}</small></span>;
function ArmCentre({ v }: { v: Pick<Arm, 'pos' | 'round'> }) {
  const a = (v.pos / ARM_END) * 1.25, x = 300 + Math.sin(a) * 165, y = 268 - Math.cos(a) * 176, tilt = (a * 180) / Math.PI;
  // the sleeve is the first part of the same curve, so it bends with the arm
  const limb = (ex: number, skin: string, cloth: string, side: number) => { const cx = ex + (x - ex) * 0.32 + side * 34, cy = 272 - (272 - y) * 0.42, t = 0.42, ax = ex + (cx - ex) * t, ay = 272 + (cy - 272) * t, bx = cx + (x - cx) * t, by = cy + (y - cy) * t, arm = `M${ex} 272Q${cx} ${cy} ${x} ${y}`, sleeve = `M${ex} 272Q${ax} ${ay} ${ax + (bx - ax) * t} ${ay + (by - ay) * t}`;
    return <g fill="none"><path d={arm} stroke="#1b0f08" strokeWidth="64" strokeLinecap="round" /><path d={arm} stroke={skin} strokeWidth="54" strokeLinecap="round" /><path d={sleeve} stroke="#1b0f08" strokeWidth="80" /><circle cx={ex} cy="272" r="40" fill="#1b0f08" /><path d={sleeve} stroke={cloth} strokeWidth="70" /><circle cx={ex} cy="272" r="35" fill={cloth} /></g>; };
  return <svg viewBox="0 0 600 330" className="kn-arme" role="img" aria-label={v.pos === 0 ? 'Die Arme stehen aufrecht' : `Der Arm neigt sich nach ${v.pos > 0 ? 'rechts' : 'links'}, ${Math.abs(v.pos)} von ${ARM_END}`}>
    <ellipse cx="300" cy="300" rx="292" ry="28" fill="#1a0d07" opacity=".6" />
    {Array.from({ length: ARM_END * 2 + 1 }, (_, i) => { const p = i - ARM_END, b = (p / ARM_END) * 1.25; return <circle key={i} cx={300 + Math.sin(b) * 268} cy={300 - Math.cos(b) * 268} r={Math.abs(p) === ARM_END ? 11 : 6} fill={p === v.pos ? '#ffb45e' : Math.abs(p) === ARM_END ? '#c0474b' : '#c49a5a'} opacity={p === v.pos ? 1 : 0.6} />; })}
    {limb(452, '#b97a4f', SEAT_COLORS[1], 1)}{limb(148, '#e0ac7d', SEAT_COLORS[0], -1)}
    <g transform={`translate(${x} ${y}) rotate(${tilt * 0.7})`}><rect x="-44" y="-40" width="88" height="70" rx="30" fill="#e0ac7d" stroke="#1b0f08" strokeWidth="5" />{[0, 1, 2, 3].map((i) => <rect key={i} x={-8} y={-37 + i * 16} width="50" height="17" rx="8.5" fill="#b97a4f" stroke="#1b0f08" strokeWidth="3.5" />)}<path d="M-34 -30Q-6 -58 24 -40" fill="none" stroke="#1b0f08" strokeWidth="21" strokeLinecap="round" /><path d="M-34 -30Q-6 -58 24 -40" fill="none" stroke="#e0ac7d" strokeWidth="14" strokeLinecap="round" /></g>
  </svg>;
}
const ArmHand = ({ v, g, act }: Part) => <div className="kn-wahl">{TACTICS.map((t) => <button key={t.id} type="button" disabled={!act || v.power[g.me!] < t.cost} aria-pressed={v.mine === t.id} onClick={() => act?.({ t: t.id })}><Strong aria-hidden /><b>{t.name}</b><span>{t.text}</span></button>)}</div>;

// ------------------------------------------------------------------ Höllensuppe
const SuppeSeat = ({ v, id }: { v: Soup; id: string }) => <span className="kn-hitze" role="img" aria-label={`Hitze ${v.heat[id]} von ${HEAT_OUT}`}>{v.out[id] !== undefined && v.heat[id] < HEAT_OUT ? <small>aufgehört</small> : Array.from({ length: HEAT_OUT }, (_, i) => <Flame key={i} className={i < v.heat[id] ? 'an' : ''} />)}</span>;
function SuppeCentre({ v }: { v: Soup }) {
  const k = Math.min(1, (v.round - 1) / 7), broth = `hsl(${44 - k * 48} ${62 + k * 32}% ${46 + (k > 0.85 ? 14 : 0)}%)`, name = soupName(v.round);
  return <svg viewBox="0 0 600 330" className="kn-suppe" role="img" aria-label={`${name}, Schwierigkeitsgrad ${soupDc(v.round)}`}>
    <defs><linearGradient id="kn-topf" x1="0" x2="1"><stop offset="0" stopColor="#16131c" /><stop offset=".35" stopColor="#57505f" /><stop offset="1" stopColor="#0f0c14" /></linearGradient></defs>
    <g className="kn-dampf" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" opacity=".22"><path d="M240 96q-24-26 0-50t0-46" /><path d="M300 90q24-26 0-50t0-46" /><path d="M360 96q-24-26 0-50t0-46" /></g>
    <g className="kn-feuer">{Array.from({ length: 9 }, (_, i) => { const h = 26 + k * 74 + ((i * 37) % 22), x = 172 + i * 32; return <path key={i} style={{ animationDelay: `${-i * 0.17}s` }} d={`M${x - 20} 318Q${x - 24} ${318 - h * 0.5} ${x} ${318 - h}Q${x + 24} ${318 - h * 0.5} ${x + 20} 318Z`} fill={i % 2 ? '#ff8a3c' : '#ffc15e'} opacity=".9" />; })}</g>
    <path d="M146 312H454M176 322H424" stroke="#2a150a" strokeWidth="16" strokeLinecap="round" /><path d="M160 312H220M300 312H340M396 322H414" stroke="#ff8a3c" strokeWidth="4" strokeLinecap="round" opacity=".8" />
    <path d="M126 122Q126 292 300 292T474 122Z" fill="url(#kn-topf)" stroke="#0b0810" strokeWidth="6" /><path d="M126 140q-44-8-40 34t48 34M474 140q44-8 40 34t-48 34" fill="none" stroke="#2f2a38" strokeWidth="14" />
    <ellipse cx="300" cy="122" rx="182" ry="42" fill="#0e0b13" /><ellipse cx="300" cy="126" rx="164" ry="33" fill={broth} />{[[220, 124, 10], [286, 138, 7], [340, 118, 12], [392, 130, 8], [258, 112, 6]].map(([x, y, r], i) => <circle key={i} className="kn-blase" style={{ animationDelay: `${-i * 0.6}s` }} cx={x} cy={y} r={r} fill="#fff" opacity=".35" />)}
    <text x="300" y="214" textAnchor="middle" fontSize={name.length > 18 ? 30 : 36} fill="#ffe3b5" className="kn-zahl">{name}</text><text x="300" y="252" textAnchor="middle" fontSize="28" fill="#ffb45e" className="kn-zahl">SG {soupDc(v.round)}</text>
  </svg>;
}
const SuppeHand = ({ v, g, act }: Part) => <div className="kn-knoepfe"><Button variant="haupt" size="gross" disabled={!act} onClick={() => act?.({ t: 'essen' })}>Löffeln</Button><Button size="gross" icon={Bread} disabled={!act || !v.bread[g.me!]} onClick={() => act?.({ t: 'brot' })}>Mit Brot ({v.bread[g.me!]})</Button>{act && <ConfirmButton size="gross" variant="geist" ask="Wirklich aufhören?" onConfirm={() => act({ t: 'raus' })}>Löffel weglegen</ConfirmButton>}</div>;

// ------------------------------------------------------------------ Messerwerfen
const MesserSeat = ({ v, id }: { v: Throw; id: string }) => <span className="kn-punkte"><strong>{v.sum[id]}</strong><small>{v.sum[id] === 1 ? 'Punkt' : 'Punkte'}</small></span>;
function MesserCentre({ v, g }: { v: Throw; g: PublicGame }) {
  const at = (n: number) => 165 + n * 150;
  return <div className="kn-scheibe"><svg viewBox="0 0 330 330" role="img" aria-label="Zielscheibe"><circle cx="165" cy="165" r="158" fill="#3b2412" stroke="#1b0f07" strokeWidth="6" /><circle cx="165" cy="165" r="138" fill="#c99a5f" />{[122, 104, 88].map((r) => <circle key={r} cx="165" cy="165" r={r} fill="none" stroke="#9c6b36" strokeWidth="2.5" />)}<circle cx="165" cy="165" r="68" fill="#8c2f2b" stroke="#f1dcb0" strokeWidth="4" /><circle cx="165" cy="165" r="44" fill="none" stroke="#f1dcb0" strokeWidth="2" opacity=".6" /><circle cx="165" cy="165" r="21" fill="#f3c65a" stroke="#3a2511" strokeWidth="4" /><path d="M165 27V60M165 270V303M27 165H60M270 165H303" stroke="#9c6b36" strokeWidth="2.5" />
    {v.hits.map((h, i) => { const s = g.seats.findIndex((x) => x.id === h.by); return <g key={i} transform={`translate(${at(h.x)} ${at(h.y)}) rotate(${(i * 47) % 50 - 25})`}><g className={i === v.hits.length - 1 ? 'kn-messer neu' : 'kn-messer'}><path d="M0 0L-5 -22H5Z" fill="#e8eef5" stroke="#1b0f07" strokeWidth="2" /><rect x="-9" y="-27" width="18" height="6" rx="2" fill="#c49a5a" stroke="#1b0f07" strokeWidth="2" /><rect x="-5" y="-56" width="10" height="30" rx="4" fill={SEAT_COLORS[s % 6]} stroke="#1b0f07" strokeWidth="2.5" /></g></g>; })}</svg>
    <p><b>{v.round > KNIVES ? 'Stechen' : `Runde ${v.round} von ${KNIVES}`}</b><span>Treffer zählen {['', 'einfach', 'doppelt', 'dreifach'][Math.min(v.round, KNIVES)]}</span></p></div>;
}
const MesserHand = ({ v, act }: Part) => <div className="kn-wahl">{AIMS.map((a) => <button key={a.id} type="button" disabled={!act} onClick={() => act?.({ t: a.id })}><b>{a.name}</b><span>SG {knifeDc(a.id, v.round)}</span><em>{a.points * Math.min(v.round, KNIVES)} {a.points * Math.min(v.round, KNIVES) === 1 ? 'Punkt' : 'Punkte'}</em></button>)}</div>;

// ------------------------------------------------------------------ Krötenrennen
const RennenSeat = ({ v, id }: { v: Race; id: string }) => { const k = v.bets[id]; return k === undefined ? <small>überlegt</small> : <small className="kn-tipp" style={{ color: TOADS[k].color }}><Frog aria-hidden />{TOADS[k].name}</small>; };
function RennenCentre({ v, g }: { v: Race; g: PublicGame }) {
  return <ol className="kn-bahn">{TOADS.map((t, i) => <li key={t.id} className={v.first === i ? 'siegt' : ''} style={vars({ '--kroete': t.color, '--ort': Math.min(1, v.pos[i] / TRACK) })}>
    <span className="kn-name"><b>{t.name}</b><small>{v.off ? '' : `${t.text}, `}{t.odds.toLocaleString('de-DE')}-fach</small></span>
    <span className="kn-spur"><i key={v.pos[i]}><Frog aria-hidden />{v.event?.toad === i && v.first === null && <em className={v.pos[i] < TRACK * 0.45 ? 'davor' : ''}>{v.event.text}</em>}</i></span>
    <span className="kn-fans">{g.seats.map((s, k) => v.bets[s.id] === i && <Face key={s.id} s={s} i={k} size="klein" />)}</span></li>)}</ol>;
}
function RennenHand({ v, g, act }: Part) {
  const x = v as Race, bet = x.bets[g.me!];
  if (!x.off) return bet === undefined ? <div className="kn-wahl kroeten">{TOADS.map((t, k) => <button key={t.id} type="button" disabled={!act} onClick={() => act?.({ t: 'wette', k })} style={vars({ '--kroete': t.color })}><Frog aria-hidden /><b>{t.name}</b><span>zahlt {t.odds.toLocaleString('de-DE')}-fach</span></button>)}</div> : null;
  return <div className="kn-knoepfe"><Button variant="haupt" size="gross" disabled={!act || x.cheer[g.me!]} onClick={() => act?.({ t: 'anfeuern' })}>{x.cheer[g.me!] ? 'Heiser geschrien' : `${TOADS[bet]?.name ?? 'Kröte'} anfeuern`}</Button></div>;
}

const PARTS: Record<GameId, { Seat: ComponentType<any>; Centre: ComponentType<any>; Hand?: ComponentType<Part>; out?: (v: any, id: string) => boolean }> = {
  auge: { Seat: AugeSeat, Centre: AugeCentre, Hand: AugeHand }, becher: { Seat: BecherSeat, Centre: BecherCentre, Hand: BecherHand, out: (v: CupView, id) => !v.counts[id] }, narr: { Seat: NarrSeat, Centre: NarrCentre, Hand: NarrHand },
  arm: { Seat: ArmSeat, Centre: ArmCentre, Hand: ArmHand }, suppe: { Seat: SuppeSeat, Centre: SuppeCentre, Hand: SuppeHand, out: (v: Soup, id) => v.out[id] !== undefined }, messer: { Seat: MesserSeat, Centre: MesserCentre, Hand: MesserHand, out: (v: Throw, id) => !v.still.includes(id) }, rennen: { Seat: RennenSeat, Centre: RennenCentre, Hand: RennenHand },
};
