import { useLiveQuery } from 'dexie-react-hooks';
import { type ChangeEvent, type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { db } from '@/core/db';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { cutSquare, ownPicture } from '@/core/portrait';
import { entityHref } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, EntityImage, EntityPicker, Field, IconButton, kindInfo, LinkButton, Meter, Modal, Page, PageHead, PictureCut, Slider, TextInput, Toggle } from '@/ui';
import Faces from '~icons/lucide/scan-face';
import DropIcon from '~icons/lucide/images';
import FolderUp from '~icons/lucide/folder-up';
import Upload from '~icons/lucide/upload';
import UserPlus from '~icons/lucide/user-plus';
import Close from '~icons/lucide/x';
import Check from '~icons/lucide/check';
import CopyIcon from '~icons/lucide/copy';
import Undo from '~icons/lucide/undo-2';
import Crop from '~icons/lucide/crop';
import { type Found, fromDrop, fromInput } from './files';
import { addPictures, assign, type Bild, clearAll, drop, hasOwn, KINDS, ready, recut, rematch, setAlso, setNew, setTarget, startNew, stop, tick, useStapel } from './stapel';
import { fileNameFor } from './zuordnen';

const WAS: Record<string, string> = { character: 'Charakter', npc: 'Person', monster: 'Bestie' };
const count = (n: number, one: string, many: string) => (n === 1 ? one : `${n} ${many}`);

/** Many portraits at once: the name of the file says whom it shows, the game master has the last word. */
export function Portraits() {
  const s = useStapel(), campaign = useCampaign(), files = useRef<HTMLInputElement>(null), dir = useRef<HTMLInputElement>(null), [over, setOver] = useState(false), [cutting, setCutting] = useState<string | null>(null);
  useEffect(() => { void rematch(); }, [campaign?.id]);
  const open = s.bilder.filter((b) => b.stand !== 'fertig'), go = open.filter(ready), busy = !!s.liest || !!s.schreibt, take = (l: Found[]) => { if (busy) toast('Einen Moment, der Stapel ist noch in Arbeit.'); else void addPictures(l); };
  const pick = (e: ChangeEvent<HTMLInputElement>) => { if (e.target.files) take(fromInput(e.target.files)); e.target.value = ''; };
  const rivals = useMemo(() => { const m = new Map<Id, number>(); for (const b of open) if (b.ziel && b.neu === null) m.set(b.ziel, (m.get(b.ziel) ?? 0) + 1); return m; }, [s.bilder]);
  const parts = ([['sicher', 'Passt', 'Der Dateiname nennt genau eine Figur.'], ['pruefen', 'Bitte prüfen', 'Hier passen mehrere, oder der Name stimmt nicht ganz. Übernommen wird erst, was Du auswählst.'], ['niemand', 'Noch niemand', 'Such die Figur aus oder leg eine neue Person an.']] as const).map(([id, title, text]) => ({ id, title, text, list: open.filter((b) => b.treffer.art === id) })).filter((x) => x.list.length);
  const cut = open.find((b) => b.id === cutting);
  return <div className={`md-flaeche${over ? ' offen' : ''}`} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDrop={(e) => { e.preventDefault(); setOver(false); void fromDrop(e.dataTransfer).then(take); }}><Page className="mp-seite">
    <PageHead icon={Faces} title="Porträts zuordnen" lead="Viele Bilder auf einmal für Charaktere, Personen und Bestien" actions={<><LinkButton href="#/m/medien">Zu den Medien</LinkButton>{!!open.length && <><Button icon={FolderUp} disabled={busy} onClick={() => dir.current?.click()}>Ordner</Button><Button icon={Upload} disabled={busy} onClick={() => files.current?.click()}>Weitere Bilder</Button></>}</>} />
    <input ref={files} type="file" multiple accept="image/*" className="sr" tabIndex={-1} aria-label="Bilder wählen" onChange={pick} /><input ref={dir} type="file" multiple className="sr" tabIndex={-1} aria-label="Bilderordner wählen" onChange={pick} {...({ webkitdirectory: '' } as any)} />
    <div className="stapel" style={{ '--s': '26px' } as CSSProperties}>
      {s.runde && <section className="mp-ergebnis" role="status"><Check aria-hidden /><div><b>{count(s.runde.bilder, 'Ein Bild', 'Bilder')} übernommen</b><span>{count(s.runde.leute, 'Eine Figur hat', 'Figuren haben')} jetzt ein neues Gesicht{s.runde.neu ? `, davon ${count(s.runde.neu, 'eine neue Person', 'neue Personen')}` : ''}.</span></div><Button icon={Undo} onClick={() => void s.runde!.zurueck().then(() => toast('Alles ist wie vorher. Die Bilder liegen wieder hier.'))}>Alles rückgängig</Button></section>}
      {s.fehler && <p role="alert" className="mp-fehler">{s.fehler}</p>}
      {!!s.kaputt.length && <p className="mp-fehler">Nicht lesbar: {s.kaputt.join(', ')}. PNG, JPG und WebP gehen immer.</p>}
      {s.liest && <div role="status"><p>{s.liest[0]} von {s.liest[1]} Bildern angesehen</p><Meter value={s.liest[0]} max={s.liest[1]} label="Bilder lesen" /></div>}
      {!open.length && !s.liest && <button type="button" className="portraet-ablage mp-ablage" onClick={() => files.current?.click()}><DropIcon aria-hidden /><b>{s.runde ? 'Noch mehr Bilder?' : 'Zieh Deine Porträts hierher'}</b><span>oder tippe, um Bilder zu wählen</span></button>}
      {!open.length && !s.liest && <div className="reihe mp-mitte"><Button icon={FolderUp} onClick={() => dir.current?.click()}>Ganzen Ordner wählen</Button></div>}
      {parts.map((x) => <section key={x.id} id={`mp-${x.id}`} className="mp-teil"><header><h2>{x.title}</h2><Chip>{x.list.length}</Chip><p>{x.text}</p></header><ul className="mp-karten">{x.list.map((b) => <Karte key={b.id} b={b} busy={!!s.schreibt} rivals={b.ziel ? rivals.get(b.ziel) ?? 1 : 1} canNew={!!campaign} onCut={() => setCutting(b.id)} />)}</ul></section>)}
      {!busy && <Offen campaign={campaign} />}
    </div>
    {!!open.length && <div className="mp-leiste">{s.schreibt ? <><div className="mp-lauf" role="status"><span>{s.schreibt[0]} von {s.schreibt[1]} übernommen</span><Meter value={s.schreibt[0]} max={s.schreibt[1]} label="Bilder übernehmen" /></div><Button onClick={stop}>Anhalten</Button></>
      : <><span>{go.length} von {open.length} ausgewählt</span><ConfirmButton variant="geist" ask="Stapel leeren?" disabled={busy} onConfirm={clearAll}>Leeren</ConfirmButton><Button variant="haupt" icon={Check} disabled={!go.length || busy} onClick={() => void assign()}>{go.length ? `${count(go.length, 'Ein Bild', 'Bilder')} übernehmen` : 'Nichts ausgewählt'}</Button></>}</div>}
  </Page>{cut && <Ausschnitt b={cut} onClose={() => setCutting(null)} />}</div>;
}

function Gesicht({ b }: { b: Bild }) {
  const q = cutSquare(b.w, b.h, b.cut), p = (v: number) => `${(v / q.side) * 100}%`;
  return <img src={b.thumb} alt="" draggable={false} style={{ width: p(b.w), height: p(b.h), left: p(-q.x), top: p(-q.y) }} />;
}
function Karte({ b, busy, rivals, canNew, onCut }: { b: Bild; busy: boolean; rivals: number; canNew: boolean; onCut: () => void }) {
  const e = useEntity(b.ziel), others = useLiveQuery(async () => ((await db.entities.bulkGet(b.treffer.ids)) as (Entity<any> | undefined)[]).filter((x): x is Entity<any> => !!x && !x.deletedAt), [b.treffer]), own = useLiveQuery(() => (b.ziel ? hasOwn(b.ziel) : false), [b.ziel]), [search, setSearch] = useState(false), box = useRef<HTMLLIElement>(null);
  useEffect(() => { if (search) box.current?.querySelector<HTMLInputElement>('.mp-suche input')?.focus(); }, [search]);
  const neu = b.neu !== null, who = neu ? b.neu || 'neue Person' : e?.name, choice = b.treffer.art === 'pruefen' && !neu ? (others ?? []) : [], double = new Set(choice.map((x) => x.name).filter((n, i, l) => l.indexOf(n) !== i));
  return <li ref={box} className={`mp-karte${b.an ? ' an' : ''}`}>
    <button type="button" className="mp-gesicht" disabled={busy} aria-label={`Ausschnitt ändern: ${b.name}`} title="Ausschnitt ändern" onClick={onCut}><span><Gesicht b={b} /></span><Crop aria-hidden /></button>
    <div className="mp-text"><small title={b.folder ? `${b.folder}/${b.name}` : b.name}>{b.name}</small>{!busy && <IconButton className="mp-weg" size="klein" icon={Close} label={`${b.name} weglegen`} onClick={() => drop(b.id)} />}
      {neu ? <Field label="Neue Person"><TextInput wait={0} value={b.neu!} onChange={(v) => setNew(b.id, v)} placeholder="Name" /></Field>
        : e && !search ? <div className="mp-wer"><EntityImage entity={e} size={38} /><span><b>{e.name}</b><i>{WAS[e.kind] ?? kindInfo(e.kind).one}{e.campaignId === null ? ', gilt in allen Kampagnen' : ''}</i></span></div> : null}
      {search && !neu && <div className="mp-suche"><EntityPicker kind={KINDS} placeholder="Figur suchen" allowCreate={false} onChange={(id) => { setSearch(false); if (id) void setTarget(b.id, id); }} /></div>}
      {choice.length > 1 && !search && <div className="mp-wahl" role="group" aria-label="Wer ist es?">{choice.map((x) => <button type="button" key={x.id} disabled={busy} aria-pressed={b.ziel === x.id && b.an} onClick={() => void setTarget(b.id, x.id)}>{x.name}{double.has(x.name) ? ` (${WAS[x.kind]}${x.summary ? `: ${x.summary}` : ''})` : ''}</button>)}</div>}
      {b.stand === 'fehler' && <p className="mp-hinweis schlecht">Ließ sich nicht speichern.</p>}
      {!neu && e && own && <p className="mp-hinweis">Hat schon ein eigenes Bild. {b.an ? 'Es wird ersetzt.' : 'Es bleibt, solange Du hier nichts auswählst.'}</p>}
      {!neu && e && rivals > 1 && <p className="mp-hinweis">{rivals} Bilder für {e.name}. Eines gilt.</p>}
      <div className="reihe mp-taten">{(neu || e) && !search && <Toggle checked={b.an} onChange={(v) => { if (!busy) tick(b.id, v); }}><span className="sr">{who}: </span>Übernehmen</Toggle>}<span className="rechts" />
        {!busy && <>{(e || neu) && !search ? <Button size="klein" variant="geist" onClick={() => { if (neu) setNew(b.id, null); setSearch(true); }}>Andere Figur</Button> : !search && <Button size="klein" onClick={() => setSearch(true)}>Figur suchen</Button>}{search && <Button size="klein" variant="geist" onClick={() => setSearch(false)}>Abbrechen</Button>}{!neu && !b.an && canNew && (search || !e || b.treffer.art !== 'sicher') && <Button size="klein" variant="geist" icon={UserPlus} onClick={() => { setSearch(false); startNew(b); }}>Neue Person</Button>}</>}</div>
      {!neu && b.an && b.paar.map((id) => <Paar key={id} id={id} on={b.auch.includes(id)} set={(on) => setAlso(b.id, on ? [...b.auch, id] : b.auch.filter((x) => x !== id))} />)}
    </div></li>;
}
function Paar({ id, on, set }: { id: Id; on: boolean; set: (on: boolean) => void }) { const e = useEntity(id); return e ? <Toggle checked={on} onChange={set}>Auch für {e.name} ({WAS[e.kind]})</Toggle> : null; }

function Ausschnitt({ b, onClose }: { b: Bild; onClose: () => void }) {
  const [url, setUrl] = useState<string>(), [c, setC] = useState(b.cut);
  useEffect(() => { const u = URL.createObjectURL(b.file); setUrl(u); return () => URL.revokeObjectURL(u); }, [b.file]);
  return <Modal title="Ausschnitt" width={560} onClose={onClose} footer={<Button variant="haupt" onClick={() => { recut(b.id, c); onClose(); }}>So passt es</Button>}><div className="stapel portraet-dialog"><PictureCut url={url} cut={c} onChange={(p) => setC((o) => ({ ...o, ...p }))} /><Field label="Näher heran"><Slider label="Näher heran" min={1} max={5} step={0.05} value={c.zoom} onChange={(zoom) => setC((o) => ({ ...o, zoom }))} /></Field><p className="leise">Der Kreis zeigt das Gesicht auf Spielmarken, in Listen und im Kampf. Das ganze Bild bleibt erhalten.</p></div></Modal>;
}

/** Who still goes without, with the file names that will be recognised. */
function Offen({ campaign }: { campaign?: Entity<'campaign'> }) {
  const all = useEntities(KINDS, { scope: 'kampagne' }), rows = useLiveQuery(async () => { const out: Entity<any>[] = []; for (const e of all ?? []) if (!(await ownPicture(e))) out.push(e); return out; }, [all]), [text, setText] = useState<string | null>(null);
  if (!campaign || !all || !rows || !all.length) return null;
  if (!rows.length) return <p className="leise">In {campaign.name} haben alle Figuren ein eigenes Bild.</p>;
  const names = [...new Set(rows.map((e) => fileNameFor(e.name)).filter(Boolean))].join('\n'), copy = async () => { try { await navigator.clipboard.writeText(names); toast('Dateinamen kopiert', { tone: 'gut' }); } catch { setText(names); } };
  return <details className="mp-offen"><summary>Noch ohne eigenes Bild: {rows.length} von {all.length} in {campaign.name}</summary><div className="stapel"><p>Heißt eine Datei so, landet sie von selbst an der richtigen Stelle. In ComfyUI trägst Du den Namen im Knoten „Save Image“ bei <code>filename_prefix</code> ein, Nummern dahinter stören nicht.</p>
    <ul>{rows.map((e) => <li key={e.id}><a href={entityHref(e)}><EntityImage entity={e} size={34} /><span><b>{e.name}</b><small>{WAS[e.kind]}</small></span></a><code>{fileNameFor(e.name) || 'nur von Hand'}</code></li>)}</ul>
    <div><Button size="klein" icon={CopyIcon} onClick={() => void copy()}>Alle Dateinamen kopieren</Button></div>{text !== null && <textarea className="eingabe" readOnly rows={6} aria-label="Dateinamen" value={text} onFocus={(e) => e.currentTarget.select()} />}</div></details>;
}
