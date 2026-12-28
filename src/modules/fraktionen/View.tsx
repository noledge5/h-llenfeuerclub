import { useEffect, useRef, useState } from 'react';
import { formatDate } from '@/core/clock';
import { createEntity, deleteEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { FactionData, Id } from '@/core/types';
import { Button, ConfirmButton, Dial, EmptyState, EntityPicker, Field, IconButton, ImagePicker, LinkButton, Meter, Modal, NumberInput, Page, PageHead, Select, Slider, TextInput, Toggle } from '@/ui';
import Banner from '~icons/game-icons/vertical-banner';
import Goal from '~icons/game-icons/flag-objective';
import Chest from '~icons/game-icons/chest';
import Laws from '~icons/game-icons/tied-scroll';
import Secret from '~icons/game-icons/secret-book';
import Clock from '~icons/game-icons/clockwork';
import Crown from '~icons/game-icons/crown';
import People from '~icons/game-icons/cowled';
import Dice from '~icons/game-icons/rolling-dices';
import Plus from '~icons/lucide/plus';
import Back from '~icons/lucide/arrow-left';
import Close from '~icons/lucide/x';
import Trash from '~icons/lucide/trash-2';
import Brush from '~icons/lucide/sliders-horizontal';
import { Herrschaft } from '@/modules/welt/wandel/Lage';
import { Line } from '../personen/parts';
import { Portrait } from '../personen/Portrait';
import '../personen/personen.css';
import { type Arms, armsOf, contrasts, DIVISIONS, factionColor, SHAPES, TINCTURES } from './arms';
import { CHARGES } from './charges';
import { changeReputation, createClock, type Faction, rankAt, ranksOf, relationTo, repColor, setClock, setRelation, stance, STANCES } from './ranks';
import { Shield, Wappen } from './Wappen';
import './fraktionen.css';

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
export default function View({ id }: ModuleViewProps) { return id ? <Detail key={id} id={id} /> : <Hall />; }

function Hall() {
  const cid = useCampaignId(), list = useEntities('faction', { sort: (a, b) => (b.data.influence ?? 0) - (a.data.influence ?? 0) || a.name.localeCompare(b.name, 'de') }) as Faction[] | undefined, people = useEntities('npc') ?? [];
  const add = async () => navigate(`m/fraktionen/${(await createEntity('faction', { name: 'Neue Fraktion', campaignId: cid, data: { influence: 30 } })).id}`);
  return <Page><PageHead icon={Banner} title="Fraktionen" lead="Wer Macht hat, wer sie will und wie sie zu euch stehen" actions={<Button variant="haupt" icon={Plus} onClick={() => void add()}>Neue Fraktion</Button>} />
    {list && !list.length && <EmptyState icon={Banner} title="Der Wappensaal ist leer" action={<Button variant="haupt" size="gross" icon={Plus} onClick={() => void add()}>Erste Fraktion gründen</Button>}>Eine Gilde, ein Orden, ein Adelshaus: Jede Fraktion bekommt ein eigenes Wappen, einen Ruf bei der Gruppe und Uhren für ihre Pläne.</EmptyState>}
    {!!list?.length && <div className="fraktionen-saal">{list.slice(0, 200).map((f) => { const r = rankAt(f.data.reputation, ranksOf(f)), n = people.filter((p) => p.data.factionId === f.id).length; return <a key={f.id} href={moduleHref('fraktionen', f.id)} className="fraktionen-banner" style={{ '--f': factionColor(f), '--r': repColor(f.data.reputation) } as any}><div><Wappen entity={f} size={132} /><h2>{f.name}</h2><p>{f.data.type}{n > 0 && `, ${n} ${n === 1 ? 'Person' : 'Personen'}`}</p><strong>{r.rank.name}<span>{signed(f.data.reputation)}</span></strong></div></a>; })}</div>}
    {(list?.length ?? 0) > 1 && <Matrix list={list!.slice(0, 16)} />}
  </Page>;
}
/** Rows judge columns. A click opens the choice, both directions at once unless switched off. */
function Matrix({ list }: { list: Faction[] }) {
  const [cell, setCell] = useState<[Id, Id] | null>(null), a = list.find((f) => f.id === cell?.[0]), b = list.find((f) => f.id === cell?.[1]), [both, setBoth] = useState(true);
  const rel = a && b ? relationTo(a, b.id) : undefined;
  return <section className="fraktionen-diplomatie"><h2>Diplomatie</h2><p className="leise">Zeile sieht Spalte. Tippe auf ein Feld, um es zu ändern.</p>
    <div className="rollt"><table><thead><tr><td />{list.map((f) => <th key={f.id} scope="col" title={f.name}><Wappen entity={f} size={38} /></th>)}</tr></thead><tbody>{list.map((x) => <tr key={x.id}><th scope="row"><Wappen entity={x} size={34} /><span>{x.name}</span></th>{list.map((y) => { if (x.id === y.id) return <td key={y.id} className="selbst" />; const r = relationTo(x, y.id), s = stance(r?.value ?? 0); return <td key={y.id}><button type="button" className={s.value ? '' : 'neutral'} style={{ '--s': s.color } as any} aria-label={`${x.name} zu ${y.name}: ${s.label}`} title={r?.note} onClick={() => setCell([x.id, y.id])}>{s.label}{r?.note && <i aria-hidden />}</button></td>; })}</tr>)}</tbody></table></div>
    {a && b && <Modal title={`${a.name} und ${b.name}`} width={620} onClose={() => setCell(null)} footer={<Button variant="haupt" onClick={() => setCell(null)}>Fertig</Button>}><div className="stapel"><div className="fraktionen-paar"><Wappen entity={a} size={92} /><b style={{ color: stance(rel?.value ?? 0).color }}>{stance(rel?.value ?? 0).label}</b><Wappen entity={b} size={92} /></div>
      <div className="fraktionen-stufen">{STANCES.map((s) => <Button key={s.value} pressed={stance(rel?.value ?? 0).value === s.value} onClick={() => void setRelation(a.id, b.id, s.value, rel?.note, both)}>{s.label}</Button>)}</div>
      <Field label="Warum?"><TextInput value={rel?.note} placeholder="Alter Grenzstreit um die Silbermine" onChange={(v) => void setRelation(a.id, b.id, rel?.value ?? 0, v || undefined, both)} /></Field><Toggle checked={both} onChange={setBoth}>Gilt in beide Richtungen</Toggle></div></Modal>}
  </section>;
}

function Detail({ id }: { id: Id }) {
  const f = useEntity<'faction'>(id) as Faction | undefined, people = (useEntities('npc') ?? []).filter((p) => p.data.factionId === id), clocks = (useEntities('tracker', { scope: 'ueberall' }) ?? []).filter((t) => t.links.some((l) => l.to === id)), others = (useEntities('faction') ?? []).filter((o) => o.id !== id) as Faction[];
  const c = useCampaign(), [edit, setEdit] = useState(false), [why, setWhy] = useState(''), [clock, setClockName] = useState(''), [segs, setSegs] = useState(6), [entry, setEntry] = useState('');
  if (!f || f.deletedAt) return <Page><EmptyState icon={Banner} title={f ? `${f.name} liegt im Papierkorb` : 'Diese Fraktion gibt es nicht'} action={f ? <Button variant="haupt" onClick={() => void restoreEntity(id)}>Zurückholen</Button> : <LinkButton href="#/m/fraktionen">Alle Fraktionen</LinkButton>} /></Page>;
  const d = f.data, set = (data: Partial<FactionData>) => void updateEntity<'faction'>(id, { data }), ranks = ranksOf(f), r = rankAt(d.reputation, ranks);
  const rep = (delta: number) => { void changeReputation(id, delta, why.trim() || undefined); setWhy(''); };
  const rankSet = (i: number, p: { name?: string; gain?: string }) => void updateEntity<'faction'>(id, (e) => { e.data.ranks ??= []; for (let k = 0; k <= i; k++) e.data.ranks[k] ??= {}; e.data.ranks[i] = { ...e.data.ranks[i], ...p }; });
  const log = () => { const text = entry.trim(); if (!text) return; setEntry(''); void updateEntity<'faction'>(id, (e) => { e.data.history = [{ id: newId(), time: c?.data.time ?? 0, text }, ...(e.data.history ?? [])]; }); };
  const remove = async () => { await deleteEntity(id); toast(`${f.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(id) } }); navigate('m/fraktionen'); };
  const known = others.filter((o) => relationTo(f, o.id));
  return <Page>
    <LinkButton href="#/m/fraktionen" icon={Back} variant="geist" className="fraktionen-zurueck">Alle Fraktionen</LinkButton>
    <div className="fraktionen-kopf" style={{ '--f': factionColor(f), '--r': repColor(d.reputation) } as any}>
      <div className="fraktionen-gross"><Wappen entity={f} size={210} /><Button size="klein" icon={Brush} onClick={() => setEdit(true)}>Wappen ändern</Button></div>
      <div className="stapel"><TextInput aria-label="Name" className="personen-titel" value={f.name} onChange={(name) => name.trim() && void updateEntity(id, { name })} />
        <TextInput aria-label="Art der Fraktion" className="personen-frei" value={d.type} placeholder="Gilde, Orden, Adelshaus" onChange={(type) => set({ type })} />
        <div className="fraktionen-rang"><b>{r.rank.name}</b><span>{signed(d.reputation)}</span><p>{r.rank.gain}</p></div>
        <Ladder f={f} onSet={(n) => { void changeReputation(id, n - d.reputation, why.trim() || 'Von Hand gesetzt'); setWhy(''); }} />
        <p className="leise">{r.next ? `Noch ${r.missing} bis „${r.next.name}“` : 'Höchster Rang erreicht'}</p>
        <div className="fraktionen-schritte"><TextInput wait={0} aria-label="Grund" value={why} onChange={setWhy} placeholder="Was hat die Gruppe getan?" />{[-10, -5, 5, 10].map((n) => <Button key={n} onClick={() => rep(n)}>{signed(n)}</Button>)}</div></div>
    </div>
    <div className="fraktionen-spalten">
      <div className="stapel" style={{ '--s': '16px' } as any}>
        <Line icon={Goal} label="Ziele" value={d.goals} onChange={(goals) => set({ goals })} placeholder="Was wollen sie erreichen?" /><Line icon={Chest} label="Mittel" value={d.resources} onChange={(resources) => set({ resources })} placeholder="Gold, Soldaten, Schiffe, Spitzel" /><Line icon={Laws} label="Gesetze und Bräuche" value={d.laws} onChange={(laws) => set({ laws })} placeholder="Was gilt hier, was ist verboten?" />
        <Line icon={Banner} label="Öffentliche Beschreibung" value={f.body} onChange={(body) => void updateEntity(id, { body })} placeholder="Das lesen auch die Spielenden, sobald die Fraktion bekannt ist" />
        <Line className="geheimnis" icon={Secret} label="Geheimnis, nur für dich" value={f.secret} onChange={(secret) => void updateEntity(id, { secret })} placeholder="Was steckt wirklich dahinter?" />
        <details className="fraktionen-raenge"><summary>Ränge und was sie bringen</summary>{ranks.map((x, i) => <div key={x.at} className={i === r.index ? 'an' : ''}><span>{i ? `ab ${signed(x.at)}` : 'darunter'}</span><TextInput aria-label={`Name des Rangs ab ${x.at}`} value={x.name} onChange={(name) => rankSet(i, { name })} /><TextInput aria-label={`Wirkung des Rangs ${x.name}`} value={x.gain} onChange={(gain) => rankSet(i, { gain })} /></div>)}</details>
        <section className="personen-block"><h3><Laws aria-hidden />Chronik</h3><form className="fraktionen-neu zwei" onSubmit={(e) => { e.preventDefault(); log(); }}><input className="eingabe" aria-label="Neuer Eintrag" placeholder="Was ist geschehen?" value={entry} onChange={(e) => setEntry(e.target.value)} /><Button type="submit" disabled={!entry.trim()}>Eintragen</Button></form>
          <ul className="personen-zettel">{(d.history ?? []).slice(0, 40).map((h: any) => <li key={h.id}><span className={h.delta ? (h.delta > 0 ? 'gut' : 'schlecht') : ''}>{h.delta ? signed(h.delta) : '·'}</span><div>{h.text}<small>{formatDate(h.time)}</small></div></li>)}</ul></section>
      </div>
      <div className="stapel" style={{ '--s': '20px' } as any}>
        <Herrschaft id={id} />
        <section className="personen-block"><h3><Crown aria-hidden />Macht</h3><div className="fraktionen-macht"><div className="feld"><span>Anführung</span><EntityPicker kind="npc" value={d.leaderId} onChange={(leaderId) => { set({ leaderId }); if (leaderId) void updateEntity<'npc'>(leaderId, (e) => { e.data.factionId ??= id; }); }} /></div><div className="feld"><span>Sitz</span><EntityPicker kind="place" value={d.seatId} onChange={(seatId) => set({ seatId })} /></div></div>
          <Influence value={d.influence ?? 0} color={factionColor(f)} onChange={(influence) => set({ influence })} /></section>
        <section className="personen-block"><h3><People aria-hidden />Mitglieder</h3>{!!people.length && <div className="fraktionen-leute">{people.slice(0, 24).map((p) => <a key={p.id} href={moduleHref('personen', p.id)}><Portrait entity={p} size={64} color={factionColor(f)} /><b>{p.name}</b><small>{p.id === d.leaderId ? 'Anführung' : p.data.job}</small></a>)}</div>}
          <EntityPicker kind="npc" value={null} placeholder="Mitglied aufnehmen" exclude={people.map((p) => p.id)} onChange={(x) => x && void updateEntity<'npc'>(x, { data: { factionId: id } })} /></section>
        <section className="personen-block"><h3><Clock aria-hidden />Pläne als Uhren</h3>{!!clocks.length && <div className="fraktionen-uhren">{clocks.map((t) => <div key={t.id}><Dial value={t.data.value} max={t.data.max} size={92} color={factionColor(f)} label={`${t.name}: ${t.data.value} von ${t.data.max}`} onChange={(v) => void setClock(t.id, v)} /><b>{t.name}</b><div className="reihe"><Button size="klein" onClick={() => void setClock(t.id, t.data.value - 1)} aria-label={`${t.name} zurück`}>−</Button><Button size="klein" onClick={() => void setClock(t.id, t.data.value + 1)} aria-label={`${t.name} weiter`}>+</Button><IconButton size="klein" icon={Close} label={`${t.name} entfernen`} onClick={() => { void deleteEntity(t.id); toast(`${t.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(t.id) } }); }} /></div></div>)}</div>}
          <form className="fraktionen-neu" onSubmit={(e) => { e.preventDefault(); if (clock.trim()) { void createClock(f, clock.trim(), segs); setClockName(''); } }}><input className="eingabe" aria-label="Neuer Plan" placeholder="Die Brücke sprengen" value={clock} onChange={(e) => setClockName(e.target.value)} /><NumberInput label="Abschnitte" value={segs} min={2} max={24} onChange={setSegs} /><Button type="submit" disabled={!clock.trim()}>Uhr anlegen</Button></form></section>
        {!!known.length && <section className="personen-block"><h3><Banner aria-hidden />Verhältnis zu anderen</h3>{known.map((o) => { const x = relationTo(f, o.id)!, s = stance(x.value); return <a key={o.id} className="fraktionen-zu" href={moduleHref('fraktionen', o.id)}><Wappen entity={o} size={32} /><b>{o.name}</b><span style={{ color: s.color }}>{s.label}</span>{x.note && <small>{x.note}</small>}</a>; })}</section>}
        <Toggle checked={f.visibility === 'players'} onChange={(v) => void updateEntity(id, { visibility: v ? 'players' : 'dm' })}>Der Gruppe bekannt</Toggle>
        <ConfirmButton icon={Trash} ask="Wirklich löschen?" onConfirm={() => void remove()}>Fraktion löschen</ConfirmButton>
      </div>
    </div>
    {edit && <ArmsEditor f={f} onClose={() => setEdit(false)} />}
  </Page>;
}
/** Ladder of ranks with a grip. Writes on release. */
function Ladder({ f, onSet }: { f: Faction; onSet: (n: number) => void }) {
  const [v, setV] = useState(f.data.reputation), t = useRef<any>(0);
  useEffect(() => setV(f.data.reputation), [f.data.reputation]);
  const save = (n: number) => { clearTimeout(t.current); if (n !== f.data.reputation) onSet(n); };
  const ranks = ranksOf(f), i = rankAt(v, ranks).index;
  return <div className="fraktionen-leiter"><div aria-hidden>{ranks.map((r, k) => <span key={r.at} title={r.name} className={k === i ? 'an' : ''} style={{ flexGrow: (ranks[k + 1]?.at ?? 100) - r.at, '--r': repColor(k ? r.at : -100) } as any} />)}</div><input type="range" min={-100} max={100} aria-label="Ruf der Gruppe" aria-valuetext={`${ranks[i].name}, ${v}`} value={v} onChange={(e) => { const n = Number(e.target.value); setV(n); clearTimeout(t.current); t.current = setTimeout(() => save(n), 900); }} onPointerUp={(e) => save(Number(e.currentTarget.value))} onBlur={(e) => save(Number(e.currentTarget.value))} /></div>;
}
function Influence({ value, color, onChange }: { value: number; color: string; onChange: (n: number) => void }) {
  const [v, setV] = useState(value), t = useRef<any>(0);
  useEffect(() => setV(value), [value]);
  return <div className="feld"><span>Einfluss: {v} von 100</span><Meter value={v} max={100} color={color} label="Einfluss" /><Slider label="Einfluss" value={v} onChange={(n) => { setV(n); clearTimeout(t.current); t.current = setTimeout(() => onChange(n), 350); }} /></div>;
}
function ArmsEditor({ f, onClose }: { f: Faction; onClose: () => void }) {
  const a = armsOf(f), set = (p: Partial<Arms>) => void updateEntity<'faction'>(f.id, (e) => { e.data.arms = { ...a, ...e.data.arms, ...p }; });
  const colors = (label: string, key: 'a' | 'b' | 'chargeColor') => <div className="feld"><span>{label}</span><div className="personen-farben">{TINCTURES.map((t) => <button type="button" key={t.value} title={t.label} aria-label={`${label}: ${t.label}`} aria-pressed={a[key] === t.value} style={{ background: t.color }} onClick={() => set({ [key]: t.value })} />)}</div></div>;
  return <Modal title="Wappen" width={920} onClose={onClose} footer={<><Button icon={Dice} onClick={() => void updateEntity<'faction'>(f.id, (e) => { e.data.arms = { seed: newId() }; })}>Neues Wappen würfeln</Button><Button variant="haupt" onClick={onClose}>Fertig</Button></>}>
    <div className="fraktionen-editor"><div><Shield arms={a} size={230} />{!contrasts(a.a, a.chargeColor) && <p className="leise">Alte Heroldsregel: Metall auf Farbe oder Farbe auf Metall. So erkennt man das Zeichen von weitem.</p>}</div><div className="stapel" style={{ '--s': '14px' } as any}>
      <div className="fraktionen-macht"><Field label="Schildform"><Select value={a.shape} onChange={(shape) => set({ shape })} options={SHAPES} /></Field><Field label="Anzahl der Zeichen"><Select value={String(a.count)} onChange={(n) => set({ count: Number(n) as Arms['count'] })} options={[{ value: '1', label: 'Eines' }, { value: '2', label: 'Zwei' }, { value: '3', label: 'Drei' }]} /></Field></div>
      <div className="feld"><span>Teilung</span><div className="fraktionen-wahl">{DIVISIONS.map((x) => <button type="button" key={x.value} title={x.label} aria-label={x.label} aria-pressed={a.division === x.value} onClick={() => set({ division: x.value })}><Shield arms={{ ...a, division: x.value, charge: '' }} size={34} title={x.label} /></button>)}</div></div>
      {colors('Grund', 'a')}{colors('Zweite Farbe', 'b')}{colors('Farbe des Zeichens', 'chargeColor')}
      <div className="feld"><span>Zeichen</span><div className="fraktionen-wahl zeichen"><button type="button" aria-pressed={!a.charge} onClick={() => set({ charge: '' })}>ohne</button>{Object.entries(CHARGES).map(([k, x]) => <button type="button" key={k} title={x.label} aria-label={x.label} aria-pressed={a.charge === k} onClick={() => set({ charge: k })}><x.icon aria-hidden /></button>)}</div></div>
      <Field label="Eigenes Bild statt Wappen"><ImagePicker height={90} value={f.image} onChange={(image) => void updateEntity(f.id, { image })} /></Field></div></div>
  </Modal>;
}
