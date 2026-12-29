import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, EntityImage, IconButton, kindInfo, Markdown, Meter, SearchInput, TextArea, TextInput, Toggle } from '@/ui';
import Book from '~icons/game-icons/open-book';
import Back from '~icons/lucide/chevron-left';
import Hand from '~icons/lucide/hand';
import Send from '~icons/lucide/send';
import { Blatt } from '../Buehne';
import type { Teile } from '../typen';
import { read, write } from './speicher';
import type { Bitte } from './teile';
import { useZurueck } from './zurueck';

export function Wissen({ list, neu, gesehen }: { list: Entity<any>[]; neu: Set<Id>; gesehen: (id: Id) => void }) {
  const [id, setId] = useState<Id | null>(null), [q, setQ] = useState(''), e = list.find((x) => x.id === id);
  useZurueck(!!e, () => setId(null));
  if (e) return <main className="rd-seite"><div><Button variant="geist" icon={Back} onClick={() => setId(null)}>Zurück</Button></div>{e.kind !== 'handout' && <><h1>{e.name}</h1>{e.image && <EntityImage entity={e} size="100%" style={{ height: 260 }} />}</>}<Inhalt e={e} /></main>;
  const hits = list.filter((x) => x.name.toLowerCase().includes(q.toLowerCase())), kinds = [...new Set(hits.map((x) => x.kind))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return <main className="rd-seite">{list.length > 6 && <SearchInput value={q} onChange={setQ} />}{!list.length && <div className="leer"><Book aria-hidden /><h3>Noch nichts entdeckt</h3><p>Hier sammeln sich Quests, Personen, Orte und Briefe, sobald ihr sie kennt.</p></div>}
    {kinds.map((k) => <section key={k} className="stapel" style={{ '--s': '6px' } as CSSProperties}><h2 className="rd-titel">{kindInfo(k).many}</h2>{hits.filter((x) => x.kind === k).slice(0, 60).map((x) => <button key={x.id} type="button" className="rd-knopfreihe" onClick={() => { gesehen(x.id); setId(x.id); }}><EntityImage entity={x} size={44} /><span style={{ flex: 1 }}><b>{x.name}</b><small>{x.summary ?? (k === 'npc' ? x.data.job : k === 'quest' ? STATUS[x.data.status] : '')}</small></span>{neu.has(x.id) && <Chip color="var(--glut)">Neu</Chip>}</button>)}</section>)}</main>;
}
const ORDER = ['quest', 'handout', 'npc', 'place', 'faction', 'note', 'session', 'lore', 'event', 'item', 'monster', 'tracker'], STATUS: Record<string, string> = { geruecht: 'Gerücht', offen: 'Offen', aktiv: 'Läuft', erledigt: 'Erledigt', gescheitert: 'Gescheitert' };
/** The prop, and its text once more in a size that can be read on a phone. Signs and invisible ink stay a riddle. */
export function Schrift({ e }: { e: Entity<any> }) {
  const d = e.data, klar = d.form !== 'buch' && (d.language ? d.translated : d.style !== 'geheim' || d.revealed);
  return <><div className="rd-lesen"><Blatt data={d} title={e.name} image={e.image} /></div>{klar && d.text?.trim() && <p className="rd-abschrift">{d.text}</p>}</>;
}
function Inhalt({ e }: { e: Entity<any> }): ReactNode {
  const d = e.data;
  return <>{e.kind === 'handout' && <Schrift e={e} />}{e.kind === 'quest' && <ul className="stapel" style={{ listStyle: 'none', padding: 0, margin: 0 }}>{(d.goals ?? []).map((g: any) => <li key={g.id} className="reihe" style={g.done ? { textDecoration: 'line-through' } : undefined}><i className={`rd-punkt ${g.done ? 'bereit' : 'da'}`} />{g.text}{g.optional ? ' (wenn ihr wollt)' : ''}</li>)}{!!d.reward?.gold && <li>Belohnung: {d.reward.gold} Gold</li>}{d.reward?.text && <li>Belohnung: {d.reward.text}</li>}</ul>}
    {e.kind === 'npc' && <p>{[d.job, d.species, d.age].filter(Boolean).join(', ')}</p>}{e.kind === 'tracker' && <><Meter value={d.value} max={d.max} label={e.name} /><p>{d.value} von {d.max}</p></>}{e.kind === 'session' && <Markdown text={d.recap} />}{e.kind === 'monster' && d.lore?.map((l: any, i: number) => <p key={i}>{l.text}</p>)}<Markdown text={e.body} /></>;
}
export function Tisch({ teile, bitte }: { teile: Partial<Teile>; bitte: Bitte }) {
  const r = teile.runde!, u = r.umfrage, chat = teile.chat ?? [], [text, setText] = useState(''), [geheim, setGeheim] = useState(false), ende = useRef<HTMLDivElement>(null), sum = (u?.ergebnis ?? []).reduce((a, b) => a + b, 0);
  useEffect(() => { ende.current?.scrollIntoView({ block: 'nearest' }); }, [chat.length]);
  return <main className="rd-seite rd-gespraech">
    {u && <section className="stapel"><h2 className="rd-titel">{u.frage}</h2>{u.optionen.map((o, i) => (u.offen ? <Button key={i} pressed={u.meine === i} onClick={() => bitte({ a: 'stimme', umfrage: u.id, wahl: i })}>{o}</Button> : <div key={i} className="rd-wahl"><span>{o}</span><b>{u.ergebnis?.[i]}</b><Meter value={u.ergebnis?.[i] ?? 0} max={Math.max(1, sum)} label={o} /></div>))}</section>}
    <section className="stapel" style={{ '--s': '6px' } as CSSProperties}><h2 className="rd-titel">Am Tisch</h2>{r.gruppe.map((g) => <div key={g.id} className="rd-mitspieler" data-da={g.online || undefined}><EntityImage entity={{ kind: 'character', name: g.figur ?? g.name, image: g.image ?? undefined }} size={46} /><span><b>{g.figur ?? g.name}</b><small>{[g.figur && g.name, !g.online ? 'gerade nicht da' : g.bereit ? 'bereit' : ''].filter(Boolean).join(', ')}</small></span>{g.hand && <Hand aria-label="meldet sich" width={22} height={22} />}<i className={`rd-punkt ${g.online ? (g.bereit ? 'bereit' : 'da') : ''}`} /></div>)}</section>
    <h2 className="rd-titel">Gespräch</h2><div className="rd-chat" style={{ maxHeight: 'none' }}>{chat.length ? chat.map((m) => <p key={m.id} className={`${m.von === r.du.id ? 'ich' : ''}${m.an ? ' privat' : ''}`}><small>{m.name}{m.an ? ', geheim' : ''}</small>{m.text}</p>) : <span className="leise">Noch still.</span>}<div ref={ende} /></div>
    <form className="rd-schreiben" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; bitte({ a: 'chat', text, an: geheim ? 'leitung' : undefined }); setText(''); }}><div className="reihe" style={{ flexWrap: 'nowrap' }}><input className="eingabe" aria-label="Nachricht" maxLength={500} placeholder={geheim ? 'Nur an die Spielleitung' : 'An alle'} value={text} onChange={(e) => setText(e.target.value)} /><IconButton icon={Send} variant="haupt" label="Senden" type="submit" /></div><Toggle checked={geheim} onChange={setGeheim}>Nur an die Spielleitung</Toggle></form>
  </main>;
}
export function Notizen({ code, darf, bitte }: { code: string; darf: boolean; bitte: Bitte }) {
  const key = `hfc-spieler-notiz-${code}`, [text, setText] = useState(read(key)), [titel, setTitel] = useState(''), [teil, setTeil] = useState(''), [da, setDa] = useState(false);
  return <main className="rd-seite"><h2 className="rd-titel">Nur für dich</h2><TextArea rows={10} value={text} aria-label="Meine Notizen" placeholder="Namen, Verdacht, Pläne …" onChange={(v) => { setText(v); write(key, v); }} /><p className="leise">Diese Notizen liegen nur auf diesem Gerät. Niemand sonst liest sie.</p>
    {darf && <><h2 className="rd-titel">Für die Gruppe</h2><TextInput wait={0} value={titel} onChange={(v) => { setTitel(v); setDa(false); }} aria-label="Überschrift" placeholder="Überschrift" /><TextArea rows={4} value={teil} aria-label="Notiz für alle" placeholder="Was sollen alle wissen?" onChange={setTeil} /><Button icon={Send} disabled={!teil.trim() && !titel.trim()} onClick={() => { bitte({ a: 'notiz', titel, text: teil }); setTitel(''); setTeil(''); setDa(true); }}>Mit allen teilen</Button>{da && <p role="status">Geschickt. Du findest den Eintrag unter Wissen.</p>}</>}</main>;
}
