import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { provideAsset } from '@/core/assets';
import { emit } from '@/core/bus';
import { navigate, useRoute } from '@/core/router';
import type { Entity, Id } from '@/core/types';
import { Button, EntityImage, Field, IconButton } from '@/ui';
import Bell from '~icons/game-icons/ringing-bell';
import Flame from '~icons/game-icons/fluffy-flame';
import Dice from '~icons/game-icons/dice-twenty-faces-twenty';
import Hero from '~icons/game-icons/visored-helm';
import MapIcon from '~icons/game-icons/treasure-map';
import Book from '~icons/game-icons/open-book';
import Table from '~icons/game-icons/round-table';
import Note from '~icons/game-icons/notebook';
import Check from '~icons/lucide/check';
import Hand from '~icons/lucide/hand';
import { type GameId, infoOf } from '@/modules/raetsel/kneipe/regeln';
import { type Blattteil, Bogen, Wahl } from './handy/Bogen';
import { Notizen, Schrift, Tisch, Wissen } from './handy/Rest';
import { type Bildziel, PortraetBlende } from './handy/Portraet';
import { read, write } from './handy/speicher';
import { Szene } from './handy/Szene';
import { type Bitte, Blende, type Wurfbitte } from './handy/teile';
import { Becher, Ergebnis } from './handy/Wuerfel';
import { useZurueck } from './handy/zurueck';
import { bilderIn } from './projektion';
import { GRUND, type Leitung, reduceSpieler, Sammler, SPIELER_START, type SpielerState, verbinde, wsAddress } from './sync';
import type { TeilKampf, Teile } from './typen';
import './spieler.css';

const token = (code: string) => { const k = `hfc-spieler-${code}`; let t = read(k); if (t.length < 16) { t = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join(''); write(k, t); } return t; };

/** A player's own device. It knows only what the game master's browser sends, and asks for every change. */
export default function Geraet({ code }: { code: string }) {
  const { query } = useRoute(), server = query.get('server') ?? '';
  const [name, setName] = useState(read('hfc-spieler-name')), [drin, setDrin] = useState(!!read(`hfc-spieler-${code}`) && !!read('hfc-spieler-name'));
  const [s, dispatch] = useReducer((x: SpielerState, m: any) => reduceSpieler(x, m), SPIELER_START), net = useRef<Leitung | null>(null), [runde, neu] = useState(0);
  const bitte: Bitte = useCallback((w) => { if (net.current?.send({ t: 'an', d: w })) return true; dispatch({ t: 'dm', d: { a: 'nein', text: 'Gerade keine Verbindung. Versuch es gleich noch einmal.' } }); return false; }, []);
  const hat = useRef(new Set<Id>()), fragt = useRef(new Set<Id>());
  useEffect(() => { document.title = 'Meine Runde'; }, []);
  useEffect(() => {
    if (!drin) return;
    const sammler = new Sammler();
    net.current = verbinde({
      url: wsAddress(server), hello: () => ({ t: 'beitreten', code, name: read('hfc-spieler-name') || name, token: token(code) }),
      onState: (z, ende) => dispatch({ t: 'zustand', s: z, ende }),
      onMessage: (m) => {
        if (m.t === 'dm' && m.d?.a === 'asset') { const b = sammler.add(m.d); if (b) { hat.current.add(m.d.id); provideAsset(m.d.id, b); } return; }
        if (m.t === 'dm' && m.d?.a === 'ping') { emit('map.ping', m.d); return; }
        if (m.t === 'dm' && m.d?.a === 'ruf') navigator.vibrate?.([300, 120, 300, 120, 500]);
        if (m.t === 'drin' || (m.t === 'leitung' && m.da)) { fragt.current.clear(); net.current?.send({ t: 'an', d: { a: 'hallo' } }); }
        dispatch(m);
      },
    });
    return () => { net.current?.close(); net.current = null; };
  }, [drin, code, server, runde]);
  // ask for the pictures that are still missing
  useEffect(() => { const need = [...bilderIn(s.teile as Teile)].filter((i) => !hat.current.has(i) && !fragt.current.has(i)); if (need.length && s.leitung && net.current?.send({ t: 'an', d: { a: 'asset', ids: need } })) need.forEach((i) => fragt.current.add(i)); }, [s.teile, s.leitung]);

  const rein = () => { if (!name.trim()) return; write('hfc-spieler-name', name.trim()); setDrin(true); neu((n) => n + 1); };
  if (!drin || s.phase === 'ende' || (!s.teile.runde && s.phase !== 'drin' && s.phase !== 'getrennt' && s.phase !== 'verbindet')) return <Tuer code={code} name={name} setName={setName} rein={rein} grund={drin ? s.grund : undefined} />;
  if (!s.teile.runde) return <div className="rd-tuer"><form><Flame className="flamme" /><h1>{s.phase === 'drin' ? 'Du bist da' : 'Ich verbinde'}</h1><p>{s.phase === 'drin' ? (s.leitung ? 'Gleich siehst du deine Runde.' : 'Die Spielleitung ist noch nicht da. Lass die Seite einfach offen.') : 'Suche die Runde. Bist du im selben WLAN?'}</p></form></div>;
  return <Runde s={s} bitte={bitte} code={code} />;
}
function Tuer({ code, name, setName, rein, grund }: { code: string; name: string; setName: (v: string) => void; rein: () => void; grund?: string }) {
  const [c, setC] = useState(code);
  return <div className="rd-tuer"><form onSubmit={(e) => { e.preventDefault(); if (c !== code) navigate(`spieler/${c.trim().toUpperCase()}${location.hash.includes('?') ? `?${location.hash.split('?')[1]}` : ''}`); rein(); }}>
    <Flame className="flamme" aria-hidden /><h1>Komm an den Tisch</h1>
    {grund && <p className="rd-band schlecht" role="alert">{GRUND[grund] ?? 'Die Verbindung wurde beendet.'}</p>}
    <Field label="Dein Name"><input className="eingabe" autoComplete="given-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /></Field>
    <Field label="Code der Runde"><input className="eingabe" style={{ letterSpacing: '.3em', fontWeight: 700 }} maxLength={6} autoCapitalize="characters" autoComplete="off" value={c} onChange={(e) => setC(e.target.value.toUpperCase())} /></Field>
    <Button type="submit" variant="haupt" size="gross" disabled={!name.trim() || c.length !== 6}>Beitreten</Button>
  </form></div>;
}

type Tab = 'held' | 'karte' | 'wissen' | 'runde' | 'notizen';
function Runde({ s, bitte, code }: { s: SpielerState; bitte: Bitte; code: string }) {
  const t = s.teile, r = t.runde!, du = r.du, k = t.kampf, [tab, setTab] = useState<Tab>('held'), [teil, setTeil] = useState<Blattteil>('kampf'), [becher, setBecher] = useState(false), [bild, setBild] = useState<Bildziel | null>(null), [danach, setDanach] = useState<{ label: string; expr: string; schaden: string } | null>(null);
  const [zu, setZu] = useState(''), [rufZu, setRufZu] = useState(''), [zettelZu, setZettelZu] = useState(read('hfc-spieler-zettel')), [gelesen, setGelesen] = useState(Date.now());
  const chatNeu = tab !== 'runde' && (t.chat ?? []).some((m) => m.von !== du.id && m.at > gelesen), seen = useGesehen(code, t.wissen), stumm = s.phase !== 'drin' || !s.leitung;
  // back on the first page asks once more before it leaves the round
  const [raus, setRaus] = useState(false);
  useZurueck(!raus, () => setRaus(true)); useZurueck(tab !== 'held', () => setTab('held'));
  useEffect(() => { if (!raus) return; const x = setTimeout(() => setRaus(false), 3000); return () => clearTimeout(x); }, [raus]);
  useEffect(() => { if (tab === 'runde') setGelesen(Date.now()); }, [tab, t.chat]);
  // the pocket buzzes when it is your turn, also with the phone on the table
  useEffect(() => { if (k?.dran || k?.initiative) navigator.vibrate?.([160, 80, 160]); }, [k?.dran, k?.initiative]);
  const wurf: Wurfbitte = (expr, label, mode = 'normal', folge) => { bitte({ a: 'wurf', expr, label, mode }); setDanach(folge ? { label, expr: folge.expr, schaden: folge.label } : null); };
  const nein = s.nein && String(s.nein.at) !== zu ? s.nein : null;
  useEffect(() => { if (!nein) return; const x = setTimeout(() => setZu(String(nein.at)), 4000); return () => clearTimeout(x); }, [nein?.at]);
  // the answer to a picture reaches the player on every page
  const [neu, setNeu] = useState(''), antwort = t.portraet ? `${t.portraet.id}:${t.portraet.stand}` : '', vorher = useRef<string | null>(null);
  useEffect(() => { const war = vorher.current; vorher.current = antwort; if (!war || !t.portraet || war !== `${t.portraet.id}:offen`) return; setNeu(t.portraet.stand === 'ja' ? `Neues Bild für ${t.portraet.name}!` : 'Die Spielleitung nimmt dieses Bild nicht.'); const x = setTimeout(() => setNeu(''), 5000); return () => clearTimeout(x); }, [antwort]);
  const rate = t.buehne?.mode === 'raetsel' ? t.buehne.puzzle : undefined, offen = !!rate && !rate.solved, laden = t.buehne?.mode === 'laden' ? t.buehne.shop : undefined, spiel = t.buehne?.mode === 'spiel' ? t.buehne.game : undefined, dran = !!spiel?.me && spiel.turn.includes(spiel.me);
  const tabs: [Tab, string, any, boolean][] = [['held', 'Held', Hero, !!k?.dran && tab !== 'held'], ['karte', 'Bühne', MapIcon, (offen || !!laden || !!spiel) && tab !== 'karte'], ['wissen', 'Wissen', Book, seen.neu.size > 0], ['runde', 'Runde', Table, chatNeu || (!!r.umfrage?.offen && r.umfrage.meine === null)], ['notizen', 'Notizen', Note, false]];
  const d = t.bogen?.data, p = d?.maxHp ? Math.max(0, Math.min(1, d.hp / d.maxHp)) : 0;
  return <div className="rd-geraet">
    <header className="rd-kopf">{t.bogen && <button type="button" className="rd-gesichtsknopf" aria-label={`Porträt von ${t.bogen.name}`} onClick={() => setBild({ id: t.bogen!.id, name: t.bogen!.name })}><EntityImage entity={t.bogen} size={44} /></button>}<button type="button" className="rd-ich" onClick={() => { setTab('held'); setTeil('kampf'); }}><span><b>{t.bogen?.name ?? r.kampagne}</b>{d ? <small className="rd-tp"><i style={{ width: `${p * 100}%`, background: p > 0.5 ? 'var(--gut)' : p > 0.25 ? 'var(--gold)' : 'var(--blut)' }} /><em>{d.hp}/{d.maxHp}{d.tempHp ? ` +${d.tempHp}` : ''} TP</em></small> : <small>{du.name}</small>}</span></button>
      <IconButton icon={Dice} label="Würfel" onClick={() => setBecher(true)} /><IconButton icon={Hand} label="Melden" pressed={du.hand} onClick={() => bitte({ a: 'hand', an: !du.hand })} /><IconButton icon={Check} label="Bereit" pressed={du.bereit} onClick={() => bitte({ a: 'bereit', an: !du.bereit })} /></header>
    <div className="rd-baender">{nein ? <p className="rd-band schlecht" role="alert">{nein.text}</p> : neu ? <p className="rd-band gut" role="status">{neu}</p> : raus ? <p className="rd-band" role="status">Noch einmal Zurück verlässt die Runde.</p> : stumm ? <p className="rd-band">{s.phase !== 'drin' ? 'Verbindung weg. Ich hole sie zurück.' : 'Die Spielleitung ist kurz weg.'}</p> : null}
      {k ? <Zugband k={k} darf={du.rechte.kaempfen} bitte={bitte} />
      : offen && tab !== 'karte' ? <div className="rd-band ruft"><span>Vor euch: {rate.name}</span><Button size="klein" variant="haupt" onClick={() => setTab('karte')}>Mitlösen</Button></div>
      : spiel && !spiel.over && tab !== 'karte' ? <div className="rd-band ruft"><span>{dran ? `Du bist dran: ${infoOf(spiel.game as GameId).name}` : `In der Schänke: ${infoOf(spiel.game as GameId).name}`}</span><Button size="klein" variant="haupt" onClick={() => setTab('karte')}>{spiel.me ? 'Mitspielen' : 'Zusehen'}</Button></div>
      : laden && tab !== 'karte' ? <div className="rd-band ruft"><span>{laden.auction ? `Auktion: ${laden.auction.name}` : `Ihr seid im Laden: ${laden.name}`}</span><Button size="klein" variant="haupt" onClick={() => setTab('karte')}>{laden.auction ? 'Mitbieten' : 'Umsehen'}</Button></div> : null}</div>
    {tab === 'held' ? (t.bogen ? <Bogen key={t.bogen.id} e={t.bogen} teile={t} bitte={bitte} wurf={wurf} teil={teil} setTeil={setTeil} onBild={setBild} /> : <Wahl teile={t} bitte={bitte} />)
      : tab === 'karte' ? <Szene teile={t} bitte={bitte} /> : tab === 'wissen' ? <Wissen list={t.wissen ?? []} neu={seen.neu} gesehen={seen.merke} /> : tab === 'runde' ? <Tisch teile={t} bitte={bitte} /> : <Notizen code={code} darf={du.rechte.notizen} bitte={bitte} />}
    <nav className="rd-tasten" role="tablist">{tabs.map(([id, label, I, dot]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><I aria-hidden />{label}{dot && <i aria-label="neu" />}</button>)}</nav>
    <Ergebnis wuerfe={t.wuerfe} taten={t.taten} name={t.bogen?.name} danach={danach} wurf={wurf} stumm={!!spiel && tab === 'karte'} />
    {bild && <PortraetBlende ziel={{ ...bild, image: bild.id === t.bogen?.id ? t.bogen.image : t.gestalten?.begleiter.find((b) => b.id === bild.id)?.image }} teile={t} bitte={bitte} onClose={() => setBild(null)} />}
    {becher && <Becher wuerfe={t.wuerfe ?? []} wurf={wurf} darf={du.rechte.wuerfeln} onClose={() => setBecher(false)} />}
    {t.zettel && t.zettel.id !== zettelZu && <Blende title={t.zettel.blatt.name} onClose={() => { setZettelZu(t.zettel!.id); write('hfc-spieler-zettel', t.zettel!.id); }}><p style={{ marginBottom: 8 }}>Das liest nur du.</p><Schrift e={t.zettel.blatt} /></Blende>}
    {s.ruf && s.ruf.id !== rufZu && <div className="rd-ruf" role="alertdialog" aria-label={s.ruf.text}><Bell aria-hidden /><h1>{s.ruf.text}</h1><Button size="gross" variant="haupt" onClick={() => setRufZu(s.ruf!.id)}>Ich komme</Button></div>}
  </div>;
}
/** Whose turn it is, on every page. On one's own turn: what is left to do, and the button to hand on. */
function Zugband({ k, darf, bitte }: { k: TeilKampf; darf: boolean; bitte: Bitte }) {
  if (k.initiative) return <div className="rd-zug dran"><b>Es geht los!</b><Button variant="haupt" onClick={() => bitte({ a: 'initiative' })}>Initiative würfeln</Button></div>;
  if (!k.dran) return k.pause ? <p className="rd-zug">Der Kampf macht Pause.</p> : k.gleich ? <p className="rd-zug gleich"><b>Gleich bist du dran</b>{k.wer && <span>Jetzt: {k.wer}</span>}</p> : k.wer ? <p className="rd-zug"><span>Runde {k.runde}</span><b>{k.wer} ist dran</b></p> : null;
  return <div className="rd-zug dran"><b>Du bist dran</b>{darf && <Button variant="haupt" size="klein" onClick={() => bitte({ a: 'zugende' })}>Zug beenden</Button>}
    <div className="rd-vorrat" role="group" aria-label="In dieser Runde noch übrig">{([['aktion', 'Aktion'], ['bonus', 'Bonus'], ['reaktion', 'Reaktion']] as const).map(([id, name]) => <button key={id} type="button" disabled={!darf} aria-pressed={!k.used[id]} aria-label={`${name}: ${k.used[id] ? 'verbraucht' : 'noch da'}`} onClick={() => bitte({ a: 'vorrat', was: id, an: !k.used[id] })}>{name}</button>)}</div></div>;
}
function useGesehen(code: string, list?: Entity<any>[]) {
  const key = `hfc-spieler-gesehen-${code}`, [ids, setIds] = useState<string[] | null>(() => { try { return JSON.parse(read(key) || 'null'); } catch { return null; } });
  // what is there on the first visit is not news
  useEffect(() => { if (!ids && list) { const all = list.map((e) => e.id); setIds(all); write(key, JSON.stringify(all)); } }, [list, ids]);
  const neu = useMemo(() => new Set((ids ? list ?? [] : []).filter((e) => !ids!.includes(e.id)).map((e) => e.id)), [list, ids]);
  return { neu, merke: (id: Id) => { if (ids && !ids.includes(id)) { const n = [...ids, id]; setIds(n); write(key, JSON.stringify(n)); } } };
}
