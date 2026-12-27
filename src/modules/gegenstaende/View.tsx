import { type CSSProperties, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Hand from '~icons/game-icons/receive-money';
import Back from '~icons/lucide/arrow-left';
import Copy from '~icons/lucide/copy-plus';
import Pen from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Spark from '~icons/lucide/sparkles';
import Star from '~icons/lucide/star';
import Trash from '~icons/lucide/trash-2';
import { createEntity, db, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Entity, ItemData } from '@/core/types';
import { Button, ConfirmButton, EmptyState, Field, IconButton, LinkButton, Modal, NumberInput, SearchInput, Segmented, Select, Toggle } from '@/ui';
import { type Bearer, give, veiledName } from './aktionen';
import Editor from './Editor';
import Gruppe, { useParty } from './Gruppe';
import { CATEGORY_ICONS, Chest, iconOf, Pack } from './icons';
import Karte from './Karte';
import { CATEGORIES, categoryName, glowOf, priceText, RARITIES, rarityOf, summaryOf } from './logic';
import './gegenstaende.css';

type Item = Entity<'item'>;
const START = { q: '', from: 'alle' as 'alle' | 'eigene' | 'merk', cat: '' as ItemData['category'] | '', rarity: '' as string, price: '' as string, magic: '' as string };
// stays while you leave the module and come back
let kept = START;
const ROW = 58, isSrd = (e: Entity<any>) => !!e.source?.startsWith('srd');
const PRICES: Record<string, [number, number, string]> = { a: [0, 1, 'Bis 1 GM'], b: [1, 25, '1 bis 25 GM'], c: [25, 250, '25 bis 250 GM'], d: [250, 5000, '250 bis 5.000 GM'], e: [5000, Infinity, 'Über 5.000 GM'] };
const plain = (d: ItemData) => !d.rarity || d.magic === false;

/** Only the rows in sight are in the page. */
function Rows({ list, id }: { list: Item[]; id?: string }) {
  const box = useRef<HTMLDivElement>(null), [top, setTop] = useState(0), [h, setH] = useState(800);
  useLayoutEffect(() => { const el = box.current!, r = new ResizeObserver(() => setH(el.clientHeight)); r.observe(el); return () => r.disconnect(); }, []);
  useEffect(() => { const i = list.findIndex((m) => m.id === id), el = box.current; if (el && i >= 0 && (i * ROW < el.scrollTop || (i + 1) * ROW > el.scrollTop + el.clientHeight)) el.scrollTop = i * ROW - el.clientHeight / 3; }, [id, !!list.length]);
  const a = Math.max(0, Math.floor(top / ROW) - 5), b = Math.min(list.length, Math.ceil((top + h) / ROW) + 5);
  return <nav ref={box} className="gg-rollen" aria-label="Gegenstände" onScroll={(e) => setTop(e.currentTarget.scrollTop)}><div style={{ height: list.length * ROW + 12 }}>{list.slice(a, b).map((e, i) => { const I = iconOf(e.name, e.data); return <a key={e.id} className="gg-zeile" href={moduleHref('gegenstaende', e.id)} aria-current={e.id === id || undefined} style={{ top: (a + i) * ROW, '--schein': glowOf(e.data) } as CSSProperties}><I aria-hidden /><div><b>{e.name}</b><small>{plain(e.data) ? categoryName(e.data.category) : <><i>{rarityOf(e.data.rarity)?.name}</i>, {categoryName(e.data.category)}</>}{e.data.price != null && `, ${priceText(e.data.price)}`}</small></div></a>; })}</div></nav>;
}

export default function View({ id, query }: ModuleViewProps) { return query.get('ansicht') === 'gruppe' && !id ? <Gruppe /> : <Kammer id={id} edit={query.get('bearbeiten') === '1'} />; }

function Kammer({ id, edit }: { id?: string; edit: boolean }) {
  const all = useEntities('item'), campaign = useCampaignId(), [f, setF] = useState(kept), q = useDeferredValue(f.q.trim().toLowerCase()), set = (p: Partial<typeof START>) => setF((o) => (kept = { ...o, ...p }));
  const list = useMemo(() => (all ?? []).filter((e) => { const d = e.data, p = f.price ? PRICES[f.price] : null; return (f.from === 'alle' || (f.from === 'merk' ? e.favorite : !isSrd(e))) && (!f.cat || d.category === f.cat) && (!f.rarity || (!plain(d) && d.rarity === f.rarity)) && (!p || (d.price != null && d.price >= p[0] && d.price <= p[1])) && (!f.magic || plain(d) === (f.magic === 'nein')) && (!q || `${e.name} ${d.en ?? ''} ${e.tags.join(' ')}`.toLowerCase().includes(q)); })
    .sort((a, b) => (q ? Number(b.name.toLowerCase().startsWith(q)) - Number(a.name.toLowerCase().startsWith(q)) : 0) || a.name.localeCompare(b.name, 'de')), [all, f, q]);
  const filtered = JSON.stringify({ ...f, from: '' }) !== JSON.stringify({ ...START, from: '' });
  const fresh = async () => { const data: ItemData = { category: 'magisch', rarity: 'ungewoehnlich', magic: true }; const e = await createEntity('item', { name: 'Neuer Gegenstand', campaignId: campaign, source: 'eigen', data, summary: summaryOf(data) }); navigate(moduleHref('gegenstaende', e.id, { bearbeiten: '1' })); };
  return <div className={`gg${id ? ' offen' : ''}`}>
    <div className="gg-liste"><header>
      <div className="gg-kopfzeile"><h1><Chest aria-hidden />Rüstkammer</h1><Button variant="haupt" size="klein" icon={Plus} onClick={() => void fresh()}>Neu</Button></div>
      <SearchInput value={f.q} onChange={(v) => set({ q: v })} placeholder="Name, deutsch oder englisch" />
      <Segmented label="Herkunft" value={f.from} onChange={(from) => set({ from })} options={[{ value: 'alle', label: 'Alle' }, { value: 'eigene', label: 'Eigene' }, { value: 'merk', label: 'Gemerkt' }]} />
      <div className="gg-filter"><Select label="Kategorie" value={f.cat} empty="Jede Kategorie" options={CATEGORIES.map((c) => ({ value: c.id, label: c.many }))} onChange={(cat) => set({ cat })} /><Select label="Seltenheit" value={f.rarity} empty="Jede Seltenheit" options={RARITIES.map((r) => ({ value: r.id as string, label: r.name }))} onChange={(rarity) => set({ rarity })} />
        <Select label="Preis" value={f.price} empty="Jeder Preis" options={Object.entries(PRICES).map(([value, p]) => ({ value, label: p[2] }))} onChange={(price) => set({ price })} /><Select label="Magie" value={f.magic} empty="Alle Arten" options={[{ value: 'ja', label: 'Nur Magisches' }, { value: 'nein', label: 'Nur Alltägliches' }]} onChange={(magic) => set({ magic })} /></div>
      <LinkButton icon={Pack} href={moduleHref('gegenstaende', undefined, { ansicht: 'gruppe' })}>Inventar der Gruppe</LinkButton>
      <div className="gg-kopfzeile"><span role="status">{all?.length ? `${list.length} Gegenstände` : 'Lädt …'}</span>{filtered && <Button variant="geist" size="klein" onClick={() => set({ ...START, from: f.from })}>Filter löschen</Button>}</div></header>
      {all?.length && !list.length ? <EmptyState icon={Chest} title="Nichts gefunden" action={f.from === 'eigene' && !filtered ? <Button icon={Plus} onClick={() => void fresh()}>Gegenstand schmieden</Button> : <Button onClick={() => set(START)}>Alle zeigen</Button>}>{f.from === 'eigene' && !filtered ? 'Du hast noch nichts Eigenes geschmiedet.' : f.from === 'merk' && !filtered ? 'Merke Dir Dinge mit dem Stern, dann liegen sie hier.' : 'Kein Gegenstand passt zu allen Filtern.'}</EmptyState> : <Rows list={list} id={id} />}</div>
    {id ? <Detail key={id} id={id} edit={edit} /> : <Fund all={all ?? []} cat={f.cat} onCat={(cat) => set({ ...START, cat: f.cat === cat ? '' : cat })} onNew={() => void fresh()} />}
  </div>;
}

/** The start page: one find lies in the light, below it the shelves of the armoury. */
function Fund({ all, cat, onCat, onNew }: { all: Item[]; cat: string; onCat: (c: ItemData['category']) => void; onNew: () => void }) {
  const [turn, setTurn] = useState(() => Math.floor(Date.now() / 864e5)), day = useRef(turn).current, rare = useMemo(() => all.filter((e) => e.data.magic && ['selten', 'sehr-selten', 'legendaer', 'artefakt'].includes(e.data.rarity ?? '')), [all]);
  const e = rare.length ? rare[(turn * 97) % rare.length] : undefined, I = e ? iconOf(e.name, e.data) : Chest;
  const shelves = CATEGORIES.map((c) => ({ ...c, n: all.filter((x) => x.data.category === c.id).length })).filter((c) => c.n);
  return <div className="gg-detail gg-start"><div className="gg-fund" style={{ '--schein': e ? glowOf(e.data) : '#e5bd68' } as CSSProperties}><div className="gg-buehne"><div className="gg-strahlen" aria-hidden /><I className="gg-ding" key={e?.id} aria-hidden /><div className="gg-sockel" aria-hidden /></div>
    {e && <><p className="gg-art"><b>{rarityOf(e.data.rarity)?.name}</b>{turn === day ? 'Fund des Tages' : 'Aus den Tiefen der Kammer'}</p><h2>{e.name}</h2><div className="reihe" style={{ justifyContent: 'center' }}><LinkButton variant="haupt" href={moduleHref('gegenstaende', e.id)}>Ansehen</LinkButton><Button icon={Spark} onClick={() => setTurn((t) => t + 1)}>Anderer Fund</Button><Button icon={Plus} onClick={onNew}>Selbst schmieden</Button></div></>}</div>
    <div className="gg-regale">{shelves.map((c) => { const J = CATEGORY_ICONS[c.id]; return <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => onCat(c.id)}><J aria-hidden /><b>{c.many}</b><span>{c.n}</span></button>; })}</div></div>;
}

function Detail({ id, edit }: { id: string; edit: boolean }) {
  const e = useEntity<'item'>(id), campaign = useCampaignId(), [hand, setHand] = useState<'held' | 'kasse' | null>(null);
  const missing = useLiveQuery(async () => { const x = await db.entities.get(id); return !x || !!x.deletedAt || x.kind !== 'item'; }, [id]);
  if (missing) return <div className="gg-detail"><EmptyState icon={Chest} title="Dieser Platz ist leer" action={<LinkButton href={moduleHref('gegenstaende')}>Zur Rüstkammer</LinkButton>}>Vielleicht liegt der Gegenstand im Papierkorb.</EmptyState></div>;
  if (!e) return <div className="gg-detail" />;
  const own = !isSrd(e), shop = edit && own;
  const copy = async () => { const c = await duplicateEntity<'item'>(e.id, { name: `${e.name} (Variante)`, campaignId: campaign, source: 'eigen', favorite: false, links: [{ to: e.id, rel: 'Variante von' }] }); if (c) navigate(moduleHref('gegenstaende', c.id, { bearbeiten: '1' })); };
  const drop = async () => { await deleteEntity(e.id); navigate(moduleHref('gegenstaende')); toast(`${e.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); };
  return <div className={`gg-detail${shop ? ' breit' : ''}`}><div className="gg-leiste"><LinkButton className="gg-zurueck" icon={Back} href={moduleHref('gegenstaende')}>Liste</LinkButton><Button variant="haupt" icon={Hand} onClick={() => setHand('held')}>An Charakter geben</Button><Button icon={Chest} onClick={() => setHand('kasse')}>In die Gruppenkasse</Button>
      {own && <LinkButton icon={Pen} href={moduleHref('gegenstaende', e.id, edit ? undefined : { bearbeiten: '1' })}>{edit ? 'Fertig' : 'Bearbeiten'}</LinkButton>}<Button icon={Copy} onClick={() => void copy()}>Variante</Button><IconButton icon={Star} label={e.favorite ? 'Nicht mehr merken' : 'Merken'} pressed={!!e.favorite} onClick={() => void updateEntity(e.id, { favorite: !e.favorite }, { version: false })} />{own && <span className="rechts"><ConfirmButton icon={Trash} onConfirm={() => void drop()}>Löschen</ConfirmButton></span>}</div>
    {shop ? <div className="gg-zwei"><Editor item={e} /><div className="gg-vorschau"><Karte item={e} /></div></div> : <Karte item={e} />}
    {hand && <Geben item={e} stash={hand === 'kasse'} onClose={() => setHand(null)} />}</div>;
}

function Geben({ item, stash, onClose }: { item: Item; stash: boolean; onClose: () => void }) {
  const { campaign, heroes, items, ready } = useParty(), [qty, setQty] = useState<number>(item.data.bundle ?? 1), [hidden, setHidden] = useState(!!item.data.unidentified);
  if (!ready || !campaign) return null;
  const to = async (b: Bearer) => { await give(item, b, qty, hidden, items); onClose(); };
  return <Modal title={stash ? 'In die Gruppenkasse' : 'An Charakter geben'} onClose={onClose} width={480}><div className="stapel">
    <Field label="Anzahl"><NumberInput label="Anzahl" min={1} max={9999} value={qty} onChange={setQty} /></Field>
    <div><Toggle checked={hidden} onChange={setHidden}>Unerkannt übergeben</Toggle>{hidden && <p className="leise">Die Runde liest „{veiledName(item.data)}“, bis Du es im Inventar der Gruppe aufdeckst.</p>}</div>
    {stash ? <Button variant="haupt" icon={Chest} onClick={() => void to(campaign)}>In die Truhe legen</Button> : heroes.length ? <div className="gg-helden">{heroes.map((h) => <Button key={h.id} icon={Hand} onClick={() => void to(h)}>{h.name}</Button>)}</div>
      : <EmptyState icon={Pack} title="Noch keine Helden" action={<LinkButton href={moduleHref('charaktere')}>Zu den Charakterbögen</LinkButton>}>Leg erst einen Charakter an oder gib den Gegenstand in die Gruppenkasse.</EmptyState>}</div></Modal>;
}
