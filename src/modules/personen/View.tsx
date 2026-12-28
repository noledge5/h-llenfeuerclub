import { useMemo, useState } from 'react';
import { createEntity, updateEntity } from '@/core/db';
import { useCampaign, useCampaignId, useEntities, useSetting } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate } from '@/core/router';
import type { Entity } from '@/core/types';
import Faces from '~icons/lucide/scan-face';
import { Button, EmptyState, LinkButton, Page, PageHead, SearchInput, Segmented, Select, Toggle } from '@/ui';
import People from '~icons/game-icons/cowled';
import Dice from '~icons/game-icons/rolling-dices';
import Plus from '~icons/lucide/plus';
import Hall from '~icons/lucide/layout-grid';
import ListIcon from '~icons/lucide/list';
import Star from '~icons/lucide/star';
import { factionColor } from '../fraktionen/arms';
import { Wappen } from '../fraktionen/Wappen';
import { Card } from './Card';
import { attitudeLevel, type Npc, signedText, STATUS, whereIs } from './logic';
import { Portrait } from './Portrait';
import { Proposals } from './Proposals';
import { RandomPerson } from './RandomPerson';
import { Talk } from './Talk';
import './personen.css';

export default function View({ id, sub, query }: ModuleViewProps) {
  if (id && sub[0] === 'gespraech') return <Talk id={id} />;
  if (id) return <Card key={id} id={id} />;
  return <Gallery random={query.has('zufall')} />;
}
const MOODS = [{ value: 'gut', label: 'Wohlgesonnen' }, { value: 'neutral', label: 'Neutral' }, { value: 'schlecht', label: 'Feindselig' }];

function Frame({ n, faction, what, big }: { n: Npc; faction?: Entity<any>; what?: string; big?: boolean }) {
  const a = attitudeLevel(n.data.attitude);
  return <a className={`personen-rahmen ${n.data.status}${big ? ' gross' : ''}`} href={moduleHref('personen', n.id)} style={{ '--h': a.color } as any}>
    <span className="personen-bogen"><Portrait entity={n} size="100%" tall color={faction ? factionColor(faction) : undefined} />{n.data.status !== 'lebt' && <i>{n.data.status === 'tot' ? 'Verstorben' : 'Vermisst'}</i>}</span>
    {faction && <span className="personen-wappen"><Wappen entity={faction} size={big ? 44 : 34} /></span>}
    {n.favorite && <Star className="personen-stern" aria-label="Favorit" />}
    <span className="personen-tafel"><b>{n.name}</b><small>{what ?? n.data.job ?? n.summary ?? 'Ohne Beruf'}</small><u aria-label={`Haltung: ${a.name}`} title={`${a.name}, ${signedText(n.data.attitude)}`} /></span>
  </a>;
}
function Gallery({ random }: { random: boolean }) {
  const campaign = useCampaign(), cid = useCampaignId(), all = useEntities('npc', { scope: 'alle' }), factions = useEntities('faction') ?? [], places = useEntities('place') ?? [];
  const [mode, setMode] = useSetting<'saal' | 'liste'>('personen:ansicht', 'saal');
  const [q, setQ] = useState(''), [place, setPlace] = useState(''), [fac, setFac] = useState(''), [status, setStatus] = useState(''), [mood, setMood] = useState(''), [fav, setFav] = useState(false), [cap, setCap] = useState(120);
  const time = campaign?.data.time ?? 0, fmap = useMemo(() => new Map(factions.map((f) => [f.id, f])), [factions]), pmap = useMemo(() => new Map(places.map((p) => [p.id, p.name])), [places]);
  const hits = useMemo(() => { const s = q.trim().toLowerCase(); return (all ?? []).filter((n) => (!s || [n.name, n.data.nickname, n.data.job, n.data.species, n.summary, n.data.origin, ...n.tags].join(' ').toLowerCase().includes(s)) && (!place || whereIs(n, time).placeId === place || n.data.placeId === place) && (!fac || n.data.factionId === fac) && (!status || n.data.status === status) && (!fav || n.favorite) && (!mood || (mood === 'gut' ? n.data.attitude > 10 : mood === 'schlecht' ? n.data.attitude < -10 : Math.abs(n.data.attitude) <= 10))); }, [all, q, place, fac, status, mood, fav, time]);
  const filtered = !!(q || place || fac || status || mood || fav), here = campaign?.data.locationId;
  const near = !filtered && here ? hits.filter((n) => whereIs(n, time).placeId === here).slice(0, 5) : [], rest = near.length ? hits.filter((n) => !near.includes(n)) : hits;
  const add = async () => navigate(`m/personen/${(await createEntity('npc', { name: 'Neue Person', campaignId: cid })).id}`);
  const close = () => navigate('m/personen', true);
  return <Page>
    <PageHead icon={People} title="Personen" lead="Wer in deiner Welt lebt, was sie wollen und was sie verbergen" actions={<><LinkButton icon={Faces} href="#/m/medien/portraits">Porträts zuordnen</LinkButton><Button icon={Plus} onClick={add}>Neue Person</Button><Button variant="haupt" icon={Dice} onClick={() => navigate('m/personen?zufall=1')}>Zufällige Person</Button></>} />
    <Proposals />
    {!!all?.length && <div className="personen-filter"><SearchInput value={q} onChange={setQ} placeholder="Name, Beruf, Schlagwort" />
      <Select label="Ort" value={place} onChange={setPlace} empty="Alle Orte" options={places.map((p) => ({ value: p.id, label: p.name }))} /><Select label="Fraktion" value={fac} onChange={setFac} empty="Alle Fraktionen" options={factions.map((f) => ({ value: f.id, label: f.name }))} />
      <Select label="Zustand" value={status} onChange={setStatus} empty="Lebend und tot" options={STATUS} /><Select label="Haltung" value={mood} onChange={setMood} empty="Jede Haltung" options={MOODS} />
      <Button icon={Star} pressed={fav} onClick={() => setFav(!fav)}>Favoriten</Button><Segmented label="Ansicht" value={mode} onChange={setMode} options={[{ value: 'saal', label: 'Saal', icon: Hall }, { value: 'liste', label: 'Liste', icon: ListIcon }]} /></div>}
    {all && !all.length && <EmptyState icon={People} title="Der Saal ist noch leer" action={<Button variant="haupt" size="gross" icon={Dice} onClick={() => navigate('m/personen?zufall=1')}>Erste Person auswürfeln</Button>}>Würfle jemanden mit Beruf, Wunsch und Geheimnis aus oder lege selbst eine Person an. Jede bekommt ein eigenes Porträt.</EmptyState>}
    {!!all?.length && !hits.length && <EmptyState icon={People} title="Niemand passt dazu" action={<Button onClick={() => { setQ(''); setPlace(''); setFac(''); setStatus(''); setMood(''); setFav(false); }}>Filter leeren</Button>} />}
    {!!near.length && mode === 'saal' && <section className="personen-hier"><h2>Jetzt hier: {pmap.get(here!)}</h2><div>{near.map((n) => <Frame key={n.id} big n={n} faction={fmap.get(n.data.factionId ?? '')} what={whereIs(n, time).what} />)}</div></section>}
    {mode === 'saal' ? <div className="personen-saal">{rest.slice(0, cap).map((n) => <Frame key={n.id} n={n} faction={fmap.get(n.data.factionId ?? '')} />)}</div>
      : !!hits.length && <div className="rollt"><table className="liste personen-liste"><thead><tr><th>Person</th><th>Beruf</th><th>Gerade</th><th>Fraktion</th><th>Haltung</th></tr></thead><tbody>{hits.slice(0, cap).map((n) => { const a = attitudeLevel(n.data.attitude), f = fmap.get(n.data.factionId ?? ''), w = whereIs(n, time); return <tr key={n.id}><td><a href={moduleHref('personen', n.id)}><Portrait entity={n} size={42} color={f ? factionColor(f) : undefined} /><b>{n.name}</b></a></td><td>{n.data.job}</td><td>{n.data.status !== 'lebt' ? STATUS.find((s) => s.value === n.data.status)?.label : [pmap.get(w.placeId ?? ''), w.what].filter(Boolean).join(', ')}</td><td>{f?.name}</td><td style={{ color: a.color }}>{a.name} {signedText(n.data.attitude)}</td></tr>; })}</tbody></table></div>}
    {hits.length > cap && <Button onClick={() => setCap(cap + 120)}>Weitere {Math.min(120, hits.length - cap)} zeigen</Button>}
    {!!campaign && !!all?.length && <LivingSwitch c={campaign} />}
    {random && <RandomPerson onClose={close} />}
  </Page>;
}
function LivingSwitch({ c }: { c: Entity<'campaign'> }) {
  return <div className="personen-lebendig"><Toggle checked={c.data.livingNpcs !== false} onChange={(v) => void updateEntity<'campaign'>(c.id, { data: { livingNpcs: v } })}><b>Lebendige Personen</b></Toggle><p>Sie erinnern sich, trauern, tratschen und nehmen Dinge übel. Die App schlägt Änderungen nur vor, du entscheidest.</p></div>;
}
