import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import Flame from '~icons/game-icons/fluffy-flame'; import Swords from '~icons/game-icons/crossed-swords'; import Bell from '~icons/lucide/bell-ring'; import Black from '~icons/lucide/monitor-off'; import Pause from '~icons/lucide/pause'; import Title from '~icons/lucide/sparkles';
import MapIcon from '~icons/lucide/map'; import Film from '~icons/lucide/clapperboard'; import Music from '~icons/lucide/music'; import Mute from '~icons/lucide/volume-x'; import Loud from '~icons/lucide/volume-2'; import Undo from '~icons/lucide/undo-2'; import Projector from '~icons/lucide/projector'; import Dice from '~icons/game-icons/dice-twenty-faces-twenty'; import Hand from '~icons/lucide/hand';
import { navigate, useRoute } from '@/core/router';
import { ABILITIES, conditionName, CONDITIONS, signed } from '@/core/rules';
import { Button, Chip, IconButton, Slider } from '@/ui';
import { AMBIENCE, MOODS } from '@/modules/klang/catalog';
import type { FernBlock, FernWesen, FernWunsch, TeilFern } from './fern';
import { GRUND, type Leitung, reduceSpieler, SPIELER_START, type SpielerState, verbinde, wsAddress } from './sync';
import './spieler.css';

const NAME = 'hfc-fern', lies = (code: string) => { try { return localStorage.getItem(`${NAME}-${code}`) ?? ''; } catch { return ''; } };
const neuerToken = (code: string) => { const t = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem(`${NAME}-${code}`, t); } catch { /* private mode: works until the page closes */ } return t; };
type Tab = 'kampf' | 'buehne' | 'klang' | 'wurf';

/** The game master's phone: what is behind the screen, and the few switches one needs while walking around. */
export default function Fern({ code, schluessel }: { code: string; schluessel?: string }) {
  const { query } = useRoute(), server = query.get('server') ?? '', [s, dispatch] = useReducer((x: SpielerState, m: any) => reduceSpieler(x, m), SPIELER_START), net = useRef<Leitung | null>(null), key = useRef(schluessel), [tab, setTab] = useState<Tab>('kampf'), [start, neustart] = useState(0);
  useEffect(() => {
    document.title = 'Fernbedienung';
    // a new key is a new device for the server, so that one that was sent away can come back
    const token = key.current ? neuerToken(code) : lies(code);
    if (!token) { dispatch({ t: 'fehler', grund: 'kein-schluessel' }); return; }
    const melde = () => net.current?.send({ t: 'an', d: { a: 'fern', key: key.current ?? '' } });
    net.current = verbinde({ url: wsAddress(server), hello: () => ({ t: 'beitreten', code, name: 'Fernbedienung', token }), onState: (z, ende) => dispatch({ t: 'zustand', s: z, ende }),
      onMessage: (m) => { if ((m.t === 'drin' && m.leitung) || (m.t === 'leitung' && m.da)) melde(); if (m.t === 'dm' && m.d?.a === 'teil' && m.d.key === 'fern' && m.d.v && key.current) { key.current = undefined; navigate(`spieler/${code}/fern${location.hash.includes('?') ? `?${location.hash.split('?')[1]}` : ''}`, true); } dispatch(m); } });
    return () => { net.current?.close(); net.current = null; };
  }, [code, server, start]);
  // somebody scans a new code while the page is still open
  useEffect(() => { if (schluessel && schluessel !== key.current) { key.current = schluessel; neustart((n) => n + 1); } }, [schluessel]);
  const tu = useCallback((d: FernWunsch) => { navigator.vibrate?.(12); if (!net.current?.send({ t: 'an', d: { a: 'f', d } })) dispatch({ t: 'dm', d: { a: 'nein', text: 'Gerade keine Verbindung.' } }); }, []);
  const f = s.teile.fern as TeilFern | null | undefined, nein = s.nein && Date.now() - s.nein.at < 6000 ? s.nein.text : null;
  const [, neu] = useState(0); useEffect(() => { if (!s.nein) return; const t = setTimeout(() => neu((n) => n + 1), 6100); return () => clearTimeout(t); }, [s.nein]);
  // sent away or closed: nothing of what was behind the screen stays on the display
  if (!f || s.phase === 'ende') return <div className="rd-tuer"><form onSubmit={(e) => e.preventDefault()}><Flame className="flamme" aria-hidden /><h1>Fernbedienung</h1><p role="status">{s.phase === 'ende' ? (s.grund === 'kein-schluessel' ? 'Dieses Handy ist noch nicht gekoppelt. Scanne den Code unter „Spieler“ am Rechner.' : GRUND[s.grund ?? ''] ?? 'Die Verbindung wurde beendet.') : s.nein?.text ?? (s.phase === 'drin' && s.leitung ? 'Ich kopple das Handy.' : 'Ich suche deine Runde. Bist du im selben WLAN?')}</p></form></div>;
  return <div className="rd-geraet rd-fern">
    <header className="rd-kopf"><div><b>{f.kampagne}</b><small>{f.spielende} {f.spielende === 1 ? 'Handy' : 'Handys'} dabei</small></div><IconButton icon={Bell} label="Alle zusammenrufen" onClick={() => tu({ k: 'ruf' })} /></header>
    {(s.phase !== 'drin' || !s.leitung) ? <p className="rd-band schlecht" role="alert">Keine Verbindung zum Rechner. Ich versuche es weiter.</p> : nein ? <p className="rd-band" role="alert">{nein}</p> : <span />}
    <main className="rd-seite">
      {f.haende.map((h) => <button key={h.id} type="button" className="rd-knopfreihe rd-hand" onClick={() => tu({ k: 'hand', id: h.id })}><span><b>{h.name} meldet sich</b><small>Tippen, wenn die Person dran war</small></span><Hand aria-hidden /></button>)}
      {f.wurf && <div className="rd-fernwurf" role="status" key={f.wurf.id}><b>{f.wurf.total}</b><span>{f.wurf.label}<small>{f.wurf.augen}, nur für dich</small></span></div>}
      {tab === 'kampf' ? <Kampf f={f} bloecke={(s.teile.fernwerte ?? {}) as Record<string, FernBlock>} tu={tu} /> : tab === 'buehne' ? <Zeigen f={f} tu={tu} /> : tab === 'klang' ? <Klang f={f} tu={tu} /> : <Wuerfel tu={tu} />}
    </main>
    <nav className="rd-tasten" role="tablist" aria-label="Bereiche" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>{([['kampf', 'Kampf', Swords], ['buehne', 'Bühne', Projector], ['klang', 'Klang', Music], ['wurf', 'Würfel', Dice]] as const).map(([id, label, Icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon aria-hidden />{label}</button>)}</nav>
  </div>;
}
type Tu = (w: FernWunsch) => void;
function Kampf({ f, bloecke, tu }: { f: TeilFern; bloecke: Record<string, FernBlock>; tu: Tu }) {
  const [auf, setAuf] = useState<string | null>(null), k = f.kampf;
  if (!k) return <div className="rd-leer"><Swords aria-hidden /><h2>Gerade kein Kampf</h2><p>Sobald du am Rechner einen Kampf startest, steht hier die Reihenfolge.</p></div>;
  const dran = k.wesen.find((w) => w.id === k.dran), da = k.wesen.filter((w) => !w.tot && !w.geflohen), weg = k.wesen.length - da.length;
  return <>
    <div className="rd-fernzug"><div><small>Runde {k.runde}</small><h1>{dran?.name ?? k.name}</h1></div><div className="reihe"><IconButton icon={Undo} label="Letzten Schritt zurücknehmen" onClick={() => tu({ k: 'zurueck' })} /><Button variant="haupt" size="gross" onClick={() => { setAuf(null); tu({ k: 'naechster' }); }}>Nächster Zug</Button></div></div>
    <div className="rd-fernliste">{da.map((w) => <Wesen key={w.id} w={w} dran={w.id === k.dran} auf={auf === w.id} klapp={() => setAuf(auf === w.id ? null : w.id)} block={w.block ? bloecke[w.block] : undefined} tu={tu} />)}</div>
    {!!weg && <p className="leise">{weg} besiegt oder geflohen</p>}
  </>;
}
function Wesen({ w, dran, auf, klapp, block, tu }: { w: FernWesen; dran: boolean; auf: boolean; klapp: () => void; block?: FernBlock; tu: Tu }) {
  const [n, setN] = useState(''), [alle, setAlle] = useState(false), zahl = Number(n) || 0, geben = (k: 'schaden' | 'heilung') => { if (zahl) tu({ k, id: w.id, n: zahl }); setN(''); };
  return <article className={`rd-wesen ist-${w.side}${dran ? ' dran' : ''}`}>
    <button type="button" aria-expanded={auf} onClick={klapp}><i style={{ width: `${Math.max(0, Math.min(1, w.hp / (w.maxHp || 1))) * 100}%` }} /><span><b>{w.name}</b><small>{[w.verborgen && 'verborgen', w.konzentration && `hält ${w.konzentration}`, ...w.zustaende.map((z) => conditionName(z.id))].filter(Boolean).join(', ') || `RK ${w.ac}`}</small></span><em>{w.hp}{w.tempHp ? `+${w.tempHp}` : ''}<small>/{w.maxHp}</small></em></button>
    {auf && <div className="stapel" style={{ '--s': '12px' } as any}>
      <div className="rd-ferntp"><input className="eingabe" inputMode="numeric" pattern="[0-9]*" aria-label={`Punkte für ${w.name}`} placeholder="0" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, '').slice(0, 3))} /><Button variant="gefahr" disabled={!zahl} onClick={() => geben('schaden')}>Schaden</Button><Button disabled={!zahl} onClick={() => geben('heilung')}>Heilung</Button></div>
      <div className="reihe">{w.zustaende.map((z) => <Chip key={z.id} onRemove={() => tu({ k: 'zustand', id: w.id, z: z.id, an: false })}>{conditionName(z.id)}{z.rounds ? `, ${z.rounds} R.` : ''}</Chip>)}<Button size="klein" pressed={alle} onClick={() => setAlle(!alle)}>Zustand</Button></div>
      {alle && <div className="reihe">{CONDITIONS.filter((c) => !w.zustaende.some((z) => z.id === c.id)).map((c) => <Button key={c.id} size="klein" onClick={() => { tu({ k: 'zustand', id: w.id, z: c.id as any, an: true }); setAlle(false); }}>{c.name}</Button>)}</div>}
      {block && <Block b={block} w={w} tu={tu} />}
    </div>}
  </article>;
}
function Block({ b, w, tu }: { b: FernBlock; w: FernWesen; tu: Tu }) {
  return <div className="rd-fernblock"><p>RK {w.ac}{b.tempo && `, ${b.tempo}`}{b.sinne && `. ${b.sinne}`}{b.immun && `. Immun gegen: ${b.immun}`}</p>
    <div className="rd-werte">{ABILITIES.map((a) => { const m = Math.floor(((b.werte[a.id] ?? 10) - 10) / 2); return <button key={a.id} type="button" aria-label={`${a.name} würfeln`} onClick={() => tu({ k: 'wurf', expr: `1d20${m < 0 ? m : `+${m}`}`, label: `${w.name}: ${a.name}` })}><small>{a.short}</small><b>{signed(m)}</b></button>; })}</div>
    {b.taten.map((t, i) => <div key={i}><p><b>{t.name}.</b> {t.text}</p>{(t.bonus !== undefined || t.schaden) && <div className="reihe">{t.bonus !== undefined && <Button size="klein" icon={Dice} onClick={() => tu({ k: 'wurf', expr: `1d20${t.bonus! < 0 ? t.bonus : `+${t.bonus}`}`, label: `${w.name}: ${t.name}` })}>Angriff {signed(t.bonus)}</Button>}{t.schaden && <Button size="klein" onClick={() => tu({ k: 'wurf', expr: t.schaden!.replace(/\s/g, ''), label: `${w.name}: Schaden` })}>Schaden {t.schaden.replace(/d(?=\d)/g, 'W')}</Button>}</div>}</div>)}
  </div>;
}
function Zeigen({ f, tu }: { f: TeilFern; tu: Tu }) {
  const b = f.buehne;
  return <><h2 className="rd-titel">Die Gruppe sieht</h2><div className="rd-fernfeld">
    <Button size="gross" icon={Title} pressed={b.mode === 'titel' && !b.film} onClick={() => tu({ k: 'buehne', m: 'titel' })}>Titel</Button><Button size="gross" icon={Pause} pressed={b.mode === 'pause'} onClick={() => tu({ k: 'buehne', m: 'pause' })}>Pause</Button><Button size="gross" icon={Black} pressed={b.mode === 'schwarz'} onClick={() => tu({ k: 'buehne', m: 'schwarz' })}>Schwarz</Button></div>
    {!!f.auftritte.length && <><h2 className="rd-titel">Szenenkarten</h2><div className="rd-fernfeld">{f.auftritte.map((a) => <Button key={a.id} size="gross" icon={Film} pressed={b.film === a.id} onClick={() => tu({ k: 'auftritt', id: a.id })}>{a.titel}</Button>)}</div></>}
    {!!f.karten.length && <><h2 className="rd-titel">Karten</h2><div className="rd-fernfeld">{f.karten.map((m) => <Button key={m.id} size="gross" icon={MapIcon} pressed={b.mode === 'karte' && b.mapId === m.id} onClick={() => tu({ k: 'karte', id: m.id })}>{m.name}</Button>)}</div></>}
  </>;
}
function Klang({ f, tu }: { f: TeilFern; tu: Tu }) {
  const k = f.klang;
  return <><div className="rd-fernlaut"><IconButton icon={k.stumm ? Mute : Loud} label={k.stumm ? 'Ton an' : 'Stumm'} pressed={k.stumm} onClick={() => tu({ k: 'stumm', an: !k.stumm })} /><Slider label="Lautstärke" value={k.laut} step={5} onChange={(n) => tu({ k: 'laut', n })} /></div>
    <h2 className="rd-titel">Musik</h2><div className="rd-fernfeld">{MOODS.map((m) => <Button key={m.id} size="gross" pressed={k.musik === m.id} onClick={() => tu({ k: 'musik', id: k.musik === m.id ? null : m.id })}>{m.name}</Button>)}{k.musik && <Button size="gross" onClick={() => tu({ k: 'musik', id: null })}>Musik aus</Button>}</div>
    <h2 className="rd-titel">Umgebung</h2><div className="rd-fernfeld">{AMBIENCE.map((a) => <Button key={a.id} size="gross" pressed={k.umgebung.includes(a.id)} onClick={() => tu({ k: 'umgebung', id: a.id, an: !k.umgebung.includes(a.id) })}>{a.name}</Button>)}</div></>;
}
function Wuerfel({ tu }: { tu: Tu }) {
  const [m, setM] = useState(0);
  return <><p className="leise">Diese Würfe sieht nur die Spielleitung.</p><div className="rd-ferntp"><Button onClick={() => setM(m - 1)} aria-label="Bonus kleiner">−</Button><strong aria-live="polite">Bonus {signed(m)}</strong><Button onClick={() => setM(m + 1)} aria-label="Bonus größer">+</Button></div>
    <div className="rd-fernfeld">{[20, 12, 10, 8, 6, 4, 100].map((n) => <Button key={n} size="gross" icon={Dice} onClick={() => tu({ k: 'wurf', expr: `1d${n}${m ? (m < 0 ? m : `+${m}`) : ''}` })}>W{n}</Button>)}</div></>;
}
