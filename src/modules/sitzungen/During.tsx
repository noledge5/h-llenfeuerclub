import { useState } from 'react';
import Quill from '~icons/game-icons/quill-ink';
import Scroll from '~icons/game-icons/scroll-unfurled';
import Scene from '~icons/game-icons/theater-curtains';
import Bulb from '~icons/game-icons/star-swirl';
import Help from '~icons/game-icons/uncertainty';
import Pause from '~icons/lucide/pause';
import Play from '~icons/lucide/play';
import Stop from '~icons/lucide/square';
import { emit } from '@/core/bus';
import { createEntity, updateEntity } from '@/core/db';
import { spielHref, useFaden } from '@/core/faden';
import { useCampaignId, useEntities } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Entity, Kind } from '@/core/types';
import { Button, ConfirmButton, EntityChip, kindInfo, LinkButton, Panel, Select } from '@/ui';
import { breakTime, type Check, clock, endSession, minutesText, planned, played, resume, type Session, togglePause } from './logic';
import { Candle, CheckList, NoteField, Protocol, useNow, XCard } from './parts';

const QUICK: Kind[] = ['npc', 'place', 'item', 'quest', 'note', 'shop'];
/** Something invented at the table must not get lost: name, kind, done. */
function Improvised({ session }: { session: Session }) {
  const cid = useCampaignId(), [kind, setKind] = useState<Kind>('npc'), [name, setName] = useState('');
  const made = useEntities(QUICK, { scope: 'kampagne', filter: (e) => e.links.some((l) => l.to === session.id && l.rel === 'improvisiert'), sort: (a, b) => b.createdAt - a.createdAt, deps: [session.id] }) ?? [];
  const add = async () => { if (!name.trim()) return; const [n, ...rest] = name.split(':'); const e = await createEntity(kind, { name: n.trim(), summary: rest.join(':').trim() || undefined, campaignId: cid, tags: ['improvisiert'], source: 'eigen', links: [{ to: session.id, rel: 'improvisiert' }] }); setName(''); toast(`${kindInfo(kind).one} gemerkt: ${e.name}`, { tone: 'gut' }); };
  return <div className="stapel"><div className="sitz-impro"><Select label="Art" value={kind} onChange={setKind} options={QUICK.map((k) => ({ value: k, label: kindInfo(k).one }))} /><input className="eingabe" aria-label="Spontan erfunden" placeholder="Name: kurze Beschreibung" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} /><Button disabled={!name.trim()} onClick={() => void add()}>Merken</Button></div>{!!made.length && <div className="reihe">{made.slice(0, 30).map((e) => <EntityChip key={e.id} id={e.id} />)}</div>}</div>;
}
export function During({ session: s, onEnded }: { session: Session; onEnded: () => void }) {
  const faden = useFaden(s.campaignId), d = s.data, now = useNow(), ms = played(d, now), plan = planned(d) * 60_000, left = (plan - ms) / 60_000;
  const scenes = useEntities('scene', { scope: 'kampagne', filter: (e) => (d.sceneIds ?? []).includes(e.id), sort: (a, b) => (d.sceneIds ?? []).indexOf(a.id) - (d.sceneIds ?? []).indexOf(b.id), deps: [(d.sceneIds ?? []).join()] }) ?? [];
  const end = async () => { const undo = await endSession(s); onEnded(); toast(`${s.name} ist beendet.`, { tone: 'gut', action: { label: 'Weiterspielen', run: () => void undo() } }); };
  const tick = async (x: Entity<'scene'>) => { const done = !x.data.done; await updateEntity<'scene'>(x.id, { data: { done } }); if (done) emit('scene.completed', { sceneId: x.id, name: x.name }); };
  return <>
    <section className="sitz-buehne laeuft"><Candle rest={1 - ms / plan} lit={!d.pausedAt} />
      <div className="sitz-uhr"><b className={d.pausedAt ? 'steht' : ''} data-testid="uhr">{clock(ms)}</b><p>{d.pausedAt ? `Pause seit ${clock(now - d.pausedAt)}` : left >= 0 ? `noch ${minutesText(Math.ceil(left))} bis zum geplanten Ende` : `${minutesText(Math.floor(-left))} über der geplanten Zeit`}{breakTime(d, now) > 0 && <span className="leise"> · Pausen insgesamt {clock(breakTime(d, now))}</span>}</p></div>
      <div className="sitz-start">{!d.pausedAt && faden?.scene && <LinkButton href={spielHref(faden.scene.id)} variant="haupt" size="gross" icon={Scene}>Zur Geschichte: {faden.scene.name}</LinkButton>}<Button size={d.pausedAt ? 'gross' : undefined} variant={d.pausedAt ? 'haupt' : 'normal'} icon={d.pausedAt ? Play : Pause} onClick={() => void (d.pausedAt ? resume(s.id) : togglePause(s.id))}>{d.pausedAt ? 'Weiterspielen' : 'Pause'}</Button><div className="reihe"><XCard sessionId={s.id} /><ConfirmButton icon={Stop} variant="normal" ask="Jetzt beenden?" onConfirm={() => void end()}>Beenden</ConfirmButton></div></div></section>
    <div className="sitz-spalten"><div className="stapel" style={{ '--s': '16px' } as any}><Panel title="Mitschreiben" icon={Quill}><NoteField autoFocus rows={3} /></Panel>
      <Panel title="Spontan erfunden" icon={Bulb}><Improvised session={s} /></Panel>
      {!!scenes.length && <Panel title="Szenen des Abends" icon={Scene}>{scenes.map((x) => <div key={x.id} className={`sitz-punkt${x.data.done ? ' fertig' : ''}`}><input type="checkbox" aria-label={`${x.name}: gespielt`} checked={!!x.data.done} onChange={() => void tick(x)} /><EntityChip id={x.id} /></div>)}</Panel>}
      {!!(d.questions as Check[] | undefined)?.length && <Panel title="Offene Fragen" icon={Help}><CheckList add="Frage" items={d.questions} placeholder="Neue Frage" onChange={(questions) => void updateEntity<'session'>(s.id, { data: { questions } })} /></Panel>}</div>
      <Panel title="Protokoll" icon={Scroll}><Protocol session={s} /></Panel></div></>;
}
