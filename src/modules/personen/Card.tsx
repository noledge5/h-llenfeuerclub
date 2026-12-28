import { useState } from 'react';
import { DAY, formatDate, formatTime } from '@/core/clock';
import { deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, Id, NpcData } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityChip, EntityPicker, Field, IconButton, LinkButton, Modal, NumberInput, Page, PortraitButton, PortraitField, Segmented, Select, TagsInput, TextInput, Toggle } from '@/ui';
import Cowled from '~icons/game-icons/cowled';
import Voice from '~icons/game-icons/sing';
import Wish from '~icons/game-icons/heart-inside';
import Secret from '~icons/game-icons/secret-book';
import Fear from '~icons/game-icons/screaming';
import Goal from '~icons/game-icons/flag-objective';
import Mask from '~icons/game-icons/drama-masks';
import Sun from '~icons/game-icons/sundial';
import Tree from '~icons/game-icons/family-tree';
import Brain from '~icons/game-icons/brain';
import Bag from '~icons/game-icons/backpack';
import Talk from '~icons/game-icons/conversation';
import Dice from '~icons/game-icons/rolling-dices';
import Screen from '~icons/lucide/cast';
import Star from '~icons/lucide/star';
import Trash from '~icons/lucide/trash-2';
import Close from '~icons/lucide/x';
import Face from '~icons/lucide/sliders-horizontal';
import Back from '~icons/lucide/arrow-left';
import { Wappen } from '../fraktionen/Wappen';
import { showPortrait } from './actions';
import { fillGaps, matchStyle, randomPerson } from './generator';
import { ACCENTS, HAIRS, type Look, lookOf, LOOK_OPTIONS, SKINS, speciesKey } from './look';
import { changeAttitude, type Memory, minutesOf, type Npc, relate, relation, RELATIONS, scheduleAt, setStatus, signedText, STATUS, unrelate, whereIs } from './logic';
import { AttitudeSlider, Line } from './parts';
import { Portrait } from './Portrait';
import { Proposals } from './Proposals';

export function Card({ id }: { id: Id }) {
  const n = useEntity<'npc'>(id) as Npc | undefined, c = useCampaign(), faction = useEntity<'faction'>(n?.data.factionId), [look, setLook] = useState(false);
  if (!n || n.deletedAt) return <Page><EmptyState icon={Cowled} title={n ? `${n.name} liegt im Papierkorb` : 'Diese Person gibt es nicht'} action={n ? <Button variant="haupt" onClick={() => void restoreEntity(id)}>Zurückholen</Button> : <LinkButton href="#/m/personen">Alle Personen</LinkButton>} /></Page>;
  const d = n.data, time = c?.data.time ?? 0, now = whereIs(n, time);
  const set = (data: Partial<NpcData>) => void updateEntity<'npc'>(id, { data });
  const fill = async () => {
    const before = structuredClone(n), p = randomPerson({ culture: d.culture ?? matchStyle(d.species), gender: /^w/i.test(d.gender ?? '') ? 'weiblich' : /^m/i.test(d.gender ?? '') ? 'männlich' : (d.gender ? 'divers' : ''), job: d.job, place: d.origin || undefined });
    let done: string[] = [];
    await updateEntity<'npc'>(id, (e) => { done = fillGaps(e, p); });
    toast(done.length ? `${done.length} Lücken gefüllt.` : 'Hier fehlt nichts mehr.', done.length ? { tone: 'gut', action: { label: 'Rückgängig', run: () => void updateEntity(id, before) } } : undefined);
  };
  const remove = async () => { await deleteEntity(id); toast(`${n.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(id) } }); navigate('m/personen'); };
  return <Page className="personen-seite">
    <div className="reihe"><LinkButton href="#/m/personen" icon={Back} variant="geist">Alle Personen</LinkButton><span className="rechts" /><Button icon={Dice} onClick={() => void fill()}>Lücken füllen</Button><Button icon={Screen} onClick={() => void showPortrait(n)}>Porträt zeigen</Button><LinkButton href={`${moduleHref('personen', id)}/gespraech`} icon={Talk} variant="haupt">Gespräch führen</LinkButton></div>
    <Proposals about={id} />
    <div className="personen-karte">
      <aside className="personen-links">
        <div className={`personen-bogen ${d.status}`}><Portrait entity={n} size="100%" tall />{d.status !== 'lebt' && <i>{d.status === 'tot' ? 'Verstorben' : 'Vermisst'}</i>}<IconButton icon={Face} label="Aussehen ändern" className="personen-aussehen" onClick={() => setLook(true)} /><PortraitButton entity={n} className="links" /></div>
        <AttitudeSlider npc={n} why="Von Hand gesetzt" />
        <AttitudeHistory n={n} />
        <Segmented label="Zustand" value={d.status} onChange={(s) => void setStatus(id, s)} options={STATUS} />
        <p className="personen-jetzt"><Sun aria-hidden /><span>{d.status !== 'lebt' ? (d.status === 'tot' ? 'Weilt nicht mehr unter den Lebenden.' : 'Aufenthalt unbekannt.') : <>{formatTime(time)} Uhr: {now.what ?? 'kein Eintrag im Tageslauf'}{now.placeId && <> <EntityChip id={now.placeId} /></>}</>}</span></p>
        <Toggle checked={n.visibility === 'players'} onChange={(v) => void updateEntity(id, { visibility: v ? 'players' : 'dm' })}>Der Gruppe bekannt</Toggle>
      </aside>
      <main className="personen-mitte">
        <div className="personen-name"><TextInput aria-label="Name" className="personen-titel" value={n.name} onChange={(name) => name.trim() && void updateEntity(id, { name })} /><IconButton icon={Star} label={n.favorite ? 'Kein Favorit mehr' : 'Favorit'} pressed={!!n.favorite} onClick={() => void updateEntity(id, { favorite: !n.favorite })} />{faction && <a href={moduleHref('fraktionen', faction.id)} title={faction.name}><Wappen entity={faction} size={46} /></a>}</div>
        <div className="personen-daten">
          <Field label="Beruf"><TextInput value={d.job} onChange={(job) => set({ job })} /></Field><Field label="Beiname"><TextInput value={d.nickname} onChange={(nickname) => set({ nickname })} /></Field><Field label="Spezies"><TextInput value={d.species} onChange={(species) => set({ species })} /></Field><Field label="Geschlecht"><TextInput value={d.gender} onChange={(gender) => set({ gender })} /></Field><Field label="Alter"><TextInput value={d.age} onChange={(age) => set({ age })} /></Field><Field label="Herkunft"><TextInput value={d.origin} onChange={(origin) => set({ origin })} /></Field>
          <div className="feld"><span>Wohnt in</span><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => set({ placeId })} /></div><div className="feld"><span>Fraktion</span><EntityPicker kind="faction" value={d.factionId} onChange={(factionId) => set({ factionId })} /></div>
        </div>
        <Line className="pergament" icon={Voice} label="Satz zum Vorlesen" value={d.sample} onChange={(sample) => set({ sample })} placeholder="Ein Satz, mit dem diese Person sofort da ist" />
        <div className="personen-paar"><Line icon={Voice} label="Stimme und Sprechweise" value={d.voice} onChange={(voice) => set({ voice })} placeholder="Rau, langsam, lange Pausen" /><Line icon={Mask} label="Persönlichkeit" value={d.personality} onChange={(personality) => set({ personality })} placeholder="Was fällt sofort auf?" />
          <Line icon={Wish} label="Motivation" value={d.motivation} onChange={(motivation) => set({ motivation })} placeholder="Was treibt sie an?" /><Line icon={Goal} label="Ziel gerade" value={d.goals} onChange={(goals) => set({ goals })} placeholder="Was will sie als Nächstes?" /><Line icon={Fear} label="Angst" value={d.fears} onChange={(fears) => set({ fears })} placeholder="Wovor weicht sie zurück?" /><Line icon={Bag} label="Trägt bei sich" value={d.belongings} onChange={(belongings) => set({ belongings })} placeholder="Schlüsselbund, halber Apfel" /></div>
        <Line className="geheimnis" icon={Secret} label="Geheimnis, nur für dich" value={n.secret} onChange={(secret) => void updateEntity(id, { secret })} placeholder="Was darf niemand wissen?" />
        <Line icon={Brain} label="Weiß über die Gruppe" value={d.knows} onChange={(knows) => set({ knows })} placeholder="Namen, Taten, Lügen, Schulden" />
        <Line icon={Cowled} label="Öffentliche Beschreibung" value={n.body} onChange={(body) => void updateEntity(id, { body })} placeholder="Das lesen auch die Spielenden, sobald die Person bekannt ist" />
        <Schedule n={n} time={time} />
      </main>
      <aside className="personen-rechts">
        <Relations n={n} />
        <Memories n={n} />
        <Notes n={n} />
        <section className="personen-block"><h3><Bag aria-hidden />Spielwerte und Besitz</h3><div className="feld"><span>Kampfwerte aus dem Bestiarium</span><EntityPicker kind="monster" allowCreate={false} value={d.statblockId} onChange={(statblockId) => set({ statblockId })} /></div>
          <div className="feld"><span>Gegenstände</span>{(d.itemIds ?? []).map((x) => <div className="reihe" key={x}><EntityChip id={x} fallback="Gelöscht" /><IconButton size="klein" className="rechts" icon={Close} label="Gegenstand entfernen" onClick={() => set({ itemIds: d.itemIds!.filter((y) => y !== x) })} /></div>)}<EntityPicker kind="item" value={null} placeholder="Gegenstand hinzufügen" exclude={d.itemIds} onChange={(x) => x && set({ itemIds: [...(d.itemIds ?? []), x] })} /></div></section>
        <Field label="Schlagworte"><TagsInput value={n.tags} onChange={(tags) => void updateEntity(id, { tags })} /></Field>
        <ConfirmButton icon={Trash} onConfirm={() => void remove()} ask="Wirklich löschen?">Person löschen</ConfirmButton>
      </aside>
    </div>
    {look && <LookEditor n={n} onClose={() => setLook(false)} />}
  </Page>;
}

function AttitudeHistory({ n }: { n: Npc }) {
  const log: any[] = n.data.attitudeLog ?? [];
  if (!log.length) return null;
  const pts = [log[0].value - log[0].delta, ...log.map((l) => l.value)].slice(-24), x = (i: number) => (i / Math.max(1, pts.length - 1)) * 196 + 2, y = (v: number) => 24 - v * 0.21;
  return <details className="personen-verlauf"><summary><svg viewBox="0 0 200 48" aria-hidden><path d="M0 24H200" stroke="var(--linie-stark)" /><path d={`M${pts.map((v, i) => `${x(i)} ${y(v)}`).join('L')}`} fill="none" stroke="var(--bereich)" strokeWidth="2.5" strokeLinejoin="round" /><circle cx={x(pts.length - 1)} cy={y(pts[pts.length - 1])} r="4" fill="var(--bereich)" /></svg><span>Verlauf der Haltung</span></summary><ul>{[...log].reverse().slice(0, 20).map((l) => <li key={l.id}><b>{signedText(l.delta)}</b><span>{l.why ?? 'Geändert'}, {formatDate(l.time)}</span></li>)}</ul></details>;
}
function Schedule({ n, time }: { n: Npc; time: number }) {
  const list = n.data.schedule ?? [], cur = scheduleAt(list, time), now = ((time % DAY) + DAY) % DAY;
  const put = (f: (s: NonNullable<NpcData['schedule']>) => void) => void updateEntity<'npc'>(n.id, (e) => { e.data.schedule ??= []; f(e.data.schedule); });
  const parts = list.flatMap((s, i) => { const a = minutesOf(s.from), b = minutesOf(s.to); return a < b ? [[a, b, i]] : [[a, DAY, i], [0, b, i]]; }).filter(([a, b]) => b > a);
  return <section className="personen-block"><h3><Sun aria-hidden />Tageslauf</h3>
    {!!list.length && <div className="personen-tag" role="img" aria-label={`Jetzt: ${cur?.what ?? 'kein Eintrag'}`}>{parts.map(([a, b, i], k) => <i key={k} className={list[i] === cur ? 'an' : ''} style={{ left: `${(a / DAY) * 100}%`, width: `${((b - a) / DAY) * 100}%` }} title={`${list[i].from} bis ${list[i].to}: ${list[i].what}`} />)}<u style={{ left: `${(now / DAY) * 100}%` }} /></div>}
    {list.map((s, i) => <div className={`personen-stunde${s === cur ? ' an' : ''}`} key={i}><TextInput type="time" aria-label="Von" value={s.from} onChange={(v) => put((l) => { l[i].from = v; })} /><TextInput type="time" aria-label="Bis" value={s.to} onChange={(v) => put((l) => { l[i].to = v; })} /><TextInput aria-label="Tätigkeit" value={s.what} onChange={(v) => put((l) => { l[i].what = v; })} /><EntityPicker kind="place" placeholder="Ort" value={s.placeId} onChange={(v) => put((l) => { l[i].placeId = v; })} /><IconButton size="klein" icon={Close} label="Zeile entfernen" onClick={() => put((l) => { l.splice(i, 1); })} /></div>)}
    <Button size="klein" onClick={() => put((l) => { const from = l.at(-1)?.to ?? '08:00'; l.push({ from, to: `${String((Number(from.slice(0, 2)) + 4) % 24).padStart(2, '0')}:00`, what: '', placeId: null }); })}>Zeit eintragen</Button></section>;
}
function Relations({ n }: { n: Npc }) {
  const people = useEntities('npc') ?? [], [type, setType] = useState('freund'), byId = new Map(people.map((p) => [p.id, p])), list = n.data.relations ?? [];
  const note = (i: number, v: string) => void updateEntity<'npc'>(n.id, (e) => { e.data.relations![i].note = v; });
  return <section className="personen-block"><h3><Tree aria-hidden />Beziehungen</h3>
    {list.map((r, i) => { const o = byId.get(r.to), k = relation(r.type); return <div key={r.to + r.type} className="personen-band" style={{ '--h': k.color } as any}>{o ? <a href={moduleHref('personen', o.id)} aria-label={o.name}><Portrait entity={o} size={46} /></a> : <span />}<div><b>{o?.name ?? 'Unbekannt'}</b><small>{k.label}</small><TextInput aria-label="Notiz zur Beziehung" className="personen-frei" placeholder="Was steckt dahinter?" value={r.note} onChange={(v) => note(i, v)} /></div><IconButton size="klein" icon={Close} label={`Beziehung zu ${o?.name ?? 'Unbekannt'} lösen`} onClick={() => void unrelate(n.id, r.to, r.type)} /></div>; })}
    <div className="personen-neu"><Select label="Art der Beziehung" value={type} onChange={setType} options={RELATIONS} /><EntityPicker kind="npc" value={null} placeholder="Zu wem?" exclude={[n.id]} onChange={(to) => to && void relate(n.id, to, type)} /></div></section>;
}
function Memories({ n }: { n: Npc }) {
  const [text, setText] = useState(''), [delta, setDelta] = useState(0), list = (n.data.memories ?? []) as Memory[], c = useCampaign();
  const add = () => { const t = text.trim(); if (!t) return; setText(''); setDelta(0); if (delta) void changeAttitude(n.id, delta, t, { remember: true }); else void updateEntity<'npc'>(n.id, (e) => { e.data.memories = [{ id: newId(), time: c?.data.time ?? 0, text: t }, ...(e.data.memories ?? [])]; }); };
  return <section className="personen-block"><h3><Brain aria-hidden />Erinnert sich an euch</h3>
    <form className="personen-neu" onSubmit={(e) => { e.preventDefault(); add(); }}><input className="eingabe" aria-label="Neue Erinnerung" placeholder="Was hat die Gruppe getan?" value={text} onChange={(e) => setText(e.target.value)} /><NumberInput label="Wirkung auf die Haltung" value={delta} step={5} min={-100} max={100} onChange={setDelta} /><Button type="submit" disabled={!text.trim()}>Merken</Button></form>
    {!list.length && <p className="leise">Noch keine Begegnung mit der Gruppe. Eine Wirkung von 0 ändert die Haltung nicht.</p>}
    <ul className="personen-zettel">{list.slice(0, 30).map((m) => <li key={m.id}><span className={m.delta ? (m.delta > 0 ? 'gut' : 'schlecht') : ''}>{m.delta ? signedText(m.delta) : '·'}</span><div>{m.text}<small>{formatDate(m.time)}</small></div><IconButton size="klein" icon={Close} label="Vergessen" onClick={() => void updateEntity<'npc'>(n.id, (e) => { e.data.memories = e.data.memories!.filter((x) => x.id !== m.id); })} /></li>)}</ul></section>;
}
function Notes({ n }: { n: Npc }) {
  const list: { id: Id; time: number; text: string }[] = n.data.talkNotes ?? [];
  if (!list.length) return null;
  return <section className="personen-block"><h3><Talk aria-hidden />Aus Gesprächen</h3><ul className="personen-zettel">{list.slice(0, 30).map((t) => <li key={t.id}><div>{t.text}<small>{formatDate(t.time)}, {formatTime(t.time)} Uhr</small></div><IconButton size="klein" icon={Close} label="Notiz löschen" onClick={() => void updateEntity<'npc'>(n.id, (e) => { e.data.talkNotes = e.data.talkNotes.filter((x: any) => x.id !== t.id); })} /></li>)}</ul></section>;
}
const LABELS = { hair: 'Frisur', beard: 'Bart', hat: 'Kopfbedeckung', cloth: 'Kleidung', face: 'Gesicht', extra: 'Besonderes' } as const;
function LookEditor({ n, onClose }: { n: Entity<'npc'>; onClose: () => void }) {
  const cur = lookOf(n), sp = speciesKey(n.data.species), set = (p: Look) => void updateEntity<'npc'>(n.id, (e) => { e.data.look = { ...(e.data.look ?? {}), ...p }; });
  const colors = (label: string, list: string[], key: 'skin' | 'hairColor' | 'color', val?: string) => <div className="feld"><span>{label}</span><div className="personen-farben">{list.map((x) => <button key={x} type="button" aria-label={`${label} ${x}`} aria-pressed={val === x} style={{ background: x }} onClick={() => set({ [key]: x })} />)}</div></div>;
  return <Modal title="Aussehen" width={820} onClose={onClose} footer={<><Button icon={Dice} onClick={() => void updateEntity<'npc'>(n.id, (e) => { e.data.look = { seed: newId() }; })}>Neues Gesicht</Button><Button variant="haupt" onClick={onClose}>Fertig</Button></>}>
    <div className="personen-wurf"><div className="stapel"><span className="personen-bogen"><Portrait entity={n} size="100%" tall /></span></div><div className="stapel">
      <div className="personen-wahl">{(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => <Field key={k} label={LABELS[k]}><Select value={cur[k]} onChange={(v) => set({ [k]: v })} options={LOOK_OPTIONS[k]} /></Field>)}</div>
      {colors('Haut', SKINS[sp], 'skin', cur.skin)}{colors('Haar', [...HAIRS[sp], '#d9d4cc'], 'hairColor', cur.hairColor)}{colors('Licht im Glas', ACCENTS, 'color', cur.color)}
      <Field label="Eigenes Bild statt Porträt"><PortraitField entity={n} height={150} /></Field></div></div>
  </Modal>;
}
