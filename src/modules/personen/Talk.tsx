import { useState } from 'react';
import { newId, updateEntity } from '@/core/db';
import { formatTime } from '@/core/clock';
import { useCampaign, useEntity } from '@/core/hooks';
import { moduleHref } from '@/core/router';
import { useStage } from '@/core/stage';
import type { Id } from '@/core/types';
import { Button, EmptyState, LinkButton, Markdown } from '@/ui';
import Back from '~icons/lucide/arrow-left';
import Screen from '~icons/lucide/cast';
import Hide from '~icons/lucide/eye-off';
import Voice from '~icons/game-icons/sing';
import Wish from '~icons/game-icons/heart-inside';
import Secret from '~icons/game-icons/secret-book';
import Fear from '~icons/game-icons/screaming';
import Cowled from '~icons/game-icons/cowled';
import { hidePortrait, showPortrait } from './actions';
import { changeAttitude, type Npc, signedText } from './logic';
import { AttitudeSlider } from './parts';
import { Portrait } from './Portrait';
import { usePresent } from './Widget';

const STEPS = [[-15, 'Beleidigt'], [-5, 'Verstimmt'], [5, 'Angetan'], [15, 'Begeistert']] as const;
/** For the moment at the table: a face, a voice, and what this person wants. */
export function Talk({ id }: { id: Id }) {
  const n = useEntity<'npc'>(id), c = useCampaign(), stage = useStage(), present = usePresent(), [note, setNote] = useState('');
  if (!n) return <EmptyState icon={Cowled} title="Diese Person gibt es nicht mehr" action={<LinkButton href="#/m/personen">Alle Personen</LinkButton>} />;
  const d = n.data, shown = stage.mode === 'dialog' && stage.entityId === n.id, others = present.list.filter((x) => x.id !== n.id).slice(0, 8);
  const save = () => { const text = note.trim(); if (!text) return; setNote(''); void updateEntity<'npc'>(id, (e) => { e.data.talkNotes = [{ id: newId(), time: c?.data.time ?? 0, text }, ...(e.data.talkNotes ?? [])]; }); };
  return <div className="personen-gespraech">
    <div className="personen-buehne"><Portrait entity={n as Npc} size="100%" tall /><div className="personen-namen"><h1>{n.name}</h1><p>{[d.job, d.nickname && `„${d.nickname}“`, d.age].filter(Boolean).join(', ')}</p></div></div>
    <div className="personen-rolle">
      <div className="reihe"><LinkButton href={moduleHref('personen', id)} icon={Back} variant="geist">Zur Karte</LinkButton><span className="rechts" />{shown ? <Button icon={Hide} pressed onClick={() => void hidePortrait()}>Zudecken</Button> : <Button icon={Screen} variant="haupt" onClick={() => void showPortrait(n as Npc)}>Porträt zeigen</Button>}</div>
      {d.sample && <button type="button" className="vorlesen personen-satz" title="Diesen Satz auf dem Spielerbildschirm zeigen" onClick={() => void showPortrait(n as Npc, d.sample)}>„{d.sample}“</button>}
      <div className="personen-stichworte">
        <section><Voice aria-hidden /><div><h3>Stimme</h3><p>{d.voice || 'Noch keine Stimme notiert.'}</p>{d.personality && <p className="leise">{d.personality}</p>}</div></section>
        <section><Wish aria-hidden /><div><h3>Will</h3><p>{[d.goals, d.motivation].filter(Boolean).join(' ') || 'Noch kein Ziel notiert.'}</p></div></section>
        {d.fears && <section><Fear aria-hidden /><div><h3>Fürchtet</h3><p>{d.fears}</p></div></section>}
        <section className="geheim"><Secret aria-hidden /><div><h3>Verbirgt</h3>{n.secret ? <Markdown text={n.secret} /> : <p>Kein Geheimnis notiert.</p>}</div></section>
      </div>
      <AttitudeSlider npc={n as Npc} why="Gespräch" />
      <div className="personen-schritte">{STEPS.map(([v, t]) => <Button key={v} onClick={() => void changeAttitude(id, v, 'Gespräch')}>{t} {signedText(v)}</Button>)}</div>
      <form className="personen-notiz" onSubmit={(e) => { e.preventDefault(); save(); }}><input className="eingabe" aria-label="Schnelle Notiz" placeholder="Was wurde gesagt? Enter speichert" value={note} onChange={(e) => setNote(e.target.value)} /><Button type="submit" disabled={!note.trim()}>Merken</Button></form>
      {!!d.talkNotes?.length && <ul className="personen-zettel">{d.talkNotes.slice(0, 5).map((t: any) => <li key={t.id}><span>{formatTime(t.time)}</span>{t.text}</li>)}</ul>}
      {!!others.length && <nav aria-label="Auch hier" className="personen-auch"><h4>Auch hier</h4>{others.map((o) => <a key={o.id} href={`${moduleHref('personen', o.id)}/gespraech`} title={o.name}><Portrait entity={o} size={54} /><span>{o.name.split(' ')[0]}</span></a>)}</nav>}
    </div></div>;
}
