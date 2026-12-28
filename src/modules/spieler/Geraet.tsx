import { speedText, wegText } from '@/modules/charaktere/gestaltRegeln';
import { type CSSProperties, type ReactNode, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { assetUrl, provideAsset } from '@/core/assets';
import { emit } from '@/core/bus';
import { navigate, useRoute } from '@/core/router';
import { ABILITIES, conditionName, CONDITIONS, damageName, signed, SKILLS } from '@/core/rules';
import type { CharacterData, Entity, Id } from '@/core/types';
import { Button, Chip, EntityImage, Field, IconButton, kindInfo, Markdown, Meter, Modal, NumberInput, SearchInput, Segmented, TextArea, TextInput, Toggle } from '@/ui';
import Bell from '~icons/game-icons/ringing-bell';
import Flame from '~icons/game-icons/fluffy-flame';
import Hero from '~icons/game-icons/visored-helm';
import MapIcon from '~icons/game-icons/treasure-map';
import Book from '~icons/game-icons/open-book';
import Table from '~icons/game-icons/round-table';
import Note from '~icons/game-icons/notebook';
import Back from '~icons/lucide/chevron-left';
import Check from '~icons/lucide/check';
import Hand from '~icons/lucide/hand';
import Send from '~icons/lucide/send';
import { Blatt, Buehne, MapView, GameBoard, PuzzleBoard, Theke, Wurf } from './Buehne';
import { inCopper } from '@/modules/handel/markt';
import { type GameId, infoOf } from '@/modules/raetsel/kneipe/regeln';
import type { Move } from '@/modules/raetsel/moves';
import { bilderIn, type Werte } from './projektion';
import { GRUND, type Leitung, reduceSpieler, Sammler, SPIELER_START, type SpielerState, verbinde, wsAddress } from './sync';
import type { Teile, Wunsch } from './typen';
import './spieler.css';

const read = (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode: works until the page closes */ } };
const token = (code: string) => { const k = `hfc-spieler-${code}`; let t = read(k); if (t.length < 16) { t = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join(''); write(k, t); } return t; };
type Bitte = (w: Wunsch) => void;

/** A player's own device. It knows only what the game master's browser sends, and asks for every change. */
export default function Geraet({ code }: { code: string }) {
  const { query } = useRoute(), server = query.get('server') ?? '';
  const [name, setName] = useState(read('hfc-spieler-name')), [drin, setDrin] = useState(!!read(`hfc-spieler-${code}`) && !!read('hfc-spieler-name'));
  const [s, dispatch] = useReducer((x: SpielerState, m: any) => reduceSpieler(x, m), SPIELER_START), net = useRef<Leitung | null>(null), [runde, neu] = useState(0);
  const bitte: Bitte = useCallback((w) => { if (!net.current?.send({ t: 'an', d: w })) dispatch({ t: 'dm', d: { a: 'nein', text: 'Gerade keine Verbindung. Versuch es gleich noch einmal.' } }); }, []);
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
  const t = s.teile, r = t.runde!, du = r.du, [tab, setTab] = useState<Tab>('held'), [zu, setZu] = useState(''), [rufZu, setRufZu] = useState(''), [zettelZu, setZettelZu] = useState(read('hfc-spieler-zettel')), [gelesen, setGelesen] = useState(Date.now());
  const chatNeu = tab !== 'runde' && (t.chat ?? []).some((m) => m.von !== du.id && m.at > gelesen), seen = useGesehen(code, t.wissen), stumm = s.phase !== 'drin' || !s.leitung;
  useEffect(() => { if (tab === 'runde') setGelesen(Date.now()); }, [tab, t.chat]);
  const nein = s.nein && String(s.nein.at) !== zu ? s.nein : null;
  useEffect(() => { if (!nein) return; const x = setTimeout(() => setZu(String(nein.at)), 4000); return () => clearTimeout(x); }, [nein?.at]);
  const rate = t.buehne?.mode === 'raetsel' ? t.buehne.puzzle : undefined, offen = !!rate && !rate.solved, laden = t.buehne?.mode === 'laden' ? t.buehne.shop : undefined, spiel = t.buehne?.mode === 'spiel' ? t.buehne.game : undefined, dran = !!spiel?.me && spiel.turn.includes(spiel.me);
  const tabs: [Tab, string, any, boolean][] = [['held', 'Held', Hero, false], ['karte', 'Bühne', MapIcon, (offen || !!laden || !!spiel) && tab !== 'karte'], ['wissen', 'Wissen', Book, seen.neu.size > 0], ['runde', 'Runde', Table, chatNeu || (!!r.umfrage?.offen && r.umfrage.meine === null)], ['notizen', 'Notizen', Note, false]];
  return <div className="rd-geraet">
    <header className="rd-kopf"><div><b>{r.kampagne}</b><small><i className={`rd-punkt ${stumm ? '' : du.bereit ? 'bereit' : 'da'}`} />{du.name}</small></div>
      <Button size="klein" icon={Hand} pressed={du.hand} onClick={() => bitte({ a: 'hand', an: !du.hand })}>{du.hand ? 'Gemeldet' : 'Melden'}</Button><Button size="klein" icon={Check} pressed={du.bereit} onClick={() => bitte({ a: 'bereit', an: !du.bereit })}>Bereit</Button></header>
    {nein ? <p className="rd-band schlecht" role="alert">{nein.text}</p> : stumm ? <p className="rd-band">{s.phase !== 'drin' ? 'Verbindung weg. Ich hole sie zurück.' : 'Die Spielleitung ist kurz weg.'}</p>
      : offen && tab !== 'karte' ? <div className="rd-band ruft"><span>Vor euch: {rate.name}</span><Button size="klein" variant="haupt" onClick={() => setTab('karte')}>Mitlösen</Button></div>
      : spiel && !spiel.over && tab !== 'karte' ? <div className="rd-band ruft"><span>{dran ? `Du bist dran: ${infoOf(spiel.game as GameId).name}` : `In der Schänke: ${infoOf(spiel.game as GameId).name}`}</span><Button size="klein" variant="haupt" onClick={() => setTab('karte')}>{spiel.me ? 'Mitspielen' : 'Zusehen'}</Button></div>
      : laden && tab !== 'karte' ? <div className="rd-band ruft"><span>{laden.auction ? `Auktion: ${laden.auction.name}` : `Ihr seid im Laden: ${laden.name}`}</span><Button size="klein" variant="haupt" onClick={() => setTab('karte')}>{laden.auction ? 'Mitbieten' : 'Umsehen'}</Button></div> : null}
    {tab === 'held' ? (t.bogen ? <Bogen key={t.bogen.id} e={t.bogen} teile={t} bitte={bitte} /> : <Wahl teile={t} bitte={bitte} />)
      : tab === 'karte' ? <Szene teile={t} bitte={bitte} /> : tab === 'wissen' ? <Wissen list={t.wissen ?? []} neu={seen.neu} gesehen={seen.merke} /> : tab === 'runde' ? <Tisch teile={t} bitte={bitte} /> : <Notizen code={code} darf={du.rechte.notizen} bitte={bitte} />}
    <nav className="rd-tasten" role="tablist">{tabs.map(([id, label, I, dot]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><I aria-hidden />{label}{dot && <i aria-label="neu" />}</button>)}</nav>
    {t.wuerfe?.[0] && (tab !== 'karte' || rate) && <div style={{ position: 'fixed', left: 0, right: 0, bottom: 74, height: 340, containerType: 'size', pointerEvents: 'none' } as CSSProperties}><Wurf roll={t.wuerfe[0]} /></div>}
    {t.zettel && t.zettel.id !== zettelZu && <Modal title={t.zettel.blatt.name} onClose={() => { setZettelZu(t.zettel!.id); write('hfc-spieler-zettel', t.zettel!.id); }}><p style={{ marginBottom: 8 }}>Das liest nur du.</p><Schrift e={t.zettel.blatt} /></Modal>}
    {s.ruf && s.ruf.id !== rufZu && <div className="rd-ruf" role="alertdialog" aria-label={s.ruf.text}><Bell aria-hidden /><h1>{s.ruf.text}</h1><Button size="gross" variant="haupt" onClick={() => setRufZu(s.ruf!.id)}>Ich komme</Button></div>}
  </div>;
}
function useGesehen(code: string, list?: Entity<any>[]) {
  const key = `hfc-spieler-gesehen-${code}`, [ids, setIds] = useState<string[] | null>(() => { try { return JSON.parse(read(key) || 'null'); } catch { return null; } });
  // what is there on the first visit is not news
  useEffect(() => { if (!ids && list) { const all = list.map((e) => e.id); setIds(all); write(key, JSON.stringify(all)); } }, [list, ids]);
  const neu = useMemo(() => new Set((ids ? list ?? [] : []).filter((e) => !ids!.includes(e.id)).map((e) => e.id)), [list, ids]);
  return { neu, merke: (id: Id) => { if (ids && !ids.includes(id)) { const n = [...ids, id]; setIds(n); write(key, JSON.stringify(n)); } } };
}

// ------------------------------------------------------------------ hero
function Wahl({ teile, bitte }: { teile: Partial<Teile>; bitte: Bitte }) {
  const { frei, freieWahl } = teile.runde!;
  return <main className="rd-seite"><h1>Wen spielst du?</h1>{frei.length ? frei.map((c) => <button key={c.id} type="button" className="rd-knopfreihe" onClick={() => bitte({ a: 'figur', characterId: c.id })}><EntityImage entity={{ kind: 'character', name: c.name, image: c.image ?? undefined }} size={58} /><span style={{ flex: 1 }}><b>{c.name}</b><small>{c.text}</small></span></button>)
    : <p>{freieWahl ? 'Gerade ist keine Figur frei. Deine Spielleitung kann eine anlegen oder dir eine geben.' : 'Deine Spielleitung gibt dir gleich deine Figur.'}</p>}</main>;
}
function Perlen({ max, used, onChange, label }: { max: number; used: number; onChange: (used: number) => void; label: string }) {
  return <div className="rd-perlen" role="group" aria-label={`${label}: ${max - used} von ${max} übrig`}>{Array.from({ length: max }, (_, i) => { const left = i < max - used; return <button key={i} type="button" className={left ? '' : 'weg'} aria-label={left ? `${label} verbrauchen` : `${label} zurückholen`} onClick={() => onChange(left ? used + 1 : used - 1)} />; })}</div>;
}
function Bogen({ e, teile, bitte }: { e: Entity<'character'>; teile: Partial<Teile>; bitte: Bitte }) {
  const d = e.data as CharacterData & { werte: Werte | null }, w = d.werte, r = teile.runde!.du.rechte, [n, setN] = useState(1), [mode, setMode] = useState<'normal' | 'vorteil' | 'nachteil'>('normal'), [zustand, setZustand] = useState(false), [alle, setAlle] = useState(false);
  const wurf = (expr: string, label: string, m = mode) => { bitte({ a: 'wurf', expr, label, mode: m }); setMode('normal'); }, d20 = (bonus: number, label: string) => wurf(`1d20${bonus + (w?.d20 ?? 0) ? signed(bonus + (w?.d20 ?? 0)).replace('−', '-') : ''}`, label);
  const p = d.maxHp ? d.hp / d.maxHp : 0, bogen = (x: Extract<Wunsch, { a: 'bogen' }>['d']) => bitte({ a: 'bogen', d: x });
  const skills = SKILLS.map((k) => ({ ...k, ...(w?.skills[k.id] ?? { value: 0, prof: 0 }) })).sort((a, b) => b.prof - a.prof || b.value - a.value);
  return <main className="rd-seite">
    <div className="rd-held"><EntityImage entity={e} /><div><h1>{e.name}</h1><p>{[d.species, d.classes.map((c) => `${c.name} ${c.level}`).join(', ')].filter(Boolean).join(', ')}</p>{d.inspiration && <Button size="klein" disabled={!r.bogen} onClick={() => bogen({ inspirationWeg: true })}>Inspiration einsetzen</Button>}</div></div>
    <section className="rd-leben" aria-label="Trefferpunkte" style={{ '--p': `${Math.min(1, p) * 100}%`, '--f': p > 0.5 ? 'var(--gut)' : p > 0.25 ? 'var(--gold)' : 'var(--blut)' } as CSSProperties}>
      <Button variant="gefahr" disabled={!r.bogen} aria-label={`${n} Schaden`} onClick={() => { bogen({ schaden: n }); setN(1); }}>−</Button><div><strong>{d.hp}</strong><small>von {d.maxHp} Trefferpunkten{d.tempHp ? `, dazu ${d.tempHp} temporäre` : ''}</small></div><Button disabled={!r.bogen} aria-label={`${n} Heilung`} onClick={() => { bogen({ heilung: n }); setN(1); }}>+</Button>
      {r.bogen && <div className="betrag"><span>Wie viel?</span><NumberInput label="Betrag" value={n} min={1} max={999} onChange={setN} /></div>}</section>
    {d.hp <= 0 && <section className="geheim"><h3>Todesrettung</h3><div className="reihe"><span>Erfolge {d.deathSaves.success} von 3, Fehlschläge {d.deathSaves.fail} von 3</span><Button size="klein" onClick={() => wurf('1d20', 'Todesrettung')}>Würfeln</Button><Button size="klein" disabled={!r.bogen} onClick={() => bogen({ tod: { ...d.deathSaves, success: Math.min(3, d.deathSaves.success + 1) } })}>Erfolg</Button><Button size="klein" disabled={!r.bogen} onClick={() => bogen({ tod: { ...d.deathSaves, fail: Math.min(3, d.deathSaves.fail + 1) } })}>Fehlschlag</Button></div></section>}
    <div className="reihe">{d.conditions.map((c) => <Chip key={c.id} color={CONDITIONS.find((x) => x.id === c.id)?.color} title={CONDITIONS.find((x) => x.id === c.id)?.short} onRemove={r.bogen ? () => bogen({ zustand: { id: c.id, an: false } }) : undefined}>{conditionName(c.id)}</Chip>)}{d.concentration && <Chip onRemove={r.bogen ? () => bogen({ konzentration: null }) : undefined}>Konzentration: {d.concentration}</Chip>}{r.bogen && <Button size="klein" variant="geist" onClick={() => setZustand(true)}>Zustand eintragen</Button>}</div>
    {d.gestalt && <section className="rd-gestalt"><EntityImage entity={{ kind: 'monster', name: d.gestalt.name, image: d.gestalt.image ?? undefined }} size={64} /><div><small>Du bist gerade</small><b>{d.gestalt.name}</b><span>{d.gestalt.tp === 'tausch' ? `Darunter warten ${d.gestalt.eigen.hp} von ${d.gestalt.eigen.maxHp} eigenen TP.` : d.gestalt.tp === 'puffer' ? 'Endet mit dem letzten temporären TP.' : 'Deine eigenen TP zählen weiter.'}</span></div><Button size="klein" disabled={!r.bogen} onClick={() => bitte({ a: 'gestalt', id: null })}>Zurück</Button></section>}
    {w && <>
      <div className="rd-zahlen"><div><b>{w.ac}</b><small>Rüstung</small></div><div><b>{String(w.speed).replace('.', ',')} m</b><small>{speedText(w) || 'Tempo'}</small></div><div><b>{w.passive}</b><small>Passiv</small></div><div><b>{signed(w.pb)}</b><small>Übung</small></div></div>
      <Segmented label="Nächster Wurf" value={mode} onChange={setMode} options={[{ value: 'normal', label: 'Normal' }, { value: 'vorteil', label: 'Vorteil' }, { value: 'nachteil', label: 'Nachteil' }]} />
      <div className="rd-werte">{ABILITIES.map((a) => <button key={a.id} type="button" disabled={!r.wuerfeln} aria-label={`${a.name} würfeln`} onClick={() => d20(w.mods[a.id], a.name)}><small>{a.short}</small><b>{signed(w.mods[a.id])}</b></button>)}</div>
      <button type="button" className="rd-knopfreihe" disabled={!r.wuerfeln} onClick={() => d20(w.initiative, 'Initiative')}><b>Initiative</b><em>{signed(w.initiative)}</em></button>
      {!!w.attacks.length && <><h2 className="rd-titel">Angriffe</h2>{w.attacks.map((a) => <div key={a.id} className="reihe" style={{ flexWrap: 'nowrap' }}><button type="button" className="rd-knopfreihe" disabled={!r.wuerfeln} onClick={() => d20(a.bonus, a.name)}><span><b>{a.name}</b><small>{[a.type && damageName(a.type as any), a.range, a.note].filter(Boolean).join(', ')}</small></span><em>{signed(a.bonus)}</em></button><Button disabled={!r.wuerfeln} style={{ minHeight: 56 }} onClick={() => wurf(a.damage, `${a.name}, Schaden`, 'normal')}>{a.damage.replace(/d/g, 'W')}</Button></div>)}</>}
      <h2 className="rd-titel">Fertigkeiten</h2><div className="rd-zwei">{skills.slice(0, alle ? 18 : 6).map((k) => <button key={k.id} type="button" className="rd-knopfreihe" disabled={!r.wuerfeln} onClick={() => d20(k.value, k.name)}><b>{k.name}</b><em>{signed(k.value)}</em></button>)}</div>{!alle && <Button variant="geist" onClick={() => setAlle(true)}>Alle 18 zeigen</Button>}
      <h2 className="rd-titel">Rettungswürfe</h2><div className="rd-werte">{ABILITIES.map((a) => <button key={a.id} type="button" disabled={!r.wuerfeln} aria-label={`Rettungswurf ${a.name}`} onClick={() => d20(w.saves[a.id].value, `Rettungswurf ${a.name}`)}><small>{a.short}</small><b>{signed(w.saves[a.id].value)}</b></button>)}</div>
      {!!w.slots.length && <><h2 className="rd-titel">Zauberplätze{w.casting[0] ? `, SG ${w.casting[0].dc}` : ''}</h2>{w.slots.map((x) => <div key={x.level} className="reihe"><b style={{ width: 70 }}>Grad {x.level}</b><Perlen label={`Platz Grad ${x.level}`} max={x.max} used={d.slotsUsed[x.level] ?? 0} onChange={(used) => bogen({ platz: { stufe: x.level, used } })} /></div>)}</>}
    </>}
    <Gefolge teile={teile} bitte={bitte} wurf={wurf} />
    {!!d.resources.length && <><h2 className="rd-titel">Kräfte</h2>{d.resources.map((x) => <div key={x.id} className="stapel" style={{ '--s': '5px' } as CSSProperties}><b>{x.name}</b>{x.max <= 10 ? <Perlen label={x.name} max={x.max} used={x.used} onChange={(used) => bogen({ ressource: { id: x.id, used } })} /> : <span className="reihe"><NumberInput label={x.name} min={0} max={x.max} value={x.max - x.used} onChange={(v) => bogen({ ressource: { id: x.id, used: x.max - v } })} /> von {x.max}</span>}</div>)}</>}
    {!!d.spells?.length && <><h2 className="rd-titel">Zauber</h2><div className="reihe">{[...d.spells].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'de')).map((x) => <Chip key={x.name}>{x.level ? `${x.level}. ` : ''}{x.name}</Chip>)}</div></>}
    {!!d.features?.length && <><h2 className="rd-titel">Fähigkeiten</h2>{d.features.map((x, i) => <details key={i} className="rd-knopfreihe" style={{ display: 'block' }}><summary><b>{x.name}</b></summary><Markdown text={x.text} /></details>)}</>}
    {!!d.inventory?.length && <><h2 className="rd-titel">Gepäck</h2><div className="reihe">{d.inventory.map((x) => <Chip key={x.id}>{x.qty > 1 ? `${x.qty} ` : ''}{x.name}</Chip>)}</div><p>{d.coins.gm} Gold, {d.coins.sm} Silber, {d.coins.km} Kupfer</p></>}
    {teile.runde!.freieWahl && <Button variant="geist" onClick={() => bitte({ a: 'figur', characterId: null })}>Andere Figur wählen</Button>}
    {zustand && <Modal title="Zustand eintragen" onClose={() => setZustand(false)}><div className="stapel">{CONDITIONS.map((c) => <button key={c.id} type="button" className="rd-knopfreihe" onClick={() => { bogen({ zustand: { id: c.id, an: true } }); setZustand(false); }}><span><b>{c.name}</b><small>{c.short}</small></span></button>)}</div></Modal>}
  </main>;
}

/** Shapes to choose from, and everybody who follows the hero. */
function Gefolge({ teile, bitte, wurf }: { teile: Partial<Teile>; bitte: Bitte; wurf: (expr: string, label: string, m?: 'normal') => void }) {
  const g = teile.gestalten, r = teile.runde!.du.rechte, [form, setForm] = useState<string | null>(null);
  if (!g) return null;
  const wahl = g.formen.find((f) => f.id === form);
  return <>
    {!!g.formen.length && !teile.bogen?.data.gestalt && <><h2 className="rd-titel">Wilde Gestalt</h2><p>{g.frei > 0 ? `Noch ${g.frei} ${g.frei === 1 ? 'Verwandlung' : 'Verwandlungen'} übrig.` : 'Gerade keine Verwandlung übrig. Raste, dann geht es wieder.'}</p>
      <div className="rd-formen">{g.formen.map((f) => <button key={f.id} type="button" disabled={!r.bogen || g.frei <= 0} onClick={() => setForm(f.id)}><EntityImage entity={{ kind: 'monster', name: f.name, image: f.image ?? undefined }} size={54} /><b>{f.name}</b><small>{f.text}</small></button>)}</div></>}
    {!!g.begleiter.length && <><h2 className="rd-titel">An deiner Seite</h2>{g.begleiter.map((b) => <section key={b.id} className={`rd-begleiter${b.hp <= 0 ? ' weg' : ''}`}>
      <header><EntityImage entity={{ kind: 'monster', name: b.name, image: b.image ?? undefined }} size={54} /><div><b>{b.name}</b><small>{[b.art, `RK ${b.ac}`, wegText(b.speed)].join(', ')}</small></div><span className="rd-btp">{b.art !== 'Beschworen' && <Button size="klein" disabled={!r.bogen} aria-label={`${b.name}: 1 Schaden`} onClick={() => bitte({ a: 'begleiter', id: b.id, schaden: 1 })}>−</Button>}<b>{b.hp}/{b.maxHp}</b>{b.art !== 'Beschworen' && <Button size="klein" disabled={!r.bogen} aria-label={`${b.name}: 1 Heilung`} onClick={() => bitte({ a: 'begleiter', id: b.id, heilung: 1 })}>+</Button>}</span></header>
      {b.attacks.filter((a) => a.attack).map((a) => <div key={a.name} className="reihe" style={{ flexWrap: 'nowrap' }}><button type="button" className="rd-knopfreihe" disabled={!r.wuerfeln} onClick={() => wurf(`1d20${signed(a.attack!.bonus).replace('−', '-')}`, `${b.name}: ${a.name}`)}><b>{a.name}</b><em>{signed(a.attack!.bonus)}</em></button>{a.damage?.[0] && <Button disabled={!r.wuerfeln} style={{ minHeight: 48 }} onClick={() => wurf(a.damage![0].dice, `${b.name}: ${a.name}, Schaden`, 'normal')}>{a.damage[0].dice.replace(/d/g, 'W')}</Button>}</div>)}
      {b.traits.map((t) => <details key={t.name}><summary>{t.name}</summary><p>{t.text}</p></details>)}
    </section>)}</>}
    {wahl && <Modal title={`${wahl.name} werden?`} onClose={() => setForm(null)} footer={<Button variant="haupt" size="gross" onClick={() => { bitte({ a: 'gestalt', id: wahl.id }); setForm(null); }}>Verwandeln</Button>}><p>{wahl.text}. Das kostet eine deiner {g.frei} Verwandlungen.</p></Modal>}
  </>;
}

// ------------------------------------------------------------------ stage, knowledge, round, notes
/** Pictures arrive over the network a moment after the map does. */
const laden = async (id: Id) => { for (let i = 0; i < 80; i++) { const u = await assetUrl(id); if (u) return u; await new Promise((r) => setTimeout(r, 250)); } return undefined; };
function Szene({ teile, bitte }: { teile: Partial<Teile>; bitte: Bitte }) {
  const v = teile.buehne, k = teile.karte, cid = teile.runde!.du.characterId, table = useRef<any>(null);
  // a move that was refused comes back as the same data in a new object, so the figure jumps back
  const data = useMemo(() => k?.karte.data, [k]), max = k?.zug?.max ?? 0, folge = k?.zuege ?? [], weit = Math.max(max, ...folge.map((z) => z.max)), jede = Object.fromEntries([...(k?.zug ? [k.zug] : []), ...folge].map((z) => [z.tokenId, z.max])), jedeKey = JSON.stringify(jede), combat = v?.combat, unit = data?.grid.unit || 1.5;
  useEffect(() => { table.current?.setSpeed(max, jede); }, [max, jedeKey]);
  if (!v) return null;
  if (v.mode === 'raetsel' && v.puzzle && PuzzleBoard) {
    const p = v.puzzle, darf = teile.runde!.du.rechte.raetseln;
    return <main className="rd-seite"><header className="rd-ratekopf"><h1>{p.name}</h1>{p.intro && !p.solved && <p>{p.intro}</p>}{!darf && !p.solved && <p className="rd-zuschauen">Du schaust gerade zu. Sag den anderen, was dir auffällt.</p>}</header>
      <Suspense fallback={null}><PuzzleBoard key={p.id} puzzle={p} move={darf ? (zug: Move) => bitte({ a: 'raetsel', id: p.id, zug }) : undefined} /></Suspense></main>;
  }
  if (v.mode === 'spiel' && v.game && GameBoard) {
    const g = v.game, darf = teile.runde!.du.rechte.spielen;
    return <main className="rd-seite rd-schaenke">{!darf && g.me && !g.over && <p className="rd-zuschauen">Gerade spielt die Spielleitung für dich.</p>}<Suspense fallback={null}><GameBoard key={g.id} view={g} rules move={darf && g.me ? (zug: unknown) => bitte({ a: 'spiel', id: g.id, zug }) : undefined} /></Suspense></main>;
  }
  if (v.mode === 'laden' && v.shop && Theke) {
    const darf = teile.runde!.du.rechte.handeln && !!cid, id = v.shop.id, geld = teile.bogen ? inCopper(teile.bogen.data.coins) / 100 : undefined;
    return <main className="rd-seite"><Suspense fallback={null}><Theke shop={v.shop} heroId={cid} money={geld} onWish={darf ? (ware: Id) => bitte({ a: 'kauf', id, ware }) : undefined} onBid={darf ? (betrag: number) => bitte({ a: 'gebot', id, betrag }) : undefined} /></Suspense>{!darf && <p className="rd-zuschauen">{cid ? 'Du schaust dich gerade nur um.' : 'Wähle zuerst deine Figur, dann kannst du einkaufen.'}</p>}</main>;
  }
  if (v.mode !== 'karte' || !k || !data || !MapView) return <main className="rd-seite voll"><Buehne view={v} /></main>;
  return <main className="rd-seite voll"><Buehne view={v} karte={<Suspense fallback={null}><MapView key={k.id} mapId={k.id} role="spieler" characterId={weit > 0 ? cid : null} data={data} loadAsset={laden} camera={null} interactive activeTokenId={combat?.order.find((c) => c.active)?.tokenId ?? null}
      onTokenMove={(tokenId: Id, x: number, y: number) => bitte({ a: 'zug', mapId: k.id, tokenId, x, y })} events={{ ping: (x: number, y: number) => bitte({ a: 'ping', mapId: k.id, x, y }) }} onReady={(t: any) => { table.current = t; t?.setSpeed(max, jede); }} /></Suspense>} />
    {(k.zug || weit > 0) && <p className="rd-kartenfuss">{max <= 0 && weit > 0 ? `Zieh ${folge.filter((z) => z.max > 0).map((z) => data.tokens.find((t) => t.id === z.tokenId)?.name).filter(Boolean).slice(0, 3).join(', ')}` : max > 0 ? `Zieh deine Figur, bis zu ${String(max * unit).replace('.', ',')} m` : k.zug?.grund}</p>}
  </main>;
}
function Wissen({ list, neu, gesehen }: { list: Entity<any>[]; neu: Set<Id>; gesehen: (id: Id) => void }) {
  const [id, setId] = useState<Id | null>(null), [q, setQ] = useState(''), e = list.find((x) => x.id === id);
  if (e) return <main className="rd-seite"><div><Button variant="geist" icon={Back} onClick={() => setId(null)}>Zurück</Button></div>{e.kind !== 'handout' && <><h1>{e.name}</h1>{e.image && <EntityImage entity={e} size="100%" style={{ height: 260 }} />}</>}<Inhalt e={e} /></main>;
  const hits = list.filter((x) => x.name.toLowerCase().includes(q.toLowerCase())), kinds = [...new Set(hits.map((x) => x.kind))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return <main className="rd-seite">{list.length > 6 && <SearchInput value={q} onChange={setQ} />}{!list.length && <div className="leer"><Book aria-hidden /><h3>Noch nichts entdeckt</h3><p>Hier sammeln sich Quests, Personen, Orte und Briefe, sobald ihr sie kennt.</p></div>}
    {kinds.map((k) => <section key={k} className="stapel" style={{ '--s': '6px' } as CSSProperties}><h2 className="rd-titel">{kindInfo(k).many}</h2>{hits.filter((x) => x.kind === k).slice(0, 60).map((x) => <button key={x.id} type="button" className="rd-knopfreihe" onClick={() => { gesehen(x.id); setId(x.id); }}><EntityImage entity={x} size={44} /><span style={{ flex: 1 }}><b>{x.name}</b><small>{x.summary ?? (k === 'npc' ? x.data.job : k === 'quest' ? STATUS[x.data.status] : '')}</small></span>{neu.has(x.id) && <Chip color="var(--glut)">Neu</Chip>}</button>)}</section>)}</main>;
}
const ORDER = ['quest', 'handout', 'npc', 'place', 'faction', 'note', 'session', 'lore', 'event', 'item', 'monster', 'tracker'], STATUS: Record<string, string> = { geruecht: 'Gerücht', offen: 'Offen', aktiv: 'Läuft', erledigt: 'Erledigt', gescheitert: 'Gescheitert' };
/** The prop, and its text once more in a size that can be read on a phone. Signs and invisible ink stay a riddle. */
function Schrift({ e }: { e: Entity<any> }) {
  const d = e.data, klar = d.form !== 'buch' && (d.language ? d.translated : d.style !== 'geheim' || d.revealed);
  return <><div className="rd-lesen"><Blatt data={d} title={e.name} image={e.image} /></div>{klar && d.text?.trim() && <p className="rd-abschrift">{d.text}</p>}</>;
}
function Inhalt({ e }: { e: Entity<any> }): ReactNode {
  const d = e.data;
  return <>{e.kind === 'handout' && <Schrift e={e} />}{e.kind === 'quest' && <ul className="stapel" style={{ listStyle: 'none', padding: 0, margin: 0 }}>{(d.goals ?? []).map((g: any) => <li key={g.id} className="reihe" style={g.done ? { textDecoration: 'line-through' } : undefined}><i className={`rd-punkt ${g.done ? 'bereit' : 'da'}`} />{g.text}{g.optional ? ' (wenn ihr wollt)' : ''}</li>)}{!!d.reward?.gold && <li>Belohnung: {d.reward.gold} Gold</li>}{d.reward?.text && <li>Belohnung: {d.reward.text}</li>}</ul>}
    {e.kind === 'npc' && <p>{[d.job, d.species, d.age].filter(Boolean).join(', ')}</p>}{e.kind === 'tracker' && <><Meter value={d.value} max={d.max} label={e.name} /><p>{d.value} von {d.max}</p></>}{e.kind === 'session' && <Markdown text={d.recap} />}{e.kind === 'monster' && d.lore?.map((l: any, i: number) => <p key={i}>{l.text}</p>)}<Markdown text={e.body} /></>;
}
function Tisch({ teile, bitte }: { teile: Partial<Teile>; bitte: Bitte }) {
  const r = teile.runde!, u = r.umfrage, chat = teile.chat ?? [], [text, setText] = useState(''), [geheim, setGeheim] = useState(false), sum = (u?.ergebnis ?? []).reduce((a, b) => a + b, 0);
  return <main className="rd-seite">
    {u && <section className="stapel"><h2 className="rd-titel">{u.frage}</h2>{u.optionen.map((o, i) => (u.offen ? <Button key={i} pressed={u.meine === i} onClick={() => bitte({ a: 'stimme', umfrage: u.id, wahl: i })}>{o}</Button> : <div key={i} className="rd-wahl"><span>{o}</span><b>{u.ergebnis?.[i]}</b><Meter value={u.ergebnis?.[i] ?? 0} max={Math.max(1, sum)} label={o} /></div>))}</section>}
    <section className="stapel" style={{ '--s': '6px' } as CSSProperties}><h2 className="rd-titel">Am Tisch</h2>{r.gruppe.map((g) => <div key={g.id} className="reihe"><i className={`rd-punkt ${g.online ? (g.bereit ? 'bereit' : 'da') : ''}`} /><b>{g.name}</b><span>{g.figur}</span>{g.hand && <Hand aria-label="meldet sich" width={19} height={19} />}</div>)}</section>
    <h2 className="rd-titel">Gespräch</h2><div className="rd-chat" style={{ maxHeight: 'none' }}>{chat.length ? chat.map((m) => <p key={m.id} className={`${m.von === r.du.id ? 'ich' : ''}${m.an ? ' privat' : ''}`}><small>{m.name}{m.an ? ', geheim' : ''}</small>{m.text}</p>) : <span className="leise">Noch still.</span>}</div>
    <form className="stapel" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; bitte({ a: 'chat', text, an: geheim ? 'leitung' : undefined }); setText(''); }}><div className="reihe" style={{ flexWrap: 'nowrap' }}><input className="eingabe" aria-label="Nachricht" maxLength={500} placeholder={geheim ? 'Nur an die Spielleitung' : 'An alle'} value={text} onChange={(e) => setText(e.target.value)} /><IconButton icon={Send} label="Senden" type="submit" /></div><Toggle checked={geheim} onChange={setGeheim}>Nur an die Spielleitung</Toggle></form>
  </main>;
}
function Notizen({ code, darf, bitte }: { code: string; darf: boolean; bitte: Bitte }) {
  const key = `hfc-spieler-notiz-${code}`, [text, setText] = useState(read(key)), [titel, setTitel] = useState(''), [teil, setTeil] = useState(''), [da, setDa] = useState(false);
  return <main className="rd-seite"><h2 className="rd-titel">Nur für dich</h2><TextArea rows={10} value={text} aria-label="Meine Notizen" placeholder="Namen, Verdacht, Pläne …" onChange={(v) => { setText(v); write(key, v); }} /><p className="leise">Diese Notizen liegen nur auf diesem Gerät. Niemand sonst liest sie.</p>
    {darf && <><h2 className="rd-titel">Für die Gruppe</h2><TextInput wait={0} value={titel} onChange={(v) => { setTitel(v); setDa(false); }} aria-label="Überschrift" placeholder="Überschrift" /><TextArea rows={4} value={teil} aria-label="Notiz für alle" placeholder="Was sollen alle wissen?" onChange={setTeil} /><Button icon={Send} disabled={!teil.trim() && !titel.trim()} onClick={() => { bitte({ a: 'notiz', titel, text: teil }); setTitel(''); setTeil(''); setDa(true); }}>Mit allen teilen</Button>{da && <p role="status">Geschickt. Du findest den Eintrag unter Wissen.</p>}</>}</main>;
}
