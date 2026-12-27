import { useState } from 'react';
import { gameDate } from '@/core/clock';
import { updateEntity } from '@/core/db';
import { useEntity, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import type { Id } from '@/core/types';
import { Button, Chip, EmptyState, EntityPicker, Field, Modal, Page, PageHead, Panel, Select, Slider, Tabs, TextInput, Toggle } from '@/ui';
import Icon from '~icons/game-icons/shop';
import Anvil from '~icons/game-icons/anvil-impact';
import Scales from '~icons/game-icons/scales';
import Bank from '~icons/game-icons/bank';
import Hand from '~icons/lucide/hand';
import Plus from '~icons/lucide/plus';
import Truck from '~icons/lucide/package-plus';
import { AUTO_CALM, makeShop } from './aktionen';
import { Daecher, Fassade, SIGN } from './Gasse';
import { type Trade, useTrade } from './hooks';
import { Laden } from './Laden';
import { type Market, marketOf, restockDue, SHOP_TYPES, sizeOfPlace, type SizeId, SIZES } from './markt';
import { Kontor } from './Kontor';
import { Werkstatt } from './Werkstatt';
import './handel.css';

type Tab = 'gasse' | 'preise' | 'werkstatt' | 'kontor';
const ART = ['gasse', 'preise', 'werkstatt', 'kontor'];
export default function View({ id, query }: ModuleViewProps) {
  const t = useTrade(), e = useEntity(id), a = query.get('ansicht') ?? '', tab = (ART.includes(a) ? a : 'gasse') as Tab;
  if (!t.ready) return <Page>{null}</Page>;
  if (id && e?.kind === 'shop') return <Laden key={id} shop={e as any} t={t} />;
  const now: Tab = id && e?.kind === 'recipe' ? 'werkstatt' : tab;
  return <Page className="hd-seite"><PageHead icon={Icon} title="Handel & Handwerk" lead={{ gasse: 'Läden der Kampagne. Tritt ein, stöbere, feilsche.', preise: 'Was wo knapp ist und was es dort kostet', werkstatt: 'Was die Gruppe baut, braut und sammelt', kontor: 'Geld, das nicht in der Tasche liegt' }[now]} />
    <Tabs<Tab> value={now} onChange={(x) => navigate(x === 'gasse' ? 'm/handel' : `m/handel?ansicht=${x}`)} tabs={[{ value: 'gasse', label: 'Marktgasse', icon: Icon }, { value: 'preise', label: 'Preise', icon: Scales }, { value: 'werkstatt', label: 'Werkstatt', icon: Anvil }, { value: 'kontor', label: 'Kontor', icon: Bank }]} />
    {now === 'gasse' ? <Street t={t} /> : now === 'preise' ? <Markets t={t} /> : now === 'werkstatt' ? <Werkstatt t={t} recipeId={id} /> : <Kontor t={t} />}
  </Page>;
}

function Street({ t }: { t: Trade }) {
  const [neu, setNeu] = useState(false), g = gameDate(t.campaign!.data.time), here = t.campaign!.data.locationId, list = [...t.shops!].sort((a, b) => Number(near(t, b.data.placeId, here)) - Number(near(t, a.data.placeId, here)) || a.name.localeCompare(b.name, 'de'));
  return <><div className="reihe"><Button variant="haupt" icon={Plus} onClick={() => setNeu(true)}>Laden eröffnen</Button></div>
    <section className={`hd-gasse${g.night ? ' nacht' : ''}`} aria-label="Marktgasse"><div className="hd-himmel" aria-hidden><i /><Daecher /></div>
      {list.length ? <div className="hd-zeile">{list.map((s) => { const due = restockDue(s.data, t.day), w = s.data.wishes?.length ?? 0, place = t.get(s.data.placeId); return <a key={s.id} href={moduleHref('handel', s.id)}><Fassade id={s.id} data={s.data} night={g.night} /><span className="hd-schwelle"><b>{s.name}</b><small>{[s.data.type, place?.name].filter(Boolean).join(', ')}</small>{(!!w || !!due || !!s.data.auction) && <span className="reihe">{!!s.data.auction && <Chip color="var(--gold)">Auktion läuft</Chip>}{!!w && <Chip color="var(--glut)" icon={Hand}>{w} {w === 1 ? 'Wunsch' : 'Wünsche'}</Chip>}{!!due && <Chip icon={Truck}>Neue Ware</Chip>}</span>}</span></a>; })}</div>
        : <EmptyState icon={Icon} title="Hier steht noch kein Laden" action={<Button variant="haupt" size="gross" icon={Plus} onClick={() => setNeu(true)}>Ersten Laden eröffnen</Button>}>Wähle, womit gehandelt wird. Die Regale füllen sich von selbst, passend zur Größe des Ortes.</EmptyState>}
    </section>{neu && <Founding t={t} onClose={() => setNeu(false)} />}</>;
}
/** Is the shop at the place of the party, or inside it? */
function near(t: Trade, place?: Id | null, here?: Id | null) { for (let p = t.get(place), n = 0; p && n < 12; p = t.get(p.data.parentId), n++) if (p.id === here) return true; const h = t.get(here); return !!h && !!place && h.data.parentId === place; }

const NAMES: Record<string, string[]> = {
  Gemischtwaren: ['Seil und Laterne', 'Was der Keller hergibt', 'Kramers Ecke'], Schmiede: ['Zum glühenden Nagel', 'Hammer und Tochter', 'Funkenschlag'], Alchemie: ['Die blubbernde Kanne', 'Phiole und Pulver', 'Vorsicht, heiß'], Magisches: ['Das dritte Auge', 'Kerze, Kreide, Krötenbein', 'Vorsicht, Stufe'], Kräuter: ['Wurzel und Blatt', 'Die grüne Schublade', 'Bei Mutter Distel'], Schneiderei: ['Nadel und Faden', 'Der lange Saum', 'Knopf für Knopf'],
  'Stall und Fuhrwerk': ['Vier Hufe', 'Zum ruhigen Maultier', 'Rad und Zügel'], Juwelier: ['Funkelgrund', 'Der kleine Tresor', 'Stein und Fassung'], 'Bücher und Karten': ['Eselsohr', 'Die leise Glocke', 'Letzte Seite'], Schwarzmarkt: ['Hinter dem Vorhang', 'Kein Schild', 'Die dritte Tür links'], Auktionshaus: ['Haus zum Hammer', 'Saal der Gebote', 'Wer bietet mehr'], 'Fahrendes Volk': ['Der Wagen mit den blauen Rädern', 'Heute hier', 'Alles außer Fisch'],
};
function Founding({ t, onClose }: { t: Trade; onClose: () => void }) {
  const here = t.get(t.campaign!.data.locationId), [type, setType] = useState(SHOP_TYPES[0].name), [name, setName] = useState(''), [place, setPlace] = useState<Id | null>(here?.id ?? null), [owner, setOwner] = useState<Id | null>(null), [size, setSize] = useState<SizeId>(sizeOfPlace(here)), [busy, setBusy] = useState(false);
  const idea = NAMES[type][t.shops!.length % 3];
  const go = async () => { setBusy(true); const x = SHOP_TYPES.find((s) => s.name === type)!, e = await makeShop(x, size, t.campaign!.id, t.things, { name: name.trim() || idea, placeId: place, ownerId: owner }, t.day); onClose(); navigate(`m/handel/${e.id}`); };
  return <Modal title="Laden eröffnen" width={760} onClose={onClose} footer={<Button variant="haupt" size="gross" disabled={busy} onClick={() => void go()}>Türen auf</Button>}><div className="stapel" style={{ '--s': '16px' } as any}>
    <div className="hd-arten" role="group" aria-label="Womit wird gehandelt?">{SHOP_TYPES.map((s) => { const I = SIGN[s.name]; return <button key={s.name} type="button" aria-pressed={type === s.name} style={{ '--laden': s.color } as any} onClick={() => setType(s.name)}><I aria-hidden />{s.name}</button>; })}</div>
    <div className="hd-zwei"><Field label="Name"><TextInput wait={0} value={name} placeholder={idea} onChange={setName} /></Field><Field label="Wie groß ist der Ort?" hint={`Waren bis etwa ${SIZES.find((s) => s.value === size)!.max.toLocaleString('de-DE')} GM`}><Select value={size} onChange={setSize} options={SIZES.map((s) => ({ value: s.value, label: s.label }))} /></Field>
      <Field label="Ort"><EntityPicker kind="place" value={place} onChange={(id, e) => { setPlace(id); if (e) setSize(sizeOfPlace(e)); }} /></Field><Field label="Wer steht hinter der Theke?"><EntityPicker kind="npc" value={owner} onChange={setOwner} /></Field></div>
  </div></Modal>;
}

// ------------------------------------------------------------------ regional prices
const GROUPS = [['waffe', 'Waffen'], ['ruestung', 'Rüstungen'], ['trank', 'Tränke'], ['magisch', 'Magisches'], ['schriftrolle', 'Schriftrollen'], ['ausruestung', 'Ausrüstung'], ['werkzeug', 'Werkzeug'], ['material', 'Rohstoffe und Edelsteine'], ['schmuck', 'Schmuck'], ['reittier', 'Reittiere']] as const;
const count = (n: number) => (n === 1 ? '1 Laden' : `${n} Läden`);
const pct = (f = 1) => { const n = Math.round((f - 1) * 100); return n ? `${n > 0 ? '+' : '−'}${Math.abs(n)} %` : 'normal'; };
function Markets({ t }: { t: Trade }) {
  const with_ = t.places.filter((p) => p.data.market), [open, setOpen] = useState<Id | null>(with_[0]?.id ?? null), [calm, setCalm] = useSetting(AUTO_CALM, true), p = t.get(open), m = p?.data.market as Market | undefined;
  const set = (id: Id, x: Partial<Market>) => updateEntity<'place'>(id, (e) => { e.data.market = { all: 1, ...(e.data.market ?? {}), ...x }; });
  const add = async (id: Id | null) => { if (!id) return; await set(id, {}); setOpen(id); };
  return <div className="hd-maerkte"><div className="stapel"><p className="leise">Ein Ort mit eigenen Preisen gibt sie an alle Läden darin weiter, auch an die in seinen Dörfern und Gassen. Es zählt immer der nächste.</p><Toggle checked={calm} onChange={setCalm}>Gefragte Ware wird mit der Zeit wieder billiger</Toggle>
    {with_.map((x) => <button key={x.id} type="button" className="eintrag" aria-current={open === x.id} onClick={() => setOpen(x.id)}><div><b>{x.name}</b><small>{[pct(x.data.market.all), x.data.market.note].filter(Boolean).join(', ')}</small></div><span className="leise">{count(t.shops!.filter((s) => marketOf(s.data.placeId, t.get)?.place.id === x.id).length)}</span></button>)}
    <Field label="Ort mit eigenen Preisen hinzufügen"><EntityPicker kind="place" value={null} exclude={with_.map((x) => x.id)} onChange={(id) => void add(id)} /></Field></div>
    {p && m ? <Panel title={`Preise in ${p.name}`} icon={Scales} actions={<Button size="klein" variant="geist" onClick={() => { void updateEntity<'place'>(p.id, (e) => { delete e.data.market; }); setOpen(null); }}>Wieder normal</Button>}><div className="stapel" style={{ '--s': '14px' } as any}>
      <Field label="Warum?"><TextInput value={m.note} placeholder="Der Pass ist verschneit, kein Eisen kommt durch" onChange={(note) => void set(p.id, { note })} /></Field>
      <div className="hd-regler alle"><span>Alles zusammen</span><Slider label="Alles zusammen" min={0.5} max={2} step={0.05} value={m.all ?? 1} onChange={(all) => void set(p.id, { all })} /><b>{pct(m.all)}</b></div>
      {GROUPS.map(([k, n]) => <div key={k} className="hd-regler" data-wert={Math.sign(Math.round(((m.cats?.[k] ?? 1) - 1) * 100))}><span>{n}</span><Slider label={n} min={0.5} max={2} step={0.05} value={m.cats?.[k] ?? 1} onChange={(v) => void set(p.id, { cats: { ...m.cats, [k]: v } })} /><b>{pct(m.cats?.[k])}</b></div>)}</div></Panel>
      : <EmptyState icon={Scales} title="Überall die gleichen Preise">Wähle einen Ort. Dann kosten Waffen im Kriegsgebiet das Doppelte und Fisch am Hafen fast nichts.</EmptyState>}
  </div>;
}
