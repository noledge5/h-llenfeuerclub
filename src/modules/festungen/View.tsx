import { type CSSProperties, useMemo, useState } from 'react';
import { gameDate } from '@/core/clock';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import type { Id } from '@/core/types';
import { Button, Chip, EmptyState, EntityPicker, Field, Modal, NumberInput, Page, PageHead, Segmented, TextInput } from '@/ui';
import Icon from '~icons/game-icons/castle';
import Plus from '~icons/lucide/plus';
import { dayOf, type Fort, found } from './aktionen';
import { FORT_TYPES, fortOf, fortType, freshFort, monthsDue, type StrongholdData } from './bau';
import { Burgbild } from './Burg';
import { Burgseite } from './Burgseite';
import { publicStronghold } from './public';
import './festungen.css';

export const STATE = { besitz: 'im Besitz der Gruppe', angebot: 'zu verkaufen', fremd: 'in fremder Hand' } as const;
/** Entities from older versions have no buildings yet: draw what they would start with. */
export const viewOf = (f: Fort) => publicStronghold({ ...f, data: fortOf(f) } as any)!;
export default function View({ id, query }: ModuleViewProps) {
  const e = useEntity(id), c = useCampaign(), list = useEntities('stronghold', { scope: 'kampagne' }) as Fort[] | undefined, [neu, setNeu] = useState(false);
  if (id && e?.kind === 'stronghold') return <Burgseite key={id} fort={e as any} tab={query.get('ansicht') ?? ''} />;
  if (!c || !list) return <Page>{null}</Page>;
  const g = gameDate(c.data.time), day = dayOf(c), order = { besitz: 0, angebot: 1, fremd: 2 }, all = list.map((f) => ({ f, d: fortOf(f) })).sort((a, b) => order[a.d.state] - order[b.d.state] || a.f.name.localeCompare(b.f.name, 'de'));
  return <Page className="fe-seite"><PageHead icon={Icon} title="Festungen & Reiche" lead="Bauen, herrschen, verteidigen" actions={!!list.length && <Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Festung gründen</Button>} />
    {all.length ? <div className="fe-liste">{all.map(({ f, d }) => { const due = monthsDue(d, day); return <a key={f.id} href={moduleHref('festungen', f.id)} className="fe-karte"><div><Burgbild view={viewOf(f)} night={g.night} weather={c.data.weather} sites={d.sites} /></div><span><b>{f.name}</b><small>{d.type}, {STATE[d.state]}{d.state === 'angebot' && ` für ${(d.price ?? 0).toLocaleString('de-DE')} GM`}</small><span className="reihe">{d.battle && <Chip color="var(--blut)">Schlacht</Chip>}{!!due && <Chip color="var(--gold)">Abrechnung</Chip>}{d.event && <Chip color="var(--glut)">Entscheidung</Chip>}{!!d.sites.length && <Chip>{d.sites.length} {d.sites.length === 1 ? 'Baustelle' : 'Baustellen'}</Chip>}</span></span></a>; })}</div>
      : <EmptyState icon={Icon} title="Noch weht hier kein Banner" action={<Button variant="haupt" size="gross" icon={Plus} onClick={() => setNeu(true)}>Festung gründen</Button>}>Eine Burg, ein Turm, eine eigene Taverne. Was ihr ausbaut, wächst im Bild mit.</EmptyState>}
    {neu && <Founding campaignId={c.id} here={c.data.locationId} day={day} night={g.night} onClose={() => setNeu(false)} />}</Page>;
}
const NAMES: Record<string, string[]> = { Burg: ['Rabenfels', 'Dornwacht', 'Hohenklamm'], Turm: ['Der schiefe Finger', 'Sternwacht', 'Turm der tausend Stufen'], Landgut: ['Gut Haselgrund', 'Hof am Weiher', 'Lindenau'], Taverne: ['Zum dritten Goblin', 'Der letzte Krug', 'Zur schnarchenden Hydra'], Tempel: ['Haus der stillen Glocke', 'Mondkapelle', 'Sankt Irgendwer'], Hafen: ['Möwenruh', 'Salzhafen', 'Ankergrund'], Ruine: ['Das alte Gemäuer', 'Krähennest', 'Burg Ohnedach'] };
const COLORS = ['#a83a3a', '#2f5f9e', '#3d7a4a', '#7a4a9a', '#c08a2a', '#2f7f86', '#3a3a4a', '#b8562f'];
export const Wappen = ({ value, onChange }: { value?: string; onChange: (c: string) => void }) => <div className="fe-farben" role="group" aria-label="Farbe des Banners">{COLORS.map((c, i) => <button key={c} type="button" aria-label={`Farbe ${i + 1}`} aria-pressed={value === c} style={{ background: c }} onClick={() => onChange(c)} />)}</div>;
function Founding({ campaignId, here, day, night, onClose }: { campaignId: Id; here?: Id | null; day: number; night: boolean; onClose: () => void }) {
  const [type, setType] = useState('Burg'), [name, setName] = useState(''), [motto, setMotto] = useState(''), [color, setColor] = useState(COLORS[0]), [state, setState] = useState<StrongholdData['state']>('besitz'), [price, setPrice] = useState<number | null>(null), [place, setPlace] = useState<Id | null>(here ?? null), [busy, setBusy] = useState(false);
  const t = fortType(type), idea = NAMES[type][day % 3], view = useMemo(() => viewOf({ id: 'neu', kind: 'stronghold', name: 'Neu', data: { ...freshFort(type), color } } as any), [type, color]);
  const go = async () => { setBusy(true); const e = await found(type, campaignId, { name: name.trim() || idea, motto: motto.trim() || undefined, color, state, price: price ?? t.price, placeId: place }, day); onClose(); navigate(`m/festungen/${e.id}`); };
  return <Modal title="Festung gründen" width={820} onClose={onClose} footer={<Button variant="haupt" size="gross" disabled={busy} onClick={() => void go()}>{state === 'besitz' ? 'Banner hissen' : 'Eintragen'}</Button>}><div className="stapel" style={{ '--s': '16px' } as CSSProperties}>
    <div className="fe-vorschau"><Burgbild view={view} night={night} /></div><div className="fe-arten" role="group" aria-label="Was ist es?">{FORT_TYPES.map((x) => <button key={x.name} type="button" aria-pressed={x.name === type} onClick={() => setType(x.name)}><b>{x.name}</b><small>{x.text}</small></button>)}</div>
    <div className="fe-zwei"><Field label="Name"><TextInput wait={0} value={name} placeholder={idea} onChange={setName} /></Field><Field label="Wahlspruch"><TextInput wait={0} value={motto} placeholder="Wir bleiben, bis der Eintopf leer ist" onChange={setMotto} /></Field><Field label="Ort"><EntityPicker kind="place" value={place} onChange={setPlace} /></Field><div className="feld"><span>Banner</span><Wappen value={color} onChange={setColor} /></div></div>
    <div className="reihe"><Segmented label="Wem gehört es?" value={state} onChange={setState} options={[{ value: 'besitz', label: 'Der Gruppe' }, { value: 'angebot', label: 'Zu verkaufen' }, { value: 'fremd', label: 'Jemand anderem' }]} />{state === 'angebot' && <label className="reihe">Preis in GM<NumberInput label="Preis in GM" min={0} step={100} value={price ?? t.price} onChange={setPrice} /></label>}</div></div></Modal>;
}
