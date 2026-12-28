import { faceOf, focusOf } from '@/core/portrait';
import { type CSSProperties, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Dragon from '~icons/game-icons/dragon-head';
import DiceIcon from '~icons/game-icons/perspective-dice-six-faces-random';
import TableIcon from '~icons/game-icons/meeple';
import Encounter from '~icons/game-icons/crossed-swords';
import Back from '~icons/lucide/arrow-left';
import Copy from '~icons/lucide/copy-plus';
import Download from '~icons/lucide/download';
import Pen from '~icons/lucide/pencil';
import Pin from '~icons/lucide/pin';
import Plus from '~icons/lucide/plus';
import Scale from '~icons/lucide/chevrons-up-down';
import Star from '~icons/lucide/star';
import Faces from '~icons/lucide/scan-face';
import Text from '~icons/lucide/clipboard-paste';
import Trash from '~icons/lucide/trash-2';
import { useAssetUrl } from '@/core/assets';
import { createEntity, db, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity } from '@/core/hooks';
import { setFact, setFavorite, setMonsterOpen } from '@/core/library';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { crLabel, damageName, SIZES } from '@/core/rules';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, Chip, ConfirmButton, EmptyState, EntityChip, IconButton, LinkButton, Markdown, Panel, SearchInput, Segmented, Select, Toggle, PortraitButton } from '@/ui';
import { usePins } from './Cards';
import { ImportDialog, RandomDialog, ScaleDialog, ToEncounter, ToTable, exportMonster } from './dialogs';
import Editor from './Editor';
import { BEHAVIOURS, HABITATS, isSrd, lightOf, pictureOf, summaryOf, typeLine } from './lib';
import { TYPES } from './parse';
import { CRS, TEMPLATES } from './rules';
import { StatBlock } from './StatBlock';
import './bestiarium.css';

type Monster = Entity<'monster'>;
const light = (m: Monster) => ({ '--licht': lightOf(m.data) }) as CSSProperties;
const START = { q: '', from: 'alle' as 'alle' | 'eigene' | 'srd' | 'merk', type: '', size: '', habitat: '', family: '', lo: 0, hi: CRS.length - 1, sort: 'name' as 'name' | 'hg' };
// stays while you leave the module and come back
let kept = START;
const ROW = 58;

function Row({ m, active, top }: { m: Monster; active: boolean; top: number }) {
  const url = useAssetUrl(faceOf(m)), I = pictureOf(m);
  return <a className="best-zeile" style={{ ...light(m), top }} href={moduleHref('bestiarium', m.id)} aria-current={active || undefined}><i>{url ? <img src={url} alt="" /> : <I aria-hidden />}</i><div><b>{m.name}</b><small>{m.data.type}{m.data.subtype ? `, ${m.data.subtype}` : ''}</small></div><strong aria-label={`Herausforderungsgrad ${crLabel(m.data.cr)}`}>{crLabel(m.data.cr)}</strong></a>;
}
/** Only the rows in sight are in the page. */
function Rows({ list, id }: { list: Monster[]; id?: string }) {
  const box = useRef<HTMLDivElement>(null), [top, setTop] = useState(0), [h, setH] = useState(800);
  useLayoutEffect(() => { const el = box.current!; const r = new ResizeObserver(() => setH(el.clientHeight)); r.observe(el); return () => r.disconnect(); }, []);
  useEffect(() => { const i = list.findIndex((m) => m.id === id), el = box.current; if (el && i >= 0 && (i * ROW < el.scrollTop || (i + 1) * ROW > el.scrollTop + el.clientHeight)) el.scrollTop = i * ROW - el.clientHeight / 3; }, [id, !!list.length]);
  const a = Math.max(0, Math.floor(top / ROW) - 5), b = Math.min(list.length, Math.ceil((top + h) / ROW) + 5);
  return <nav ref={box} className="best-rollen" aria-label="Monster" onScroll={(e) => setTop(e.currentTarget.scrollTop)}><div style={{ height: list.length * ROW + 12 }}>{list.slice(a, b).map((m, i) => <Row key={m.id} m={m} active={m.id === id} top={(a + i) * ROW + 6} />)}</div></nav>;
}

export default function View({ id, query }: ModuleViewProps) {
  const all = useEntities('monster'), campaign = useCampaignId();
  const [f, setF] = useState(kept), q = useDeferredValue(f.q.trim().toLowerCase());
  const set = (p: Partial<typeof START>) => setF((o) => (kept = { ...o, ...p }));
  const wanted = query.get('neu'), [dialog, setDialog] = useState<string | null>(null), shown = dialog ?? (wanted === 'zufall' || wanted === 'text' ? wanted : null);
  const close = () => { setDialog(null); if (wanted) navigate(moduleHref('bestiarium', id), true); };
  const families = useMemo(() => [...new Set((all ?? []).map((m) => m.data.family).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'de')), [all]);
  const list = useMemo(() => (all ?? []).filter((m) => {
    const d = m.data;
    return d.cr >= CRS[f.lo] && d.cr <= CRS[f.hi] && (f.from === 'alle' || (f.from === 'merk' ? m.favorite : f.from === 'srd' ? isSrd(m) : !isSrd(m))) && (!f.type || d.type === f.type) && (!f.size || d.size === f.size) && (!f.habitat || d.habitat?.includes(f.habitat)) && (!f.family || d.family === f.family)
      && (!q || `${m.name} ${d.type} ${d.subtype ?? ''} ${d.family ?? ''} ${m.tags.join(' ')} ${m.id}`.toLowerCase().includes(q));
  }).sort((a, b) => (f.sort === 'hg' ? a.data.cr - b.data.cr : 0) || a.name.localeCompare(b.name, 'de')), [all, f, q]);
  const filtered = JSON.stringify({ ...f, sort: 0 }) !== JSON.stringify({ ...START, sort: 0 });
  const fresh = async () => { const e = await createEntity('monster', { name: 'Neues Monster', campaignId: campaign, source: 'eigen', data: { type: 'Monstrosität' } }); navigate(moduleHref('bestiarium', e.id, { bearbeiten: '1' })); };
  const pct = (i: number) => `${(i / (CRS.length - 1)) * 100}%`;
  return <div className={`best${id ? ' offen' : ''}`}>
    <div className="best-liste">
      <header>
        <div className="best-kopfzeile"><h1><Dragon aria-hidden />Bestiarium</h1><div className="reihe" style={{ gap: 2, flexWrap: 'nowrap' }}><IconButton icon={DiceIcon} label="Zufallsmonster" onClick={() => setDialog('zufall')} /><IconButton icon={Text} label="Statblock einlesen" onClick={() => setDialog('text')} /><IconButton icon={Plus} label="Neues Monster" onClick={fresh} /></div></div>
        <SearchInput value={f.q} onChange={(v) => set({ q: v })} placeholder="Name, Art oder Familie" />
        <Segmented label="Herkunft" value={f.from} onChange={(from) => set({ from })} options={[{ value: 'alle', label: 'Alle' }, { value: 'eigene', label: 'Eigene' }, { value: 'srd', label: 'SRD' }, { value: 'merk', label: 'Gemerkt' }]} />
        <div className="best-filter">
          <Select label="Art" value={f.type} empty="Jede Art" options={TYPES.map((t) => ({ value: t.id, label: t.plural }))} onChange={(type) => set({ type })} />
          <Select label="Größe" value={f.size} empty="Jede Größe" options={SIZES.map((s) => ({ value: s.id, label: s.name }))} onChange={(size) => set({ size })} />
          <Select label="Lebensraum" value={f.habitat} empty="Jeder Ort" options={Object.entries(HABITATS).map(([value, label]) => ({ value, label }))} onChange={(habitat) => set({ habitat })} />
          <Select label="Familie" value={f.family} empty="Jede Familie" options={families.map((x) => ({ value: x, label: x }))} onChange={(family) => set({ family })} />
          <div className="best-hg"><span>Herausforderungsgrad <b>{crLabel(CRS[f.lo])} bis {crLabel(CRS[f.hi])}</b></span><div style={{ '--von': pct(f.lo), '--bis': pct(f.hi) } as CSSProperties}>
            <input type="range" min={0} max={CRS.length - 1} value={f.lo} aria-label="Kleinster Herausforderungsgrad" aria-valuetext={crLabel(CRS[f.lo])} onChange={(e) => set({ lo: Math.min(Number(e.target.value), f.hi) })} />
            <input type="range" min={0} max={CRS.length - 1} value={f.hi} aria-label="Größter Herausforderungsgrad" aria-valuetext={crLabel(CRS[f.hi])} onChange={(e) => set({ hi: Math.max(Number(e.target.value), f.lo) })} /></div></div>
        </div>
        <div className="best-kopfzeile"><span role="status">{all?.length ? `${list.length} Monster` : 'Lädt …'}</span><span className="reihe" style={{ gap: 2 }}>{filtered && <Button variant="geist" size="klein" onClick={() => set({ ...START, sort: f.sort })}>Zurücksetzen</Button>}<Button variant="geist" size="klein" icon={Scale} onClick={() => set({ sort: f.sort === 'hg' ? 'name' : 'hg' })}>{f.sort === 'hg' ? 'nach HG' : 'nach Name'}</Button></span></div>
      </header>
      {all?.length && !list.length ? <EmptyState icon={Dragon} title="Nichts gefunden" action={<Button onClick={() => set({ ...START, sort: f.sort })}>Filter zurücksetzen</Button>}>Kein Monster passt zu allen Filtern.</EmptyState> : <Rows list={list} id={id} />}
    </div>
    {id ? <Detail key={id} id={id} edit={query.get('bearbeiten') === '1'} /> : <Welcome all={all ?? []} onType={(type) => set({ ...START, type })} featured={list.length ? list[Math.floor(Date.now() / 86_400_000) % list.length] : undefined} onRandom={() => setDialog('zufall')} onNew={fresh} onText={() => setDialog('text')} />}
    {shown === 'zufall' && <RandomDialog onClose={close} />}
    {shown === 'text' && <ImportDialog onClose={close} />}
  </div>;
}

function Stage({ m, edit }: { m: Monster; edit?: boolean }) {
  const url = useAssetUrl(m.image), I = pictureOf(m);
  return <header className="best-auftritt" style={light(m)}>{url ? <img src={url} alt="" style={focusOf(m)} /> : <I className="gestalt" aria-hidden />}{edit && <PortraitButton entity={m} />}<div className="best-siegel" aria-label={`Herausforderungsgrad ${crLabel(m.data.cr)}`}><span>HG</span><b>{crLabel(m.data.cr)}</b></div><h2>{m.name}</h2><p>{typeLine(m.data)}{m.data.alignment && `, ${m.data.alignment}`}</p></header>;
}
function Shelf({ title, list }: { title: string; list: Monster[] }) {
  return !list.length ? null : <section className="best-regal"><h3>{title}</h3><div>{list.map((m) => <Tile key={m.id} m={m} />)}</div></section>;
}
function Tile({ m }: { m: Monster }) {
  const url = useAssetUrl(m.image), I = pictureOf(m);
  return <a href={moduleHref('bestiarium', m.id)} style={light(m)}><i>{url ? <img src={url} alt="" style={focusOf(m)} /> : <I aria-hidden />}</i><b>{m.name}</b><small>HG {crLabel(m.data.cr)}, {m.data.type}</small></a>;
}
function Welcome({ all, onType, featured, onRandom, onNew, onText }: { all: Monster[]; onType: (type: string) => void; featured?: Monster; onRandom: () => void; onNew: () => void; onText: () => void }) {
  return <div className="best-detail">{featured && <a href={moduleHref('bestiarium', featured.id)} style={{ textDecoration: 'none' }} aria-label={`Monster des Tages: ${featured.name}`}><Stage m={featured} /></a>}
    <div className="best-leiste"><Button variant="haupt" icon={DiceIcon} onClick={onRandom}>Zufallsmonster</Button><Button icon={Plus} onClick={onNew}>Neues Monster</Button><Button icon={Text} onClick={onText}>Statblock einlesen</Button><LinkButton icon={Faces} href="#/m/medien/portraits">Porträts zuordnen</LinkButton></div>
    <Shelf title="Aus deiner Kampagne" list={all.filter((m) => m.campaignId !== null).sort((a, b) => b.data.cr - a.data.cr).slice(0, 12)} />
    <Shelf title="Gemerkt" list={all.filter((m) => m.favorite && m.campaignId === null).slice(0, 12)} />
    <section className="best-regal"><h3>Nach Art stöbern</h3><div className="best-arten">{TYPES.map((t) => ({ t, n: all.filter((m) => m.data.type === t.id).length })).filter((x) => x.n).map(({ t, n }) => <button key={t.id} type="button" onClick={() => onType(t.id)}><b>{t.plural}</b><small>{n}</small></button>)}</div></section>
    <p className="best-quelle">{all.length} Monster stehen bereit. Oben siehst du das Monster des Tages, links suchst du gezielt.</p>
  </div>;
}

function Detail({ id, edit }: { id: string; edit: boolean }) {
  const m = useEntity<'monster'>(id), campaign = useCampaignId(), { pins, toggle } = usePins(campaign), [dialog, setDialog] = useState<'tisch' | 'begegnung' | 'skala' | null>(null);
  const missing = useLiveQuery(async () => { const e = await db.entities.get(id); return !e || e.kind !== 'monster' || !!e.deletedAt; }, [id]);
  if (!m || m.kind !== 'monster' || m.deletedAt) return <div className="best-detail">{missing && <EmptyState icon={Dragon} title="Dieses Monster gibt es nicht mehr" action={<LinkButton href={moduleHref('bestiarium')}>Zur Liste</LinkButton>}>Vielleicht liegt es im Papierkorb.</EmptyState>}</div>;
  const own = !isSrd(m), d = m.data, close = () => setDialog(null);
  const variant = async (t?: (typeof TEMPLATES)[number]) => {
    const data = t ? t.apply(d) : d;
    const e = await duplicateEntity<'monster'>(m.id, { name: t ? `${m.name} (${t.name})` : own ? `${m.name} (Kopie)` : `${m.name} (Variante)`, campaignId: campaign, source: 'eigen', data, summary: summaryOf(data), favorite: false, links: [{ to: m.id, rel: 'Variante von' }] });
    if (e) navigate(moduleHref('bestiarium', e.id, t ? undefined : { bearbeiten: '1' }));
  };
  return <div className="best-detail">
    <Stage m={m} edit />
    <div className="best-leiste">
      <LinkButton className="best-zurueck" href={moduleHref('bestiarium')} icon={Back}>Liste</LinkButton>
      <Button variant="haupt" icon={TableIcon} onClick={() => setDialog('tisch')}>Auf den Spieltisch</Button>
      <Button icon={Encounter} onClick={() => setDialog('begegnung')}>In Begegnung</Button>
      {own ? <Button icon={Pen} pressed={edit} onClick={() => navigate(moduleHref('bestiarium', id, edit ? undefined : { bearbeiten: '1' }))}>{edit ? 'Fertig' : 'Bearbeiten'}</Button> : <Button icon={Copy} onClick={() => variant()}>Eigene Variante</Button>}
      <Button icon={Scale} onClick={() => setDialog('skala')}>Skalieren</Button>
      <Select className="best-vorlage" label="Vorlage anwenden" value="" empty="Vorlage …" options={[...TEMPLATES.map((t) => ({ value: t.id as string, label: t.name })), ...(own ? [{ value: 'kopie', label: 'Genaue Kopie' }] : [])]} onChange={(v) => { if (v === 'kopie') void variant(); const t = TEMPLATES.find((x) => x.id === v); if (t) void variant(t); }} />
      <span className="rechts">
        <IconButton icon={Pin} label={pins.includes(id) ? 'Vom Spielleiterschirm lösen' : 'An die Monsterkarten im Spielleiterschirm heften'} pressed={pins.includes(id)} onClick={() => toggle(id)} />
        <IconButton icon={Star} label={m.favorite ? 'Nicht mehr merken' : 'Merken'} pressed={!!m.favorite} onClick={() => void setFavorite(m)} />
        <IconButton icon={Download} label="Als JSON speichern" onClick={() => exportMonster(m)} />
        {own && <ConfirmButton icon={Trash} aria-label="Löschen" title="Löschen, zweimal tippen" onConfirm={() => { void deleteEntity(id); navigate(moduleHref('bestiarium')); toast(`„${m.name}“ liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(id) } }); }} />}
      </span>
    </div>
    {edit && own ? <Editor monster={m} /> : <>
      <StatBlock monster={m} head={false} />
      <div className="best-zusatz">
        {(m.body || m.secret) && <Panel title="Beschreibung">{m.body && <Markdown text={m.body} />}{m.secret && <div className="geheim" style={{ marginTop: 10 }}><Markdown text={m.secret} /></div>}</Panel>}
        <Panel title="Verhalten"><div className="stapel">{d.behaviour && <p><b>{BEHAVIOURS[d.behaviour].name}.</b> {BEHAVIOURS[d.behaviour].text}</p>}{d.morale !== undefined && <p><b>Moral {d.morale}.</b> {d.morale >= 100 ? 'Kämpft bis zum Ende.' : `Flieht oder ergibt sich, wenn es schlecht steht. Moralwurf: höchstens ${d.morale} auf W100.`}</p>}<div className="reihe">{d.habitat?.map((h) => <Chip key={h}>{HABITATS[h] ?? h}</Chip>)}{d.family && <Chip color="var(--gold)">{d.family}</Chip>}</div>{d.lootTableId && <p>Beute: <EntityChip id={d.lootTableId} fallback="Tabelle fehlt" /></p>}{m.links.map((l) => <p key={l.to + l.rel}>{l.rel}: <EntityChip id={l.to} fallback="Eintrag fehlt" /></p>)}</div></Panel>
        <Knowledge m={m} />
      </div>
      {isSrd(m) && <p className="best-quelle">{m.source === 'srd-5.2' ? 'Regeln 2024. This work includes material from the System Reference Document 5.2.1 by Wizards of the Coast LLC, Lizenz CC BY 4.0. Eigene Übersetzung' : 'Regeln 2014. Quelle: System Reference Document 5.1 von Wizards of the Coast LLC, amtliche deutsche Fassung, Lizenz CC BY 4.0'}. Werte aufbereitet, Lebensraum und Verhalten ergänzt.</p>}
    </>}
    {dialog === 'tisch' && <ToTable monster={m} onClose={close} />}{dialog === 'begegnung' && <ToEncounter monster={m} onClose={close} />}{dialog === 'skala' && <ScaleDialog monster={m} own={own} onClose={close} />}
  </div>;
}

/** Facts the group can learn. A released fact opens the monster for the players, everything else stays hidden. */
function Knowledge({ m }: { m: Monster }) {
  const lore = m.data.lore ?? [];
  const suggest = () => { const d = m.data, dc = 10 + Math.floor(d.cr / 2), out = [{ text: `${typeLine(d)}${d.habitat?.length ? `, zu Hause: ${d.habitat.map((h) => HABITATS[h] ?? h).join(', ')}` : ''}.`, dc: 10 }]; if (d.vulnerabilities?.length) out.push({ text: `Anfällig für ${d.vulnerabilities.map(damageName).join(', ')}.`, dc: dc + 2 }); if (d.immunities?.length) out.push({ text: `Immun gegen ${d.immunities.map(damageName).join(', ')}.`, dc: dc + 2 }); const big = d.actions?.find((a) => a.recharge); if (big) out.push({ text: `Gefürchtet für: ${big.name}.`, dc }); if (d.traits?.[0]) out.push({ text: `Besonderheit: ${d.traits[0].name}.`, dc: dc + 4 }); void updateEntity<'monster'>(m.id, { data: { lore: out } }); };
  return <Panel title="Was die Gruppe weiß">{lore.length ? <>{lore.map((l, i) => <div className="best-fakt" key={i}><span>{l.text}</span><b>SG {l.dc}</b><Toggle checked={!!l.known} onChange={(v) => void setFact(m, l.text, v)}><span className="sr">{l.text} freigeben</span></Toggle></div>)}<p style={{ marginTop: 8 }}><Toggle checked={m.visibility === 'players'} onChange={(v) => void setMonsterOpen(m, v)}>Eintrag für Spielende sichtbar, nur mit freigegebenem Wissen</Toggle></p></> : <EmptyState title="Noch kein Wissen notiert" action={<Button onClick={suggest}>Aus den Werten vorschlagen</Button>}>Fakten mit Schwierigkeit, die du einzeln freigibst.</EmptyState>}</Panel>;
}
