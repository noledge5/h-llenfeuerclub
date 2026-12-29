import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useAssetUrl } from '@/core/assets';
import { campaignCalendar, formatDate, formatTime } from '@/core/clock';
import { db, newId, updateEntity } from '@/core/db';
import { useEntity } from '@/core/hooks';
import { moduleById } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast, useApp } from '@/core/store';
import type { CharacterData, Entity, Id } from '@/core/types';
import { Button, Chip, ConfirmButton, EmptyState, EntityChip, EntityPicker, EntityRow, Field, IconButton, ImagePicker, kindInfo, LinkButton, MarkdownEditor, Meter, Modal, Page, Panel, Segmented, Slider, Tabs, TextArea, TextInput } from '@/ui';
import Table from '~icons/game-icons/round-table';
import Castle from '~icons/game-icons/castle';
import Hourglass from '~icons/game-icons/hourglass';
import Rewind from '~icons/game-icons/backward-time';
import Branch from '~icons/game-icons/tree-branch';
import Hero from '~icons/game-icons/visored-helm';
import Archive from '~icons/lucide/archive';
import Unarchive from '~icons/lucide/archive-restore';
import Back from '~icons/lucide/arrow-left';
import Camera from '~icons/lucide/camera';
import Check from '~icons/lucide/check';
import Compare from '~icons/lucide/git-compare';
import Copy from '~icons/lucide/copy';
import Dice from '~icons/lucide/sparkles';
import Remove from '~icons/lucide/x';
import Restore from '~icons/lucide/rotate-ccw';
import Trash from '~icons/lucide/trash-2';
import { CampaignCover } from './Cover';
import { copyCampaign, entitiesOf } from './kopie';
import { landscape, SCENERIES } from './landschaft';
import { Changes } from './Changes';
import { compare, type Comparison } from './unterschied';
import { duplicate, realDate, removeCampaign, RULES, useNextSession } from './View';
import { deleteSnapshot, KEEP, listSnapshots, readSnapshot, rewind, type Snapshot, takeSnapshot } from './zeitpunkte';

type Tab = 'ueberblick' | 'tischregeln' | 'aussehen' | 'zeitlinien';
export function CampaignPage({ id, tab: raw }: { id: Id; tab?: string }) {
  const c = useEntity<'campaign'>(id), active = useApp((s) => s.campaignId) === id, setCampaign = useApp((s) => s.setCampaign);
  const missing = useLiveQuery(async () => { const e = await db.entities.get(id); return !e || !!e.deletedAt; }, [id]);
  const parent = useEntity<'campaign'>(c?.data.parentId), background = useAssetUrl(c?.data.background);
  const tab = (['tischregeln', 'aussehen', 'zeitlinien'].includes(raw ?? '') ? raw : 'ueberblick') as Tab;
  if (missing) return <Page><EmptyState icon={Castle} title="Diese Kampagne gibt es nicht mehr" action={<LinkButton href="#/m/kampagnen" variant="haupt">Zur Halle der Kampagnen</LinkButton>}>Vielleicht liegt sie im Papierkorb unter Einstellungen.</EmptyState></Page>;
  if (!c || c.kind !== 'campaign') return null;
  const set = (data: Partial<Entity<'campaign'>['data']>) => void updateEntity<'campaign'>(id, { data });
  return <Page className="kampagnen">
    {background && <div className="kampagnen-hintergrund" style={{ backgroundImage: `url(${background})` }} aria-hidden />}
    <section className="kampagnen-held kopf-klein"><CampaignCover campaign={c} />
      <div className="kampagnen-held-text">
        <a className="kampagnen-zurueck" href="#/m/kampagnen"><Back aria-hidden />Alle Kampagnen</a>
        <h1 className="kampagnen-titel"><TextInput aria-label="Name der Kampagne" value={c.name} onChange={(name) => name.trim() && void updateEntity(id, { name })} /></h1>
        <TextInput className="kampagnen-unter" aria-label="Untertitel" placeholder="Untertitel, zum Beispiel ein Versprechen" value={c.data.subtitle} onChange={(subtitle) => set({ subtitle })} />
        <div className="reihe">{active ? <Chip color="var(--gut)">Aktive Kampagne</Chip> : <Button variant="haupt" onClick={() => { setCampaign(id); toast(`Du spielst jetzt „${c.name}“`); }}>Hierher wechseln</Button>}<Chip>{RULES[c.data.rules]}</Chip>{c.data.archived && <Chip icon={Archive}>Archiviert</Chip>}{parent && <span className="kampagnen-zweig">Zeitlinie von <a href={`#/m/kampagnen/${parent.id}/zeitlinien`}>{parent.name}</a></span>}
          <span className="kampagnen-knoepfe"><IconButton icon={Copy} label="Kopieren" onClick={() => void duplicate(c)} /><IconButton icon={c.data.archived ? Unarchive : Archive} label={c.data.archived ? 'Aus dem Archiv holen' : 'Archivieren'} onClick={() => set({ archived: !c.data.archived })} /><ConfirmButton variant="geist" icon={Trash} aria-label="Löschen" title="Löschen" ask="Löschen?" onConfirm={() => void removeCampaign(c)} /></span></div>
      </div></section>
    <Tabs<Tab> value={tab} onChange={(t) => navigate(`m/kampagnen/${id}${t === 'ueberblick' ? '' : `/${t}`}`)} tabs={[{ value: 'ueberblick', label: 'Überblick', icon: Castle }, { value: 'tischregeln', label: 'Tischregeln', icon: Table }, { value: 'aussehen', label: 'Aussehen', icon: Dice }, { value: 'zeitlinien', label: 'Zeitlinien', icon: Rewind }]} />
    {tab === 'ueberblick' && <Overview c={c} set={set} />}
    {tab === 'tischregeln' && <div className="kampagnen-spalten"><Panel title="So spielen wir" icon={Table}><MarkdownEditor label="Tischregeln" rows={12} value={c.data.tableRules} onChange={(tableRules) => set({ tableRules })} placeholder={'- Wer dran ist, redet.\n- Wer „Stopp“ sagt, wird sofort gehört.'} /></Panel>
      <Panel title="Regelwerk"><div className="stapel"><Segmented label="Regelwerk" value={c.data.rules} onChange={(rules) => set({ rules })} options={[{ value: '2024', label: '2024' }, { value: '2014', label: '2014' }, { value: 'frei', label: 'Frei' }]} /><p className="leise">Neue Charakterbögen und das Regelwerk richten sich danach. Bestehende Bögen bleiben, wie sie sind.</p>
        <Field label="Grenzen und Themen" hint="Was kommt nicht vor, was nur angedeutet? Nur für dich."><TextArea rows={5} value={c.data.limits} onChange={(limits) => set({ limits })} placeholder="Zum Beispiel: Spinnen nur beschreiben, nicht zeigen." /></Field></div></Panel></div>}
    {tab === 'aussehen' && <div className="kampagnen-spalten gleich"><Panel title="Landschaft"><div className="stapel"><fieldset className="kampagnen-wahl"><legend className="sr">Landschaft</legend>{SCENERIES.map((s) => <label key={s.id}><input type="radio" name="landschaft" checked={(c.data.scenery ?? 'glut') === s.id} onChange={() => set({ scenery: s.id })} /><img src={landscape(s.id, c.data.coverSeed ?? c.id)} alt="" /><b>{s.name}</b><small>{s.hint}</small></label>)}</fieldset><Button icon={Dice} onClick={() => set({ coverSeed: newId() })}>Neu zeichnen</Button><p className="leise">Die Landschaft färbt auch das Panorama der Startseite.</p></div></Panel>
      <Panel title="Eigene Bilder"><div className="stapel" style={{ '--s': '18px' } as any}><Field label="Titelbild"><ImagePicker value={c.image} onChange={(image) => void updateEntity(id, { image })} /></Field><Field label="Hintergrund dieser Seite"><ImagePicker value={c.data.background} onChange={(b) => set({ background: b ?? null })} /></Field></div></Panel></div>}
    {tab === 'zeitlinien' && <Timelines c={c} />}
  </Page>;
}

/** An empty campaign says what comes first. Gone as soon as there are a story, heroes and an evening. */
function Anfang({ counts }: { counts: Map<string, number> }) {
  const steps = [
    { href: '#/m/abenteuer?neu=1', done: !!counts.get('scene'), name: 'Eine Geschichte wählen', text: 'Such dir ein Gerüst aus. Die Szenen sind schon da, du gibst Orten und Personen Namen.' },
    { href: '#/m/charaktere', done: !!counts.get('character'), name: 'Figuren erschaffen', text: 'Ein Klick auf eine Klasse, und der Bogen ist fertig ausgerechnet.' },
    { href: '#/m/sitzungen', done: !!counts.get('session'), name: 'Den Abend planen', text: 'Wann trefft ihr euch, und was muss vorher fertig sein?' },
  ], next = steps.findIndex((s) => !s.done);
  if (next < 0) return null;
  return <section className="kampagnen-anfang" aria-label="So geht es los"><ol>{steps.map((s, i) => <li key={s.name}><a href={s.href} data-fertig={s.done || undefined} aria-current={i === next ? 'step' : undefined}><i aria-hidden>{s.done ? <Check /> : i + 1}</i><span><b>{s.name}{s.done && <span className="sr"> (erledigt)</span>}</b><small>{s.text}</small></span></a></li>)}</ol></section>;
}
function Overview({ c, set }: { c: Entity<'campaign'>; set: (d: Partial<Entity<'campaign'>['data']>) => void }) {
  const next = useNextSession(c.id), cal = useLiveQuery(() => campaignCalendar(c), [c.data.calendarId]);
  const party = useLiveQuery(async () => (await db.entities.bulkGet(c.data.party ?? [])).filter((e) => e && !e.deletedAt) as Entity<'character'>[], [String(c.data.party)]);
  const counts = useLiveQuery(async () => { const m = new Map<string, number>(); await db.entities.where('campaignId').equals(c.id).each((e) => { if (!e.deletedAt && e.kind !== 'campaign') m.set(e.kind, (m.get(e.kind) ?? 0) + 1); }); return m; }, [c.id]);
  const shown = (['scene', 'quest', 'npc', 'place', 'faction', 'lore', 'monster', 'encounter', 'map', 'handout', 'session'] as const).filter((k) => counts?.get(k));
  return <>{counts && <Anfang counts={counts} />}<div className="kampagnen-spalten"><div className="stapel" style={{ '--s': '16px' } as any}>
    <Panel title="Worum geht es?"><MarkdownEditor label="Beschreibung" value={c.body} onChange={(body) => void updateEntity(c.id, { body })} placeholder="Zwei, drei Sätze, die du am ersten Abend vorlesen würdest." /></Panel>
    <Panel title="Gruppe" icon={Hero}><div className="stapel">{party?.map((h) => { const d = h.data as CharacterData; return <EntityRow key={h.id} entity={h} onClick={() => useApp.getState().peek(h.id)} sub={[d.species, d.classes?.map((k) => `${k.name} ${k.level}`).join(' / '), d.player && `gespielt von ${d.player}`].filter(Boolean).join(', ')} right={<span className="kampagnen-tp"><Meter value={d.hp} max={d.maxHp} color="var(--blut)" label="Trefferpunkte" /><small>{d.hp} von {d.maxHp} TP</small></span>} />; })}
      {!!party?.length && <details className="kampagnen-entfernen"><summary>Jemanden aus der Gruppe nehmen</summary><div className="reihe">{party.map((h) => <Button key={h.id} size="klein" icon={Remove} onClick={() => set({ party: c.data.party.filter((x) => x !== h.id) })}>{h.name}</Button>)}</div></details>}
      {party && !party.length && <p className="leise">Noch niemand dabei. Suche einen Charakter oder tippe einen neuen Namen.</p>}
      <EntityPicker kind="character" value={null} placeholder="Charakter zur Gruppe holen" exclude={c.data.party} onChange={(h) => h && set({ party: [...(c.data.party ?? []), h] })} /></div></Panel>
    <Panel title="Nur für dich"><MarkdownEditor label="Geheimnis der Kampagne" rows={5} value={c.secret} onChange={(secret) => void updateEntity(c.id, { secret })} placeholder="Was steckt wirklich dahinter?" /></Panel>
  </div><div className="stapel" style={{ '--s': '16px' } as any}>
    <Panel title="Stand der Dinge" icon={Hourglass}><dl className="kampagnen-stand">
      <dt>Nächste Sitzung</dt><dd>{next ? <><EntityChip id={next.id} />{next.data.date && <small>{realDate(next.data.date)}</small>}</> : moduleById('sitzungen') ? <LinkButton size="klein" href="#/m/sitzungen">Sitzung planen</LinkButton> : 'Noch nicht geplant'}</dd>
      <dt>Zeit im Spiel</dt><dd>{formatDate(c.data.time, cal)}, {formatTime(c.data.time, cal)} Uhr</dd>
      <dt>Aufenthaltsort</dt><dd><EntityPicker kind="place" value={c.data.locationId} onChange={(locationId) => set({ locationId })} /></dd>
      <dt>Fortschritt</dt><dd><div className="kampagnen-fortschritt"><Slider label="Fortschritt" value={c.data.progress ?? 0} onChange={(progress) => set({ progress })} /><span>{c.data.progress ?? 0} %</span></div></dd></dl></Panel>
    {!!shown.length && <Panel title="Was drinsteckt"><div className="kampagnen-inhalt">{shown.map((k) => { const i = kindInfo(k), n = counts!.get(k)!; return <span key={k}><i.icon aria-hidden /><b>{n}</b>{n === 1 ? i.one : i.many}</span>; })}</div></Panel>}
  </div></div></>;
}

const KIND: Record<Snapshot['kind'], string> = { hand: 'Von Hand', sitzung: 'Sitzungsbeginn', tag: 'Täglich', sicherheit: 'Automatisch davor' };
const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);
function Timelines({ c }: { c: Entity<'campaign'> }) {
  const list = useLiveQuery(() => listSnapshots(c.id), [c.id]), [name, setName] = useState(''), [branch, setBranch] = useState(''), [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState<{ snap: Snapshot; result: Comparison } | null>(null);
  const cal = useLiveQuery(() => campaignCalendar(c), [c.data.calendarId]);
  const family = useLiveQuery(async () => (await db.entities.where('kind').equals('campaign').filter((e) => !e.deletedAt).toArray()) as Entity<'campaign'>[], []);
  const children = family?.filter((e) => e.data.parentId === c.id) ?? [];
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { console.error(e); toast('Das hat nicht geklappt. Ist noch Speicher frei?', { tone: 'gefahr' }); } finally { setBusy(false); } };
  const back = (s: Snapshot) => run(async () => { const safe = await rewind(c.id, s.id); setDiff(null); toast(`Zurück bei „${s.name}“`, { tone: 'gut', action: safe && { label: 'Rückgängig', run: () => void rewind(c.id, safe.id) } }); });
  return <div className="kampagnen-spalten"><Panel title="Zeitpunkte" icon={Rewind}><div className="stapel">
    <p>Ein Zeitpunkt hält die ganze Kampagne fest. Zu Beginn jeder Sitzung und einmal am Tag geschieht das von selbst, die letzten {KEEP} bleiben.</p>
    <form className="kampagnen-eingabe" onSubmit={(e) => { e.preventDefault(); void run(async () => { await takeSnapshot(c.id, 'hand', name.trim() || 'Ohne Namen'); setName(''); toast('Zeitpunkt festgehalten', { tone: 'gut' }); }); }}><input className="eingabe" aria-label="Name des Zeitpunkts" placeholder="Zum Beispiel: Vor dem Bosskampf" value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" variant="haupt" icon={Camera} disabled={busy}>Festhalten</Button></form>
    <ol className="kampagnen-zeitstrahl">{list?.map((s) => <li key={s.id} data-art={s.kind}><div><b>{s.name}</b><small>{new Date(s.at).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })} · {KIND[s.kind]}</small><small>Im Spiel: {formatDate(s.time, cal)}, {formatTime(s.time, cal)} · {s.count} Einträge · {size(s.size)}</small></div>
      <span className="reihe"><Button size="klein" icon={Compare} disabled={busy} onClick={() => void run(async () => { const rows = await readSnapshot(c.id, s.id); if (rows) setDiff({ snap: s, result: compare(rows, await entitiesOf(c.id)) }); })}>Vergleichen</Button><ConfirmButton size="klein" icon={Restore} disabled={busy} ask="Zurückspulen?" onConfirm={() => void back(s)}>Zurückspulen</ConfirmButton><ConfirmButton size="klein" variant="geist" icon={Trash} aria-label="Zeitpunkt löschen" title="Zeitpunkt löschen" ask="Löschen?" onConfirm={() => void deleteSnapshot(c.id, s.id)} /></span></li>)}</ol>
    {list && !list.length && <p className="leise">Noch kein Zeitpunkt. Halte am besten jetzt den ersten fest.</p>}
  </div></Panel>
  <Panel title="Alternative Zeitlinien" icon={Branch}><div className="stapel">
    <p>Was wäre, wenn die Gruppe anders entschieden hätte? Eine Zeitlinie ist eine eigene Kampagne, die genau hier abzweigt. Das Original bleibt unberührt.</p>
    <form className="kampagnen-eingabe" onSubmit={(e) => { e.preventDefault(); if (branch.trim()) void run(async () => { const id = await copyCampaign(c.id, { name: branch.trim(), branch: true }); setBranch(''); toast('Zeitlinie abgezweigt', { tone: 'gut', action: { label: 'Dorthin wechseln', run: () => { useApp.getState().setCampaign(id); navigate(`m/kampagnen/${id}`); } } }); }); }}><input className="eingabe" aria-label="Name der Zeitlinie" placeholder="Zum Beispiel: Der Drache überlebt" value={branch} onChange={(e) => setBranch(e.target.value)} /><Button type="submit" icon={Branch} disabled={busy || !branch.trim()}>Abzweigen</Button></form>
    {!!children.length && <ul className="kampagnen-aeste">{children.map((k) => <li key={k.id}><a className="eintrag" href={`#/m/kampagnen/${k.id}`}><CampaignCover campaign={k} /><div><b>{k.name}</b><small>Abgezweigt am {formatDate(k.data.branchTime ?? k.data.time, cal)}</small></div></a></li>)}</ul>}
  </div></Panel>
  {diff && <Modal width={820} title={`Seit „${diff.snap.name}“`} onClose={() => setDiff(null)} footer={<><Button variant="geist" onClick={() => setDiff(null)}>Schließen</Button><ConfirmButton icon={Restore} ask="Wirklich zurückspulen?" onConfirm={() => void back(diff.snap)}>Hierher zurückspulen</ConfirmButton></>}><Changes diff={diff.result} /></Modal>}
  </div>;
}
