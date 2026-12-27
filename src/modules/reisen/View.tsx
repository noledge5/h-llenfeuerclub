import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { campaignCalendar, formatDate } from '@/core/clock';
import { deleteEntity, restoreEntity, updateEntity } from '@/core/db';
import type { ModuleViewProps } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import { Button, Chip, ConfirmButton, EmptyState, Field, LinkButton, NumberInput, Page, PageHead, Panel, Segmented, Select, Tabs, TextArea, TextInput } from '@/ui';
import Icon from '~icons/game-icons/compass';
import Go from '~icons/game-icons/walking-boot';
import Fire from '~icons/game-icons/campfire';
import RouteIcon from '~icons/game-icons/path-distance';
import Book from '~icons/game-icons/open-book';
import Plus from '~icons/lucide/plus';
import { Band } from './Band';
import { Halte, Karte } from './Route';
import { createJourney, full, type Journey, moveTo, patch, useJourneys, useTravel } from './state';
import { Reisetag } from './Tag';
import { camps, km, PACES, type Pace, reach, transportById, TRANSPORTS, type TransportId } from './travel';
import './reisen.css';

const STATUS = { geplant: 'Geplant', unterwegs: 'Unterwegs', angekommen: 'Angekommen', abgebrochen: 'Abgebrochen' } as const;
type Tab = 'tag' | 'route' | 'buch';

export default function ReisenView({ id }: ModuleViewProps) {
  const all = useJourneys(), j = all?.find((x) => x.id === id) ?? all?.find((x) => x.data.status === 'unterwegs') ?? all?.[0];
  const t = useTravel(j), start = async () => { if (t.campaign) navigate(`m/reisen/${(await createJourney(t.campaign)).id}`); };
  const fresh = <Button variant="haupt" icon={Plus} onClick={() => void start()}>Neue Reise</Button>;
  if (all === undefined && t.campaign) return null;
  if (!t.campaign) return <Page><PageHead icon={Icon} title="Reisen" /><EmptyState icon={Icon} title="Wer reist denn?" action={<LinkButton variant="haupt" href="#/m/kampagnen">Kampagne wählen</LinkButton>}>Eine Reise gehört zu einer Kampagne. Wähle eine aus, dann ziehen Gruppe, Wetter und Vorräte mit.</EmptyState></Page>;
  if (!j) return <Page><PageHead icon={Icon} title="Reisen" lead="Von Ort zu Ort, Tag für Tag." /><EmptyState icon={Go} title="Noch ist niemand unterwegs" action={fresh}>Lege eine Route an. Danach führt Dich die App durch jeden Reisetag: Wetter, Weg, Begegnungen, Vorräte und Nachtwache.</EmptyState></Page>;
  return <Detail key={j.id} j={full(j)} all={all!} fresh={fresh} t={t} />;
}

function Detail({ j, all, fresh, t }: { j: Journey; all: Journey[]; fresh: React.ReactNode; t: ReturnType<typeof useTravel> }) {
  const d = j.data, ready = t.legs.length > 0, goal = d.stops[d.stops.length - 1], done = d.status === 'angekommen' || d.status === 'abgebrochen';
  const [tab, setTab] = useState<Tab>(d.status === 'unterwegs' ? 'tag' : done ? 'buch' : 'route');
  useEffect(() => { if (d.status === 'angekommen') setTab('buch'); }, [d.status]);
  const cal = useLiveQuery(() => campaignCalendar(t.campaign), [t.campaign?.data.calendarId]);
  const ahead = ready && !done ? camps(t.legs, d.progress, d, t.off.includes('wetter') ? 1 : t.fx.speed) : [], tr = transportById(d.transport), rules = t.campaign!.data.rules;
  const wrong = tr.where === 'wasser' && t.legs.some((l) => l.terrain !== 'wasser') ? 'Das Boot braucht Wasser: Stelle das Gelände der Strecken um.' : tr.where === 'land' && t.legs.some((l) => l.terrain === 'wasser') ? 'Eine Strecke führt über Wasser. Dafür braucht die Gruppe ein Boot.' : '';
  return <Page className="rei">
    <PageHead icon={Icon} title={j.name} lead={ready ? `${d.stops[0].name} nach ${goal.name}, ${km(t.total)}` : 'Wohin soll es gehen?'} actions={<>{all.length > 1 && <Select label="Reise wechseln" value={j.id} options={all.map((x) => ({ value: x.id, label: `${x.name} (${STATUS[x.data.status]})` }))} onChange={(v) => navigate(`m/reisen/${v}`)} />}{fresh}</>} />
    {ready && <><Band data={d} legs={t.legs} camps={ahead} time={t.campaign!.data.time} cal={cal} weather={t.weather} />
      <div className="rei-lage"><Chip color={d.status === 'unterwegs' ? 'var(--glut)' : undefined}>{STATUS[d.status]}</Chip><span><b>{km(d.progress)}</b> geschafft</span>{!done && <span><b>{km(Math.max(0, t.total - d.progress))}</b> vor Euch</span>}{!done && <span>noch <b>{ahead.length} {ahead.length === 1 ? 'Tag' : 'Tage'}</b>{t.fx.speed < 1 && !t.off.includes('wetter') ? ' bei diesem Wetter' : ''}</span>}
        {d.status === 'geplant' && <Button variant="haupt" icon={Go} className="rechts" onClick={() => { void patch(j, { status: 'unterwegs', startTime: t.campaign!.data.time }); setTab('tag'); }}>Aufbrechen</Button>}</div></>}
    <Tabs value={tab} onChange={setTab} tabs={[...(d.status === 'unterwegs' ? [{ value: 'tag' as const, label: 'Reisetag', icon: Fire }] : []), { value: 'route', label: 'Route', icon: RouteIcon }, { value: 'buch', label: 'Tagebuch', icon: Book, count: d.log.length }]} />
    {tab === 'tag' && d.status === 'unterwegs' && ready && <Reisetag j={j} t={t} />}
    {tab === 'tag' && d.status === 'unterwegs' && !ready && <EmptyState icon={RouteIcon} title="Die Route ist leer" action={<Button variant="haupt" onClick={() => setTab('route')}>Route planen</Button>}>Es braucht einen Start und mindestens einen Halt.</EmptyState>}
    {tab === 'route' && <div className="rei-plan"><div className="stapel" style={{ '--s': '16px' } as any}><Halte j={j} t={t} />
      <Panel title="So reist Ihr" icon={Go}><div className="stapel"><div className="rei-wie"><Field label="Reise mit"><Select<TransportId> label="Reisemittel" value={d.transport} options={TRANSPORTS.map((x) => ({ value: x.id, label: x.name }))} onChange={(transport) => void patch(j, { transport, hours: transportById(transport).hours, kmPerDay: null })} /></Field><Field label="Stunden am Tag"><NumberInput label="Stunden am Tag" min={0} max={24} value={d.hours} onChange={(hours) => void patch(j, { hours })} /></Field><Field label="Kilometer am Tag"><NumberInput label="Kilometer am Tag" min={0} step={1} value={d.kmPerDay ?? Math.round(reach(d.transport, d.pace, d.hours) * 10) / 10} onChange={(v) => void patch(j, { kmPerDay: v })} /></Field></div>
        {d.kmPerDay != null && <Button size="klein" variant="geist" onClick={() => void patch(j, { kmPerDay: null })}>Kilometer wieder nach den Regeln</Button>}
        {tr.kmh === null && <><Segmented<Pace> label="Tempo" value={d.pace} onChange={(pace) => void patch(j, { pace })} options={PACES.map((p) => ({ value: p.id, label: p.name }))} /><p>{PACES.find((p) => p.id === d.pace)![rules === '2014' ? 'r2014' : 'r2024']}.</p></>}
        <p className="leise">{tr.note}</p>{wrong && <p className="geheim">{wrong}</p>}
        <Field label="Name der Reise"><TextInput value={j.name} onChange={(name) => void updateEntity(j.id, { name })} /></Field>
        <div className="reihe">{d.status === 'unterwegs' && <ConfirmButton size="klein" onConfirm={() => void patch(j, { status: 'abgebrochen' })}>Reise abbrechen</ConfirmButton>}{done && d.progress < t.total && <Button size="klein" onClick={() => { void patch(j, { status: 'unterwegs' }); setTab('tag'); }}>Weiterreisen</Button>}<ConfirmButton size="klein" onConfirm={() => { void deleteEntity(j.id); navigate('m/reisen', true); toast(`${j.name} liegt im Papierkorb.`, { action: { label: 'Rückgängig', run: () => void restoreEntity(j.id) } }); }}>Reise löschen</ConfirmButton></div></div></Panel></div>
      <Karte j={j} t={t} /></div>}
    {tab === 'buch' && (d.log.length ? <div className="rei-buch">{d.log.map((l, i) => <article key={l.id}><h3>Tag {l.day}<span>{formatDate(l.time, cal)}, {km(l.km)}</span></h3><TextArea aria-label={`Tag ${l.day} im Tagebuch`} rows={Math.max(3, Math.ceil(l.text.length / 95))} value={l.text} onChange={(text) => void patch(j, { log: d.log.map((x, k) => (k === i ? { ...x, text } : x)) })} /></article>)}
      {d.status === 'angekommen' && goal?.placeId && t.campaign!.data.locationId !== goal.placeId && <Button onClick={() => void moveTo(t.campaign!, goal.placeId!, goal.name)}>Aufenthaltsort auf {goal.name} setzen</Button>}
      <Button className="rei-kopie" onClick={() => void navigator.clipboard?.writeText(d.log.map((l) => `Tag ${l.day}, ${formatDate(l.time, cal)}\n${l.text}`).join('\n\n')).then(() => toast('Tagebuch kopiert.', { tone: 'gut' }), () => toast('Kopieren hat nicht geklappt.', { tone: 'warnung' }))}>Tagebuch kopieren</Button></div>
      : <EmptyState icon={Book} title="Das Tagebuch ist noch leer" action={d.status === 'unterwegs' ? <Button variant="haupt" onClick={() => setTab('tag')}>Zum Reisetag</Button> : undefined}>Es füllt sich mit jedem Reisetag, den Du abschließt.</EmptyState>)}
  </Page>;
}
