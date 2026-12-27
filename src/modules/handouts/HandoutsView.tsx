import { useState } from 'react';
import { createEntity, duplicateEntity, newId } from '@/core/db';
import { useCampaignId, useEntities, useEntity } from '@/core/hooks';
import type { ModuleViewProps } from '@/core/registry';
import { moduleHref, navigate, openEntity } from '@/core/router';
import { openPlayerWindow, useStage } from '@/core/stage';
import type { Entity } from '@/core/types';
import { Button, Chip, EmptyState, IconButton, LinkButton, Page, PageHead, SearchInput, Tabs } from '@/ui';
import Scroll from '~icons/game-icons/tied-scroll';
import Talk from '~icons/game-icons/conversation';
import Film from '~icons/game-icons/film-strip';
import Plus from '~icons/lucide/plus';
import Eye from '~icons/lucide/eye';
import EyeOff from '~icons/lucide/eye-off';
import Copy from '~icons/lucide/copy';
import Screen from '~icons/lucide/monitor-up';
import Play from '~icons/lucide/play';
import { clearStage, dataOf, showToAll } from './actions';
import { newDialogue, problems, tidy } from './dialogue';
import { DialogueEditor } from './DialogueEditor';
import { DialoguePlay } from './DialoguePlay';
import { Handout, handoutSize } from './Handout';
import { HandoutEditor } from './HandoutEditor';
import { SequenceEditor } from './SequenceEditor';
import { TEMPLATES } from './templates';
import type { HandoutFull } from './types';

type Tab = 'handouts' | 'dialoge' | 'sequenzen';
export default function HandoutsView({ id, sub, query }: ModuleViewProps) {
  const e = useEntity(id);
  if (id && e && !e.deletedAt) {
    if (e.kind === 'dialogue') return sub[0] === 'spielen' ? <DialoguePlay key={e.id} entity={e} /> : <DialogueEditor key={e.id} entity={e} />;
    if (e.kind === 'handout') return dataOf(e).form === 'sequenz' ? <SequenceEditor key={e.id} entity={e} /> : <HandoutEditor key={e.id} entity={e} />;
  }
  return <Overview tab={(query.get('art') as Tab) || 'handouts'} />;
}

function Overview({ tab }: { tab: Tab }) {
  const cid = useCampaignId(), stage = useStage(), [q, setQ] = useState('');
  const hand = useEntities('handout', { scope: 'kampagne', sort: (a, b) => b.updatedAt - a.updatedAt }), talks = useEntities('dialogue', { scope: 'kampagne' });
  const s = q.trim().toLowerCase(), match = (e: Entity<any>) => !s || `${e.name} ${e.tags.join(' ')} ${e.data.text ?? ''}`.toLowerCase().includes(s);
  const sheets = hand?.filter((e) => dataOf(e).form !== 'sequenz'), films = hand?.filter((e) => dataOf(e).form === 'sequenz');
  const make = async (name: string, data: Partial<HandoutFull>) => { const e = await createEntity('handout', { name, campaignId: cid, data: structuredClone(data) }); void openEntity(e.id); };
  const live = stage.mode === 'handout' ? stage.entityId : null;
  return <Page>
    <PageHead icon={tab === 'dialoge' ? Talk : tab === 'sequenzen' ? Film : Scroll} title="Handouts & Dialoge" lead="Requisiten zum Anfassen, Gespräche mit Folgen, Vorspänne wie im Kino" actions={<><Button icon={Screen} onClick={() => openPlayerWindow()}>Spielerbildschirm</Button>
      {tab === 'handouts' && <Button variant="haupt" icon={Plus} onClick={() => void make('Neuer Brief', { form: 'blatt', style: 'brief', font: 'hand', age: 35, damage: 18, text: '' })}>Leeres Blatt</Button>}
      {tab === 'dialoge' && <Button variant="haupt" icon={Plus} onClick={async () => void openEntity((await createEntity('dialogue', { name: 'Neues Gespräch', campaignId: cid, data: newDialogue() })).id)}>Gespräch anlegen</Button>}
      {tab === 'sequenzen' && <Button variant="haupt" icon={Plus} onClick={() => void make('Vorspann', { form: 'sequenz', style: 'bild', text: '', steps: [{ id: newId(), title: 'Eure Geschichte beginnt', text: '', duration: 6, move: 'rein' }] })}>Sequenz anlegen</Button>}</>} />
    <Tabs value={tab} onChange={(t) => navigate(`m/handouts?art=${t}`)} tabs={[{ value: 'handouts', label: 'Handouts', icon: Scroll, count: sheets?.length }, { value: 'dialoge', label: 'Dialoge', icon: Talk, count: talks?.length }, { value: 'sequenzen', label: 'Sequenzen', icon: Film, count: films?.length }]} />
    {tab === 'handouts' && <>
      <section><h2>Vorlagen</h2><div className="hd-vorlagen">{TEMPLATES.map((t) => { const [w, h] = handoutSize(t.data); return <button type="button" className="hd-vorlage" key={t.id} aria-label={`Vorlage ${t.label}`} onClick={() => void make(t.name, t.data)}><span><Handout data={t.data} still scale={Math.min(136 / w, 158 / h)} /></span>{t.label}</button>; })}</div></section>
      {!!sheets?.length && sheets.length > 5 && <div style={{ maxWidth: 380 }}><SearchInput value={q} onChange={setQ} placeholder="Handout suchen" /></div>}
      <div className="hd-tisch">{sheets && !sheets.length ? <EmptyState icon={Scroll} title="Dein Schreibtisch ist leer">Nimm oben eine Vorlage. Sie kommt mit einem fertigen Text, den du direkt auf dem Papier änderst.</EmptyState>
        : <div className="hd-gitter">{sheets?.filter(match).slice(0, 60).map((e) => { const [w, h] = handoutSize(e.data); const on = live === e.id; return <article className="hd-stueck" key={e.id}>
          {on ? <span className="hd-marke"><Chip color="var(--gut)" icon={Eye}>Wird gezeigt</Chip></span> : e.visibility === 'players' ? <span className="hd-marke"><Chip>Bekannt</Chip></span> : null}
          <a href={moduleHref('handouts', e.id)} aria-label={`${e.name} öffnen`}><Handout entity={e} still scale={Math.min(206 / w, 250 / h)} /></a>
          <div className="hd-schild"><b>{e.name}</b><div className="hd-knoepfe"><Button size="klein" icon={on ? EyeOff : Eye} pressed={on} onClick={() => void (on ? clearStage() : showToAll(e))}>{on ? 'Wegnehmen' : 'Zeigen'}</Button><IconButton size="klein" icon={Copy} label="Kopieren" onClick={() => void duplicateEntity(e.id, { visibility: 'dm', knownBy: [] })} /></div></div>
        </article>; })}</div>}</div>
    </>}
    {tab === 'dialoge' && (talks && !talks.length ? <EmptyState icon={Talk} title="Noch kein Gespräch" action={<Button variant="haupt" icon={Plus} onClick={async () => void openEntity((await createEntity('dialogue', { name: 'Gespräch am Tresen', campaignId: cid, data: newDialogue() })).id)}>Erstes Gespräch anlegen</Button>}>Schreib, was eine Person sagt und was die Gruppe antworten kann. Am Tisch tippst du dich durch, mit Proben und Folgen.</EmptyState>
      : <div className="hd-gespraeche">{talks?.map((e) => <TalkCard key={e.id} e={e} />)}</div>)}
    {tab === 'sequenzen' && (films && !films.length ? <EmptyState icon={Film} title="Noch keine Sequenz" action={<Button variant="haupt" icon={Plus} onClick={() => void make('Vorspann', { form: 'sequenz', style: 'bild', text: '', steps: [{ id: newId(), title: 'Eure Geschichte beginnt', text: '', duration: 6, move: 'rein' }] })}>Vorspann anlegen</Button>}>Bilder, Text und Musik laufen nacheinander auf dem Spielerbildschirm. Gut für den Anfang und das Ende einer Sitzung.</EmptyState>
      : <div className="gitter" style={{ '--spalte': '320px' } as any}>{films?.map((e) => <a key={e.id} className="hd-film" href={moduleHref('handouts', e.id)}><Handout entity={e} still scale={0.46} /><b>{e.name}</b><span className="leise">{dataOf(e).steps?.length ?? 0} Bilder, {dataOf(e).steps?.reduce((n, x) => n + x.duration, 0) ?? 0} Sekunden</span></a>)}</div>)}
  </Page>;
}
function TalkCard({ e }: { e: Entity<'dialogue'> }) {
  const d = tidy(e.data), npc = useEntity<'npc'>(d.npcId), bad = problems(d).length;
  return <article className="hd-gespraech"><div><b>{e.name}</b><p>„{d.nodes.find((n) => n.id === d.start)?.text}“</p><span className="leise">{npc?.name ?? d.speaker ?? 'Ohne Person'}, {d.nodes.length} Antworten{bad ? `, ${bad} offene Stellen` : ''}</span></div>
    <div className="reihe"><LinkButton href={`#/m/handouts/${e.id}/spielen`} variant="haupt" icon={Play}>Spielen</LinkButton><LinkButton href={moduleHref('handouts', e.id)}>Bearbeiten</LinkButton></div></article>;
}
