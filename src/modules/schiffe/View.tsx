import { type CSSProperties, useMemo, useState } from 'react';
import { gameDate } from '@/core/clock';
import { useCampaign, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Id } from '@/core/types';
import { Button, Chip, EmptyState, EntityPicker, Field, Modal, NumberInput, Page, PageHead, Segmented, TextInput, Toggle } from '@/ui';
import Icon from '~icons/game-icons/galleon';
import Plus from '~icons/lucide/plus';
import { dayOf, found } from './aktionen';
import { Seebild } from './Bild';
import { publicShip } from './public';
import { CRAFT, craft, freshShip, monthsDue, type Realm, type Ship, type ShipData, shipOf } from './schiff';
import { Schiffseite } from './Schiffseite';
import './schiffe.css';

export const STATE = { besitz: 'gehört der Gruppe', angebot: 'zu verkaufen', fremd: 'gehört jemand anderem' } as const;
export const REALM: Record<Realm, string> = { see: 'Auf dem Wasser', luft: 'In der Luft', land: 'Auf der Straße' };
export const viewOf = (s: Ship) => publicShip({ ...s, data: shipOf(s) } as any)!;
export default function View({ id, query }: ModuleViewProps) {
  const e = useEntity(id), c = useCampaign(), list = useEntities('ship', { scope: 'kampagne' }) as Ship[] | undefined, [neu, setNeu] = useState(false);
  if (id && e?.kind === 'ship') return <Schiffseite key={id} ship={e as any} tab={query.get('ansicht') ?? ''} />;
  if (!c || !list) return <Page>{null}</Page>;
  const g = gameDate(c.data.time), day = dayOf(c), order = { besitz: 0, angebot: 1, fremd: 2 }, all = list.map((s) => ({ s, d: shipOf(s) })).sort((a, b) => order[a.d.state] - order[b.d.state] || a.s.name.localeCompare(b.s.name, 'de'));
  return <Page className="sw-seite"><PageHead icon={Icon} title="Schiffe & Wagen" lead="Auf See, am Himmel, auf der Straße" actions={!!list.length && <Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Schiff oder Wagen</Button>} />
    {all.length ? <div className="sw-liste">{all.map(({ s, d }) => <a key={s.id} href={moduleHref('schiffe', s.id)} className="sw-karte"><div><Seebild view={viewOf(s)} night={g.night} weather={c.data.weather} /></div><span><b>{s.name}</b><small>{craft(d.type).name}, {STATE[d.state]}{d.state === 'angebot' && ` für ${(d.price ?? 0).toLocaleString('de-DE')} GM`}</small><span className="reihe">{d.battle && <Chip color="var(--blut)">Gefecht</Chip>}{d.voyage && <Chip color="var(--bereich)">Unterwegs nach {d.voyage.to}</Chip>}{d.voyage?.event && <Chip color="var(--glut)">Entscheidung</Chip>}{!!monthsDue(d, day) && <Chip color="var(--gold)">Heuer fällig</Chip>}</span></span></a>)}</div>
      : <EmptyState icon={Icon} title="Noch keine Planke unter den Füßen" action={<Button variant="haupt" size="gross" icon={Plus} onClick={() => setNeu(true)}>Schiff oder Wagen anschaffen</Button>}>Vom Ruderboot bis zur Himmelsgaleone. Alles fährt, alles brennt, alles kostet.</EmptyState>}
    {neu && <Neu campaignId={c.id} here={c.data.locationId} gold={c.data.gold ?? 0} day={day} night={g.night} onClose={() => setNeu(false)} />}</Page>;
}
const NAMES: Record<Realm, string[]> = { see: ['Die Nasse Nonne', 'Möwenfluch', 'Trotzige Hilde', 'Salzwitwe', 'Fräulein Untergang'], luft: ['Wolkenlump', 'Höhenangst', 'Der Seufzer', 'Blitzableiter', 'Fallende Gräfin'], land: ['Klapperliese', 'Der Rumpelkönig', 'Achsbruch', 'Staubfresser', 'Oma Eisen'] };
export const COLORS = ['#a83a3a', '#2f5f9e', '#3d7a4a', '#7a4a9a', '#c08a2a', '#2f7f86', '#3a3a4a', '#b8562f'];
export const Farben = ({ value, onChange }: { value?: string; onChange: (c: string) => void }) => <div className="sw-farben" role="group" aria-label="Farbe der Flagge">{COLORS.map((c, i) => <button key={c} type="button" aria-label={`Farbe ${i + 1}`} aria-pressed={value === c} style={{ background: c }} onClick={() => onChange(c)} />)}</div>;
function Neu({ campaignId, here, gold, day, night, onClose }: { campaignId: Id; here?: Id | null; gold: number; day: number; night: boolean; onClose: () => void }) {
  const [realm, setRealm] = useState<Realm>('see'), [type, setType] = useState('segler'), [name, setName] = useState(''), [motto, setMotto] = useState(''), [color, setColor] = useState(COLORS[0]), [state, setState] = useState<ShipData['state']>('besitz'), [paid, setPaid] = useState(false), [price, setPrice] = useState<number | null>(null), [place, setPlace] = useState<Id | null>(here ?? null), [busy, setBusy] = useState(false);
  const t = craft(type), cost = price ?? t.price, idea = NAMES[realm][(day + CRAFT.indexOf(t)) % 5], view = useMemo(() => viewOf({ id: 'neu', kind: 'ship', name: 'Neu', data: { ...freshShip(type), color } } as any), [type, color]);
  const go = async () => { setBusy(true); const r = await found(type, campaignId, { name: name.trim() || idea, motto: motto.trim() || undefined, color, state, price: cost, placeId: place, paid: state === 'besitz' && paid }, day); setBusy(false); if (r.no) return toast(r.no); onClose(); navigate(`m/schiffe/${r.id}`); };
  return <Modal title="Schiff oder Wagen" width={860} onClose={onClose} footer={<Button variant="haupt" size="gross" disabled={busy} onClick={() => void go()}>{state === 'besitz' ? 'Leinen los' : 'Eintragen'}</Button>}><div className="stapel" style={{ '--s': '16px' } as CSSProperties}>
    <div className="sw-vorschau"><Seebild view={view} night={night} /></div><Segmented label="Wo fährt es?" value={realm} onChange={(r) => { setRealm(r); setType(CRAFT.find((c) => c.realm === r)!.id); setPrice(null); }} options={(['see', 'luft', 'land'] as Realm[]).map((r) => ({ value: r, label: REALM[r] }))} />
    <div className="sw-arten" role="group" aria-label="Was ist es?">{CRAFT.filter((c) => c.realm === realm).map((x) => <button key={x.id} type="button" aria-pressed={x.id === type} onClick={() => { setType(x.id); setPrice(null); }}><b>{x.name}</b><small>{x.text}</small><small>{x.hull} TP, RK {x.ac}, {x.price.toLocaleString('de-DE')} GM</small></button>)}</div>
    <div className="sw-zwei"><Field label="Name"><TextInput wait={0} value={name} placeholder={idea} onChange={setName} /></Field><Field label="Wahlspruch"><TextInput wait={0} value={motto} placeholder="Erst schwimmen, dann denken" onChange={setMotto} /></Field><Field label="Liegt in"><EntityPicker kind="place" value={place} onChange={setPlace} /></Field><div className="feld"><span>Flagge</span><Farben value={color} onChange={setColor} /></div></div>
    <div className="reihe"><Segmented label="Wem gehört es?" value={state} onChange={setState} options={[{ value: 'besitz', label: 'Der Gruppe' }, { value: 'angebot', label: 'Zu verkaufen' }, { value: 'fremd', label: 'Jemand anderem' }]} />{(state === 'angebot' || (state === 'besitz' && paid)) && <label className="reihe">Preis in GM<NumberInput label="Preis in GM" min={0} step={100} value={cost} onChange={setPrice} /></label>}{state === 'besitz' && <Toggle checked={paid} onChange={setPaid}>Aus der Gruppenkasse bezahlen ({gold.toLocaleString('de-DE')} GM)</Toggle>}</div></div></Modal>;
}
