import { useMemo, useState } from 'react';
import type { ModuleViewProps } from '@/core/registry';
import { createEntity, deleteEntity, duplicateEntity, restoreEntity, updateEntity } from '@/core/db';
import { useCampaignId, useEntities, useEntity } from '@/core/hooks';
import { moduleHref, navigate } from '@/core/router';
import { useStage } from '@/core/stage';
import { toast } from '@/core/store';
import type { Entity } from '@/core/types';
import { Button, ConfirmButton, EmptyState, EntityPicker, Field, IconButton, ImagePicker, Panel, SearchInput, Segmented, Tabs, TextArea, TextInput, Toggle } from '@/ui';
import LockIcon from '~icons/game-icons/combination-lock';
import TrapIcon from '~icons/game-icons/wolf-trap';
import Think from '~icons/game-icons/brain';
import Beer from '~icons/game-icons/beer-stein';
import Back from '~icons/lucide/arrow-left';
import Again from '~icons/lucide/rotate-ccw';
import Screen from '~icons/lucide/monitor';
import Cast from '~icons/lucide/cast';
import Tablet from '~icons/lucide/tablet';
import Trash from '~icons/lucide/trash';
import CopyIcon from '~icons/lucide/copy';
import Shuffle from '~icons/lucide/shuffle';
import Plus from '~icons/lucide/plus';
import { Device } from './devices';
import { Games } from './Games';
import { LEVELS, solution, startState, TYPES, typeInfo, type Level, type PuzzleType } from './logic';
import { publicView } from './moves';
import { OwnBoard, PlayScreen } from './Play';
import { RIDDLES } from './riddles';
import { announce, createPuzzle, hidePuzzle, placeOnMap, rebuild, showPuzzle } from './store';
import { TrapEditor, TrapList } from './Traps';
import './raetsel.css';

type Tab = 'geraete' | 'fallen' | 'verse' | 'spiele';
export default function View({ id, sub, query }: ModuleViewProps) {
  const e = useEntity(id), q = query.get('ansicht') as Tab | null;
  if (id && sub[0] === 'spielen') return <PlayScreen id={id} onLeave={() => navigate(`m/raetsel/${id}`)} />;
  if (id && e?.kind === 'puzzle') return <PuzzleEditor e={e as Entity<'puzzle'>} key={id} />;
  if (id && e?.kind === 'trap') return <TrapEditor e={e as Entity<'trap'>} key={id} />;
  const tab: Tab = q ?? 'geraete';
  return <div className="seite rz">
    <Tabs value={tab} onChange={(t) => navigate(`m/raetsel?ansicht=${t}`, true)} tabs={[{ value: 'geraete', label: 'Rätselgeräte', icon: LockIcon }, { value: 'fallen', label: 'Fallen', icon: TrapIcon }, { value: 'verse', label: 'Rätselverse', icon: Think }, { value: 'spiele', label: 'Kneipenspiele', icon: Beer }]} />
    {tab === 'geraete' ? <Workshop /> : tab === 'fallen' ? <TrapList /> : tab === 'verse' ? <Verses /> : <Games />}
  </div>;
}

function Workshop() {
  const campaign = useCampaignId(), mine = useEntities('puzzle')?.filter((p) => p.data.type) ?? [];
  const make = async (t: PuzzleType) => navigate(`m/raetsel/${(await createPuzzle(t, campaign)).id}`);
  return <>
    {!!mine.length && <section><h2>In deiner Kampagne</h2><div className="rz-regal klein">{mine.slice(0, 60).map((p) => <a key={p.id} href={moduleHref('raetsel', p.id)} className={p.data.solved ? 'geloest' : ''}><Preview type={p.data.type} level={p.data.level} seed={p.data.seed} state={p.data.state} done={p.data.solved} /><b>{p.name}</b><span>{p.data.solved ? 'Gelöst' : LEVELS[p.data.level - 1].label}</span></a>)}</div></section>}
    <section><h2>{mine.length ? 'Neues Gerät bauen' : 'Wähle ein Gerät und bau es in dein Abenteuer'}</h2><div className="rz-regal">{TYPES.map((t) => <button type="button" key={t.id} onClick={() => void make(t.id)}><Preview type={t.id} level={1} seed="SCHAU3" /><b>{t.title}</b><span>{t.line}</span></button>)}</div></section>
  </>;
}
const Preview = ({ type, level, seed, state, done }: { type: PuzzleType; level: Level; seed: string; state?: any; done?: boolean }) => { const v = useMemo(() => publicView({ type, level, seed, state: state ?? startState(type, level, seed), solved: done }), [state, type, level, seed, done]); return <div className="rz-vorschau" aria-hidden inert><Device v={v} move={() => {}} /></div>; };

function PuzzleEditor({ e }: { e: Entity<'puzzle'> }) {
  const d = e.data, [reveal, setReveal] = useState(false), [play, setPlay] = useState(false), stage = useStage(), live = stage.mode === 'raetsel' && stage.entityId === e.id;
  if (!d.type) return <div className="seite rz"><h2>Welches Gerät soll es werden?</h2><div className="rz-regal">{TYPES.map((t) => <button type="button" key={t.id} onClick={() => void rebuild(e.id, t.id, 1)}><Preview type={t.id} level={1} seed="SCHAU3" /><b>{t.title}</b><span>{t.line}</span></button>)}</div></div>;
  const set = (p: any) => void updateEntity<'puzzle'>(e.id, { data: p }), hint = (i: number, p: any) => void updateEntity<'puzzle'>(e.id, (x) => { Object.assign(x.data.hints[i], p); });
  return <div className="seite rz rz-werkstatt">
    <div className="rz-kopf"><IconButton icon={Back} label="Alle Rätsel" onClick={() => navigate('m/raetsel')} /><TextInput className="rz-name" aria-label="Name" value={e.name} onChange={(name) => void updateEntity(e.id, { name: name || typeInfo(d.type).title })} />
      <Button variant={live ? undefined : 'haupt'} icon={Cast} pressed={live} onClick={() => { if (live) { void hidePuzzle(); return; } void showPuzzle(e.id); toast(`„${e.name}“ ist auf dem Beamer und auf den Handys. Alle können mit anfassen.`, { tone: 'gut' }); }}>{live ? 'Von der Bühne nehmen' : 'Der Gruppe zeigen'}</Button>
      <Button icon={Tablet} onClick={() => setPlay(true)}>Tablet herumgeben</Button>
      <Button icon={Screen} onClick={() => { if (!window.open(`${location.href.split('#')[0]}#/m/raetsel/${e.id}/spielen`, 'hfc-raetsel', 'popup,width=1100,height=900')) toast('Der Browser hat das Fenster blockiert. Erlaube Pop-ups für diese Seite.', { tone: 'warnung' }); }}>Zweites Fenster</Button></div>
    <div className="rz-tisch"><OwnBoard entity={e} reveal={reveal} />
      <aside className="stapel">
        <Panel title="Einstellen"><div className="stapel">
          <Segmented label="Schwierigkeit" value={String(d.level)} options={LEVELS} onChange={(v) => void rebuild(e.id, d.type, Number(v) as Level, d.seed)} />
          <div className="reihe"><Button icon={Again} onClick={() => void rebuild(e.id, d.type, d.level, d.seed)}>Zurücksetzen</Button><Button icon={Shuffle} onClick={() => void rebuild(e.id, d.type, d.level)}>Neu mischen</Button></div>
          <Toggle checked={reveal} onChange={setReveal}>Lösung im Gerät zeigen</Toggle>
          <div className="geheim"><b>Lösung:</b> {solution(d.type, d.level, d.seed, d.state)}</div>
          {!d.solved && <Button onClick={async () => { await updateEntity<'puzzle'>(e.id, { data: { solved: true, solvedAt: Date.now() } }); await announce(e); }}>Als gelöst werten</Button>}
          {d.type === 'schiebe' && <Field label="Eigenes Bild"><ImagePicker value={d.picture} height={110} onChange={(picture) => set({ picture: picture ?? null })} /></Field>}
        </div></Panel>
        <Panel title="Hinweise freigeben"><div className="stapel">{d.hints.map((h, i) => <div key={i} className="rz-hinweiszeile"><Toggle checked={h.shown} onChange={(shown) => hint(i, { shown })}><span className="sr">Hinweis {i + 1} zeigen</span></Toggle><TextArea rows={2} aria-label={`Hinweis ${i + 1}`} value={h.text} onChange={(text) => hint(i, { text })} /></div>)}<Button size="klein" icon={Plus} onClick={() => set({ hints: [...d.hints, { text: '', shown: false }] })}>Hinweis</Button></div></Panel>
        <Panel title="Im Abenteuer"><div className="stapel">
          <Field label="Beschreibung für alle"><TextArea rows={2} value={d.intro} onChange={(intro) => set({ intro })} /></Field>
          <Field label="Was geschieht, wenn es gelöst ist?"><TextArea rows={2} value={d.consequence} placeholder="Die Wand gleitet zur Seite." onChange={(consequence) => set({ consequence })} /></Field>
          <div className="feld"><span>Ort</span><EntityPicker kind="place" value={d.placeId} onChange={(placeId) => set({ placeId })} /></div>
          <div className="feld"><span>Auf eine Karte setzen</span><EntityPicker kind="map" allowCreate={false} value={d.mapId} onChange={(m) => (m ? void placeOnMap(e, m) : set({ mapId: null, objectId: null }))} /></div>
          <Trashcan e={e} />
        </div></Panel>
      </aside></div>
    {play && <PlayScreen id={e.id} onLeave={() => setPlay(false)} />}
  </div>;
}
export function Trashcan({ e }: { e: Entity<any> }) {
  return <div className="reihe"><Button icon={CopyIcon} onClick={async () => { const c = await duplicateEntity(e.id, { campaignId: e.campaignId, data: { ...e.data, mapId: null, objectId: null } }); if (c) navigate(`m/raetsel/${c.id}`); }}>Kopieren</Button><ConfirmButton icon={Trash} onConfirm={async () => { await deleteEntity(e.id); navigate(`m/raetsel?ansicht=${e.kind === 'trap' ? 'fallen' : 'geraete'}`); toast(`„${e.name}“ liegt im Papierkorb`, { action: { label: 'Rückgängig', run: () => void restoreEntity(e.id) } }); }}>Löschen</ConfirmButton></div>;
}

function Verses() {
  const campaign = useCampaignId(), [q, setQ] = useState(''), [i, setI] = useState(() => Math.floor(Math.random() * RIDDLES.length)), [hint, setHint] = useState(false), [answer, setAnswer] = useState(false);
  const r = RIDDLES[i], go = (n: number) => { setI(n); setHint(false); setAnswer(false); }, s = q.trim().toLowerCase(), hits = RIDDLES.map((x, k) => ({ x, k })).filter(({ x }) => `${x.q} ${x.a}`.toLowerCase().includes(s));
  const keep = async () => { const h = await createEntity('handout', { name: `Rätsel: ${r.a}`, campaignId: campaign, source: r.old ? 'überliefert' : 'eigen', tags: ['Rätsel'], secret: `**Antwort:** ${r.a}\n\n**Hinweis:** ${r.h}`, data: { style: 'pergament', text: r.q } }); toast('Als Handout gespeichert, die Antwort steht nur bei dir', { tone: 'gut', action: { label: 'Öffnen', run: () => { void import('@/core/router').then((m) => m.openEntity(h.id)); } } }); };
  return <div className="rz-verse">
    <section className="rz-schriftrolle"><blockquote>{r.q}</blockquote>
      <div className="reihe"><Button onClick={() => setHint(!hint)}>{hint ? 'Hinweis verbergen' : 'Hinweis'}</Button><Button onClick={() => setAnswer(!answer)}>{answer ? 'Antwort verbergen' : 'Antwort'}</Button><Button variant="haupt" icon={Shuffle} onClick={() => go((i + 1 + Math.floor(Math.random() * (RIDDLES.length - 1))) % RIDDLES.length)}>Anderes Rätsel</Button><Button variant="geist" onClick={() => void keep()}>Als Handout merken</Button></div>
      {hint && <p><b>Hinweis:</b> {r.h}</p>}{answer && <p className="rz-antwort">{r.a}</p>}<small>{r.old ? 'Überliefert' : 'Eigenes Rätsel'}</small></section>
    <Panel title={`${hits.length} Rätsel`}><div className="stapel"><SearchInput value={q} onChange={setQ} placeholder="Nach Wort oder Antwort suchen" /><div className="rz-versliste">{hits.length ? hits.map(({ x, k }) => <button type="button" key={k} className="eintrag" aria-current={k === i} onClick={() => go(k)}><div><b>{x.a}</b><small>{x.q}</small></div></button>) : <EmptyState title="Dazu fällt mir keines ein" action={<Button onClick={() => setQ('')}>Alle zeigen</Button>} />}</div></div></Panel>
  </div>;
}
