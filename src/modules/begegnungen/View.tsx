import { useMemo, useState } from 'react';
import { createEntity, db, deleteEntity, duplicateEntity, newId, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity } from '@/core/hooks';
import { crLabel } from '@/core/rules';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { EncounterData, Entity, Id, MonsterData } from '@/core/types';
import { Button, Chip, ConfirmButton, EmptyState, EntityPicker, Field, IconButton, LinkButton, ListDetail, Meter, Modal, NumberInput, Page, PageHead, Segmented, Select, Stat, Tabs, TagsInput, TextArea, TextInput, Toggle } from '@/ui';
import Icon from '~icons/game-icons/battle-gear'; import Plus from '~icons/lucide/plus'; import Close from '~icons/lucide/x'; import Swords from '~icons/game-icons/crossed-swords'; import Ball from '~icons/game-icons/crystal-ball'; import Save from '~icons/lucide/bookmark-plus'; import Trash from '~icons/lucide/trash';
import { bereiteKampf } from '../kampf/aktionen';
import { GegnerWahl } from '../kampf/GegnerWahl';
import { Medaillon } from '../kampf/Medaillon';
import { Aufstellung } from './Aufstellung';
import { Glut } from './Glut';
import { useGruppe, useMonster, zeilen } from './gruppe';
import { type Ergebnis, simBeispiel, simGegner, simHeld, simuliere } from './probelauf';
import { beurteile } from './rechnen';
import './begegnungen.css';

const VERHALTEN: { value: NonNullable<MonsterData['behaviour']>; label: string }[] = [{ value: 'aggressiv', label: 'Aggressiv' }, { value: 'defensiv', label: 'Defensiv' }, { value: 'taktisch', label: 'Taktisch' }, { value: 'aengstlich', label: 'Ängstlich' }, { value: 'beschuetzend', label: 'Beschützend' }, { value: 'hinterhaeltig', label: 'Hinterhältig' }];

export default function BegegnungenView({ id, query }: ModuleViewProps) {
  const campaign = useCampaignId();
  const liste = useEntities('encounter', { scope: 'kampagne', sort: (a, b) => Number(!!a.data.playedAt) - Number(!!b.data.playedAt) || b.updatedAt - a.updatedAt }), vorlagen = useEntities('encounter', { scope: 'bibliothek' }) ?? [];
  const e = useEntity<'encounter'>(id);
  const neu = async () => navigate(`m/begegnungen/${(await createEntity('encounter', { name: 'Neue Begegnung', campaignId: campaign })).id}`);
  const ausVorlage = async (v: Entity<'encounter'>) => { const k = await duplicateEntity<'encounter'>(v.id, { campaignId: campaign, name: v.name, tags: v.tags.filter((t) => t !== 'Vorlage') }); if (k) navigate(`m/begegnungen/${k.id}`); };
  return <Page><ListDetail open={!!id} width={270} list={<div className="stapel"><Button variant="haupt" icon={Plus} onClick={() => void neu()}>Neue Begegnung</Button>
    <div>{liste?.map((x) => <ListenZeile key={x.id} e={x} an={x.id === id} />)}</div>
    {!!vorlagen.length && <><h4>Vorlagen</h4><div>{vorlagen.map((v) => <div key={v.id} className="beg-vorlage"><b>{v.name}</b><Button size="klein" onClick={() => void ausVorlage(v)}>Nutzen</Button><ConfirmButton size="klein" variant="geist" icon={Trash} ask="Sicher?" aria-label={`Vorlage ${v.name} löschen`} onConfirm={() => void deleteEntity(v.id)} /></div>)}</div></>}</div>}>
    {e && !e.deletedAt ? <Bau key={e.id} e={e} sofort={query.get('start') === '1'} /> : <><PageHead icon={Icon} title="Begegnungen" lead="Stelle Gegner zusammen und sieh sofort, wie heiß es wird." />{liste?.length ? <div className="beg-auslage">{liste.map((x) => <Karte key={x.id} e={x} />)}</div> : <EmptyState icon={Swords} title="Noch keine Begegnung geplant" action={<Button variant="haupt" icon={Plus} onClick={() => void neu()}>Neue Begegnung</Button>}>Gegner, Wellen, Beute und Aufstellung bereitest du hier vor. Am Spielabend reicht ein Tipp auf „Kampf starten“.</EmptyState>}</>}
  </ListDetail></Page>;
}
/** One planned fight on the overview: who waits, how hot it gets and where. */
function Karte({ e }: { e: Entity<'encounter'> }) {
  const m = useMonster(e.data), g = useGruppe(), foes = e.data.foes.filter((f, i, l) => m.get(f.monsterId) && l.findIndex((x) => x.monsterId === f.monsterId) === i).map((f) => ({ ...f, count: e.data.foes.reduce((s, x) => s + (x.monsterId === f.monsterId ? x.count : 0), 0) })), map = useEntity<'map'>(e.data.mapId);
  return <a className="beg-karte" href={moduleHref('begegnungen', e.id)} data-gespielt={!!e.data.playedAt || undefined}>
    <span className="beg-reihe">{foes.slice(0, 4).map((f) => <Medaillon key={f.id} entityId={f.monsterId} name={m.get(f.monsterId)!.name} size={62} boss={!!m.get(f.monsterId)!.data.legendary} />)}</span>
    <b>{e.name}</b><span>{foes.length ? foes.map((f) => `${f.count} × ${m.get(f.monsterId)!.name}`).join(', ') : 'Noch ohne Gegner'}</span>
    {!!foes.length && <Glut klein u={beurteile(g.stufen, zeilen(e.data, m), g.regeln)} />}
    <small>{[e.data.playedAt && 'Gespielt', map && !map.deletedAt && map.name, e.data.goal].filter(Boolean).join(', ')}</small></a>;
}
function ListenZeile({ e, an }: { e: Entity<'encounter'>; an: boolean }) {
  const m = useMonster(e.data), g = useGruppe(), u = beurteile(g.stufen, zeilen(e.data, m), g.regeln), n = e.data.foes.reduce((s, f) => s + f.count, 0);
  return <a className="eintrag" href={moduleHref('begegnungen', e.id)} aria-current={an}><i className={`glut-punkt glut-${u.grad}`} aria-hidden /><div><b>{e.name}</b><small>{e.data.playedAt ? 'Gespielt' : n ? `${u.stufe}, ${n} Gegner` : 'Noch ohne Gegner'}</small></div></a>;
}

function Bau({ e, sofort }: { e: Entity<'encounter'>; /** came from the scene: ask at once who fights */ sofort?: boolean }) {
  const d = e.data, monster = useMonster(d), g = useGruppe(), campaign = useCampaignId();
  const [regeln, setRegeln] = useState<'2024' | '2014' | null>(null), [tab, setTab] = useState<'gegner' | 'plan' | 'karte' | 'beute'>('gegner'), [start, setStart] = useState(!!sofort && !!e.data.foes.length), [lauf, setLauf] = useState<Ergebnis | null>(null);
  const u = beurteile(g.stufen, zeilen(d, monster), regeln ?? g.regeln);
  const set = (data: Partial<EncounterData>) => void updateEntity<'encounter'>(e.id, { data });
  const zeile = (id: Id, p: Partial<EncounterData['foes'][number]>) => void updateEntity<'encounter'>(e.id, (x) => { x.data.foes = x.data.foes.map((f) => (f.id === id ? { ...f, ...p } : f)); });
  const add = (m: Entity<'monster'>) => void updateEntity<'encounter'>(e.id, (x) => { const f = x.data.foes.find((y) => y.monsterId === m.id && (y.wave ?? 1) === 1); if (f) f.count++; else x.data.foes.push({ id: newId(), monsterId: m.id, count: 1, wave: 1 }); });
  const wellen = useMemo(() => [...new Set(d.foes.map((f) => f.wave ?? 1))].sort((a, b) => a - b), [d.foes]);
  const welle = (n: number, p: { round?: number; text?: string }) => { const alt = d.waves?.find((w) => w.n === n) ?? { n, round: n }; set({ waves: [...(d.waves ?? []).filter((w) => w.n !== n), { ...alt, ...p }] }); };
  const probe = () => { const feinde = d.foes.flatMap((f) => { const m = monster.get(f.monsterId); return m ? Array.from({ length: f.count }, () => simGegner(m.name, m.data, { welle: (f.wave ?? 1) > 1 ? d.waves?.find((w) => w.n === f.wave)?.round ?? f.wave : 1, behaviour: f.behaviour })) : []; }); setLauf(simuliere(g.helden.length ? g.helden.map(simHeld) : simBeispiel(g.frei.n, g.frei.level), feinde)); };
  const loot = d.loot ?? {}, leer = !d.foes.length;
  return <div className="stapel beg" style={{ '--s': '18px' } as any}>
    <a className="beg-zurueck" href="#/m/begegnungen">Alle Begegnungen</a>
    <div className="beg-kopf"><TextInput className="beg-name" aria-label="Name der Begegnung" value={e.name} onChange={(name) => void updateEntity(e.id, { name })} />
      <div className="reihe"><Button icon={Ball} disabled={leer} onClick={probe}>Probelauf</Button><Button variant="haupt" icon={Swords} disabled={leer} onClick={() => setStart(true)}>Kampf starten</Button></div></div>
    <section className="beg-glut"><Glut u={u} /><div className="beg-gruppe">{g.helden.length ? <span>{g.helden.map((h) => h.name).join(', ')} ({g.stufen.length === new Set(g.stufen).size && g.stufen.length > 1 ? `Stufen ${g.stufen.join(', ')}` : `Stufe ${[...new Set(g.stufen)].join(', ')}`})</span> : <span className="reihe">Angenommen: <NumberInput label="Anzahl Helden" value={g.frei.n} min={1} max={10} onChange={(n) => g.setFrei({ ...g.frei, n })} /> auf Stufe <NumberInput label="Stufe" value={g.frei.level} min={1} max={20} onChange={(level) => g.setFrei({ ...g.frei, level })} /></span>}
      <Segmented label="Regeln" value={u.regeln} onChange={setRegeln} options={[{ value: '2024', label: 'Regeln 2024' }, { value: '2014', label: 'Regeln 2014' }]} /></div>
      {u.warnungen.map((w) => <p key={w} className="beg-warnung">{w}</p>)}</section>
    <div className="beg-spalten"><section className="beg-front">{leer ? <EmptyState icon={Swords} title="Wer wartet hier?">Tippe rechts Monster an. Jeder Tipp stellt eins dazu.</EmptyState> : wellen.map((n) => <div key={n} className="beg-welle"><header><h3>{n === 1 ? 'Von Anfang an' : `Welle ${n}`}</h3>{n > 1 && <><span>ab Runde</span><NumberInput label={`Runde der Welle ${n}`} value={d.waves?.find((w) => w.n === n)?.round ?? n} min={2} onChange={(round) => welle(n, { round })} /><TextInput aria-label={`Text der Welle ${n}`} placeholder="Was passiert, wenn sie kommen?" value={d.waves?.find((w) => w.n === n)?.text ?? ''} onChange={(text) => welle(n, { text })} /></>}</header>
      {d.foes.filter((f) => (f.wave ?? 1) === n).map((f) => { const m = monster.get(f.monsterId); return <article key={f.id} className="beg-gegner"><Medaillon entityId={f.monsterId} name={m?.name ?? 'Fehlt'} size={82} hidden={f.hidden} boss={!!m?.data.legendary} /><div><h4>{m?.name ?? 'Monster gelöscht'}</h4>{m && <p>HG {crLabel(m.data.cr)}, RK {m.data.ac}, {m.data.hp} TP, {(m.data.xp * f.count).toLocaleString('de-DE')} EP</p>}
        <div className="reihe"><Select label={`Verhalten ${m?.name}`} value={f.behaviour ?? m?.data.behaviour ?? 'aggressiv'} onChange={(behaviour) => zeile(f.id, { behaviour })} options={VERHALTEN} /><Select label={`Welle ${m?.name}`} value={String(n)} onChange={(w) => zeile(f.id, { wave: Number(w) })} options={[1, 2, 3, 4, 5].map((w) => ({ value: String(w), label: w === 1 ? 'Von Anfang an' : `Welle ${w}` }))} /><Toggle checked={f.hidden} onChange={(hidden) => zeile(f.id, { hidden })}>Versteckt</Toggle></div></div>
        <NumberInput label={`Anzahl ${m?.name}`} value={f.count} min={1} max={40} onChange={(count) => zeile(f.id, { count })} /><IconButton icon={Close} label={`${m?.name ?? 'Zeile'} entfernen`} onClick={() => set({ foes: d.foes.filter((x) => x.id !== f.id), placements: d.placements?.filter((p) => p.foeId !== f.id) })} /></article>; })}</div>)}
    </section><aside className="beg-rechts"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'gegner', label: 'Monster' }, { value: 'plan', label: 'Ablauf' }, { value: 'karte', label: 'Karte' }, { value: 'beute', label: 'Beute' }]} />
      {tab === 'gegner' && <GegnerWahl onAdd={add} />}
      {tab === 'karte' && <Aufstellung e={e} monster={monster} />}
      {tab === 'plan' && <div className="stapel"><Field label="Ziel"><TextInput value={d.goal} placeholder="Das Ritual aufhalten" onChange={(goal) => set({ goal })} /></Field><Field label="Rundengrenze" hint="0 heißt ohne Grenze"><NumberInput label="Rundengrenze" value={d.timeLimit ?? 0} min={0} onChange={(v) => set({ timeLimit: v || null })} /></Field><Field label="Wann fliehen die Gegner?"><TextInput value={d.flee} placeholder="Wenn die Anführerin fällt" onChange={(flee) => set({ flee })} /></Field><div className="feld"><span>Gefahren im Gelände</span><TagsInput value={d.hazards ?? []} placeholder="Gefahr, Enter" onChange={(hazards) => set({ hazards })} /></div><Field label="Notizen"><TextArea value={e.secret} onChange={(secret) => void updateEntity(e.id, { secret })} /></Field></div>}
      {tab === 'beute' && <div className="stapel"><Field label="Gold"><NumberInput label="Gold" value={loot.gold ?? 0} min={0} step={5} onChange={(gold) => set({ loot: { ...loot, gold } })} /></Field><div className="reihe">{(loot.itemIds ?? []).map((i) => <Ding key={i} id={i} weg={() => set({ loot: { ...loot, itemIds: loot.itemIds!.filter((x) => x !== i) } })} />)}</div><Field label="Gegenstand dazulegen"><EntityPicker kind="item" value={null} exclude={loot.itemIds} onChange={(i) => i && set({ loot: { ...loot, itemIds: [...(loot.itemIds ?? []), i] } })} /></Field><Field label="Sonst noch"><TextArea rows={3} value={loot.text} placeholder="Eine halb verbrannte Karte" onChange={(text) => set({ loot: { ...loot, text } })} /></Field></div>}
    </aside></div>
    <div className="reihe beg-ende"><Button icon={Save} disabled={leer} onClick={async () => { const x = await db.entities.get(e.id); if (!x) return; await createEntity('encounter', { name: e.name, campaignId: null, tags: [...new Set([...e.tags, 'Vorlage'])], secret: x.secret, source: 'eigen', data: { ...x.data, mapId: null, placements: [], playedAt: undefined } }); toast('Als Vorlage gesichert, in jeder Kampagne nutzbar.', { tone: 'gut' }); }}>Als Vorlage sichern</Button>{d.playedAt && <Button onClick={() => set({ playedAt: undefined })}>Nochmal bereitlegen</Button>}<ConfirmButton icon={Trash} variant="geist" onConfirm={() => { void deleteEntity(e.id); navigate('m/begegnungen'); toast(`${e.name} gelöscht.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></div>
    {lauf && <Orakel r={lauf} beispiel={!g.helden.length} onClose={() => setLauf(null)} />}
    {start && <Startfrage e={e} helden={g.helden} campaign={campaign} onClose={() => { setStart(false); if (sofort) navigate(`m/begegnungen/${e.id}`, true); }} />}
  </div>;
}
function Ding({ id, weg }: { id: Id; weg: () => void }) { const e = useEntity(id); return e ? <Chip onRemove={weg}>{e.name}</Chip> : null; }

function Startfrage({ e, helden, campaign, onClose }: { e: Entity<'encounter'>; helden: Entity<'character'>[]; campaign: Id | null; onClose: () => void }) {
  const [ohne, setOhne] = useState<Id[]>([]), [wurf, setWurf] = useState(false), [figuren, setFiguren] = useState(true);
  const los = async () => { const k = await bereiteKampf({ campaignId: campaign, encounter: e, gegner: e.data.foes, party: helden.filter((h) => !ohne.includes(h.id)).map((h) => h.id), mapId: e.data.mapId, heldenWuerfeln: wurf, figuren }); navigate(`m/kampf/${k.id}`); };
  return <Modal title={e.name} onClose={onClose} footer={<><Button onClick={onClose}>Abbrechen</Button><Button variant="haupt" icon={Swords} onClick={() => void los()}>Initiative würfeln</Button></>}><div className="stapel">
    {helden.length ? <><h4>Wer kämpft mit?</h4><div className="reihe">{helden.map((h) => <Toggle key={h.id} checked={!ohne.includes(h.id)} onChange={(v) => setOhne((o) => (v ? o.filter((x) => x !== h.id) : [...o, h.id]))}>{h.name}</Toggle>)}</div><Toggle checked={wurf} onChange={setWurf}>Auch für die Gruppe Initiative würfeln</Toggle></> : <p>In dieser Kampagne gibt es noch keine Charaktere. Du kannst trotzdem nur die Gegner verwalten oder zuerst <a href="#/m/charaktere">Charaktere anlegen</a>.</p>}
    {e.data.mapId && <Toggle checked={figuren} onChange={setFiguren}>Fehlende Figuren auf die Karte stellen</Toggle>}<p className="leise">Die Gegner würfeln ihre Initiative selbst. Du kannst danach alles ändern.</p></div></Modal>;
}
/** Result of the trial run, as an oracle rather than a table. */
function Orakel({ r, beispiel, onClose }: { r: Ergebnis; beispiel: boolean; onClose: () => void }) {
  const p = Math.round(r.sieg * 100), spruch = p >= 97 ? 'Ein sicherer Sieg.' : p >= 85 ? 'Die Gruppe gewinnt meistens.' : p >= 60 ? 'Ein echter Kampf, der kippen kann.' : p >= 30 ? 'Sehr gefährlich.' : 'Ohne Plan endet das böse.';
  const max = Math.max(1, ...r.helden.map((h) => h.schaden));
  return <Modal title="Probelauf" onClose={onClose} width={640}><div className="stapel orakel"><div className="orakel-kugel" style={{ '--p': `${p}%` } as any}><b>{p} %</b><span>Siegchance</span></div><h3>{spruch}</h3>
    <div className="reihe orakel-werte"><Stat value={r.runden.toFixed(1).replace('.', ',')} label="Runden im Schnitt" /><Stat value={r.laeufe} label="Kämpfe durchgespielt" /></div>
    <ul>{r.helden.map((h) => <li key={h.id}><b>{h.name}</b><Meter value={h.schaden} max={max} color="var(--blut)" label={`Schaden ${h.name}`} /><span>{Math.round(h.schaden)} Schaden, geht in {Math.round(h.boden * 100)} % zu Boden</span></li>)}</ul>
    <p className="leise">Gespielt mit einfacher Taktik und typischen Werten der Klassen{beispiel ? ' (Beispielgruppe, weil noch keine Charaktere da sind)' : ''}. Kluge Ideen am Tisch ändern alles.</p></div></Modal>;
}
