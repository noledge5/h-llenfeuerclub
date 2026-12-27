import { useLiveQuery } from 'dexie-react-hooks';
import Todo from '~icons/game-icons/checklist';
import Scene from '~icons/game-icons/theater-curtains';
import Help from '~icons/game-icons/uncertainty';
import Bag from '~icons/game-icons/swap-bag';
import People from '~icons/game-icons/three-friends';
import CalendarPlus from '~icons/lucide/calendar-plus';
import Play from '~icons/lucide/play';
import { updateEntity } from '@/core/db';
import { db } from '@/core/db';
import { useCampaign, useEntities } from '@/core/hooks';
import type { Entity, SessionData } from '@/core/types';
import { Button, Chip, EntityChip, EntityPicker, Field, kindInfo, NumberInput, Panel, Select, TextInput } from '@/ui';
import { toast } from '@/core/store';
import { download, toIcs } from './ics';
import { type Check, checks, needsOf, type Session, startSession, TEMPLATES, whenText } from './logic';
import { Candle, CheckList } from './parts';

const local = (ms?: number | null) => { if (!ms) return ''; const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
export function Before({ session: s, running }: { session: Session; running?: Session }) {
  const d = s.data, campaign = useCampaign();
  const set = (data: Partial<SessionData>) => void updateEntity<'session'>(s.id, { data });
  const heroes = useEntities('character', { scope: 'kampagne' }) ?? [];
  const sceneIds = d.sceneIds ?? [], extra: string[] = d.extraIds ?? [], ready: string[] = d.readyIds ?? [];
  const live = useLiveQuery(async () => {
    const scenes = ((await db.entities.bulkGet(sceneIds)) as (Entity | undefined)[]).filter((e): e is Entity => !!e && !e.deletedAt);
    const first = [...scenes.flatMap((x) => { const v = x.data as any; return [v.placeId, v.encounterId, v.mapId, ...(v.npcIds ?? []), ...x.links.map((l) => l.to)]; }), ...extra].filter(Boolean);
    const got = ((await db.entities.bulkGet(first)) as (Entity | undefined)[]).filter((e): e is Entity => !!e);
    const maps = ((await db.entities.bulkGet(got.flatMap((e) => (e.kind === 'encounter' && (e.data as any).mapId ? [(e.data as any).mapId] : [])))) as (Entity | undefined)[]).filter((e): e is Entity => !!e);
    return { scenes, needs: needsOf(scenes, new Map([...got, ...maps].map((e) => [e.id, e])), extra) };
  }, [sceneIds.join(), extra.join()]);
  const people: string[] = d.participants ?? [], known = heroes.map((h) => h.data.player || h.name).filter((n) => !people.includes(n));
  const ics = () => { download(`${s.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}.ics`, toIcs({ uid: s.id, start: d.date!, minutes: d.plannedMin ?? 180, title: `${campaign?.name ?? 'Spielabend'}: ${s.name}`, location: d.place, description: people.length ? `Mit dabei: ${people.join(', ')}` : undefined })); toast('Kalenderdatei gespeichert. Verschick sie an Deine Runde.', { tone: 'gut' }); };
  return <>
    <section className="sitz-buehne"><Candle rest={1} lit={!!d.date && Math.abs(d.date - Date.now()) < 864e5} />
      <div className="sitz-termin"><h2>{d.date ? whenText(d.date).replace(/^./, (c) => c.toUpperCase()) : 'Noch kein Termin'}</h2>{d.date && <p>{new Date(d.date).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} Uhr</p>}
        <div className="sitz-felder"><Field label="Wann"><input type="datetime-local" className="eingabe" value={local(d.date)} onChange={(e) => set({ date: e.target.value ? new Date(e.target.value).getTime() : null })} /></Field><Field label="Wo"><TextInput value={d.place} placeholder="Raum, Adresse, online" onChange={(place) => set({ place })} /></Field><Field label="Geplante Minuten"><NumberInput label="Geplante Minuten" min={15} step={15} value={d.plannedMin ?? 180} onChange={(plannedMin) => set({ plannedMin })} /></Field></div></div>
      <div className="sitz-start">{running && running.id !== s.id ? <p>Gerade läuft {running.name}. Beende sie zuerst.</p> : <Button variant="haupt" size="gross" icon={Play} onClick={() => void startSession(s)}>Sitzung starten</Button>}<Button icon={CalendarPlus} disabled={!d.date} onClick={ics}>Kalenderdatei (.ics)</Button></div></section>
    <div className="sitz-spalten">
      <Panel title="Checkliste" icon={Todo} actions={<Select className="sitz-vorlage" label="Vorlage einfügen" value="" empty="Vorlage einfügen" options={TEMPLATES.map((t) => ({ value: t.id, label: t.label }))} onChange={(v) => { const t = TEMPLATES.find((x) => x.id === v); if (t) { const have = new Set((d.checklist ?? []).map((c) => c.text)); set({ checklist: [...(d.checklist ?? []), ...checks(t.items.filter((x) => !have.has(x)))] }); } }} />}>
        <CheckList items={d.checklist ?? []} placeholder="Was muss vorher fertig sein?" onChange={(checklist) => set({ checklist })} /></Panel>
      <Panel title="Offene Fragen" icon={Help}><CheckList add="Frage" items={(d.questions ?? []) as Check[]} placeholder="Was willst Du herausfinden?" onChange={(questions) => set({ questions })} /></Panel>
      <Panel title="Geplante Szenen" icon={Scene}><div className="stapel">{(live?.scenes ?? []).map((x, i) => <div key={x.id} className="sitz-szene"><b>{i + 1}</b><div><EntityChip id={x.id} />{x.summary && <small>{x.summary}</small>}</div>{(x.data as any).done && <Chip color="var(--gut)">Gespielt</Chip>}<Button size="klein" variant="geist" onClick={() => set({ sceneIds: sceneIds.filter((y) => y !== x.id) })}>Streichen</Button></div>)}
        <EntityPicker key={sceneIds.length} kind="scene" placeholder="Szene für diesen Abend suchen oder anlegen" exclude={sceneIds} onChange={(id) => id && set({ sceneIds: [...sceneIds, id] })} /></div></Panel>
      <Panel title="Das brauchst Du" icon={Bag}><div className="stapel">{[...(live?.needs ?? [])].map(([kind, ids]) => <div key={kind}><h4>{kindInfo(kind).many}</h4>{ids.map((id) => <div key={id} className="sitz-punkt"><input type="checkbox" aria-label="Liegt bereit" checked={ready.includes(id)} onChange={() => set({ readyIds: ready.includes(id) ? ready.filter((x) => x !== id) : [...ready, id] })} /><EntityChip id={id} />{extra.includes(id) && <Button size="klein" variant="geist" onClick={() => set({ extraIds: extra.filter((x) => x !== id) })}>Streichen</Button>}</div>)}</div>)}
        {!live?.needs.size && <p className="leise">Personen, Begegnungen, Karten und Handouts der geplanten Szenen sammeln sich hier von selbst.</p>}
        <EntityPicker key={extra.length} kind={['npc', 'encounter', 'map', 'handout', 'place', 'item', 'puzzle', 'trap']} allowCreate={false} placeholder="Noch etwas dazulegen" exclude={extra} onChange={(id) => id && set({ extraIds: [...extra, id] })} /></div></Panel>
      <Panel title={people.length ? `Mit dabei: ${people.length}` : 'Wer ist dabei?'} icon={People} className="sitz-breit"><div className="reihe">{people.map((p) => <Chip key={p} onRemove={() => set({ participants: people.filter((x) => x !== p) })}>{p}</Chip>)}{known.map((p) => <Button key={p} size="klein" variant="geist" onClick={() => set({ participants: [...people, p] })}>+ {p}</Button>)}
        <input className="eingabe" style={{ width: 210 }} aria-label="Name dazu" placeholder="Anderer Name, Enter" onKeyDown={(e) => { const v = e.currentTarget.value.trim(); if (e.key === 'Enter' && v) { if (!people.includes(v)) set({ participants: [...people, v] }); e.currentTarget.value = ''; } }} /></div></Panel>
    </div></>;
}
